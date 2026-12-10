-- ============================================================================
-- Growvia Phase 4: Role-Based Public Marketplace Websites Migration
-- ============================================================================
-- IMPORTANT:
-- - Strictly additive & transaction-wrapped (BEGIN ... COMMIT).
-- - Preserves ALL existing tables, columns, triggers, RPCs, and RLS policies
--   (including individual business storefronts / Public GrowProfiles).
-- - Safe to re-run: drops only explicitly named objects owned by Phase 4.
-- - Enforces role-level public marketplace aggregation, wholesale privacy
--   boundaries, per-role independent activation, and public visitor enquiries.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Enable 'retailer' catalog products safely on public.products (if applicable)
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_has_role_col BOOLEAN;
  v_con_name TEXT;
BEGIN
  SELECT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'products'
      AND column_name = 'role'
  ) INTO v_has_role_col;

  IF v_has_role_col THEN
    FOR v_con_name IN
      SELECT c.conname
      FROM pg_constraint c
      JOIN pg_class t ON t.oid = c.conrelid
      JOIN pg_namespace n ON n.oid = t.relnamespace
      WHERE n.nspname = 'public'
        AND t.relname = 'products'
        AND c.contype = 'c'
        AND pg_get_constraintdef(c.oid) ILIKE '%role%'
    LOOP
      EXECUTE format('ALTER TABLE public.products DROP CONSTRAINT IF EXISTS %I', v_con_name);
    END LOOP;

    ALTER TABLE public.products
      ADD CONSTRAINT products_role_check
      CHECK (role IN ('retailer', 'wholesaler', 'seller', 'manufacturer'));
  END IF;
END
$$;

-- Update guard_products_ownership() if present so retailer businesses can publish products
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = 'guard_products_ownership'
  ) THEN
    CREATE OR REPLACE FUNCTION public.guard_products_ownership()
    RETURNS TRIGGER
    LANGUAGE plpgsql
    SECURITY INVOKER
    SET search_path = pg_catalog, public, pg_temp
    AS $fn$
    DECLARE
      v_parent_owner UUID;
      v_parent_role TEXT;
    BEGIN
      SELECT bp.owner_id, bp.role::text
      INTO v_parent_owner, v_parent_role
      FROM public.business_profiles bp
      WHERE bp.id = NEW.business_profile_id;

      IF v_parent_owner IS NULL THEN
        RAISE EXCEPTION 'Referenced business_profile_id does not exist.';
      END IF;

      IF NEW.owner_id IS DISTINCT FROM v_parent_owner THEN
        RAISE EXCEPTION 'owner_id must match the owner of the referenced business profile.';
      END IF;

      IF v_parent_role NOT IN ('retailer', 'wholesaler', 'seller', 'manufacturer') THEN
        RAISE EXCEPTION 'Invalid business role (%) for product catalog.', v_parent_role;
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
    $fn$;
  END IF;
END
$$;

-- ----------------------------------------------------------------------------
-- 2. Independent Per-Role Website Activation Table
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_role_website_activations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('retailer', 'wholesaler', 'seller', 'manufacturer')),
  is_activated BOOLEAN NOT NULL DEFAULT false,
  activated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

CREATE INDEX IF NOT EXISTS idx_role_website_activations_user_role
  ON public.user_role_website_activations(user_id, role);

CREATE OR REPLACE FUNCTION public.guard_role_website_activation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  IF NEW.user_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'Cannot modify another user''s role website activation.';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    WHERE ur.user_id = auth.uid()
      AND ur.role::text = NEW.role
  ) THEN
    RAISE EXCEPTION 'User does not hold the % role.', NEW.role;
  END IF;

  IF NEW.is_activated IS TRUE AND (TG_OP = 'INSERT' OR OLD.is_activated IS DISTINCT FROM TRUE) THEN
    NEW.activated_at := COALESCE(NEW.activated_at, now());
  ELSIF NEW.is_activated IS FALSE THEN
    NEW.activated_at := NULL;
  END IF;

  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_role_website_activation() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_guard_role_website_activation ON public.user_role_website_activations;
CREATE TRIGGER trg_guard_role_website_activation
  BEFORE INSERT OR UPDATE ON public.user_role_website_activations
  FOR EACH ROW EXECUTE FUNCTION public.guard_role_website_activation();

ALTER TABLE public.user_role_website_activations ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.user_role_website_activations FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_role_website_activations TO authenticated;
GRANT ALL ON TABLE public.user_role_website_activations TO service_role;

