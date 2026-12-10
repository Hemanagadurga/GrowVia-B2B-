-- ============================================================================
-- Growvia Phase 3A: Wholesale Unlock, Persistent Messaging & Notifications
-- ============================================================================
-- IMPORTANT:
-- - Strictly additive & transaction-wrapped (BEGIN ... COMMIT).
-- - Preserves ALL existing tables, columns, storage policies, and Phase 1A–2C
--   triggers, policies, and RPCs (including guard_connection_requests_write).
-- - Safe to re-run: drops ONLY the triggers, policies, and constraints owned by
--   this Phase 3A migration.
-- - Uses ::text casts when comparing existing role columns so both TEXT and
--   public.growvia_role enum schemas work cleanly.
-- - Review pre-migration schema checks before executing in Supabase SQL Editor
--   as postgres (or equivalent owner role able to assign OWNER TO postgres).
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Connection Requests Server-Side Integrity & Status Authorization Guard
-- ----------------------------------------------------------------------------
-- Existing Phase 2B trigger inspected in /supabase/phase_2b_connection_requests.sql:
--   - Function: public.guard_connection_requests_write() (SECURITY INVOKER)
--   - Trigger:  trg_connection_requests_guard (BEFORE INSERT OR UPDATE)
--   - Behavior: validates supplier_owner_id = bp.owner_id, locks retailer_user_id
--     and supplier_id on UPDATE, and sets NEW.updated_at := now().
--
-- Trigger execution order on public.connection_requests (alphabetical):
--   1) trg_connection_requests_derive_and_authorize (BEFORE INSERT OR UPDATE)
--      -> Verifies retailer role assignment, derives authoritative
--         retailer_business_name / retailer_location / supplier_owner_id /
--         supplier_name / product_name from database tables, enforces product
--         visibility, locks immutable snapshot/identity fields on UPDATE, and
--         restricts status/response_note updates strictly to supplier_owner_id.
--   2) trg_connection_requests_guard (preserved Phase 2B trigger)
--      -> Confirms supplier_owner_id matches business_profiles.owner_id and
--         sets updated_at := now().
-- Neither trigger drops or replaces the other. Live trigger names must still
-- be confirmed via the pre-migration inspection SQL before applying.
CREATE OR REPLACE FUNCTION public.guard_connection_requests_derive_and_authorize()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_jwt_role TEXT := COALESCE(NULLIF(auth.role(), ''), '');
  v_uid UUID := auth.uid();
  v_is_trusted_server BOOLEAN;
  v_retailer_profile public.profiles%ROWTYPE;
  v_retailer_biz public.business_profiles%ROWTYPE;
  v_has_retailer_biz BOOLEAN := false;
  v_supplier_biz public.business_profiles%ROWTYPE;
  v_prod public.products%ROWTYPE;
  v_prod_vis TEXT;
BEGIN
  -- Trusted bypass ONLY when PostgreSQL execution role is privileged AND
  -- request JWT role is NOT anon/authenticated.
  v_is_trusted_server := (
    current_user IN ('postgres', 'supabase_admin', 'service_role')
    AND v_jwt_role NOT IN ('anon', 'authenticated')
  );

  IF v_is_trusted_server THEN
    RETURN NEW;
  END IF;

  IF v_uid IS NULL OR v_jwt_role <> 'authenticated' THEN
    RAISE EXCEPTION 'Authenticated session required for connection requests.';
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.retailer_user_id IS DISTINCT FROM v_uid THEN
      RAISE EXCEPTION 'retailer_user_id must match the authenticated user.';
    END IF;

    IF NOT EXISTS (
      SELECT 1
      FROM public.user_roles ur
      WHERE ur.user_id = v_uid
        AND ur.role::text = 'retailer'
    ) THEN
      RAISE EXCEPTION 'Retailer role assignment is required to send wholesale connection requests.';
    END IF;

    IF NEW.status IS DISTINCT FROM 'pending' OR NEW.response_note IS NOT NULL THEN
      RAISE EXCEPTION 'New connection requests must start as pending with no response note.';
    END IF;

    IF NEW.retailer_is_demo_seeded IS DISTINCT FROM false THEN
      RAISE EXCEPTION 'Authenticated requests cannot be marked as demo seeded.';
    END IF;

    IF char_length(trim(COALESCE(NEW.message, ''))) < 5 THEN
      RAISE EXCEPTION 'Connection inquiry message must be at least 5 characters.';
    END IF;

    -- Derive retailer identity strictly from owned retailer business profile (or profile fallback)
    IF NEW.retailer_business_id IS NOT NULL THEN
      SELECT * INTO v_retailer_biz
      FROM public.business_profiles rbp
      WHERE rbp.id = NEW.retailer_business_id
        AND rbp.owner_id = v_uid
        AND rbp.role::text = 'retailer';

      v_has_retailer_biz := FOUND;
      IF NOT v_has_retailer_biz THEN
        RAISE EXCEPTION 'retailer_business_id must belong to an owned retailer business profile.';
      END IF;
    ELSE
      SELECT * INTO v_retailer_biz
      FROM public.business_profiles rbp
      WHERE rbp.owner_id = v_uid
        AND rbp.role::text = 'retailer'
      ORDER BY rbp.created_at ASC
      LIMIT 1;

      v_has_retailer_biz := FOUND;
      IF v_has_retailer_biz THEN
        NEW.retailer_business_id := v_retailer_biz.id;
      END IF;
    END IF;

    IF v_has_retailer_biz THEN
      NEW.retailer_business_name := COALESCE(NULLIF(trim(v_retailer_biz.business_name), ''), 'Retailer Business');
      NEW.retailer_location := NULLIF(trim(COALESCE(v_retailer_biz.location, '')), '');
    ELSE
      SELECT * INTO v_retailer_profile
      FROM public.profiles p
      WHERE p.id = v_uid;

      NEW.retailer_business_name := COALESCE(NULLIF(trim(COALESCE(v_retailer_profile.display_name, '')), ''), 'Retailer') || ' (Retailer Account)';
      NEW.retailer_location := NULL;
    END IF;

    SELECT * INTO v_supplier_biz
    FROM public.business_profiles bp
    WHERE bp.id = NEW.supplier_id;

    IF NOT FOUND OR v_supplier_biz.role::text <> 'wholesaler' THEN
      RAISE EXCEPTION 'supplier_id must reference a valid wholesaler business profile.';
    END IF;

    IF NOT EXISTS (
      SELECT 1
      FROM public.user_roles ur
      WHERE ur.user_id = v_supplier_biz.owner_id
        AND ur.role::text = 'wholesaler'
    ) THEN
      RAISE EXCEPTION 'Selected wholesaler business owner does not hold the wholesaler role.';
    END IF;

    -- Derive supplier ownership and snapshot fields server-side (never trust client input)
    NEW.supplier_owner_id := v_supplier_biz.owner_id;
    NEW.supplier_name := v_supplier_biz.business_name;
    NEW.supplier_is_demo_seeded := false;

    -- Derive product snapshot and verify visibility when a product is referenced
    IF NEW.product_id IS NOT NULL THEN
      SELECT * INTO v_prod
      FROM public.products pr
      WHERE pr.id = NEW.product_id
        AND pr.business_profile_id = NEW.supplier_id
        AND pr.owner_id = v_supplier_biz.owner_id;

      IF NOT FOUND THEN
        RAISE EXCEPTION 'Referenced product does not belong to the target wholesaler.';
      END IF;

      v_prod_vis := COALESCE(v_prod.audience_visibility::text, 'public');
      IF v_prod_vis NOT IN ('public', 'business', 'retailers') THEN
        RAISE EXCEPTION 'Referenced product is not accessible for retailer wholesale inquiries.';
      END IF;

      NEW.product_name := v_prod.name;
    ELSE
      NEW.product_name := NULL;
    END IF;

    RETURN NEW;
  END IF;

  -- UPDATE path: lock ALL immutable identity, ownership, linkage, and snapshot fields
  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.retailer_user_id IS DISTINCT FROM OLD.retailer_user_id
     OR NEW.retailer_business_id IS DISTINCT FROM OLD.retailer_business_id
     OR NEW.retailer_business_name IS DISTINCT FROM OLD.retailer_business_name
     OR NEW.retailer_location IS DISTINCT FROM OLD.retailer_location
     OR NEW.retailer_is_demo_seeded IS DISTINCT FROM OLD.retailer_is_demo_seeded
     OR NEW.supplier_id IS DISTINCT FROM OLD.supplier_id
     OR NEW.supplier_owner_id IS DISTINCT FROM OLD.supplier_owner_id
     OR NEW.supplier_is_demo_seeded IS DISTINCT FROM OLD.supplier_is_demo_seeded
     OR NEW.product_id IS DISTINCT FROM OLD.product_id
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Connection request identity, retailer snapshot, and linkage fields are immutable.';
  END IF;

  IF NEW.supplier_name IS DISTINCT FROM OLD.supplier_name
     OR NEW.product_name IS DISTINCT FROM OLD.product_name THEN
    RAISE EXCEPTION 'Supplier and product snapshot fields are immutable.';
  END IF;

  IF v_uid IS DISTINCT FROM OLD.retailer_user_id
     AND v_uid IS DISTINCT FROM OLD.supplier_owner_id THEN
    RAISE EXCEPTION 'You do not have permission to update this connection request.';
  END IF;

  -- Status / supplier response transitions: STRICTLY active wholesaler owner only
  IF NEW.status IS DISTINCT FROM OLD.status
     OR NEW.response_note IS DISTINCT FROM OLD.response_note THEN
    IF v_uid IS DISTINCT FROM OLD.supplier_owner_id
       OR NOT EXISTS (
         SELECT 1
         FROM public.business_profiles bp
         WHERE bp.id = OLD.supplier_id
           AND bp.owner_id = v_uid
           AND bp.role::text = 'wholesaler'
       )
       OR NOT EXISTS (
         SELECT 1
         FROM public.user_roles ur
         WHERE ur.user_id = v_uid
           AND ur.role::text = 'wholesaler'
       ) THEN
      RAISE EXCEPTION 'Only the target active wholesaler owner can accept or decline connection requests.';
    END IF;

    IF OLD.status <> 'pending' OR NEW.status NOT IN ('accepted', 'declined') THEN
      RAISE EXCEPTION 'Only pending connection requests can transition to accepted or declined.';
    END IF;

    IF NEW.message IS DISTINCT FROM OLD.message THEN
      RAISE EXCEPTION 'Suppliers cannot modify retailer inquiry messages when responding.';
    END IF;

    RETURN NEW;
  END IF;

  -- Retailer edit of pending inquiry message only (identity snapshots remain immutable)
  IF NEW.message IS DISTINCT FROM OLD.message THEN
    IF v_uid IS DISTINCT FROM OLD.retailer_user_id
       OR OLD.status <> 'pending'
       OR NOT EXISTS (
         SELECT 1
         FROM public.user_roles ur
         WHERE ur.user_id = v_uid
           AND ur.role::text = 'retailer'
       ) THEN
      RAISE EXCEPTION 'Only the requesting retailer may edit a pending connection inquiry.';
    END IF;

    IF char_length(trim(COALESCE(NEW.message, ''))) < 5 THEN
      RAISE EXCEPTION 'Connection inquiry message must be at least 5 characters.';
    END IF;

    RETURN NEW;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_connection_requests_derive_and_authorize() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_connection_requests_derive_and_authorize ON public.connection_requests;
