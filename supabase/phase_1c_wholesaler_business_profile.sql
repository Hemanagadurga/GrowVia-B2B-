-- ============================================================================
-- Growvia Phase 1C: Wholesaler Business Profile System (Hardened Migration)
-- ============================================================================
-- IMPORTANT:
-- - Review before running in the Supabase SQL Editor as postgres (or an
--   equivalent superuser/owner role able to assign OWNER TO postgres).
-- - Strictly additive: preserves ALL existing Phase 1A through Phase 1B.5
--   tables, columns, RLS policies, functions, triggers, and permissions on
--   public.profiles, public.user_roles, and public.business_profiles.
-- - Safe to re-run: drops ONLY the explicitly named policies, triggers, and
--   constraints owned by this migration. Any unrelated policies added later
--   are preserved.
-- - Transaction-wrapped (BEGIN ... COMMIT): all DDL, DCL, and PL/pgSQL
--   definitions are transactional so any error rolls back atomically.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Extended Business Contact Preferences, Publishing Gate & Public Location Summary
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.business_contact_preferences (
  business_profile_id UUID PRIMARY KEY REFERENCES public.business_profiles(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  business_phone TEXT,
  business_email TEXT,
  website_url TEXT,
  whatsapp_number TEXT,
  show_phone_publicly BOOLEAN NOT NULL DEFAULT true,
  show_email_publicly BOOLEAN NOT NULL DEFAULT true,
  show_website_publicly BOOLEAN NOT NULL DEFAULT true,
  wholesale_inquiry_note TEXT,
  public_location_summary TEXT,
  is_public_published BOOLEAN NOT NULL DEFAULT false,
  published_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Ensure additive Phase 1C columns exist if an earlier draft of the table existed
ALTER TABLE public.business_contact_preferences
  ADD COLUMN IF NOT EXISTS public_location_summary TEXT,
  ADD COLUMN IF NOT EXISTS is_public_published BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ;

ALTER TABLE public.business_contact_preferences
  DROP CONSTRAINT IF EXISTS business_contact_public_location_summary_len_chk;
ALTER TABLE public.business_contact_preferences
  ADD CONSTRAINT business_contact_public_location_summary_len_chk CHECK (
    public_location_summary IS NULL
    OR char_length(public_location_summary) <= 120
  );

-- ----------------------------------------------------------------------------
-- 2. Business Verification Centre (Owner submits; server-side admin reviews)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.business_verifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_profile_id UUID NOT NULL UNIQUE REFERENCES public.business_profiles(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  requested_level TEXT NOT NULL CHECK (
    requested_level IN ('basic_business_verified', 'wholesale_verified', 'trusted_wholesale_partner')
  ),
  approved_level TEXT CHECK (
    approved_level IS NULL OR approved_level IN ('basic_business_verified', 'wholesale_verified', 'trusted_wholesale_partner')
  ),
  status TEXT NOT NULL DEFAULT 'not_submitted' CHECK (
    status IN ('not_submitted', 'pending', 'approved', 'rejected', 'resubmission_required')
  ),
  gstin_number TEXT,
  uses_alternative_evidence BOOLEAN NOT NULL DEFAULT false,
  evidence_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  submission_notes TEXT,
  reviewer_notes TEXT,
  reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  submitted_at TIMESTAMPTZ,
  reviewed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.business_verifications
  ADD COLUMN IF NOT EXISTS reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.business_verifications
  DROP CONSTRAINT IF EXISTS business_verifications_approved_state_chk;
ALTER TABLE public.business_verifications
  ADD CONSTRAINT business_verifications_approved_state_chk CHECK (
    (status = 'approved' AND approved_level IS NOT NULL)
    OR (status <> 'approved' AND approved_level IS NULL)
  );

-- ----------------------------------------------------------------------------
-- 3. Platform Administrators & Verification Audit Log (Server/Admin Only)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.platform_admins (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  granted_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  notes TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.business_verification_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  verification_id UUID NOT NULL REFERENCES public.business_verifications(id) ON DELETE CASCADE,
  business_profile_id UUID NOT NULL REFERENCES public.business_profiles(id) ON DELETE CASCADE,
  actor_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_role TEXT NOT NULL,
  previous_status TEXT,
  new_status TEXT NOT NULL,
  approved_level TEXT,
  reviewer_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 4. Business Locations (Safe default visibility: owner_private)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.business_locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_profile_id UUID NOT NULL REFERENCES public.business_profiles(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  location_type TEXT NOT NULL CHECK (
    location_type IN ('head_office', 'branch', 'warehouse', 'manufacturing_unit', 'pickup_point')
  ),
  label TEXT NOT NULL,
  address_line1 TEXT NOT NULL,
  address_line2 TEXT,
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  postal_code TEXT,
  country TEXT NOT NULL DEFAULT 'India',
  phone TEXT,
  is_primary BOOLEAN NOT NULL DEFAULT false,
  visibility TEXT NOT NULL DEFAULT 'owner_private' CHECK (
    visibility IN ('public', 'wholesale_only', 'owner_private')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.business_locations
  ALTER COLUMN visibility SET DEFAULT 'owner_private';

-- ----------------------------------------------------------------------------
-- 5. Operating Information & Business Availability
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.business_operating_settings (
  business_profile_id UUID PRIMARY KEY REFERENCES public.business_profiles(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  daily_hours JSONB NOT NULL DEFAULT '[]'::jsonb,
  weekly_holidays JSONB NOT NULL DEFAULT '[]'::jsonb,
  special_holidays JSONB NOT NULL DEFAULT '[]'::jsonb,
  temporary_closure_active BOOLEAN NOT NULL DEFAULT false,
  temporary_closure_reason TEXT,
  temporary_closure_until DATE,
  availability_status TEXT NOT NULL DEFAULT 'accepting_orders' CHECK (
    availability_status IN ('accepting_orders', 'temporarily_unavailable', 'seasonal', 'closed')
  ),
  vacation_mode_enabled BOOLEAN NOT NULL DEFAULT false,
  vacation_start_date DATE,
  vacation_end_date DATE,
  vacation_message TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.business_operating_settings
  DROP CONSTRAINT IF EXISTS business_operating_vacation_dates_chk;
ALTER TABLE public.business_operating_settings
  ADD CONSTRAINT business_operating_vacation_dates_chk CHECK (
    NOT vacation_mode_enabled
    OR (
      vacation_start_date IS NOT NULL
      AND vacation_end_date IS NOT NULL
      AND vacation_end_date >= vacation_start_date
    )
  );

-- ----------------------------------------------------------------------------
-- 6. Delivery Information (Safe default visibility: wholesale_only)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.business_delivery_methods (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_profile_id UUID NOT NULL REFERENCES public.business_profiles(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  method_type TEXT NOT NULL CHECK (
    method_type IN ('local_delivery', 'courier_transport', 'pickup', 'pan_india', 'custom')
  ),
  title TEXT NOT NULL,
  description TEXT,
  coverage_area TEXT,
  estimated_timeline TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  visibility TEXT NOT NULL DEFAULT 'wholesale_only' CHECK (
    visibility IN ('public', 'wholesale_only')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.business_delivery_methods
  ALTER COLUMN visibility SET DEFAULT 'wholesale_only';

-- ----------------------------------------------------------------------------
-- 7. Supporting Indexes
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_business_contact_preferences_owner
  ON public.business_contact_preferences(owner_id);
CREATE INDEX IF NOT EXISTS idx_business_verifications_owner
  ON public.business_verifications(owner_id);
CREATE INDEX IF NOT EXISTS idx_business_verifications_status
  ON public.business_verifications(status);
CREATE INDEX IF NOT EXISTS idx_business_locations_business_visibility
  ON public.business_locations(business_profile_id, visibility);
CREATE INDEX IF NOT EXISTS idx_business_locations_owner
  ON public.business_locations(owner_id);
CREATE INDEX IF NOT EXISTS idx_business_operating_settings_owner
  ON public.business_operating_settings(owner_id);
CREATE INDEX IF NOT EXISTS idx_business_delivery_methods_business_visibility
  ON public.business_delivery_methods(business_profile_id, visibility, is_active);
CREATE INDEX IF NOT EXISTS idx_business_delivery_methods_owner
  ON public.business_delivery_methods(owner_id);
CREATE INDEX IF NOT EXISTS idx_verification_audit_logs_verification
  ON public.business_verification_audit_logs(verification_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- 8. Trigger Guards (Unforgeable Execution Identity & Verification Protection)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_phase1c_child_ownership()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_parent_owner UUID;
BEGIN
  SELECT bp.owner_id INTO v_parent_owner
  FROM public.business_profiles bp
  WHERE bp.id = NEW.business_profile_id;

  IF v_parent_owner IS NULL THEN
    RAISE EXCEPTION 'Referenced business_profile_id does not exist.';
  END IF;

  IF NEW.owner_id IS DISTINCT FROM v_parent_owner THEN
    RAISE EXCEPTION 'owner_id must match the owner of the referenced business profile.';
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NEW.business_profile_id IS DISTINCT FROM OLD.business_profile_id THEN
      RAISE EXCEPTION 'business_profile_id cannot be reassigned.';
    END IF;
    IF NEW.owner_id IS DISTINCT FROM OLD.owner_id THEN
      RAISE EXCEPTION 'owner_id cannot be reassigned.';
    END IF;
  END IF;

  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_phase1c_child_ownership() FROM PUBLIC, anon, authenticated;

-- Verification Trigger Authorization Design (No Custom GUCs):
-- 1. Relies strictly on PostgreSQL kernel execution identity (`current_user`)
--    plus Supabase JWT role (`auth.role()`). Never reads any custom GUC such
--    as `growvia.*`, so `set_config()` calls by `authenticated` or `anon`
--    cannot grant privilege or bypass verification protections.
-- 2. When `public.admin_review_business_verification()` runs (`SECURITY DEFINER`,
--    strictly owned by `postgres`, executable ONLY by `service_role`),
--    PostgreSQL switches `current_user` to `postgres`, while `auth.role()` is
--    `'service_role'` (or NULL/empty in direct `postgres` SQL administration).
-- 3. When a `service_role` backend updates rows directly, `current_user` is
--    `'service_role'` and `auth.role()` is `'service_role'` (or empty).
-- 4. For any `authenticated` or `anon` caller, `current_user` is
--    `'authenticated'`/`'anon'` (NOT in `('postgres','supabase_admin','service_role')`),
--    AND `auth.role()` is `'authenticated'`/`'anon'`. Both conditions deny
--    reviewer-field writes, self-approval, and edits to approved records.
CREATE OR REPLACE FUNCTION public.guard_business_verification_write()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_is_trusted_exec_role BOOLEAN;
  v_jwt_role TEXT;
BEGIN
  v_is_trusted_exec_role := current_user IN ('postgres', 'supabase_admin', 'service_role');
  v_jwt_role := COALESCE(NULLIF(auth.role(), ''), '');

  -- Only a trusted PostgreSQL execution identity operating OUTSIDE anon/authenticated
  -- JWT contexts may set reviewer fields, approve/reject, or modify approved rows.
  IF v_is_trusted_exec_role AND v_jwt_role NOT IN ('anon', 'authenticated') THEN
    NEW.updated_at := now();
    RETURN NEW;
  END IF;

  -- All ordinary owner / non-privileged writes go through strict state & field locks:
  IF TG_OP = 'INSERT' THEN
    IF NEW.status NOT IN ('not_submitted', 'pending') THEN
      RAISE EXCEPTION 'Owners can only create verification requests as not_submitted or pending.';
    END IF;
    IF NEW.approved_level IS NOT NULL
       OR NEW.reviewer_notes IS NOT NULL
       OR NEW.reviewed_at IS NOT NULL
       OR NEW.reviewed_by IS NOT NULL THEN
      RAISE EXCEPTION 'Owners cannot set reviewer-controlled verification fields.';
    END IF;
    NEW.updated_at := now();
    RETURN NEW;
  END IF;

  -- UPDATE path for owners:
  IF OLD.status = 'approved' THEN
    RAISE EXCEPTION 'Approved verification records are locked and cannot be modified by business owners.';
  END IF;

  IF NEW.status <> 'pending' THEN
    RAISE EXCEPTION 'Owners can only submit or resubmit verification requests with status pending.';
  END IF;

  IF NEW.approved_level IS NOT NULL
     OR NEW.reviewer_notes IS DISTINCT FROM OLD.reviewer_notes
     OR NEW.reviewed_at IS DISTINCT FROM OLD.reviewed_at
     OR NEW.reviewed_by IS DISTINCT FROM OLD.reviewed_by THEN
    RAISE EXCEPTION 'Owners cannot modify reviewer-controlled verification fields.';
  END IF;

  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_business_verification_write() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_business_contact_ownership ON public.business_contact_preferences;
CREATE TRIGGER trg_business_contact_ownership
  BEFORE INSERT OR UPDATE ON public.business_contact_preferences
  FOR EACH ROW EXECUTE FUNCTION public.guard_phase1c_child_ownership();

DROP TRIGGER IF EXISTS trg_business_locations_ownership ON public.business_locations;
CREATE TRIGGER trg_business_locations_ownership
  BEFORE INSERT OR UPDATE ON public.business_locations
  FOR EACH ROW EXECUTE FUNCTION public.guard_phase1c_child_ownership();

DROP TRIGGER IF EXISTS trg_business_operating_ownership ON public.business_operating_settings;
CREATE TRIGGER trg_business_operating_ownership
  BEFORE INSERT OR UPDATE ON public.business_operating_settings
  FOR EACH ROW EXECUTE FUNCTION public.guard_phase1c_child_ownership();

DROP TRIGGER IF EXISTS trg_business_delivery_ownership ON public.business_delivery_methods;
CREATE TRIGGER trg_business_delivery_ownership
  BEFORE INSERT OR UPDATE ON public.business_delivery_methods
  FOR EACH ROW EXECUTE FUNCTION public.guard_phase1c_child_ownership();

DROP TRIGGER IF EXISTS trg_business_verifications_ownership ON public.business_verifications;
CREATE TRIGGER trg_business_verifications_ownership
  BEFORE INSERT OR UPDATE ON public.business_verifications
  FOR EACH ROW EXECUTE FUNCTION public.guard_phase1c_child_ownership();

DROP TRIGGER IF EXISTS trg_business_verifications_guard ON public.business_verifications;
CREATE TRIGGER trg_business_verifications_guard
  BEFORE INSERT OR UPDATE ON public.business_verifications
  FOR EACH ROW EXECUTE FUNCTION public.guard_business_verification_write();

-- ----------------------------------------------------------------------------
-- 9. Row-Level Security & Least-Privilege Table / Column Grants
-- ----------------------------------------------------------------------------
ALTER TABLE public.business_contact_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_verification_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_operating_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_delivery_methods ENABLE ROW LEVEL SECURITY;

-- Drop ONLY the explicitly named policies owned by this migration so any
-- custom policies added later on these tables are preserved.
DROP POLICY IF EXISTS business_contact_owner_all ON public.business_contact_preferences;
DROP POLICY IF EXISTS business_locations_owner_all ON public.business_locations;
DROP POLICY IF EXISTS business_operating_owner_all ON public.business_operating_settings;
DROP POLICY IF EXISTS business_delivery_owner_all ON public.business_delivery_methods;
DROP POLICY IF EXISTS business_verifications_owner_select ON public.business_verifications;
DROP POLICY IF EXISTS business_verifications_owner_insert ON public.business_verifications;
DROP POLICY IF EXISTS business_verifications_owner_update ON public.business_verifications;

-- Revoke broad default privileges on all Phase 1C tables
REVOKE ALL ON TABLE public.business_contact_preferences FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.business_verifications FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.platform_admins FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.business_verification_audit_logs FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.business_locations FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.business_operating_settings FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.business_delivery_methods FROM PUBLIC, anon, authenticated;

-- Standard owner-managed tables
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.business_contact_preferences TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.business_locations TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.business_operating_settings TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.business_delivery_methods TO authenticated;

-- Verification table: strictly column-scoped INSERT/UPDATE and NO DELETE for authenticated owners
GRANT SELECT ON TABLE public.business_verifications TO authenticated;
GRANT INSERT (
  business_profile_id,
  owner_id,
  requested_level,
  status,
  gstin_number,
  uses_alternative_evidence,
  evidence_items,
  submission_notes,
  submitted_at,
  updated_at
) ON TABLE public.business_verifications TO authenticated;
GRANT UPDATE (
  requested_level,
  status,
  gstin_number,
  uses_alternative_evidence,
  evidence_items,
  submission_notes,
  submitted_at,
  updated_at
) ON TABLE public.business_verifications TO authenticated;

-- Server/service_role grants
GRANT ALL ON TABLE public.business_contact_preferences TO service_role;
GRANT ALL ON TABLE public.business_verifications TO service_role;
GRANT ALL ON TABLE public.platform_admins TO service_role;
GRANT SELECT, INSERT ON TABLE public.business_verification_audit_logs TO service_role;
GRANT ALL ON TABLE public.business_locations TO service_role;
GRANT ALL ON TABLE public.business_operating_settings TO service_role;
GRANT ALL ON TABLE public.business_delivery_methods TO service_role;

-- Owner-only RLS policies on standard Phase 1C tables
CREATE POLICY business_contact_owner_all ON public.business_contact_preferences
  FOR ALL TO authenticated
  USING (
    owner_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.business_profiles bp
      WHERE bp.id = business_profile_id AND bp.owner_id = auth.uid()
    )
  )
  WITH CHECK (
    owner_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.business_profiles bp
      WHERE bp.id = business_profile_id AND bp.owner_id = auth.uid()
    )
  );

CREATE POLICY business_locations_owner_all ON public.business_locations
  FOR ALL TO authenticated
  USING (
    owner_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.business_profiles bp
      WHERE bp.id = business_profile_id AND bp.owner_id = auth.uid()
    )
  )
  WITH CHECK (
    owner_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.business_profiles bp
      WHERE bp.id = business_profile_id AND bp.owner_id = auth.uid()
    )
  );

CREATE POLICY business_operating_owner_all ON public.business_operating_settings
  FOR ALL TO authenticated
  USING (
    owner_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.business_profiles bp
      WHERE bp.id = business_profile_id AND bp.owner_id = auth.uid()
    )
  )
  WITH CHECK (
    owner_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.business_profiles bp
      WHERE bp.id = business_profile_id AND bp.owner_id = auth.uid()
    )
  );

CREATE POLICY business_delivery_owner_all ON public.business_delivery_methods
  FOR ALL TO authenticated
  USING (
    owner_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.business_profiles bp
      WHERE bp.id = business_profile_id AND bp.owner_id = auth.uid()
    )
  )
  WITH CHECK (
    owner_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.business_profiles bp
      WHERE bp.id = business_profile_id AND bp.owner_id = auth.uid()
    )
  );

-- Verification RLS policies:
-- - Owners can read only their own verification records.
-- - Owners can insert only as not_submitted/pending with NULL reviewer fields.
-- - Owners can update/resubmit ONLY while status <> 'approved' and ONLY to status = 'pending'.
-- - Approved records cannot be modified or deleted by owners.
CREATE POLICY business_verifications_owner_select ON public.business_verifications
  FOR SELECT TO authenticated
  USING (
    owner_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.business_profiles bp
      WHERE bp.id = business_profile_id AND bp.owner_id = auth.uid()
    )
  );

CREATE POLICY business_verifications_owner_insert ON public.business_verifications
  FOR INSERT TO authenticated
  WITH CHECK (
    owner_id = auth.uid()
    AND status IN ('not_submitted', 'pending')
    AND approved_level IS NULL
    AND reviewer_notes IS NULL
    AND reviewed_at IS NULL
    AND reviewed_by IS NULL
    AND EXISTS (
      SELECT 1 FROM public.business_profiles bp
      WHERE bp.id = business_profile_id AND bp.owner_id = auth.uid()
    )
  );

CREATE POLICY business_verifications_owner_update ON public.business_verifications
  FOR UPDATE TO authenticated
  USING (
    owner_id = auth.uid()
    AND status IN ('not_submitted', 'pending', 'rejected', 'resubmission_required')
    AND status <> 'approved'
    AND approved_level IS NULL
    AND EXISTS (
      SELECT 1 FROM public.business_profiles bp
      WHERE bp.id = business_profile_id AND bp.owner_id = auth.uid()
    )
  )
  WITH CHECK (
    owner_id = auth.uid()
    AND status = 'pending'
    AND approved_level IS NULL
    AND EXISTS (
      SELECT 1 FROM public.business_profiles bp
      WHERE bp.id = business_profile_id AND bp.owner_id = auth.uid()
    )
  );

-- ----------------------------------------------------------------------------
-- 10. Server-Side Administrator Verification Approval RPC
-- ----------------------------------------------------------------------------
-- Security contract:
-- - Strictly owned by postgres (fail loud if ownership cannot be assigned).
-- - Callable ONLY by service_role (never anon, never authenticated).
-- - Never assumes any authenticated user is an administrator.
-- - Requires active membership in public.platform_admins when p_reviewer_user_id
--   is provided.
-- - Writes an immutable record into public.business_verification_audit_logs.
CREATE OR REPLACE FUNCTION public.admin_review_business_verification(
  p_verification_id UUID,
  p_decision TEXT,
  p_approved_level TEXT DEFAULT NULL,
  p_reviewer_notes TEXT DEFAULT NULL,
  p_reviewer_user_id UUID DEFAULT NULL
)
RETURNS public.business_verifications
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_existing public.business_verifications%ROWTYPE;
  v_updated public.business_verifications%ROWTYPE;
  v_next_approved_level TEXT;
  v_actor_role TEXT;
BEGIN
  -- Defense-in-depth caller check: reject anon/authenticated JWT contexts
  IF COALESCE(auth.role(), '') IN ('anon', 'authenticated') THEN
    RAISE EXCEPTION 'Unauthorized: verification review is restricted to server-side administrators.';
  END IF;

  IF p_verification_id IS NULL THEN
    RAISE EXCEPTION 'p_verification_id is required.';
  END IF;

  IF p_decision NOT IN ('approved', 'rejected', 'resubmission_required') THEN
    RAISE EXCEPTION 'Invalid decision. Must be approved, rejected, or resubmission_required.';
  END IF;

  IF p_reviewer_user_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1
      FROM public.platform_admins pa
      WHERE pa.user_id = p_reviewer_user_id
        AND pa.is_active = true
    ) THEN
      RAISE EXCEPTION 'Unauthorized: specified reviewer is not an active Growvia platform administrator.';
    END IF;
    v_actor_role := 'platform_admin';
  ELSE
    IF COALESCE(auth.role(), '') <> 'service_role'
       AND current_user NOT IN ('postgres', 'supabase_admin', 'service_role') THEN
      RAISE EXCEPTION 'Unauthorized server context for verification review.';
    END IF;
    v_actor_role := 'service_role';
  END IF;

  SELECT * INTO v_existing
  FROM public.business_verifications
  WHERE id = p_verification_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Verification record % not found.', p_verification_id;
  END IF;

  IF p_decision = 'approved' THEN
    v_next_approved_level := COALESCE(NULLIF(trim(p_approved_level), ''), v_existing.requested_level);
    IF v_next_approved_level NOT IN ('basic_business_verified', 'wholesale_verified', 'trusted_wholesale_partner') THEN
      RAISE EXCEPTION 'Invalid approved_level: %', v_next_approved_level;
    END IF;
  ELSE
    v_next_approved_level := NULL;
  END IF;

  -- Because this function is SECURITY DEFINER owned by postgres and excludes
  -- anon/authenticated callers, the UPDATE runs with current_user = 'postgres'
  -- and auth.role() = 'service_role' (or empty), which guard_business_verification_write()
  -- recognizes as trusted without any mutable custom GUC.
  UPDATE public.business_verifications
  SET
    status = p_decision,
    approved_level = v_next_approved_level,
    reviewer_notes = NULLIF(trim(COALESCE(p_reviewer_notes, '')), ''),
    reviewed_by = p_reviewer_user_id,
    reviewed_at = now(),
    updated_at = now()
  WHERE id = p_verification_id
  RETURNING * INTO v_updated;

  INSERT INTO public.business_verification_audit_logs (
    verification_id,
    business_profile_id,
    actor_user_id,
    actor_role,
    previous_status,
    new_status,
    approved_level,
    reviewer_notes
  ) VALUES (
    v_updated.id,
    v_updated.business_profile_id,
    p_reviewer_user_id,
    v_actor_role,
    v_existing.status,
    v_updated.status,
    v_updated.approved_level,
    v_updated.reviewer_notes
  );

  RETURN v_updated;
END;
$$;

-- Fail loudly if trusted ownership cannot be assigned
ALTER FUNCTION public.admin_review_business_verification(UUID, TEXT, TEXT, TEXT, UUID)
  OWNER TO postgres;

REVOKE ALL ON FUNCTION public.admin_review_business_verification(UUID, TEXT, TEXT, TEXT, UUID)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_review_business_verification(UUID, TEXT, TEXT, TEXT, UUID)
  TO service_role;

-- ----------------------------------------------------------------------------
-- 11. Hardened Public GrowProfile Read Projection RPC
-- ----------------------------------------------------------------------------
-- Security & Privacy guarantees:
-- - Strictly owned by postgres (fail loud if ownership cannot be assigned).
-- - Preserves owner-only RLS on public.business_profiles (no direct table reads
--   for anon or other users).
-- - Requires explicit publishing opt-in: is_public_published = true.
--   Unpublished business profiles return NULL.
-- - NEVER exposes raw business_profiles.location (which may hold a full private
--   street/warehouse address from earlier phases). Instead, primary_location_summary
--   uses ONLY the explicitly approved public_location_summary or, when unset, a
--   city/state summary derived strictly from an explicitly published
--   (visibility = 'public') location row.
-- - Returns ONLY locations explicitly marked visibility = 'public'.
-- - Returns ONLY active delivery methods explicitly marked visibility = 'public'.
-- - Respects contact_public and per-channel show_*_publicly toggles (including
--   phone numbers on public locations).
-- - Restricts image/website URLs to http:// or https://.
CREATE OR REPLACE FUNCTION public.get_public_business_growprofile(p_business_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_business public.business_profiles%ROWTYPE;
  v_contact public.business_contact_preferences%ROWTYPE;
  v_verification public.business_verifications%ROWTYPE;
  v_operating public.business_operating_settings%ROWTYPE;
  v_locations JSONB;
  v_delivery JSONB;
  v_public_city_state TEXT;
  v_primary_location_summary TEXT;
  v_safe_logo TEXT;
  v_safe_cover TEXT;
  v_safe_website TEXT;
BEGIN
  IF p_business_id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT * INTO v_business
  FROM public.business_profiles
  WHERE id = p_business_id;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT * INTO v_contact
  FROM public.business_contact_preferences
  WHERE business_profile_id = p_business_id;

  -- Explicit publishing gate: unpublished business profiles must never be
  -- exposed through the public RPC.
  IF NOT FOUND OR v_contact.is_public_published IS NOT TRUE THEN
    RETURN NULL;
  END IF;

  SELECT * INTO v_verification
  FROM public.business_verifications
  WHERE business_profile_id = p_business_id;

  SELECT * INTO v_operating
  FROM public.business_operating_settings
  WHERE business_profile_id = p_business_id;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', l.id,
      'location_type', l.location_type,
      'label', l.label,
      'address_line1', l.address_line1,
      'address_line2', l.address_line2,
      'city', l.city,
      'state', l.state,
      'postal_code', l.postal_code,
      'country', l.country,
      'phone', CASE
        WHEN v_business.contact_public AND v_contact.show_phone_publicly THEN l.phone
        ELSE NULL
      END,
      'is_primary', l.is_primary
    )
    ORDER BY l.is_primary DESC, l.created_at ASC
  ), '[]'::jsonb)
  INTO v_locations
  FROM public.business_locations l
  WHERE l.business_profile_id = p_business_id
    AND l.visibility = 'public';

  -- Fallback city/state summary derived strictly from an explicitly published public location
  SELECT NULLIF(
    concat_ws(', ', NULLIF(trim(l.city), ''), NULLIF(trim(l.state), '')),
    ''
  )
  INTO v_public_city_state
  FROM public.business_locations l
  WHERE l.business_profile_id = p_business_id
    AND l.visibility = 'public'
  ORDER BY l.is_primary DESC, l.created_at ASC
  LIMIT 1;

  v_primary_location_summary := COALESCE(
    NULLIF(trim(COALESCE(v_contact.public_location_summary, '')), ''),
    v_public_city_state
  );

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', d.id,
      'method_type', d.method_type,
      'title', d.title,
      'description', d.description,
      'coverage_area', d.coverage_area,
      'estimated_timeline', d.estimated_timeline
    )
    ORDER BY d.created_at ASC
  ), '[]'::jsonb)
  INTO v_delivery
  FROM public.business_delivery_methods d
  WHERE d.business_profile_id = p_business_id
    AND d.is_active = true
    AND d.visibility = 'public';

  v_safe_logo := CASE
    WHEN v_business.logo IS NOT NULL AND trim(v_business.logo) ~* '^https?://' THEN trim(v_business.logo)
    ELSE NULL
  END;

  v_safe_cover := CASE
    WHEN v_business.cover_image IS NOT NULL AND trim(v_business.cover_image) ~* '^https?://' THEN trim(v_business.cover_image)
    ELSE NULL
  END;

  v_safe_website := CASE
    WHEN v_business.contact_public
      AND v_contact.show_website_publicly
      AND v_contact.website_url IS NOT NULL
      AND trim(v_contact.website_url) ~* '^https?://'
    THEN trim(v_contact.website_url)
    ELSE NULL
  END;

  RETURN jsonb_build_object(
    'business_id', v_business.id,
    'role', v_business.role,
    'business_name', v_business.business_name,
    'logo', v_safe_logo,
    'cover_image', v_safe_cover,
    'introduction', v_business.introduction,
    'category', v_business.category,
    'primary_location_summary', v_primary_location_summary,
    'is_public_published', true,
    'contact_public', v_business.contact_public,
    'public_contact', jsonb_build_object(
      'phone', CASE WHEN v_business.contact_public AND v_contact.show_phone_publicly THEN v_contact.business_phone ELSE NULL END,
      'email', CASE WHEN v_business.contact_public AND v_contact.show_email_publicly THEN v_contact.business_email ELSE NULL END,
      'website_url', v_safe_website
    ),
    'verified_trust_level', CASE
      WHEN v_verification.status = 'approved' THEN v_verification.approved_level
      ELSE NULL
    END,
    'public_locations', v_locations,
    'operating_summary', jsonb_build_object(
      'daily_hours', COALESCE(v_operating.daily_hours, '[]'::jsonb),
      'weekly_holidays', COALESCE(v_operating.weekly_holidays, '[]'::jsonb),
      'special_holidays', COALESCE(v_operating.special_holidays, '[]'::jsonb),
      'temporary_closure_active', COALESCE(v_operating.temporary_closure_active, false),
      'temporary_closure_reason', v_operating.temporary_closure_reason,
      'temporary_closure_until', v_operating.temporary_closure_until,
      'availability_status', COALESCE(v_operating.availability_status, 'accepting_orders'),
      'vacation_mode_enabled', COALESCE(v_operating.vacation_mode_enabled, false),
      'vacation_start_date', v_operating.vacation_start_date,
      'vacation_end_date', v_operating.vacation_end_date,
      'vacation_message', v_operating.vacation_message
    ),
    'public_delivery_methods', v_delivery
  );
END;
$$;

-- Fail loudly if trusted ownership cannot be assigned
ALTER FUNCTION public.get_public_business_growprofile(UUID)
  OWNER TO postgres;

REVOKE ALL ON FUNCTION public.get_public_business_growprofile(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_business_growprofile(UUID) TO anon, authenticated, service_role;

COMMIT;