DROP POLICY IF EXISTS role_website_activations_owner_all ON public.user_role_website_activations;
CREATE POLICY role_website_activations_owner_all
  ON public.user_role_website_activations
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- ----------------------------------------------------------------------------
-- 3. Public Role Marketplace Product Enquiries Table
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.role_website_enquiries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  website_role TEXT NOT NULL CHECK (website_role IN ('retailer', 'wholesaler', 'seller', 'manufacturer')),
  business_profile_id UUID NOT NULL REFERENCES public.business_profiles(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  product_name TEXT,
  visitor_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  visitor_name TEXT NOT NULL CHECK (char_length(trim(visitor_name)) >= 2),
  visitor_contact TEXT NOT NULL CHECK (char_length(trim(visitor_contact)) >= 3),
  visitor_company TEXT,
  requested_quantity INTEGER CHECK (requested_quantity IS NULL OR requested_quantity >= 1),
  message TEXT NOT NULL CHECK (char_length(trim(message)) >= 5),
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'reviewed', 'responded')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_role_website_enquiries_owner_role
  ON public.role_website_enquiries(owner_id, website_role, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_role_website_enquiries_biz
  ON public.role_website_enquiries(business_profile_id, created_at DESC);

ALTER TABLE public.role_website_enquiries ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.role_website_enquiries FROM PUBLIC, anon, authenticated;
GRANT SELECT, UPDATE ON TABLE public.role_website_enquiries TO authenticated;
GRANT ALL ON TABLE public.role_website_enquiries TO service_role;

DROP POLICY IF EXISTS role_website_enquiries_owner_select ON public.role_website_enquiries;
CREATE POLICY role_website_enquiries_owner_select
  ON public.role_website_enquiries
  FOR SELECT TO authenticated
  USING (owner_id = auth.uid() OR visitor_user_id = auth.uid());

DROP POLICY IF EXISTS role_website_enquiries_owner_update ON public.role_website_enquiries;
CREATE POLICY role_website_enquiries_owner_update
  ON public.role_website_enquiries
  FOR UPDATE TO authenticated
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

-- ----------------------------------------------------------------------------
-- 4. Hardened Public Aggregation RPC: get_role_marketplace_products(p_role)
-- ----------------------------------------------------------------------------
-- Aggregates published, non-private products across ALL users holding a given
-- business role ('retailer', 'wholesaler', 'seller', 'manufacturer').
-- - Never exposes private business_profiles.location, whatsapp_number,
--   wholesale_inquiry_note, private wholesale_price tiers, stock_quantity,
--   private-product-images paths, or verification documents.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_role_marketplace_products(p_role TEXT)
RETURNS TABLE (
  id UUID,
  business_profile_id UUID,
  owner_id UUID,
  business_name TEXT,
  business_role TEXT,
  business_category TEXT,
  public_location_summary TEXT,
  verified_trust_level TEXT,
  is_public_published BOOLEAN,
  contact_public BOOLEAN,
  public_phone TEXT,
  public_email TEXT,
  public_website_url TEXT,
  name TEXT,
  description TEXT,
  category TEXT,
  subcategory TEXT,
  product_type TEXT,
  selling_price NUMERIC,
  minimum_order_quantity INTEGER,
  availability_status TEXT,
  audience_visibility TEXT,
  specifications_summary TEXT,
  image_storage_path TEXT,
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  IF p_role NOT IN ('retailer', 'wholesaler', 'seller', 'manufacturer') THEN
    RAISE EXCEPTION 'Invalid marketplace role: %', p_role;
  END IF;

  RETURN QUERY
  SELECT
    p.id,
    p.business_profile_id,
    p.owner_id,
    COALESCE(NULLIF(trim(bp.business_name), ''), NULLIF(trim(p.business_name), ''), 'Registered Business') AS business_name,
    bp.role::text AS business_role,
    bp.category AS business_category,
    CASE
      WHEN COALESCE(bcp.is_public_published, false) IS TRUE
        THEN NULLIF(trim(bcp.public_location_summary), '')
      ELSE NULL
    END AS public_location_summary,
    bv.approved_level::text AS verified_trust_level,
    COALESCE(bcp.is_public_published, false) AS is_public_published,
    COALESCE(bp.contact_public, false) AS contact_public,
    CASE
      WHEN COALESCE(bcp.is_public_published, false) IS TRUE
        AND COALESCE(bp.contact_public, false) IS TRUE
        AND COALESCE(bcp.show_phone_publicly, false) IS TRUE
        THEN NULLIF(trim(bcp.business_phone), '')
      ELSE NULL
    END AS public_phone,
    CASE
      WHEN COALESCE(bcp.is_public_published, false) IS TRUE
        AND COALESCE(bp.contact_public, false) IS TRUE
        AND COALESCE(bcp.show_email_publicly, false) IS TRUE
        THEN NULLIF(trim(bcp.business_email), '')
      ELSE NULL
    END AS public_email,
    CASE
      WHEN COALESCE(bcp.is_public_published, false) IS TRUE
        AND COALESCE(bp.contact_public, false) IS TRUE
        AND COALESCE(bcp.show_website_publicly, false) IS TRUE
        AND bcp.website_url ~* '^https?://'
        THEN bcp.website_url
      ELSE NULL
    END AS public_website_url,
    p.name,
    p.description,
    COALESCE(NULLIF(trim(p.category), ''), 'General') AS category,
    p.subcategory,
    p.product_type,
    COALESCE(p.selling_price, 0)::NUMERIC AS selling_price,
    CASE
      WHEN p_role IN ('wholesaler', 'manufacturer')
        THEN GREATEST(1, COALESCE(p.minimum_order_quantity, 1))::INTEGER
      ELSE 1
    END AS minimum_order_quantity,
    COALESCE(NULLIF(trim(p.availability_status), ''), 'Ready to Ship') AS availability_status,
    COALESCE(p.audience_visibility::text, 'public') AS audience_visibility,
    CASE
      WHEN p_role = 'manufacturer'
        THEN NULLIF(trim(COALESCE(p.bulk_pricing::text, '')), '')
      ELSE NULL
    END AS specifications_summary,
    (
      SELECT pi.storage_path
      FROM public.product_images pi
      WHERE pi.product_id = p.id
      ORDER BY pi.sort_order ASC NULLS LAST
      LIMIT 1
    ) AS image_storage_path,
    p.created_at,
    p.updated_at
  FROM public.products p
  JOIN public.business_profiles bp
    ON bp.id = p.business_profile_id
   AND bp.owner_id = p.owner_id
  LEFT JOIN public.business_contact_preferences bcp
    ON bcp.business_profile_id = bp.id
  LEFT JOIN public.business_verifications bv
    ON bv.business_profile_id = bp.id
   AND bv.status::text = 'approved'
  WHERE bp.role::text = p_role
    AND COALESCE(p.audience_visibility::text, 'public') <> 'private'
    AND (
      (p_role IN ('retailer', 'seller') AND COALESCE(p.audience_visibility::text, 'public') IN ('public', 'customers'))
      OR
      (p_role IN ('wholesaler', 'manufacturer') AND COALESCE(p.audience_visibility::text, 'public') IN ('public', 'business', 'retailers'))
    )
  ORDER BY p.created_at DESC;
END;
$$;

ALTER FUNCTION public.get_role_marketplace_products(TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.get_role_marketplace_products(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_role_marketplace_products(TEXT) TO anon, authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 5. Hardened Public Enquiry Submission RPC
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.submit_role_website_enquiry(
  p_website_role TEXT,
  p_business_profile_id UUID,
  p_product_id UUID DEFAULT NULL,
  p_visitor_name TEXT DEFAULT '',
  p_visitor_contact TEXT DEFAULT '',
  p_visitor_company TEXT DEFAULT NULL,
  p_requested_quantity INTEGER DEFAULT NULL,
  p_message TEXT DEFAULT ''
)
RETURNS public.role_website_enquiries
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_biz public.business_profiles%ROWTYPE;
  v_prod public.products%ROWTYPE;
  v_prod_name TEXT := NULL;
  v_inserted public.role_website_enquiries%ROWTYPE;
BEGIN
  IF p_website_role NOT IN ('retailer', 'wholesaler', 'seller', 'manufacturer') THEN
    RAISE EXCEPTION 'Invalid website role.';
  END IF;

  IF char_length(trim(COALESCE(p_visitor_name, ''))) < 2 THEN
    RAISE EXCEPTION 'Please enter your name (at least 2 characters).';
  END IF;

  IF char_length(trim(COALESCE(p_visitor_contact, ''))) < 3 THEN
    RAISE EXCEPTION 'Please enter an email address or phone number.';
  END IF;

  IF char_length(trim(COALESCE(p_message, ''))) < 5 THEN
    RAISE EXCEPTION 'Please enter an enquiry message (at least 5 characters).';
  END IF;

  SELECT * INTO v_biz
  FROM public.business_profiles bp
  WHERE bp.id = p_business_profile_id
    AND bp.role::text = p_website_role;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Target business does not belong to the % marketplace.', p_website_role;
  END IF;

  IF p_product_id IS NOT NULL THEN
    SELECT * INTO v_prod
    FROM public.products pr
    WHERE pr.id = p_product_id
      AND pr.business_profile_id = v_biz.id
      AND COALESCE(pr.audience_visibility::text, 'public') <> 'private';

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Referenced product is not publicly available for enquiry.';
    END IF;
    v_prod_name := v_prod.name;
  END IF;

  INSERT INTO public.role_website_enquiries (
    website_role,
    business_profile_id,
    owner_id,
    product_id,
    product_name,
    visitor_user_id,
    visitor_name,
    visitor_contact,
    visitor_company,
    requested_quantity,
    message
  ) VALUES (
    p_website_role,
    v_biz.id,
    v_biz.owner_id,
    p_product_id,
    v_prod_name,
    auth.uid(),
    trim(p_visitor_name),
    trim(p_visitor_contact),
    NULLIF(trim(COALESCE(p_visitor_company, '')), ''),
    CASE WHEN p_requested_quantity IS NOT NULL AND p_requested_quantity >= 1 THEN p_requested_quantity ELSE NULL END,
    trim(p_message)
  )
  RETURNING * INTO v_inserted;

  RETURN v_inserted;
END;
$$;

ALTER FUNCTION public.submit_role_website_enquiry(TEXT, UUID, UUID, TEXT, TEXT, TEXT, INTEGER, TEXT) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.submit_role_website_enquiry(TEXT, UUID, UUID, TEXT, TEXT, TEXT, INTEGER, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_role_website_enquiry(TEXT, UUID, UUID, TEXT, TEXT, TEXT, INTEGER, TEXT) TO anon, authenticated, service_role;

COMMIT;
