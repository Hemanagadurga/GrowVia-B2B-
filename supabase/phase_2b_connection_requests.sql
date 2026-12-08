-- ============================================================================
-- Growvia Phase 2B: Retailer-Wholesaler Connection Requests Backend Migration
-- ============================================================================
-- IMPORTANT:
-- - Strictly additive: preserves ALL existing tables, columns, RLS policies,
--   functions, and triggers from Phase 1A through Phase 2A.
-- - Safe to re-run: drops only explicitly named policies, triggers, and constraints.
-- - Transaction-wrapped (BEGIN ... COMMIT): transactional atomicity.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Connection Requests Table
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.connection_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  retailer_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  retailer_business_id UUID REFERENCES public.business_profiles(id) ON DELETE SET NULL,
  retailer_business_name TEXT NOT NULL,
  retailer_location TEXT,
  retailer_is_demo_seeded BOOLEAN NOT NULL DEFAULT false,
  supplier_id UUID NOT NULL REFERENCES public.business_profiles(id) ON DELETE CASCADE,
  supplier_name TEXT NOT NULL,
  supplier_owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  supplier_is_demo_seeded BOOLEAN NOT NULL DEFAULT false,
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  product_name TEXT,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')),
  response_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Ensure additive columns exist
ALTER TABLE public.connection_requests
  ADD COLUMN IF NOT EXISTS retailer_business_id UUID REFERENCES public.business_profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS retailer_business_name TEXT NOT NULL DEFAULT 'Retailer Business',
  ADD COLUMN IF NOT EXISTS supplier_id UUID,
  ADD COLUMN IF NOT EXISTS supplier_owner_id UUID,
  ADD COLUMN IF NOT EXISTS product_id UUID,
  ADD COLUMN IF NOT EXISTS response_note TEXT;

-- ----------------------------------------------------------------------------
-- 2. Supporting Indexes
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_connection_requests_retailer_user
  ON public.connection_requests(retailer_user_id);
CREATE INDEX IF NOT EXISTS idx_connection_requests_retailer_business
  ON public.connection_requests(retailer_business_id);
CREATE INDEX IF NOT EXISTS idx_connection_requests_supplier_business
  ON public.connection_requests(supplier_id);
CREATE INDEX IF NOT EXISTS idx_connection_requests_supplier_owner
  ON public.connection_requests(supplier_owner_id);
CREATE INDEX IF NOT EXISTS idx_connection_requests_status
  ON public.connection_requests(status);

-- ----------------------------------------------------------------------------
-- 3. Trigger Guard (Timestamp & Ownership Validation)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_connection_requests_write()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_supplier_owner UUID;
BEGIN
  SELECT bp.owner_id INTO v_supplier_owner
  FROM public.business_profiles bp
  WHERE bp.id = NEW.supplier_id;

  IF v_supplier_owner IS NULL THEN
    RAISE EXCEPTION 'Referenced supplier business_profile_id does not exist.';
  END IF;

  IF NEW.supplier_owner_id IS DISTINCT FROM v_supplier_owner THEN
    RAISE EXCEPTION 'supplier_owner_id must match the owner of the supplier business profile.';
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NEW.retailer_user_id IS DISTINCT FROM OLD.retailer_user_id THEN
      RAISE EXCEPTION 'retailer_user_id cannot be reassigned.';
    END IF;
    IF NEW.supplier_id IS DISTINCT FROM OLD.supplier_id THEN
      RAISE EXCEPTION 'supplier_id cannot be reassigned.';
    END IF;
  END IF;

  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_connection_requests_write() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_connection_requests_guard ON public.connection_requests;
CREATE TRIGGER trg_connection_requests_guard
  BEFORE INSERT OR UPDATE ON public.connection_requests
  For EACH ROW EXECUTE FUNCTION public.guard_connection_requests_write();

-- ----------------------------------------------------------------------------
-- 4. Row-Level Security & Grants
-- ----------------------------------------------------------------------------
ALTER TABLE public.connection_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS connection_requests_select_policy ON public.connection_requests;
DROP POLICY IF EXISTS connection_requests_insert_policy ON public.connection_requests;
DROP POLICY IF EXISTS connection_requests_update_policy ON public.connection_requests;
DROP POLICY IF EXISTS connection_requests_delete_policy ON public.connection_requests;

REVOKE ALL ON TABLE public.connection_requests FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.connection_requests TO authenticated;
GRANT ALL ON TABLE public.connection_requests TO service_role;

-- Retailers can view their own sent requests; Suppliers can view incoming requests addressed to their businesses
CREATE POLICY connection_requests_select_policy ON public.connection_requests
  FOR SELECT TO authenticated
  USING (
    retailer_user_id = auth.uid()
    OR supplier_owner_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.business_profiles bp
      WHERE bp.id = supplier_id AND bp.owner_id = auth.uid()
    )
  );

-- Retailers can create connection requests as themselves
CREATE POLICY connection_requests_insert_policy ON public.connection_requests
  FOR INSERT TO authenticated
  WITH CHECK (
    retailer_user_id = auth.uid()
    AND status = 'pending'
    AND EXISTS (
      SELECT 1 FROM public.business_profiles bp
      WHERE bp.id = supplier_id
    )
  );

-- Retailers can resubmit pending/declined requests; Suppliers (wholesalers) can accept or decline requests addressed to them
CREATE POLICY connection_requests_update_policy ON public.connection_requests
  FOR UPDATE TO authenticated
  USING (
    retailer_user_id = auth.uid()
    OR supplier_owner_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.business_profiles bp
      WHERE bp.id = supplier_id AND bp.owner_id = auth.uid()
    )
  )
  WITH CHECK (
    retailer_user_id = auth.uid()
    OR supplier_owner_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.business_profiles bp
      WHERE bp.id = supplier_id AND bp.owner_id = auth.uid()
    )
  );

-- Retailers or suppliers can delete/withdraw requests if needed
CREATE POLICY connection_requests_delete_policy ON public.connection_requests
  FOR DELETE TO authenticated
  USING (
    retailer_user_id = auth.uid()
    OR supplier_owner_id = auth.uid()
  );

COMMIT;