CREATE TRIGGER trg_connection_requests_derive_and_authorize
  BEFORE INSERT OR UPDATE ON public.connection_requests
  FOR EACH ROW EXECUTE FUNCTION public.guard_connection_requests_derive_and_authorize();

-- ----------------------------------------------------------------------------
-- 2. Conversations, Participants, Messages, Notifications & Preferences Tables
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_type TEXT NOT NULL CHECK (
    conversation_type IN (
      'retailer_wholesaler',
      'retailer_seller',
      'retailer_manufacturer',
      'business_to_business',
      'creator_collaboration'
    )
  ),
  subject TEXT NOT NULL CHECK (char_length(trim(subject)) >= 2 AND char_length(subject) <= 200),
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  initiator_business_id UUID REFERENCES public.business_profiles(id) ON DELETE SET NULL,
  counterparty_business_id UUID REFERENCES public.business_profiles(id) ON DELETE SET NULL,
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  connection_request_id UUID REFERENCES public.connection_requests(id) ON DELETE SET NULL,
  collaboration_request_id UUID REFERENCES public.collaboration_requests(id) ON DELETE SET NULL,
  context_key TEXT UNIQUE,
  last_message_preview TEXT,
  last_message_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.conversation_participants (
  conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  participant_role TEXT NOT NULL CHECK (
    participant_role IN ('retailer', 'wholesaler', 'seller', 'manufacturer', 'customer', 'creator')
  ),
  business_profile_id UUID REFERENCES public.business_profiles(id) ON DELETE SET NULL,
  display_label TEXT NOT NULL,
  location_summary TEXT,
  last_read_at TIMESTAMPTZ,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (conversation_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  sender_name TEXT NOT NULL,
  sender_role TEXT NOT NULL CHECK (
    sender_role IN ('retailer', 'wholesaler', 'seller', 'manufacturer', 'customer', 'creator', 'system')
  ),
  body TEXT NOT NULL CHECK (char_length(trim(body)) >= 1 AND char_length(body) <= 4000),
  message_type TEXT NOT NULL DEFAULT 'text' CHECK (
    message_type IN ('text', 'enquiry', 'system')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  actor_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  category TEXT NOT NULL CHECK (
    category IN ('connection', 'message', 'growth', 'verification', 'collaboration')
  ),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  target_section TEXT NOT NULL DEFAULT 'notifications',
  related_entity_type TEXT,
  related_entity_id UUID,
  event_key TEXT,
  is_read BOOLEAN NOT NULL DEFAULT false,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_notifications_user_event_key
  ON public.notifications(user_id, event_key)
  WHERE event_key IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.notification_preferences (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  connection_updates BOOLEAN NOT NULL DEFAULT true,
  new_messages BOOLEAN NOT NULL DEFAULT true,
  growth_reviews BOOLEAN NOT NULL DEFAULT true,
  collaboration_invites BOOLEAN NOT NULL DEFAULT true,
  weekly_digest_email BOOLEAN NOT NULL DEFAULT false,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Supporting indexes
CREATE INDEX IF NOT EXISTS idx_conversations_last_message_at
  ON public.conversations(last_message_at DESC);
CREATE INDEX IF NOT EXISTS idx_conversations_connection_req
  ON public.conversations(connection_request_id);
CREATE INDEX IF NOT EXISTS idx_conversations_counterparty_biz
  ON public.conversations(counterparty_business_id);
CREATE INDEX IF NOT EXISTS idx_conversation_participants_user
  ON public.conversation_participants(user_id, conversation_id);
CREATE INDEX IF NOT EXISTS idx_messages_conversation_created
  ON public.messages(conversation_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_notifications_user_read_created
  ON public.notifications(user_id, is_read, created_at DESC);

-- ----------------------------------------------------------------------------
-- 3. Recursion-Safe Participant Membership Helper
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_current_user_conversation_participant(p_conversation_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
BEGIN
  IF v_uid IS NULL OR p_conversation_id IS NULL THEN
    RETURN false;
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM public.conversation_participants cp
    WHERE cp.conversation_id = p_conversation_id
      AND cp.user_id = v_uid
  );
END;
$$;

ALTER FUNCTION public.is_current_user_conversation_participant(UUID)
  OWNER TO postgres;

REVOKE ALL ON FUNCTION public.is_current_user_conversation_participant(UUID)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_current_user_conversation_participant(UUID)
  TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 4. Table-Level Write Guards (Integrity & Immutability)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_conversation_participants_write()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  -- Direct anon/authenticated calls are restricted to updating ONLY last_read_at
  IF current_user IN ('anon', 'authenticated') THEN
    IF TG_OP <> 'UPDATE' THEN
      RAISE EXCEPTION 'Conversation participants are managed exclusively by trusted database functions.';
    END IF;

    IF auth.uid() IS NULL OR OLD.user_id IS DISTINCT FROM auth.uid() THEN
      RAISE EXCEPTION 'You can only update your own conversation read state.';
    END IF;

    IF NEW.conversation_id IS DISTINCT FROM OLD.conversation_id
       OR NEW.user_id IS DISTINCT FROM OLD.user_id
       OR NEW.participant_role IS DISTINCT FROM OLD.participant_role
       OR NEW.business_profile_id IS DISTINCT FROM OLD.business_profile_id
       OR NEW.display_label IS DISTINCT FROM OLD.display_label
       OR NEW.location_summary IS DISTINCT FROM OLD.location_summary
       OR NEW.joined_at IS DISTINCT FROM OLD.joined_at THEN
      RAISE EXCEPTION 'Participants may only update last_read_at.';
    END IF;
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_conversation_participants_write() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_conversation_participants_guard ON public.conversation_participants;
CREATE TRIGGER trg_conversation_participants_guard
  BEFORE INSERT OR UPDATE OR DELETE ON public.conversation_participants
  FOR EACH ROW EXECUTE FUNCTION public.guard_conversation_participants_write();

CREATE OR REPLACE FUNCTION public.guard_messages_write()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  IF current_user IN ('anon', 'authenticated') THEN
    RAISE EXCEPTION 'Messages must be sent through send_message(). Direct table writes are prohibited.';
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.message_type <> 'system' AND NOT EXISTS (
      SELECT 1
      FROM public.conversation_participants cp
      WHERE cp.conversation_id = NEW.conversation_id
        AND cp.user_id = NEW.sender_id
    ) THEN
      RAISE EXCEPTION 'Sender must be a participant of the conversation.';
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP IN ('UPDATE', 'DELETE')
     AND current_user NOT IN ('postgres', 'supabase_admin', 'service_role') THEN
    RAISE EXCEPTION 'Messages are immutable.';
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_messages_write() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_messages_write_guard ON public.messages;
CREATE TRIGGER trg_messages_write_guard
  BEFORE INSERT OR UPDATE OR DELETE ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.guard_messages_write();

CREATE OR REPLACE FUNCTION public.guard_notification_read_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF current_user IN ('anon', 'authenticated') THEN
      RAISE EXCEPTION 'Users cannot delete notifications directly.';
    END IF;
    RETURN OLD;
  END IF;

  IF current_user IN ('anon', 'authenticated') THEN
    IF auth.uid() IS NULL OR OLD.user_id IS DISTINCT FROM auth.uid() THEN
      RAISE EXCEPTION 'You can only update your own notifications.';
    END IF;

    IF NEW.id IS DISTINCT FROM OLD.id
       OR NEW.user_id IS DISTINCT FROM OLD.user_id
       OR NEW.actor_user_id IS DISTINCT FROM OLD.actor_user_id
       OR NEW.category IS DISTINCT FROM OLD.category
       OR NEW.title IS DISTINCT FROM OLD.title
       OR NEW.body IS DISTINCT FROM OLD.body
       OR NEW.target_section IS DISTINCT FROM OLD.target_section
       OR NEW.related_entity_type IS DISTINCT FROM OLD.related_entity_type
       OR NEW.related_entity_id IS DISTINCT FROM OLD.related_entity_id
       OR NEW.event_key IS DISTINCT FROM OLD.event_key
       OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
      RAISE EXCEPTION 'Notification contents and ownership are immutable.';
    END IF;
  END IF;

  IF NEW.is_read = true AND OLD.is_read = false THEN
    NEW.read_at := COALESCE(NEW.read_at, now());
  ELSIF NEW.is_read = false THEN
    NEW.read_at := NULL;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_notification_read_update() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_notifications_read_guard ON public.notifications;
CREATE TRIGGER trg_notifications_read_guard
  BEFORE UPDATE OR DELETE ON public.notifications
  FOR EACH ROW EXECUTE FUNCTION public.guard_notification_read_update();

-- ----------------------------------------------------------------------------
-- 5. Row-Level Security & Least-Privilege Grants
-- ----------------------------------------------------------------------------
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS conversations_participant_select ON public.conversations;
DROP POLICY IF EXISTS conversation_participants_select ON public.conversation_participants;
DROP POLICY IF EXISTS conversation_participants_update_self ON public.conversation_participants;
DROP POLICY IF EXISTS messages_participant_select ON public.messages;
DROP POLICY IF EXISTS notifications_owner_select ON public.notifications;
DROP POLICY IF EXISTS notifications_owner_update_read ON public.notifications;
DROP POLICY IF EXISTS notification_prefs_owner_all ON public.notification_preferences;

REVOKE ALL ON TABLE public.conversations FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.conversation_participants FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.messages FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.notifications FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.notification_preferences FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE public.conversations TO authenticated;
GRANT SELECT ON TABLE public.conversation_participants TO authenticated;
GRANT UPDATE (last_read_at) ON TABLE public.conversation_participants TO authenticated;
GRANT SELECT ON TABLE public.messages TO authenticated;
GRANT SELECT ON TABLE public.notifications TO authenticated;
GRANT UPDATE (is_read, read_at) ON TABLE public.notifications TO authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.notification_preferences TO authenticated;

GRANT ALL ON TABLE public.conversations TO service_role;
GRANT ALL ON TABLE public.conversation_participants TO service_role;
GRANT ALL ON TABLE public.messages TO service_role;
GRANT ALL ON TABLE public.notifications TO service_role;
GRANT ALL ON TABLE public.notification_preferences TO service_role;

CREATE POLICY conversations_participant_select ON public.conversations
  FOR SELECT TO authenticated
  USING (public.is_current_user_conversation_participant(id));

CREATE POLICY conversation_participants_select ON public.conversation_participants
  FOR SELECT TO authenticated
  USING (public.is_current_user_conversation_participant(conversation_id));

CREATE POLICY conversation_participants_update_self ON public.conversation_participants
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY messages_participant_select ON public.messages
  FOR SELECT TO authenticated
  USING (public.is_current_user_conversation_participant(conversation_id));

CREATE POLICY notifications_owner_select ON public.notifications
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY notifications_owner_update_read ON public.notifications
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY notification_prefs_owner_all ON public.notification_preferences
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- ----------------------------------------------------------------------------
-- 6. Internal Preference-Aware Notification Generator (Not Client-Callable)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_notification_if_enabled(
  p_user_id UUID,
  p_actor_user_id UUID,
  p_category TEXT,
  p_title TEXT,
  p_body TEXT,
  p_target_section TEXT,
  p_related_entity_type TEXT,
  p_related_entity_id UUID,
  p_event_key TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_prefs public.notification_preferences%ROWTYPE;
  v_enabled BOOLEAN := true;
BEGIN
  IF p_user_id IS NULL OR (p_actor_user_id IS NOT NULL AND p_user_id = p_actor_user_id) THEN
    RETURN;
  END IF;

  SELECT * INTO v_prefs
  FROM public.notification_preferences np
  WHERE np.user_id = p_user_id;

  IF FOUND THEN
    v_enabled := CASE p_category
      WHEN 'connection' THEN v_prefs.connection_updates
      WHEN 'message' THEN v_prefs.new_messages
      WHEN 'growth' THEN v_prefs.growth_reviews
      WHEN 'collaboration' THEN v_prefs.collaboration_invites
      WHEN 'verification' THEN true
      ELSE true
    END;
  END IF;

  IF NOT v_enabled THEN
    RETURN;
  END IF;

  INSERT INTO public.notifications (
    user_id,
    actor_user_id,
    category,
    title,
    body,
    target_section,
    related_entity_type,
    related_entity_id,
    event_key
  ) VALUES (
    p_user_id,
    p_actor_user_id,
    p_category,
    left(trim(p_title), 180),
    left(trim(p_body), 400),
    COALESCE(NULLIF(trim(p_target_section), ''), 'notifications'),
    p_related_entity_type,
    p_related_entity_id,
    NULLIF(trim(COALESCE(p_event_key, '')), '')
  )
  ON CONFLICT (user_id, event_key) WHERE event_key IS NOT NULL DO NOTHING;
END;
$$;

ALTER FUNCTION public.create_notification_if_enabled(UUID, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, UUID, TEXT)
  OWNER TO postgres;

REVOKE ALL ON FUNCTION public.create_notification_if_enabled(UUID, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, UUID, TEXT)
  FROM PUBLIC, anon, authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 7. Internal Trusted Message Insert Helper (Used by send_message & Triggers)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public._insert_conversation_message_internal(
  p_conversation_id UUID,
  p_sender_id UUID,
  p_sender_name TEXT,
  p_sender_role TEXT,
  p_body TEXT,
  p_message_type TEXT,
  p_notify_recipients BOOLEAN
)
RETURNS public.messages
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_msg public.messages%ROWTYPE;
  v_clean_body TEXT;
  v_rec RECORD;
BEGIN
  v_clean_body := trim(COALESCE(p_body, ''));
  IF char_length(v_clean_body) < 1 OR char_length(v_clean_body) > 4000 THEN
    RAISE EXCEPTION 'Message body must be between 1 and 4000 characters.';
  END IF;

  INSERT INTO public.messages (
    conversation_id,
    sender_id,
    sender_name,
    sender_role,
    body,
    message_type
  ) VALUES (
    p_conversation_id,
    p_sender_id,
    COALESCE(NULLIF(trim(p_sender_name), ''), 'Growvia Member'),
    p_sender_role,
    v_clean_body,
    p_message_type
  )
  RETURNING * INTO v_msg;

  UPDATE public.conversations
  SET
    last_message_preview = left(v_clean_body, 140),
    last_message_at = v_msg.created_at,
    updated_at = now()
  WHERE id = p_conversation_id;

  IF p_message_type <> 'system' THEN
    UPDATE public.conversation_participants
    SET last_read_at = v_msg.created_at
    WHERE conversation_id = p_conversation_id
      AND user_id = p_sender_id;
  END IF;

  IF p_notify_recipients THEN
    FOR v_rec IN
      SELECT cp.user_id
      FROM public.conversation_participants cp
      WHERE cp.conversation_id = p_conversation_id
        AND cp.user_id <> p_sender_id
    LOOP
      PERFORM public.create_notification_if_enabled(
        v_rec.user_id,
        p_sender_id,
        'message',
        'New message from ' || COALESCE(NULLIF(trim(p_sender_name), ''), 'Growvia Member'),
        left(v_clean_body, 160),
        'messages',
        'conversation',
        p_conversation_id,
        'msg:' || v_msg.id::text || ':' || v_rec.user_id::text
      );
    END LOOP;
  END IF;

  RETURN v_msg;
END;
$$;

ALTER FUNCTION public._insert_conversation_message_internal(UUID, UUID, TEXT, TEXT, TEXT, TEXT, BOOLEAN)
  OWNER TO postgres;

REVOKE ALL ON FUNCTION public._insert_conversation_message_internal(UUID, UUID, TEXT, TEXT, TEXT, TEXT, BOOLEAN)
  FROM PUBLIC, anon, authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 8. Wholesale Details Unlock RPCs (Matches DemoSupplier['wholesale_details'])
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_accepted_wholesaler_details(p_supplier_business_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_jwt_role TEXT := COALESCE(NULLIF(auth.role(), ''), '');
  v_supplier_owner_id UUID;
  v_prefs public.business_contact_preferences%ROWTYPE;
  v_wh_loc public.business_locations%ROWTYPE;
  v_wh_del public.business_delivery_methods%ROWTYPE;
  v_has_warehouse_location BOOLEAN := false;
  v_has_delivery_method BOOLEAN := false;
  v_warehouse_text TEXT;
  v_delivery_text TEXT;
  v_lead_time_text TEXT;
BEGIN
  IF v_uid IS NULL OR v_jwt_role <> 'authenticated' THEN
    RAISE EXCEPTION 'Authenticated session required to access wholesale buyer details.';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    WHERE ur.user_id = v_uid
      AND ur.role::text = 'retailer'
  ) THEN
    RAISE EXCEPTION 'Retailer role assignment is required to access wholesale buyer details.';
  END IF;

  IF p_supplier_business_id IS NULL THEN
    RETURN NULL;
  END IF;

  -- Verify non-demo accepted connection for authenticated retailer + active wholesaler owner
  SELECT bp.owner_id INTO v_supplier_owner_id
  FROM public.connection_requests cr
  JOIN public.business_profiles bp ON bp.id = cr.supplier_id
  WHERE cr.supplier_id = p_supplier_business_id
    AND cr.retailer_user_id = v_uid
    AND cr.status = 'accepted'
    AND cr.retailer_is_demo_seeded = false
    AND cr.supplier_is_demo_seeded = false
    AND bp.role::text = 'wholesaler'
    AND bp.owner_id = cr.supplier_owner_id
    AND EXISTS (
      SELECT 1
      FROM public.user_roles sur
      WHERE sur.user_id = bp.owner_id
        AND sur.role::text = 'wholesaler'
    )
  ORDER BY cr.updated_at DESC
  LIMIT 1;

  IF NOT FOUND OR v_supplier_owner_id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT * INTO v_prefs
  FROM public.business_contact_preferences bcp
  WHERE bcp.business_profile_id = p_supplier_business_id
    AND bcp.owner_id = v_supplier_owner_id;

  -- Strictly wholesale_only locations (NEVER owner_private)
  SELECT * INTO v_wh_loc
  FROM public.business_locations bl
  WHERE bl.business_profile_id = p_supplier_business_id
    AND bl.owner_id = v_supplier_owner_id
    AND bl.visibility = 'wholesale_only'
  ORDER BY bl.is_primary DESC, bl.created_at ASC
  LIMIT 1;

  v_has_warehouse_location := FOUND;

  IF v_has_warehouse_location THEN
    v_warehouse_text := NULLIF(
      trim(
        concat_ws(
          ' — ',
          NULLIF(trim(v_wh_loc.label), ''),
          NULLIF(
            concat_ws(
              ', ',
              NULLIF(trim(v_wh_loc.address_line1), ''),
              NULLIF(trim(v_wh_loc.city), ''),
              NULLIF(trim(v_wh_loc.state), '')
            ),
            ''
          )
        )
      ),
      ''
    );
  ELSE
    v_warehouse_text := NULL;
  END IF;

  -- Strictly active wholesale_only delivery methods
  SELECT * INTO v_wh_del
  FROM public.business_delivery_methods bd
  WHERE bd.business_profile_id = p_supplier_business_id
    AND bd.owner_id = v_supplier_owner_id
    AND bd.is_active = true
    AND bd.visibility = 'wholesale_only'
  ORDER BY bd.created_at ASC
  LIMIT 1;

  v_has_delivery_method := FOUND;

  IF v_has_delivery_method THEN
    v_delivery_text := NULLIF(trim(v_wh_del.title), '');
    IF v_delivery_text IS NOT NULL AND NULLIF(trim(COALESCE(v_wh_del.coverage_area, '')), '') IS NOT NULL THEN
      v_delivery_text := v_delivery_text || ' (' || trim(v_wh_del.coverage_area) || ')';
    END IF;
    v_lead_time_text := NULLIF(trim(COALESCE(v_wh_del.estimated_timeline, '')), '');
  ELSE
    v_delivery_text := NULL;
    v_lead_time_text := NULL;
  END IF;

  RETURN jsonb_build_object(
    'whatsapp_number', NULLIF(trim(COALESCE(v_prefs.whatsapp_number, '')), ''),
    'inquiry_note', NULLIF(trim(COALESCE(v_prefs.wholesale_inquiry_note, '')), ''),
    'warehouse_location', v_warehouse_text,
    'bulk_delivery_terms', v_delivery_text,
    'lead_time', v_lead_time_text
  );
END;
$$;

ALTER FUNCTION public.get_accepted_wholesaler_details(UUID)
  OWNER TO postgres;

REVOKE ALL ON FUNCTION public.get_accepted_wholesaler_details(UUID)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.get_accepted_wholesaler_details(UUID)
  TO authenticated;

-- Batch helper returning accepted wholesaler details keyed by supplier_id for auth.uid()
CREATE OR REPLACE FUNCTION public.get_my_accepted_wholesaler_details()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_jwt_role TEXT := COALESCE(NULLIF(auth.role(), ''), '');
  v_result JSONB := '{}'::jsonb;
  v_sup RECORD;
  v_details JSONB;
BEGIN
  IF v_uid IS NULL OR v_jwt_role <> 'authenticated' THEN
    RAISE EXCEPTION 'Authenticated session required to access wholesale buyer details.';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    WHERE ur.user_id = v_uid
      AND ur.role::text = 'retailer'
  ) THEN
    RAISE EXCEPTION 'Retailer role assignment is required to access wholesale buyer details.';
  END IF;

  FOR v_sup IN
    SELECT DISTINCT cr.supplier_id
    FROM public.connection_requests cr
    JOIN public.business_profiles bp ON bp.id = cr.supplier_id
    WHERE cr.retailer_user_id = v_uid
      AND cr.status = 'accepted'
      AND cr.retailer_is_demo_seeded = false
      AND cr.supplier_is_demo_seeded = false
      AND bp.role::text = 'wholesaler'
      AND bp.owner_id = cr.supplier_owner_id
      AND EXISTS (
        SELECT 1
        FROM public.user_roles sur
        WHERE sur.user_id = bp.owner_id
          AND sur.role::text = 'wholesaler'
      )
  LOOP
    v_details := public.get_accepted_wholesaler_details(v_sup.supplier_id);
    IF v_details IS NOT NULL THEN
      v_result := v_result || jsonb_build_object(v_sup.supplier_id::text, v_details);
    END IF;
  END LOOP;

  RETURN v_result;
END;
$$;

ALTER FUNCTION public.get_my_accepted_wholesaler_details()
  OWNER TO postgres;

REVOKE ALL ON FUNCTION public.get_my_accepted_wholesaler_details()
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.get_my_accepted_wholesaler_details()
  TO authenticated;

-- ----------------------------------------------------------------------------
-- 9. Atomic Conversation Creation & Authenticated Send Message RPCs
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_or_get_conversation(
  p_conversation_type TEXT,
  p_counterparty_business_id UUID DEFAULT NULL,
  p_initiator_business_id UUID DEFAULT NULL,
  p_product_id UUID DEFAULT NULL,
  p_connection_request_id UUID DEFAULT NULL,
  p_collaboration_request_id UUID DEFAULT NULL,
  p_subject TEXT DEFAULT NULL,
  p_initial_message TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_jwt_role TEXT := COALESCE(NULLIF(auth.role(), ''), '');
  v_profile public.profiles%ROWTYPE;
  v_caller_roles TEXT[];
  v_counterparty_roles TEXT[];
  v_init_biz public.business_profiles%ROWTYPE;
  v_cp_biz public.business_profiles%ROWTYPE;
  v_wholesaler_biz public.business_profiles%ROWTYPE;
  v_retailer_biz public.business_profiles%ROWTYPE;
  v_has_retailer_biz BOOLEAN := false;
  v_prod public.products%ROWTYPE;
  v_prod_vis TEXT;
  v_conn public.connection_requests%ROWTYPE;
  v_collab_req public.collaboration_requests%ROWTYPE;
  v_collab_opp public.collaboration_opportunities%ROWTYPE;

  v_initiator_role TEXT;
  v_initiator_label TEXT;
  v_initiator_loc TEXT;

  v_counterparty_uid UUID;
  v_counterparty_role TEXT;
  v_counterparty_label TEXT;
  v_counterparty_loc TEXT;
  v_effective_cp_biz_id UUID := p_counterparty_business_id;
  v_effective_init_biz_id UUID := p_initiator_business_id;
  v_effective_product_id UUID := NULL;
  v_effective_conn_req_id UUID := NULL;
  v_effective_collab_req_id UUID := NULL;

  v_cp_profile public.profiles%ROWTYPE;
  v_is_cp_published BOOLEAN := false;
  v_context_key TEXT;
  v_subject TEXT;
  v_conv public.conversations%ROWTYPE;
  v_created_new BOOLEAN := false;
BEGIN
  IF v_uid IS NULL OR v_jwt_role <> 'authenticated' THEN
    RAISE EXCEPTION 'Authenticated session required to create conversations.';
  END IF;

  IF p_connection_request_id IS NOT NULL AND p_collaboration_request_id IS NOT NULL THEN
    RAISE EXCEPTION 'Specify either connection_request_id or collaboration_request_id, not both.';
  END IF;

  IF p_conversation_type NOT IN (
    'retailer_wholesaler',
    'retailer_seller',
    'retailer_manufacturer',
    'business_to_business',
    'creator_collaboration'
  ) THEN
    RAISE EXCEPTION 'Unsupported conversation type: %', p_conversation_type;
  END IF;

  SELECT * INTO v_profile
  FROM public.profiles p
  WHERE p.id = v_uid;

  IF NOT FOUND OR v_profile.onboarding_complete IS NOT TRUE THEN
    RAISE EXCEPTION 'Complete Growvia onboarding before starting conversations.';
  END IF;

  SELECT COALESCE(array_agg(ur.role::text), ARRAY[]::TEXT[])
  INTO v_caller_roles
  FROM public.user_roles ur
  WHERE ur.user_id = v_uid;

  IF cardinality(v_caller_roles) = 0 THEN
    RAISE EXCEPTION 'No roles assigned to your Growvia account.';
  END IF;

  -- Verify initiator business ownership (if provided)
  IF v_effective_init_biz_id IS NOT NULL THEN
    SELECT * INTO v_init_biz
    FROM public.business_profiles bp
    WHERE bp.id = v_effective_init_biz_id
      AND bp.owner_id = v_uid;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Initiator business profile must belong to the authenticated user.';
    END IF;

    IF NOT (v_init_biz.role::text = ANY (v_caller_roles)) THEN
      RAISE EXCEPTION 'Initiator business role is not assigned to your account.';
    END IF;

    v_initiator_role := v_init_biz.role::text;
    v_initiator_label := v_init_biz.business_name;
    v_initiator_loc := NULLIF(trim(COALESCE(v_init_biz.location, '')), '');
  ELSE
    v_initiator_role := v_profile.active_role::text;
    IF v_initiator_role IS NULL OR NOT (v_initiator_role = ANY (v_caller_roles)) THEN
      RAISE EXCEPTION 'Active role could not be verified against your assigned roles.';
    END IF;
    v_initiator_label := COALESCE(NULLIF(trim(COALESCE(v_profile.display_name, '')), ''), 'Growvia Member');
    v_initiator_loc := NULL;
  END IF;

  -- Path A: Linked to an existing Retailer–Wholesaler connection request
  IF p_connection_request_id IS NOT NULL THEN
    IF p_conversation_type <> 'retailer_wholesaler' THEN
      RAISE EXCEPTION 'Connection-linked threads must use conversation_type retailer_wholesaler.';
    END IF;

    SELECT * INTO v_conn
    FROM public.connection_requests cr
    WHERE cr.id = p_connection_request_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Referenced connection request does not exist.';
    END IF;

    IF v_conn.retailer_is_demo_seeded OR v_conn.supplier_is_demo_seeded THEN
      RAISE EXCEPTION 'Demo connection requests cannot create database conversations.';
    END IF;

    IF v_uid IS DISTINCT FROM v_conn.retailer_user_id
       AND v_uid IS DISTINCT FROM v_conn.supplier_owner_id THEN
      RAISE EXCEPTION 'You are not a participant of the referenced connection request.';
    END IF;

    IF v_conn.retailer_user_id = v_conn.supplier_owner_id THEN
      RAISE EXCEPTION 'Self-conversations are not permitted on same-account test connections.';
    END IF;

    -- Require optional p_product_id (if supplied) to match v_conn.product_id exactly,
    -- and derive the effective product_id exclusively from v_conn.product_id.
    IF p_product_id IS NOT NULL AND p_product_id IS DISTINCT FROM v_conn.product_id THEN
      RAISE EXCEPTION 'Product does not match the referenced connection request.';
    END IF;

    v_effective_conn_req_id := v_conn.id;
    v_effective_collab_req_id := NULL;
    v_effective_product_id := v_conn.product_id;

    SELECT * INTO v_wholesaler_biz
    FROM public.business_profiles bp
    WHERE bp.id = v_conn.supplier_id
      AND bp.owner_id = v_conn.supplier_owner_id
      AND bp.role::text = 'wholesaler';

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Connection supplier wholesaler business is no longer valid.';
    END IF;

    IF v_effective_product_id IS NOT NULL THEN
      SELECT * INTO v_prod
      FROM public.products pr
      WHERE pr.id = v_effective_product_id
        AND pr.business_profile_id = v_wholesaler_biz.id
        AND pr.owner_id = v_wholesaler_biz.owner_id;

      IF NOT FOUND THEN
        RAISE EXCEPTION 'Linked connection product no longer belongs to the target wholesaler.';
      END IF;

      v_prod_vis := COALESCE(v_prod.audience_visibility::text, 'public');
      IF v_uid = v_conn.retailer_user_id
         AND v_prod_vis NOT IN ('public', 'business', 'retailers')
         AND NOT EXISTS (
           SELECT 1 FROM public.conversations c WHERE c.context_key = 'conn:' || v_conn.id::text
         ) THEN
        RAISE EXCEPTION 'Linked connection product is not accessible for retailer wholesale inquiries.';
      END IF;
    END IF;

    IF v_conn.retailer_business_id IS NOT NULL THEN
      SELECT * INTO v_retailer_biz
      FROM public.business_profiles bp
      WHERE bp.id = v_conn.retailer_business_id
        AND bp.owner_id = v_conn.retailer_user_id
        AND bp.role::text = 'retailer';

      v_has_retailer_biz := FOUND;
    END IF;

    IF v_uid = v_conn.retailer_user_id THEN
      -- Caller is the requesting retailer
      IF NOT ('retailer' = ANY (v_caller_roles)) THEN
        RAISE EXCEPTION 'Retailer role assignment is required to open this connection conversation.';
      END IF;

      SELECT COALESCE(array_agg(ur.role::text), ARRAY[]::TEXT[])
      INTO v_counterparty_roles
      FROM public.user_roles ur
      WHERE ur.user_id = v_conn.supplier_owner_id;

      IF NOT ('wholesaler' = ANY (v_counterparty_roles)) THEN
        RAISE EXCEPTION 'Connection supplier no longer holds the wholesaler role.';
      END IF;

      IF p_counterparty_business_id IS NOT NULL
         AND p_counterparty_business_id IS DISTINCT FROM v_wholesaler_biz.id THEN
        RAISE EXCEPTION 'Counterparty business does not match the connection request supplier.';
      END IF;

      IF v_effective_init_biz_id IS NOT NULL THEN
        IF v_initiator_role <> 'retailer' THEN
          RAISE EXCEPTION 'Initiator business must have the retailer role.';
        END IF;
        IF v_conn.retailer_business_id IS NOT NULL
           AND v_effective_init_biz_id IS DISTINCT FROM v_conn.retailer_business_id THEN
          RAISE EXCEPTION 'Initiator business does not match the connection request retailer business.';
        END IF;
      ELSE
        v_effective_init_biz_id := v_conn.retailer_business_id;
      END IF;

      v_initiator_role := 'retailer';
      IF v_has_retailer_biz THEN
        v_initiator_label := v_retailer_biz.business_name;
        v_initiator_loc := NULLIF(trim(COALESCE(v_retailer_biz.location, '')), '');
      ELSE
        v_initiator_label := COALESCE(NULLIF(trim(v_conn.retailer_business_name), ''), v_initiator_label);
        v_initiator_loc := COALESCE(NULLIF(trim(COALESCE(v_conn.retailer_location, '')), ''), v_initiator_loc);
      END IF;

      v_counterparty_uid := v_conn.supplier_owner_id;
      v_counterparty_role := 'wholesaler';
      v_effective_cp_biz_id := v_wholesaler_biz.id;
      v_counterparty_label := v_wholesaler_biz.business_name;
      v_counterparty_loc := COALESCE(
        (
          SELECT NULLIF(trim(COALESCE(bcp.public_location_summary, '')), '')
          FROM public.business_contact_preferences bcp
          WHERE bcp.business_profile_id = v_wholesaler_biz.id
        ),
        (
          SELECT NULLIF(concat_ws(', ', NULLIF(trim(bl.city), ''), NULLIF(trim(bl.state), '')), '')
          FROM public.business_locations bl
          WHERE bl.business_profile_id = v_wholesaler_biz.id
            AND bl.visibility = 'public'
          ORDER BY bl.is_primary DESC, bl.created_at ASC
          LIMIT 1
        )
      );
    ELSE
      -- Caller is the wholesaler opening chat with the requesting retailer
      IF NOT ('wholesaler' = ANY (v_caller_roles)) THEN
        RAISE EXCEPTION 'Wholesaler role assignment is required to open this connection conversation.';
      END IF;

      SELECT COALESCE(array_agg(ur.role::text), ARRAY[]::TEXT[])
      INTO v_counterparty_roles
      FROM public.user_roles ur
      WHERE ur.user_id = v_conn.retailer_user_id;

      IF NOT ('retailer' = ANY (v_counterparty_roles)) THEN
        RAISE EXCEPTION 'Connection requester no longer holds the retailer role.';
      END IF;

      IF v_effective_init_biz_id IS NOT NULL
         AND v_effective_init_biz_id IS DISTINCT FROM v_wholesaler_biz.id THEN
        RAISE EXCEPTION 'Initiator business does not match the connection request wholesaler business.';
      END IF;

      IF p_counterparty_business_id IS NOT NULL
         AND (
           v_conn.retailer_business_id IS NULL
           OR p_counterparty_business_id IS DISTINCT FROM v_conn.retailer_business_id
         ) THEN
        RAISE EXCEPTION 'Counterparty business does not match the connection request retailer business.';
      END IF;

      v_initiator_role := 'wholesaler';
      v_effective_init_biz_id := v_wholesaler_biz.id;
      v_initiator_label := v_wholesaler_biz.business_name;
      v_initiator_loc := COALESCE(
        (
          SELECT NULLIF(trim(COALESCE(bcp.public_location_summary, '')), '')
          FROM public.business_contact_preferences bcp
          WHERE bcp.business_profile_id = v_wholesaler_biz.id
        ),
        (
          SELECT NULLIF(concat_ws(', ', NULLIF(trim(bl.city), ''), NULLIF(trim(bl.state), '')), '')
          FROM public.business_locations bl
          WHERE bl.business_profile_id = v_wholesaler_biz.id
            AND bl.visibility = 'public'
          ORDER BY bl.is_primary DESC, bl.created_at ASC
          LIMIT 1
        )
      );

      v_counterparty_uid := v_conn.retailer_user_id;
      v_counterparty_role := 'retailer';
      v_effective_cp_biz_id := v_conn.retailer_business_id;
      IF v_has_retailer_biz THEN
        v_counterparty_label := v_retailer_biz.business_name;
        v_counterparty_loc := COALESCE(
          NULLIF(trim(COALESCE(v_conn.retailer_location, '')), ''),
          NULLIF(trim(COALESCE(v_retailer_biz.location, '')), '')
        );
      ELSE
        v_counterparty_label := COALESCE(NULLIF(trim(v_conn.retailer_business_name), ''), 'Retailer Buyer');
        v_counterparty_loc := NULLIF(trim(COALESCE(v_conn.retailer_location, '')), '');
      END IF;
    END IF;

    v_context_key := 'conn:' || v_conn.id::text;

  -- Path B: Linked to a Creator Collaboration Request
  ELSIF p_collaboration_request_id IS NOT NULL THEN
    IF p_conversation_type <> 'creator_collaboration' THEN
      RAISE EXCEPTION 'Collaboration-linked threads must use conversation_type creator_collaboration.';
    END IF;

    IF p_product_id IS NOT NULL THEN
      RAISE EXCEPTION 'Collaboration conversations cannot attach a product.';
    END IF;

    v_effective_conn_req_id := NULL;
    v_effective_collab_req_id := p_collaboration_request_id;
    v_effective_product_id := NULL;

    SELECT * INTO v_collab_req
    FROM public.collaboration_requests cr
    WHERE cr.id = p_collaboration_request_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Referenced collaboration request does not exist.';
    END IF;

    SELECT * INTO v_collab_opp
    FROM public.collaboration_opportunities co
    WHERE co.id = v_collab_req.opportunity_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Referenced collaboration opportunity does not exist.';
    END IF;

    IF v_uid IS DISTINCT FROM v_collab_req.creator_user_id
       AND v_uid IS DISTINCT FROM v_collab_opp.owner_id THEN
      RAISE EXCEPTION 'You are not a participant of the referenced collaboration request.';
    END IF;

    IF v_collab_req.creator_user_id = v_collab_opp.owner_id THEN
      RAISE EXCEPTION 'Self-conversations are not permitted.';
    END IF;

    IF v_collab_opp.brand_role::text NOT IN ('retailer', 'wholesaler', 'seller', 'manufacturer', 'customer', 'creator') THEN
      RAISE EXCEPTION 'Collaboration opportunity has an invalid brand_role.';
    END IF;

    -- Verify BOTH counterparties hold their respective collaboration roles in user_roles
    IF NOT EXISTS (
      SELECT 1
      FROM public.user_roles ur
      WHERE ur.user_id = v_collab_opp.owner_id
        AND ur.role::text = v_collab_opp.brand_role::text
    ) THEN
      RAISE EXCEPTION 'Collaboration opportunity owner no longer holds the % role.', v_collab_opp.brand_role::text;
    END IF;

    IF NOT EXISTS (
      SELECT 1
      FROM public.user_roles ur
      WHERE ur.user_id = v_collab_req.creator_user_id
        AND ur.role::text = 'creator'
    ) THEN
      RAISE EXCEPTION 'Collaboration requester does not hold the creator role.';
    END IF;

    IF v_uid = v_collab_req.creator_user_id THEN
      IF v_effective_init_biz_id IS NOT NULL AND v_initiator_role <> 'creator' THEN
        RAISE EXCEPTION 'Initiator business role must match the creator role.';
      END IF;

      IF p_counterparty_business_id IS NOT NULL THEN
        SELECT * INTO v_cp_biz
        FROM public.business_profiles bp
        WHERE bp.id = p_counterparty_business_id
          AND bp.owner_id = v_collab_opp.owner_id
          AND bp.role::text = v_collab_opp.brand_role::text;
        IF NOT FOUND THEN
          RAISE EXCEPTION 'Counterparty business does not belong to the opportunity owner with the required role.';
        END IF;
        v_effective_cp_biz_id := v_cp_biz.id;
      ELSE
        v_effective_cp_biz_id := NULL;
      END IF;

      v_initiator_role := 'creator';
      v_initiator_label := COALESCE(NULLIF(trim(v_collab_req.creator_name), ''), v_initiator_label);
      v_counterparty_uid := v_collab_opp.owner_id;
      v_counterparty_role := v_collab_opp.brand_role::text;
      v_counterparty_label := v_collab_opp.brand_name;
      v_counterparty_loc := NULLIF(trim(COALESCE(v_collab_opp.location, '')), '');
    ELSE
      IF v_effective_init_biz_id IS NOT NULL AND v_initiator_role <> v_collab_opp.brand_role::text THEN
        RAISE EXCEPTION 'Initiator business role must match the opportunity brand_role.';
      END IF;

      IF p_counterparty_business_id IS NOT NULL THEN
        SELECT * INTO v_cp_biz
        FROM public.business_profiles bp
        WHERE bp.id = p_counterparty_business_id
          AND bp.owner_id = v_collab_req.creator_user_id
          AND bp.role::text = 'creator';
        IF NOT FOUND THEN
          RAISE EXCEPTION 'Counterparty business does not belong to the collaboration creator.';
        END IF;
        v_effective_cp_biz_id := v_cp_biz.id;
      ELSE
        v_effective_cp_biz_id := NULL;
      END IF;

      v_initiator_role := v_collab_opp.brand_role::text;
      v_initiator_label := v_collab_opp.brand_name;
      v_initiator_loc := NULLIF(trim(COALESCE(v_collab_opp.location, '')), '');
      v_counterparty_uid := v_collab_req.creator_user_id;
      v_counterparty_role := 'creator';
      v_counterparty_label := v_collab_req.creator_name;
      v_counterparty_loc := NULL;
    END IF;

    v_context_key := 'collab:' || v_collab_req.id::text;

  -- Path C: Business / Product Discovery Enquiry (Wholesaler, Seller, Manufacturer, B2B)
  ELSE
    IF p_conversation_type = 'creator_collaboration' THEN
      RAISE EXCEPTION 'Creator collaboration conversations require a valid collaboration_request_id.';
    END IF;

    v_effective_conn_req_id := NULL;
    v_effective_collab_req_id := NULL;
    v_effective_product_id := p_product_id;

    IF v_effective_product_id IS NOT NULL THEN
      SELECT * INTO v_prod
      FROM public.products pr
      WHERE pr.id = v_effective_product_id;

      IF NOT FOUND THEN
        RAISE EXCEPTION 'Referenced product does not exist.';
      END IF;

      IF v_effective_cp_biz_id IS NOT NULL
         AND v_prod.business_profile_id IS DISTINCT FROM v_effective_cp_biz_id THEN
        RAISE EXCEPTION 'Referenced product does not belong to the target counterparty business.';
      END IF;

      v_effective_cp_biz_id := v_prod.business_profile_id;
    END IF;

    IF v_effective_cp_biz_id IS NULL THEN
      RAISE EXCEPTION 'A target business profile is required to start this conversation.';
    END IF;

    SELECT * INTO v_cp_biz
    FROM public.business_profiles bp
    WHERE bp.id = v_effective_cp_biz_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Target business profile does not exist.';
    END IF;

    IF v_effective_product_id IS NOT NULL AND v_prod.owner_id IS DISTINCT FROM v_cp_biz.owner_id THEN
      RAISE EXCEPTION 'Product ownership does not match target business ownership.';
    END IF;

    IF v_cp_biz.role::text NOT IN ('retailer', 'wholesaler', 'seller', 'manufacturer', 'customer', 'creator') THEN
      RAISE EXCEPTION 'Target business profile has an invalid role.';
    END IF;

    IF v_effective_product_id IS NULL THEN
      SELECT COALESCE(bcp.is_public_published, false) INTO v_is_cp_published
      FROM public.business_contact_preferences bcp
      WHERE bcp.business_profile_id = v_cp_biz.id;

      IF NOT COALESCE(v_is_cp_published, false) AND v_cp_biz.store_front_enabled IS NOT TRUE THEN
        RAISE EXCEPTION 'Target business profile is not accepting public enquiries.';
      END IF;
    END IF;

    v_counterparty_uid := v_cp_biz.owner_id;
    IF v_counterparty_uid = v_uid THEN
      RAISE EXCEPTION 'You cannot start a conversation with your own business.';
    END IF;

    -- Verify target business owner still holds the target business's role in user_roles
    SELECT COALESCE(array_agg(ur.role::text), ARRAY[]::TEXT[])
    INTO v_counterparty_roles
    FROM public.user_roles ur
    WHERE ur.user_id = v_counterparty_uid;

    IF NOT (v_cp_biz.role::text = ANY (v_counterparty_roles)) THEN
      RAISE EXCEPTION 'Target business owner no longer holds the % role.', v_cp_biz.role::text;
    END IF;

    -- Verify conversation_type matches actual database business roles
    IF p_conversation_type = 'retailer_wholesaler' THEN
      IF v_cp_biz.role::text <> 'wholesaler' THEN
        RAISE EXCEPTION 'Target business must have the wholesaler role for retailer_wholesaler conversations.';
      END IF;
      IF NOT ('retailer' = ANY (v_caller_roles)) THEN
        RAISE EXCEPTION 'Retailer role assignment is required to inquire with a wholesaler.';
      END IF;
      IF v_effective_init_biz_id IS NOT NULL AND v_initiator_role <> 'retailer' THEN
        RAISE EXCEPTION 'Initiator business must have the retailer role.';
      END IF;
      v_initiator_role := 'retailer';
    ELSIF p_conversation_type = 'retailer_seller' THEN
      IF v_cp_biz.role::text <> 'seller' THEN
        RAISE EXCEPTION 'Target business must have the seller role for retailer_seller conversations.';
      END IF;
      IF NOT (v_initiator_role IN ('retailer', 'customer', 'wholesaler', 'creator')) THEN
        RAISE EXCEPTION 'Active role is not permitted to open a seller enquiry.';
      END IF;
    ELSIF p_conversation_type = 'retailer_manufacturer' THEN
      IF v_cp_biz.role::text <> 'manufacturer' THEN
        RAISE EXCEPTION 'Target business must have the manufacturer role for retailer_manufacturer conversations.';
      END IF;
      IF NOT (v_initiator_role IN ('retailer', 'seller', 'wholesaler', 'customer')) THEN
        RAISE EXCEPTION 'Active role is not permitted to open a manufacturer OEM enquiry.';
      END IF;
    ELSIF p_conversation_type = 'business_to_business' THEN
      IF v_effective_init_biz_id IS NULL THEN
        RAISE EXCEPTION 'Initiator business profile is required for business_to_business conversations.';
      END IF;
      IF NOT (v_initiator_role IN ('retailer', 'wholesaler', 'seller', 'manufacturer'))
         OR NOT (v_cp_biz.role::text IN ('retailer', 'wholesaler', 'seller', 'manufacturer')) THEN
        RAISE EXCEPTION 'Both businesses must hold commercial B2B roles.';
      END IF;
    END IF;

    -- Enforce product audience visibility inside SECURITY DEFINER (mirrors products RLS rules)
    IF v_effective_product_id IS NOT NULL THEN
      v_prod_vis := COALESCE(v_prod.audience_visibility::text, 'public');

      IF v_prod_vis = 'private' THEN
        RAISE EXCEPTION 'Cannot start an enquiry on a private product.';
      ELSIF v_prod_vis = 'public' THEN
        NULL;
      ELSIF v_prod_vis = 'business' THEN
        IF NOT (
          v_initiator_role IN ('retailer', 'wholesaler', 'seller', 'manufacturer')
          AND v_initiator_role = ANY (v_caller_roles)
        ) THEN
          RAISE EXCEPTION 'This product is visible only to Growvia business roles.';
        END IF;
      ELSIF v_prod_vis = 'retailers' THEN
        IF NOT (
          v_initiator_role IN ('retailer', 'wholesaler')
          AND v_initiator_role = ANY (v_caller_roles)
        ) THEN
          RAISE EXCEPTION 'This product is visible only to retailer and wholesale trade accounts.';
        END IF;
      ELSIF v_prod_vis = 'customers' THEN
        IF NOT (
          v_initiator_role IN ('customer', 'retailer', 'creator')
          AND v_initiator_role = ANY (v_caller_roles)
        ) THEN
          RAISE EXCEPTION 'This product is visible only to customer, retailer, and creator audiences.';
        END IF;
      ELSE
        RAISE EXCEPTION 'Product audience visibility (%) is not accessible.', v_prod_vis;
      END IF;
    END IF;

    v_counterparty_role := v_cp_biz.role::text;
    v_counterparty_label := v_cp_biz.business_name;
    v_counterparty_loc := COALESCE(
      (
        SELECT NULLIF(trim(COALESCE(bcp.public_location_summary, '')), '')
        FROM public.business_contact_preferences bcp
        WHERE bcp.business_profile_id = v_cp_biz.id
      ),
      (
        SELECT NULLIF(concat_ws(', ', NULLIF(trim(bl.city), ''), NULLIF(trim(bl.state), '')), '')
        FROM public.business_locations bl
        WHERE bl.business_profile_id = v_cp_biz.id
          AND bl.visibility = 'public'
        ORDER BY bl.is_primary DESC, bl.created_at ASC
        LIMIT 1
      )
    );

    v_context_key :=
      p_conversation_type || ':' ||
      LEAST(v_uid, v_counterparty_uid)::text || ':' ||
      GREATEST(v_uid, v_counterparty_uid)::text || ':' ||
      v_effective_cp_biz_id::text || ':' ||
      COALESCE(v_effective_product_id::text, 'general');
  END IF;

  -- Verify counterparty profile still exists
  SELECT * INTO v_cp_profile
  FROM public.profiles p
  WHERE p.id = v_counterparty_uid;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Target counterparty account could not be found.';
  END IF;

  v_subject := COALESCE(
    NULLIF(trim(COALESCE(p_subject, '')), ''),
    CASE
      WHEN v_effective_conn_req_id IS NOT NULL AND v_effective_product_id IS NOT NULL
        THEN 'Wholesale Inquiry: ' || COALESCE(NULLIF(trim(COALESCE(v_prod.name, '')), ''), NULLIF(trim(COALESCE(v_conn.product_name, '')), ''), 'Product')
      WHEN v_effective_conn_req_id IS NOT NULL
        THEN 'Wholesale Connection: ' || v_wholesaler_biz.business_name
      WHEN v_effective_product_id IS NOT NULL
        THEN 'Inquiry: ' || COALESCE(NULLIF(trim(COALESCE(v_prod.name, '')), ''), 'Product')
      ELSE 'Inquiry with ' || v_counterparty_label
    END
  );
  v_subject := left(v_subject, 200);
  IF char_length(v_subject) < 2 THEN
    v_subject := 'Growvia Business Inquiry';
  END IF;

  -- Look up existing conversation by context_key & verify BOTH users are participants
  SELECT * INTO v_conv
  FROM public.conversations c
  WHERE c.context_key = v_context_key;

  IF FOUND THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.conversation_participants cp1
      WHERE cp1.conversation_id = v_conv.id AND cp1.user_id = v_uid
    ) OR NOT EXISTS (
      SELECT 1 FROM public.conversation_participants cp2
      WHERE cp2.conversation_id = v_conv.id AND cp2.user_id = v_counterparty_uid
    ) THEN
      RAISE EXCEPTION 'Conversation participant verification failed.';
    END IF;
    v_created_new := false;
  ELSE
    INSERT INTO public.conversations (
      conversation_type,
      subject,
      created_by,
      initiator_business_id,
      counterparty_business_id,
      product_id,
      connection_request_id,
      collaboration_request_id,
      context_key
    ) VALUES (
      p_conversation_type,
      v_subject,
      v_uid,
      v_effective_init_biz_id,
      v_effective_cp_biz_id,
      v_effective_product_id,
      v_effective_conn_req_id,
      v_effective_collab_req_id,
      v_context_key
    )
    ON CONFLICT (context_key) DO NOTHING
    RETURNING * INTO v_conv;

    IF v_conv.id IS NOT NULL THEN
      INSERT INTO public.conversation_participants (
        conversation_id,
        user_id,
        participant_role,
        business_profile_id,
        display_label,
        location_summary,
        last_read_at
      ) VALUES
        (
          v_conv.id,
          v_uid,
          v_initiator_role,
          v_effective_init_biz_id,
          v_initiator_label,
          v_initiator_loc,
          now()
        ),
        (
          v_conv.id,
          v_counterparty_uid,
          v_counterparty_role,
          v_effective_cp_biz_id,
          v_counterparty_label,
          v_counterparty_loc,
          NULL
        )
      ON CONFLICT (conversation_id, user_id) DO NOTHING;

      v_created_new := true;
    ELSE
      -- Concurrent call created the same context_key first; fetch and verify membership
      SELECT * INTO v_conv
      FROM public.conversations c
      WHERE c.context_key = v_context_key;

      IF NOT FOUND
         OR NOT EXISTS (
           SELECT 1 FROM public.conversation_participants cp1
           WHERE cp1.conversation_id = v_conv.id AND cp1.user_id = v_uid
         )
         OR NOT EXISTS (
           SELECT 1 FROM public.conversation_participants cp2
           WHERE cp2.conversation_id = v_conv.id AND cp2.user_id = v_counterparty_uid
         ) THEN
        RAISE EXCEPTION 'Conversation participant verification failed.';
      END IF;

      v_created_new := false;
    END IF;
  END IF;

  -- Insert initial enquiry message ONLY when a brand-new conversation was created
  -- AND no messages exist yet (prevents duplicates on repeated calls or trigger-seeded threads)
  IF v_created_new
     AND NULLIF(trim(COALESCE(p_initial_message, '')), '') IS NOT NULL
     AND NOT EXISTS (
       SELECT 1 FROM public.messages m WHERE m.conversation_id = v_conv.id
     ) THEN
    PERFORM public._insert_conversation_message_internal(
      v_conv.id,
      v_uid,
      v_initiator_label,
      v_initiator_role,
      p_initial_message,
      CASE WHEN v_effective_product_id IS NOT NULL THEN 'enquiry' ELSE 'text' END,
      true
    );
  END IF;

  RETURN jsonb_build_object(
    'conversation_id', v_conv.id,
    'created_new', v_created_new
  );
END;
$$;

ALTER FUNCTION public.create_or_get_conversation(TEXT, UUID, UUID, UUID, UUID, UUID, TEXT, TEXT)
  OWNER TO postgres;

REVOKE ALL ON FUNCTION public.create_or_get_conversation(TEXT, UUID, UUID, UUID, UUID, UUID, TEXT, TEXT)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_or_get_conversation(TEXT, UUID, UUID, UUID, UUID, UUID, TEXT, TEXT)
  TO authenticated;

CREATE OR REPLACE FUNCTION public.send_message(
  p_conversation_id UUID,
  p_body TEXT,
  p_message_type TEXT DEFAULT 'text'
)
RETURNS public.messages
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_jwt_role TEXT := COALESCE(NULLIF(auth.role(), ''), '');
  v_participant public.conversation_participants%ROWTYPE;
  v_profile public.profiles%ROWTYPE;
  v_biz public.business_profiles%ROWTYPE;
  v_trusted_name TEXT;
  v_trusted_role TEXT;
BEGIN
  IF v_uid IS NULL OR v_jwt_role <> 'authenticated' THEN
    RAISE EXCEPTION 'Authenticated session required to send messages.';
  END IF;

  IF p_conversation_id IS NULL THEN
    RAISE EXCEPTION 'conversation_id is required.';
  END IF;

  IF p_message_type NOT IN ('text', 'enquiry') THEN
    RAISE EXCEPTION 'Authenticated users may only send text or enquiry messages.';
  END IF;

  SELECT * INTO v_participant
  FROM public.conversation_participants cp
  WHERE cp.conversation_id = p_conversation_id
    AND cp.user_id = v_uid;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'You are not a participant of this conversation.';
  END IF;

  SELECT * INTO v_profile
  FROM public.profiles p
  WHERE p.id = v_uid;

  -- Derive sender_name & sender_role strictly from trusted database records
  v_trusted_role := v_participant.participant_role;
  IF v_participant.business_profile_id IS NOT NULL THEN
    SELECT * INTO v_biz
    FROM public.business_profiles bp
    WHERE bp.id = v_participant.business_profile_id
      AND bp.owner_id = v_uid;
    IF FOUND THEN
      v_trusted_name := v_biz.business_name;
    END IF;
  END IF;

  IF v_trusted_name IS NULL THEN
    v_trusted_name := COALESCE(
      NULLIF(trim(v_participant.display_label), ''),
      NULLIF(trim(COALESCE(v_profile.display_name, '')), ''),
      'Growvia Member'
    );
  END IF;

  RETURN public._insert_conversation_message_internal(
    p_conversation_id,
    v_uid,
    v_trusted_name,
    v_trusted_role,
    p_body,
    p_message_type,
    true
  );
END;
$$;

ALTER FUNCTION public.send_message(UUID, TEXT, TEXT)
  OWNER TO postgres;

REVOKE ALL ON FUNCTION public.send_message(UUID, TEXT, TEXT)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.send_message(UUID, TEXT, TEXT)
  TO authenticated;

-- Read-state helpers for conversations & notifications
CREATE OR REPLACE FUNCTION public.mark_conversation_read(p_conversation_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_jwt_role TEXT := COALESCE(NULLIF(auth.role(), ''), '');
  v_now TIMESTAMPTZ := now();
BEGIN
  IF v_uid IS NULL OR v_jwt_role <> 'authenticated' THEN
    RAISE EXCEPTION 'Authenticated session required.';
  END IF;

  UPDATE public.conversation_participants
  SET last_read_at = v_now
  WHERE conversation_id = p_conversation_id
    AND user_id = v_uid;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'You are not a participant of this conversation.';
  END IF;

  UPDATE public.notifications
  SET is_read = true,
      read_at = COALESCE(read_at, v_now)
  WHERE user_id = v_uid
    AND is_read = false
    AND category = 'message'
    AND related_entity_type = 'conversation'
    AND related_entity_id = p_conversation_id;
END;
$$;

ALTER FUNCTION public.mark_conversation_read(UUID)
  OWNER TO postgres;

REVOKE ALL ON FUNCTION public.mark_conversation_read(UUID)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_conversation_read(UUID)
  TO authenticated;

CREATE OR REPLACE FUNCTION public.mark_all_notifications_read()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_jwt_role TEXT := COALESCE(NULLIF(auth.role(), ''), '');
  v_count INTEGER := 0;
BEGIN
  IF v_uid IS NULL OR v_jwt_role <> 'authenticated' THEN
    RAISE EXCEPTION 'Authenticated session required.';
  END IF;

  UPDATE public.notifications
  SET is_read = true,
      read_at = COALESCE(read_at, now())
  WHERE user_id = v_uid
    AND is_read = false;

  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.mark_all_notifications_read()
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_all_notifications_read()
  TO authenticated;

-- ----------------------------------------------------------------------------
-- 10. Connection Request Lifecycle Triggers (Notifications & Linked Thread)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_connection_request_insert_side_effects()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_conv_id UUID;
  v_context_key TEXT;
  v_subject TEXT;
BEGIN
  IF NEW.retailer_is_demo_seeded OR NEW.supplier_is_demo_seeded THEN
    RETURN NEW;
  END IF;

  -- 1. Notify wholesaler owner (deduplicated & preference-checked)
  PERFORM public.create_notification_if_enabled(
    NEW.supplier_owner_id,
    NEW.retailer_user_id,
    'connection',
    'New wholesale connection request from ' || NEW.retailer_business_name,
    CASE
      WHEN NEW.product_name IS NOT NULL
        THEN 'Product: ' || NEW.product_name || ' — ' || left(NEW.message, 180)
      ELSE left(NEW.message, 220)
    END,
    'connections',
    'connection_request',
    NEW.id,
    'conn_req_created:' || NEW.id::text
  );

  -- 2. Create linked retailer_wholesaler conversation when distinct accounts interact
  IF NEW.retailer_user_id <> NEW.supplier_owner_id THEN
    v_context_key := 'conn:' || NEW.id::text;
    v_subject := CASE
      WHEN NEW.product_name IS NOT NULL THEN 'Wholesale Inquiry: ' || left(NEW.product_name, 140)
      ELSE 'Wholesale Connection: ' || left(NEW.supplier_name, 140)
    END;

    INSERT INTO public.conversations (
      conversation_type,
      subject,
      created_by,
      initiator_business_id,
      counterparty_business_id,
      product_id,
      connection_request_id,
      context_key
    ) VALUES (
      'retailer_wholesaler',
      v_subject,
      NEW.retailer_user_id,
      NEW.retailer_business_id,
      NEW.supplier_id,
      NEW.product_id,
      NEW.id,
      v_context_key
    )
    ON CONFLICT (context_key) DO NOTHING
    RETURNING id INTO v_conv_id;

    IF v_conv_id IS NULL THEN
      SELECT c.id INTO v_conv_id
      FROM public.conversations c
      WHERE c.context_key = v_context_key;
    END IF;

    INSERT INTO public.conversation_participants (
      conversation_id,
      user_id,
      participant_role,
      business_profile_id,
      display_label,
      location_summary,
      last_read_at
    ) VALUES
      (
        v_conv_id,
        NEW.retailer_user_id,
        'retailer',
        NEW.retailer_business_id,
        NEW.retailer_business_name,
        NEW.retailer_location,
        now()
      ),
      (
        v_conv_id,
        NEW.supplier_owner_id,
        'wholesaler',
        NEW.supplier_id,
        NEW.supplier_name,
        NULL,
        NULL
      )
    ON CONFLICT (conversation_id, user_id) DO NOTHING;

    -- Seed initial enquiry message without emitting a duplicate 'message' notification
    IF NOT EXISTS (
      SELECT 1 FROM public.messages m WHERE m.conversation_id = v_conv_id
    ) THEN
      PERFORM public._insert_conversation_message_internal(
        v_conv_id,
        NEW.retailer_user_id,
        NEW.retailer_business_name,
        'retailer',
        NEW.message,
        'enquiry',
        false
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

ALTER FUNCTION public.handle_connection_request_insert_side_effects()
  OWNER TO postgres;

REVOKE ALL ON FUNCTION public.handle_connection_request_insert_side_effects()
  FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_connection_requests_notify_insert ON public.connection_requests;
CREATE TRIGGER trg_connection_requests_notify_insert
  AFTER INSERT ON public.connection_requests
  FOR EACH ROW EXECUTE FUNCTION public.handle_connection_request_insert_side_effects();

CREATE OR REPLACE FUNCTION public.handle_connection_request_status_side_effects()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_conv_id UUID;
  v_title TEXT;
  v_body TEXT;
BEGIN
  IF NEW.retailer_is_demo_seeded OR NEW.supplier_is_demo_seeded THEN
    RETURN NEW;
  END IF;

  IF OLD.status = 'pending' AND NEW.status IN ('accepted', 'declined') THEN
    v_title := CASE
      WHEN NEW.status = 'accepted'
        THEN NEW.supplier_name || ' accepted your wholesale connection request'
      ELSE NEW.supplier_name || ' declined your wholesale connection request'
    END;

    v_body := CASE
      WHEN NEW.status = 'accepted'
        THEN COALESCE(NULLIF(trim(COALESCE(NEW.response_note, '')), ''), 'Wholesale buyer terms, warehouse address, and WhatsApp trade contact are now unlocked.')
      ELSE COALESCE(NULLIF(trim(COALESCE(NEW.response_note, '')), ''), 'The supplier declined this request.')
    END;

    PERFORM public.create_notification_if_enabled(
      NEW.retailer_user_id,
      NEW.supplier_owner_id,
      'connection',
      v_title,
      v_body,
      'connections',
      'connection_request',
      NEW.id,
      'conn_req_status:' || NEW.id::text || ':' || NEW.status
    );

    SELECT c.id INTO v_conv_id
    FROM public.conversations c
    WHERE c.connection_request_id = NEW.id
    LIMIT 1;

    IF v_conv_id IS NOT NULL THEN
      PERFORM public._insert_conversation_message_internal(
        v_conv_id,
        NEW.supplier_owner_id,
        NEW.supplier_name,
        'system',
        CASE
          WHEN NEW.status = 'accepted'
            THEN 'Connection accepted. Wholesale buyer details are now unlocked.' ||
                 CASE WHEN NULLIF(trim(COALESCE(NEW.response_note, '')), '') IS NOT NULL
                      THEN ' Note: ' || trim(NEW.response_note)
                      ELSE ''
                 END
          ELSE 'Connection request declined.' ||
               CASE WHEN NULLIF(trim(COALESCE(NEW.response_note, '')), '') IS NOT NULL
                    THEN ' Note: ' || trim(NEW.response_note)
                    ELSE ''
               END
        END,
        'system',
        false
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

ALTER FUNCTION public.handle_connection_request_status_side_effects()
  OWNER TO postgres;

REVOKE ALL ON FUNCTION public.handle_connection_request_status_side_effects()
  FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_connection_requests_notify_status ON public.connection_requests;
CREATE TRIGGER trg_connection_requests_notify_status
  AFTER UPDATE OF status ON public.connection_requests
  FOR EACH ROW EXECUTE FUNCTION public.handle_connection_request_status_side_effects();

-- ----------------------------------------------------------------------------
-- 11. Safe Idempotent Realtime Publication Registration
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.connection_requests;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
  END IF;
END;
$$;

COMMIT;
