-- ============================================================================
-- Growvia Phase 2A: Products and Catalogue Backend Integration Migration
-- ============================================================================
-- IMPORTANT:
-- - Strictly additive: preserves ALL existing tables, columns, RLS policies,
--   functions, and triggers from Phase 1A, 1B, and 1C.
-- - Safe to re-run: drops only explicitly named policies, triggers, and constraints
--   owned by this migration.
-- - Transaction-wrapped (BEGIN ... COMMIT): transactional atomicity.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Products & Catalogue Table
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_profile_id UUID NOT NULL REFERENCES public.business_profiles(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('wholesaler', 'seller', 'manufacturer')),
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  subcategory TEXT,
  description TEXT,
  image_url TEXT,
  price NUMERIC(12, 2),
  wholesale_price NUMERIC(12, 2),
  moq INTEGER NOT NULL DEFAULT 1 CHECK (moq >= 1),
  available_quantity INTEGER,
  unit_label TEXT NOT NULL DEFAULT 'piece',
  lead_time TEXT,
  specifications TEXT,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
  is_promoted BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Ensure additive columns exist if table was previously created
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS subcategory TEXT,
  ADD COLUMN IF NOT EXISTS price NUMERIC(12, 2),
  ADD COLUMN IF NOT EXISTS wholesale_price NUMERIC(12, 2),
  ADD COLUMN IF NOT EXISTS available_quantity INTEGER,
  ADD COLUMN IF NOT EXISTS unit_label TEXT NOT NULL DEFAULT 'piece',
  ADD COLUMN IF NOT EXISTS lead_time TEXT,
  ADD COLUMN IF NOT EXISTS specifications TEXT,
  ADD COLUMN IF NOT EXISTS is_promoted BOOLEAN NOT NULL DEFAULT false;

-- Add constraints
ALTER TABLE public.products
  DROP CONSTRAINT IF EXISTS products_name_len_chk;
ALTER TABLE public.products
  ADD CONSTRAINT products_name_len_chk CHECK (char_length(name) >= 2);

-- ----------------------------------------------------------------------------
-- 2. Supporting Indexes
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_products_business_id
  ON public.products(business_profile_id);
CREATE INDEX IF NOT EXISTS idx_products_owner_id
  ON public.products(owner_id);
CREATE INDEX IF NOT EXISTS idx_products_role_status
  ON public.products(role, status);
CREATE INDEX IF NOT EXISTS idx_products_category
  ON public.products(category);

-- ----------------------------------------------------------------------------
-- 3. Trigger Guard (Child Ownership & Timestamp Synchronization)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_products_ownership()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_parent_owner UUID;
  v_parent_role TEXT;
BEGIN
  SELECT bp.owner_id, bp.role INTO v_parent_owner, v_parent_role
  FROM public.business_profiles bp
  WHERE bp.id = NEW.business_profile_id;

  IF v_parent_owner IS NULL THEN
    RAISE EXCEPTION 'Referenced business_profile_id does not exist.';
  END IF;

  IF NEW.owner_id IS DISTINCT FROM v_parent_owner THEN
    RAISE EXCEPTION 'owner_id must match the owner of the referenced business profile.';
  END IF;

  IF NEW.role IS DISTINCT FROM v_parent_role THEN
    -- Allow manufacturer/seller roles or strict match if desired
    -- For flexibility, we ensure role matches business role or permit valid storefront/catalog roles
    IF v_parent_role NOT IN ('wholesaler', 'seller', 'manufacturer') THEN
      RAISE EXCEPTION 'Invalid business role for product catalog.';
    END IF;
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

REVOKE ALL ON FUNCTION public.guard_products_ownership() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_products_ownership ON public.products;
CREATE TRIGGER trg_products_ownership
  BEFORE INSERT OR UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.guard_products_ownership();

-- ----------------------------------------------------------------------------
-- 4. Row-Level Security & Grants
-- ----------------------------------------------------------------------------
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS products_select_public_published ON public.products;
DROP POLICY IF EXISTS products_owner_all ON public.products;

REVOKE ALL ON TABLE public.products FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE public.products TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.products TO authenticated;
GRANT ALL ON TABLE public.products TO service_role;

-- Anyone can view published products (or owners can view all their own products including drafts)
CREATE POLICY products_select_public_published ON public.products
  FOR SELECT TO anon, authenticated
  USING (
    status = 'published'
    OR (
      auth.role() = 'authenticated'
      AND owner_id = auth.uid()
      AND EXISTS (
        SELECT 1 FROM public.business_profiles bp
        WHERE bp.id = business_profile_id AND bp.owner_id = auth.uid()
      )
    )
  );

-- Business owners can insert, update, delete their own products
CREATE POLICY products_owner_all ON public.products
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

COMMIT;
