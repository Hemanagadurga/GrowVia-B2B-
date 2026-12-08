-- ============================================================================
-- Growvia Phase 1C: SQL Security & Privacy Verification Suite (Revised)
-- ============================================================================
-- IMPORTANT:
-- - DO NOT execute as a schema migration.
-- - PART A runs BEFORE applying phase_1c_wholesaler_business_profile.sql
--   (read-only baseline checks).
-- - PART B runs AFTER applying phase_1c_wholesaler_business_profile.sql
--   (Part B1 read-only catalog checks + Part B2 rollback-wrapped behavioral
--   security assertions).
-- - All negative assertions in Part B2 place ONLY the forbidden statement inside
--   BEGIN ... EXCEPTION and keep RAISE EXCEPTION 'FAIL ...' OUTSIDE the
--   exception handler so a test can NEVER swallow its own failure.
-- - Fixture UUIDs and emails are generated dynamically with gen_random_uuid()
--   to prevent collisions with existing records.
-- ============================================================================


-- ============================================================================
-- PART A: PRE-MIGRATION CHECKS (Run BEFORE applying Phase 1C migration)
-- ============================================================================

-- A1. Confirm Phase 1A–1B.5 core tables exist and have RLS enabled
SELECT
  c.relname AS table_name,
  c.relrowsecurity AS rls_enabled,
  c.relforcerowsecurity AS force_rls
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relname IN ('profiles', 'user_roles', 'business_profiles')
ORDER BY c.relname;

-- A2. Baseline snapshot of existing policies on profiles, user_roles, business_profiles
SELECT
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual,
  with_check
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN ('profiles', 'user_roles', 'business_profiles')
ORDER BY tablename, policyname;

-- A3. Confirm anon has NO SELECT/INSERT/UPDATE/DELETE grants on business_profiles
SELECT
  table_name,
  grantee,
  privilege_type
FROM information_schema.table_privileges
WHERE table_schema = 'public'
  AND table_name IN ('profiles', 'user_roles', 'business_profiles')
  AND grantee IN ('PUBLIC', 'anon', 'authenticated')
ORDER BY table_name, grantee, privilege_type;

-- A4. Inspect whether any Phase 1C tables or RPCs exist prior to migration
SELECT
  table_name
FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_name IN (
    'business_contact_preferences',
    'business_verifications',
    'platform_admins',
    'business_verification_audit_logs',
    'business_locations',
    'business_operating_settings',
    'business_delivery_methods'
  )
ORDER BY table_name;

SELECT
  p.proname AS function_name,
  pg_get_userbyid(p.proowner) AS owner_role,
  p.prosecdef AS is_security_definer
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname IN (
    'get_public_business_growprofile',
    'admin_review_business_verification'
  );


-- ============================================================================
-- PART B: POST-MIGRATION SECURITY & PRIVACY VERIFICATION
-- (Run AFTER applying phase_1c_wholesaler_business_profile.sql)
-- ============================================================================

-- B1. Read-Only Structural, Ownership & Privilege Audit
SELECT
  c.relname AS table_name,
  c.relrowsecurity AS rls_enabled
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relname IN (
    'business_contact_preferences',
    'business_verifications',
    'platform_admins',
    'business_verification_audit_logs',
    'business_locations',
    'business_operating_settings',
    'business_delivery_methods'
  )
ORDER BY c.relname;

SELECT
  table_name,
  grantee,
  privilege_type
FROM information_schema.table_privileges
WHERE table_schema = 'public'
  AND table_name IN (
    'business_contact_preferences',
    'business_verifications',
    'platform_admins',
    'business_verification_audit_logs',
    'business_locations',
    'business_operating_settings',
    'business_delivery_methods'
  )
  AND grantee IN ('PUBLIC', 'anon', 'authenticated')
ORDER BY table_name, grantee, privilege_type;

SELECT
  column_name,
  privilege_type
FROM information_schema.column_privileges
WHERE table_schema = 'public'
  AND table_name = 'business_verifications'
  AND grantee = 'authenticated'
  AND privilege_type IN ('INSERT', 'UPDATE')
ORDER BY privilege_type, column_name;

SELECT
  p.proname AS function_name,
  pg_get_userbyid(p.proowner) AS owner_role,
  p.prosecdef AS is_security_definer,
  p.proconfig AS function_settings,
  has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_can_exec,
  has_function_privilege('authenticated', p.oid, 'EXECUTE') AS auth_can_exec,
  has_function_privilege('service_role', p.oid, 'EXECUTE') AS service_role_can_exec
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname IN (
    'get_public_business_growprofile',
    'admin_review_business_verification',
    'guard_business_verification_write',
    'guard_phase1c_child_ownership'
  )
ORDER BY p.proname;


-- B2. End-to-End Behavioral Security Assertions (Wrapped in BEGIN ... ROLLBACK)
BEGIN;

DO $$
DECLARE
  v_owner_a   UUID := gen_random_uuid();
  v_user_b    UUID := gen_random_uuid();
  v_admin     UUID := gen_random_uuid();
  v_biz_id    UUID;
  v_loc_pub   UUID;
  v_ver_id    UUID;
  v_pub_json  JSONB;
  v_count     INTEGER;
  v_row_count INTEGER;
  v_rejected  BOOLEAN;
  v_err_msg   TEXT;
  v_status    TEXT;
  v_approved  TEXT;
  v_rev_notes TEXT;
  v_audit_rec RECORD;
  v_fn_owner  TEXT;
  v_fn_secdef BOOLEAN;
  v_fn_cfg    TEXT[];
BEGIN
  -- --------------------------------------------------------------------------
  -- 1) Verify SECURITY DEFINER ownership, search_path, and EXECUTE ACLs
  -- --------------------------------------------------------------------------
  SELECT pg_get_userbyid(p.proowner), p.prosecdef, p.proconfig
  INTO v_fn_owner, v_fn_secdef, v_fn_cfg
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND p.proname = 'admin_review_business_verification';

  IF v_fn_owner IS DISTINCT FROM 'postgres'
     OR v_fn_secdef IS NOT TRUE
     OR NOT ('search_path=pg_catalog, public, pg_temp' = ANY (COALESCE(v_fn_cfg, ARRAY[]::TEXT[]))) THEN
    RAISE EXCEPTION 'FAIL [fn_admin_security]: Unexpected owner (%), secdef (%), or search_path (%).',
      v_fn_owner, v_fn_secdef, v_fn_cfg;
  END IF;

  IF has_function_privilege('anon', 'public.admin_review_business_verification(uuid,text,text,text,uuid)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.admin_review_business_verification(uuid,text,text,text,uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'FAIL [fn_admin_acl]: anon or authenticated has EXECUTE on admin_review_business_verification.';
  END IF;

  SELECT pg_get_userbyid(p.proowner), p.prosecdef, p.proconfig
  INTO v_fn_owner, v_fn_secdef, v_fn_cfg
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND p.proname = 'get_public_business_growprofile';

  IF v_fn_owner IS DISTINCT FROM 'postgres'
     OR v_fn_secdef IS NOT TRUE
     OR NOT ('search_path=pg_catalog, public, pg_temp' = ANY (COALESCE(v_fn_cfg, ARRAY[]::TEXT[]))) THEN
    RAISE EXCEPTION 'FAIL [fn_public_security]: Unexpected owner (%), secdef (%), or search_path (%).',
      v_fn_owner, v_fn_secdef, v_fn_cfg;
  END IF;

  -- --------------------------------------------------------------------------
  -- 2) Seed collision-safe test fixtures (all rolled back at end)
  --    - Inserting into auth.users fires on_auth_user_created ->
  --      public.handle_new_auth_user(), which creates public.profiles with
  --      active_role = 'retailer' and onboarding_complete = false.
  --    - Insert matching public.user_roles rows BEFORE updating
  --      public.profiles.onboarding_complete = true so
  --      public.enforce_profile_role_integrity() is satisfied.
  -- --------------------------------------------------------------------------
  INSERT INTO auth.users (id, email)
  VALUES
    (v_owner_a, 'phase1c-owner-a-' || v_owner_a::text || '@test.invalid'),
    (v_user_b,  'phase1c-user-b-'  || v_user_b::text  || '@test.invalid'),
    (v_admin,   'phase1c-admin-'   || v_admin::text   || '@test.invalid');

  SELECT count(*) INTO v_count
  FROM public.profiles
  WHERE id IN (v_owner_a, v_user_b, v_admin);

  IF v_count <> 3 THEN
    RAISE EXCEPTION 'FAIL [fixture_profiles_trigger]: Expected 3 profiles created by on_auth_user_created, found %.', v_count;
  END IF;

  INSERT INTO public.user_roles (user_id, role)
  VALUES
    (v_owner_a, 'wholesaler'),
    (v_user_b,  'retailer'),
    (v_admin,   'customer')
  ON CONFLICT (user_id, role) DO NOTHING;

  UPDATE public.profiles
  SET active_role = 'wholesaler',
      onboarding_complete = true
  WHERE id = v_owner_a;

  UPDATE public.profiles
  SET active_role = 'retailer',
      onboarding_complete = true
  WHERE id = v_user_b;

  UPDATE public.profiles
  SET active_role = 'customer',
      onboarding_complete = true
  WHERE id = v_admin;

  INSERT INTO public.platform_admins (user_id, is_active, notes)
  VALUES (v_admin, true, 'Phase 1C security test admin');

  -- Note: business_profiles.location deliberately holds a full private warehouse address
  -- to prove get_public_business_growprofile() NEVER leaks business_profiles.location.
  -- Role 'wholesaler' matches the role assigned to v_owner_a in public.user_roles.
  INSERT INTO public.business_profiles (
    owner_id, role, business_name, logo, cover_image, introduction,
    category, location, contact_public, store_front_enabled
  ) VALUES (
    v_owner_a, 'wholesaler', 'Test Wholesale Co',
    'javascript:alert(1)', 'https://cdn.example.com/cover.jpg',
    'Public intro', 'FMCG', 'PRIVATE WAREHOUSE 99 SECRET LANE, BENGALURU 560058', true, true
  )
  RETURNING id INTO v_biz_id;

  -- --------------------------------------------------------------------------
  -- 3) Unpublished profile MUST return NULL to anon and non-owners
  -- --------------------------------------------------------------------------
  PERFORM set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  SET LOCAL ROLE anon;
  v_pub_json := public.get_public_business_growprofile(v_biz_id);
  RESET ROLE;
  IF v_pub_json IS NOT NULL THEN
    RAISE EXCEPTION 'FAIL [unpublished_no_prefs_anon]: Unpublished business returned non-NULL to anon.';
  END IF;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user_b::text, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  v_pub_json := public.get_public_business_growprofile(v_biz_id);
  RESET ROLE;
  IF v_pub_json IS NOT NULL THEN
    RAISE EXCEPTION 'FAIL [unpublished_no_prefs_auth]: Unpublished business returned non-NULL to non-owner.';
  END IF;

  -- --------------------------------------------------------------------------
  -- 4) Owner A legitimate writes (contact prefs unpublished, locations, delivery)
  -- --------------------------------------------------------------------------
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_owner_a::text, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;

  INSERT INTO public.business_contact_preferences (
    business_profile_id, owner_id, business_phone, business_email,
    website_url, whatsapp_number, wholesale_inquiry_note,
    public_location_summary,
    show_phone_publicly, show_email_publicly, show_website_publicly,
    is_public_published
  ) VALUES (
    v_biz_id, v_owner_a, '+91 9800000001', 'public@test.invalid',
    'https://test.invalid', '+91 9999999999', 'PRIVATE WHOLESALE MOQ',
    NULL,
    true, false, true, false
  );

  INSERT INTO public.business_locations (
    business_profile_id, owner_id, location_type, label, address_line1, city, state, phone, visibility
  ) VALUES
    (v_biz_id, v_owner_a, 'head_office', 'Public Showroom', '10 MG Road', 'Bengaluru', 'Karnataka', '+91 8000000000', 'public')
  RETURNING id INTO v_loc_pub;

  INSERT INTO public.business_locations (
    business_profile_id, owner_id, location_type, label, address_line1, city, state, phone, visibility
  ) VALUES
    (v_biz_id, v_owner_a, 'warehouse', 'Private Godown', 'Secret Plot 9', 'Bengaluru', 'Karnataka', '+91 7000000000', 'owner_private'),
    (v_biz_id, v_owner_a, 'warehouse', 'Trade Depot', 'Wholesale Yard 4', 'Bengaluru', 'Karnataka', '+91 6000000000', 'wholesale_only');

  INSERT INTO public.business_delivery_methods (
    business_profile_id, owner_id, method_type, title, is_active, visibility
  ) VALUES
    (v_biz_id, v_owner_a, 'local_delivery', 'Public City Delivery', true, 'public'),
    (v_biz_id, v_owner_a, 'pan_india', 'Wholesale Bulk Freight', true, 'wholesale_only'),
    (v_biz_id, v_owner_a, 'pickup', 'Inactive Public Pickup', false, 'public');

  -- Still unpublished (is_public_published = false) => anon RPC MUST return NULL
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  SET LOCAL ROLE anon;
  v_pub_json := public.get_public_business_growprofile(v_biz_id);
  RESET ROLE;
  IF v_pub_json IS NOT NULL THEN
    RAISE EXCEPTION 'FAIL [unpublished_flag_false]: Unpublished business with prefs returned non-NULL to anon.';
  END IF;

  -- --------------------------------------------------------------------------
  -- 5) Owner verification self-approval, reviewer-field tampering, GUC spoof & DELETE blocks
  -- --------------------------------------------------------------------------
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_owner_a::text, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;

  -- 5a) Owner INSERT with status = 'approved' MUST fail
  v_rejected := false;
  BEGIN
    INSERT INTO public.business_verifications (
      business_profile_id, owner_id, requested_level, status, gstin_number
    ) VALUES (
      v_biz_id, v_owner_a, 'wholesale_verified', 'approved', '29ABCDE1234F1Z5'
    );
  EXCEPTION
    WHEN insufficient_privilege OR check_violation OR raise_exception THEN
      v_rejected := true;
  END;
  IF NOT v_rejected THEN
    RAISE EXCEPTION 'FAIL [owner_insert_approved]: Owner inserted status = approved.';
  END IF;

  -- 5b) Owner INSERT specifying approved_level MUST fail (column privilege revoked)
  v_rejected := false;
  BEGIN
    INSERT INTO public.business_verifications (
      business_profile_id, owner_id, requested_level, approved_level, status
    ) VALUES (
      v_biz_id, v_owner_a, 'wholesale_verified', 'wholesale_verified', 'pending'
    );
  EXCEPTION
    WHEN insufficient_privilege OR check_violation OR raise_exception THEN
      v_rejected := true;
  END;
  IF NOT v_rejected THEN
    RAISE EXCEPTION 'FAIL [owner_insert_approved_level]: Owner set approved_level on INSERT.';
  END IF;

  -- 5c) Legitimate owner submission as 'pending' succeeds
  INSERT INTO public.business_verifications (
    business_profile_id, owner_id, requested_level, status, gstin_number,
    evidence_items, submitted_at
  ) VALUES (
    v_biz_id, v_owner_a, 'wholesale_verified', 'pending', '29ABCDE1234F1Z5',
    '[{"id":"e1","evidence_type":"registration_evidence","document_label":"Reg Doc"}]'::jsonb,
    now()
  )
  RETURNING id INTO v_ver_id;

  -- 5d) Owner attempt to bypass trigger by calling set_config('growvia.internal_admin_review', 'on') MUST fail
  PERFORM set_config('growvia.internal_admin_review', 'on', true);
  v_rejected := false;
  BEGIN
    UPDATE public.business_verifications
    SET status = 'approved'
    WHERE id = v_ver_id;
  EXCEPTION
    WHEN insufficient_privilege OR check_violation OR raise_exception THEN
      v_rejected := true;
  END;
  IF NOT v_rejected THEN
    RAISE EXCEPTION 'FAIL [guc_bypass_status]: Owner approved verification via custom GUC set_config!';
  END IF;

  -- 5e) Owner attempt to spoof request.jwt.claims role = service_role while ROLE authenticated MUST fail.
  --     Include sub = v_owner_a so auth.uid() matches the owner's verification row in RLS USING,
  --     ensuring the UPDATE reaches BEFORE UPDATE trigger guard_business_verification_write().
  --     Catch ONLY P0001 (raise_exception) and assert the exact trigger SQLERRM so RLS or CHECK
  --     constraint errors can never be mistaken for the expected trigger rejection.
  PERFORM set_config(
    'request.jwt.claims',
    json_build_object('sub', v_owner_a::text, 'role', 'service_role')::text,
    true
  );
  v_row_count := 0;
  v_rejected := false;
  v_err_msg := NULL;
  BEGIN
    UPDATE public.business_verifications
    SET status = 'approved'
    WHERE id = v_ver_id;
    GET DIAGNOSTICS v_row_count = ROW_COUNT;
  EXCEPTION
    WHEN raise_exception THEN
      v_rejected := true;
      v_err_msg := SQLERRM;
  END;
  -- Restore authentic JWT claim for owner A even when the expected exception is caught
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_owner_a::text, 'role', 'authenticated')::text, true);
  IF NOT v_rejected
     OR v_row_count <> 0
     OR v_err_msg IS DISTINCT FROM 'Owners can only submit or resubmit verification requests with status pending.' THEN
    RAISE EXCEPTION 'FAIL [jwt_claim_spoof]: Owner bypassed trigger or unexpected error (rejected=%, rows=%, errmsg=%)!',
      v_rejected, v_row_count, v_err_msg;
  END IF;

  -- 5f) Owner attempt to modify reviewer-controlled columns (approved_level / reviewer_notes / reviewed_at / reviewed_by) MUST fail
  v_rejected := false;
  BEGIN
    UPDATE public.business_verifications SET approved_level = 'trusted_wholesale_partner' WHERE id = v_ver_id;
  EXCEPTION
    WHEN insufficient_privilege THEN
      v_rejected := true;
  END;
  IF NOT v_rejected THEN
    RAISE EXCEPTION 'FAIL [owner_update_approved_level]: Owner updated approved_level!';
  END IF;

  v_rejected := false;
  BEGIN
    UPDATE public.business_verifications SET reviewer_notes = 'Self-approved note' WHERE id = v_ver_id;
  EXCEPTION
    WHEN insufficient_privilege THEN
      v_rejected := true;
  END;
  IF NOT v_rejected THEN
    RAISE EXCEPTION 'FAIL [owner_update_reviewer_notes]: Owner updated reviewer_notes!';
  END IF;

  v_rejected := false;
  BEGIN
    UPDATE public.business_verifications SET reviewed_at = now() WHERE id = v_ver_id;
  EXCEPTION
    WHEN insufficient_privilege THEN
      v_rejected := true;
  END;
  IF NOT v_rejected THEN
    RAISE EXCEPTION 'FAIL [owner_update_reviewed_at]: Owner updated reviewed_at!';
  END IF;

  v_rejected := false;
  BEGIN
    UPDATE public.business_verifications SET reviewed_by = v_owner_a WHERE id = v_ver_id;
  EXCEPTION
    WHEN insufficient_privilege THEN
      v_rejected := true;
  END;
  IF NOT v_rejected THEN
    RAISE EXCEPTION 'FAIL [owner_update_reviewed_by]: Owner updated reviewed_by!';
  END IF;

  -- 5g) Owner DELETE on verification history MUST fail
  v_rejected := false;
  BEGIN
    DELETE FROM public.business_verifications WHERE id = v_ver_id;
  EXCEPTION
    WHEN insufficient_privilege THEN
      v_rejected := true;
  END;
  IF NOT v_rejected THEN
    RAISE EXCEPTION 'FAIL [owner_delete_verification]: Owner deleted verification record!';
  END IF;

  -- --------------------------------------------------------------------------
  -- 6) Cross-user & anonymous unauthorized access checks
  -- --------------------------------------------------------------------------
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user_b::text, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;

  SELECT count(*) INTO v_count FROM public.business_locations WHERE business_profile_id = v_biz_id;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'FAIL [cross_user_locations_select]: User B read Owner A locations.';
  END IF;

  SELECT count(*) INTO v_count FROM public.business_verifications WHERE business_profile_id = v_biz_id;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'FAIL [cross_user_verifications_select]: User B read Owner A verifications.';
  END IF;

  SELECT count(*) INTO v_count FROM public.business_profiles WHERE id = v_biz_id;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'FAIL [cross_user_business_profiles_select]: User B read Owner A business_profile.';
  END IF;

  -- Cross-user INSERT MUST fail RLS WITH CHECK
  v_rejected := false;
  BEGIN
    INSERT INTO public.business_locations (
      business_profile_id, owner_id, location_type, label, address_line1, city, state
    ) VALUES (
      v_biz_id, v_user_b, 'branch', 'Hijack Branch', '1 Evil St', 'City', 'State'
    );
  EXCEPTION
    WHEN insufficient_privilege OR raise_exception THEN
      v_rejected := true;
  END;
  IF NOT v_rejected THEN
    RAISE EXCEPTION 'FAIL [cross_user_location_insert]: User B inserted location on Owner A business!';
  END IF;

  -- Cross-user UPDATE affects 0 rows
  UPDATE public.business_locations SET label = 'Tampered' WHERE id = v_loc_pub;
  GET DIAGNOSTICS v_row_count = ROW_COUNT;
  IF v_row_count <> 0 THEN
    RAISE EXCEPTION 'FAIL [cross_user_location_update]: User B updated Owner A location (% rows)!', v_row_count;
  END IF;

  -- Non-admin authenticated user cannot read platform_admins or audit logs
  v_rejected := false;
  BEGIN
    PERFORM count(*) FROM public.platform_admins;
  EXCEPTION
    WHEN insufficient_privilege THEN
      v_rejected := true;
  END;
  IF NOT v_rejected THEN
    RAISE EXCEPTION 'FAIL [auth_read_platform_admins]: Authenticated user queried platform_admins!';
  END IF;

  v_rejected := false;
  BEGIN
    PERFORM count(*) FROM public.business_verification_audit_logs;
  EXCEPTION
    WHEN insufficient_privilege THEN
      v_rejected := true;
  END;
  IF NOT v_rejected THEN
    RAISE EXCEPTION 'FAIL [auth_read_audit_logs]: Authenticated user queried verification audit logs!';
  END IF;

  -- Non-admin authenticated user cannot execute admin_review_business_verification
  v_rejected := false;
  BEGIN
    PERFORM public.admin_review_business_verification(v_ver_id, 'approved', 'trusted_wholesale_partner', 'hack', v_user_b);
  EXCEPTION
    WHEN insufficient_privilege OR raise_exception THEN
      v_rejected := true;
  END;
  IF NOT v_rejected THEN
    RAISE EXCEPTION 'FAIL [non_admin_rpc_exec]: Authenticated non-admin executed admin_review_business_verification!';
  END IF;

  -- Anonymous user cannot query Phase 1C tables or business_profiles directly
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  SET LOCAL ROLE anon;

  v_rejected := false;
  BEGIN
    PERFORM count(*) FROM public.business_locations;
  EXCEPTION
    WHEN insufficient_privilege THEN
      v_rejected := true;
  END;
  IF NOT v_rejected THEN
    RAISE EXCEPTION 'FAIL [anon_read_locations]: anon queried business_locations!';
  END IF;

  v_rejected := false;
  BEGIN
    PERFORM count(*) FROM public.business_profiles;
  EXCEPTION
    WHEN insufficient_privilege THEN
      v_rejected := true;
  END;
  IF NOT v_rejected THEN
    RAISE EXCEPTION 'FAIL [anon_read_business_profiles]: anon queried business_profiles!';
  END IF;

  -- --------------------------------------------------------------------------
  -- 7) Server-side admin review (under actual service_role), audit log, resubmission & immutability
  -- --------------------------------------------------------------------------
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);
  SET LOCAL ROLE service_role;

  -- Verify service_role runtime access to admin/verification/audit tables
  SELECT count(*) INTO v_count
  FROM public.platform_admins
  WHERE user_id = v_admin AND is_active = true;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'FAIL [service_role_platform_admins_select]: service_role could not verify active admin.';
  END IF;

  SELECT count(*) INTO v_count
  FROM public.business_verifications
  WHERE id = v_ver_id;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'FAIL [service_role_verifications_select]: service_role could not read business_verifications.';
  END IF;

  -- Confirm unauthorized Section 6 attempts produced 0 audit log rows
  SELECT count(*) INTO v_count
  FROM public.business_verification_audit_logs
  WHERE verification_id = v_ver_id;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'FAIL [audit_log_pre_admin]: Expected 0 audit logs before admin review, found %.', v_count;
  END IF;

  -- 7a) Non-admin reviewer_user_id passed under service_role MUST be rejected & create 0 audit logs
  v_rejected := false;
  BEGIN
    PERFORM public.admin_review_business_verification(v_ver_id, 'approved', 'wholesale_verified', 'not admin', v_user_b);
  EXCEPTION
    WHEN raise_exception THEN
      v_rejected := true;
  END;
  IF NOT v_rejected THEN
    RAISE EXCEPTION 'FAIL [non_admin_reviewer_id]: Non-admin user_id accepted by admin_review_business_verification!';
  END IF;

  SELECT count(*) INTO v_count
  FROM public.business_verification_audit_logs
  WHERE verification_id = v_ver_id;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'FAIL [audit_log_rejected_admin]: Rejected admin review created % audit log rows!', v_count;
  END IF;

  -- 7b) Active platform_admin requires resubmission -> audit log recorded -> owner resubmits as pending
  PERFORM public.admin_review_business_verification(
    v_ver_id, 'resubmission_required', NULL, 'Upload clearer registration certificate', v_admin
  );

  SELECT count(*) INTO v_count
  FROM public.business_verification_audit_logs
  WHERE verification_id = v_ver_id;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'FAIL [audit_log_resubmission_count]: Expected 1 audit log row, found %.', v_count;
  END IF;

  SELECT * INTO v_audit_rec
  FROM public.business_verification_audit_logs
  WHERE verification_id = v_ver_id
    AND new_status = 'resubmission_required';
  IF v_audit_rec.business_profile_id IS DISTINCT FROM v_biz_id
     OR v_audit_rec.actor_user_id IS DISTINCT FROM v_admin
     OR v_audit_rec.actor_role IS DISTINCT FROM 'platform_admin'
     OR v_audit_rec.previous_status IS DISTINCT FROM 'pending'
     OR v_audit_rec.approved_level IS NOT NULL
     OR v_audit_rec.reviewer_notes IS DISTINCT FROM 'Upload clearer registration certificate' THEN
    RAISE EXCEPTION 'FAIL [audit_log_resubmission_fields]: Unexpected audit log entry for resubmission_required.';
  END IF;

  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_owner_a::text, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;

  -- Owner also must not be able to query business_verification_audit_logs directly
  v_rejected := false;
  BEGIN
    PERFORM count(*) FROM public.business_verification_audit_logs;
  EXCEPTION
    WHEN insufficient_privilege THEN
      v_rejected := true;
  END;
  IF NOT v_rejected THEN
    RAISE EXCEPTION 'FAIL [owner_read_audit_logs]: Authenticated owner queried verification audit logs!';
  END IF;

  UPDATE public.business_verifications
  SET status = 'pending', submission_notes = 'Uploaded clearer certificate'
  WHERE id = v_ver_id;
  GET DIAGNOSTICS v_row_count = ROW_COUNT;
  IF v_row_count <> 1 THEN
    RAISE EXCEPTION 'FAIL [owner_resubmit]: Owner could not resubmit resubmission_required verification.';
  END IF;

  -- Confirm reviewer_notes was preserved and approved_level stayed NULL
  SELECT status, approved_level, reviewer_notes
  INTO v_status, v_approved, v_rev_notes
  FROM public.business_verifications WHERE id = v_ver_id;
  IF v_status <> 'pending' OR v_approved IS NOT NULL OR v_rev_notes <> 'Upload clearer registration certificate' THEN
    RAISE EXCEPTION 'FAIL [owner_resubmit_state]: Unexpected post-resubmit state (% / % / %).',
      v_status, v_approved, v_rev_notes;
  END IF;

  -- 7c) Admin approves verification under service_role -> audit log recorded -> record immutable for owner
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);
  SET LOCAL ROLE service_role;
  PERFORM public.admin_review_business_verification(
    v_ver_id, 'approved', 'wholesale_verified', 'Verified via admin review', v_admin
  );

  SELECT count(*) INTO v_count
  FROM public.business_verification_audit_logs
  WHERE verification_id = v_ver_id;
  IF v_count <> 2 THEN
    RAISE EXCEPTION 'FAIL [audit_log_approved_count]: Expected 2 audit log rows, found %.', v_count;
  END IF;

  SELECT * INTO v_audit_rec
  FROM public.business_verification_audit_logs
  WHERE verification_id = v_ver_id
    AND new_status = 'approved';
  IF v_audit_rec.business_profile_id IS DISTINCT FROM v_biz_id
     OR v_audit_rec.actor_user_id IS DISTINCT FROM v_admin
     OR v_audit_rec.actor_role IS DISTINCT FROM 'platform_admin'
     OR v_audit_rec.previous_status IS DISTINCT FROM 'pending'
     OR v_audit_rec.approved_level IS DISTINCT FROM 'wholesale_verified'
     OR v_audit_rec.reviewer_notes IS DISTINCT FROM 'Verified via admin review' THEN
    RAISE EXCEPTION 'FAIL [audit_log_approved_fields]: Unexpected audit log entry for approved.';
  END IF;

  -- Owner attempts to modify approved verification record -> MUST fail or affect 0 rows
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_owner_a::text, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  v_row_count := 0;
  v_rejected := false;
  BEGIN
    UPDATE public.business_verifications
    SET status = 'pending', requested_level = 'trusted_wholesale_partner'
    WHERE id = v_ver_id;
    GET DIAGNOSTICS v_row_count = ROW_COUNT;
  EXCEPTION
    WHEN insufficient_privilege OR check_violation OR raise_exception THEN
      v_rejected := true;
  END;

  IF NOT v_rejected AND v_row_count > 0 THEN
    RAISE EXCEPTION 'FAIL [approved_immutability]: Owner modified approved verification (% rows)!', v_row_count;
  END IF;

  RESET ROLE;
  SELECT status, approved_level
  INTO v_status, v_approved
  FROM public.business_verifications WHERE id = v_ver_id;
  IF v_status <> 'approved' OR v_approved <> 'wholesale_verified' THEN
    RAISE EXCEPTION 'FAIL [approved_state_altered]: Approved verification changed unexpectedly (% / %).',
      v_status, v_approved;
  END IF;

  SELECT count(*) INTO v_count
  FROM public.business_verification_audit_logs
  WHERE verification_id = v_ver_id;
  IF v_count <> 2 THEN
    RAISE EXCEPTION 'FAIL [audit_log_after_tamper]: Audit log count changed unexpectedly to %.', v_count;
  END IF;

  -- --------------------------------------------------------------------------
  -- 8) Published GrowProfile, Location Privacy & Contact Privacy Verification
  -- --------------------------------------------------------------------------
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_owner_a::text, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;

  -- 8a) Oversized public_location_summary (> 120 chars) MUST fail CHECK constraint
  v_rejected := false;
  BEGIN
    UPDATE public.business_contact_preferences
    SET public_location_summary = repeat('A', 121)
    WHERE business_profile_id = v_biz_id;
  EXCEPTION
    WHEN check_violation THEN
      v_rejected := true;
  END;
  IF NOT v_rejected THEN
    RAISE EXCEPTION 'FAIL [public_location_summary_max_len]: Accepted public_location_summary over 120 characters!';
  END IF;

  UPDATE public.business_contact_preferences
  SET is_public_published = true, published_at = now()
  WHERE business_profile_id = v_biz_id;

  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  SET LOCAL ROLE anon;
  v_pub_json := public.get_public_business_growprofile(v_biz_id);
  RESET ROLE;

  IF v_pub_json IS NULL THEN
    RAISE EXCEPTION 'FAIL [published_null]: Published profile returned NULL to anon.';
  END IF;
  IF (v_pub_json->>'logo') IS NOT NULL THEN
    RAISE EXCEPTION 'FAIL [unsafe_logo_url]: Unsafe javascript: logo URL was not stripped.';
  END IF;
  IF (v_pub_json->>'verified_trust_level') IS DISTINCT FROM 'wholesale_verified' THEN
    RAISE EXCEPTION 'FAIL [trust_level]: Expected wholesale_verified, got %.', v_pub_json->>'verified_trust_level';
  END IF;
  -- primary_location_summary MUST come from public location city/state ('Bengaluru, Karnataka'),
  -- NOT raw business_profiles.location ('PRIVATE WAREHOUSE 99 SECRET LANE, BENGALURU 560058')!
  IF (v_pub_json->>'primary_location_summary') IS DISTINCT FROM 'Bengaluru, Karnataka' THEN
    RAISE EXCEPTION 'FAIL [location_summary_privacy]: Expected Bengaluru, Karnataka, got %.', v_pub_json->>'primary_location_summary';
  END IF;
  IF (v_pub_json->'public_contact'->>'phone') IS DISTINCT FROM '+91 9800000001'
     OR (v_pub_json->'public_contact'->>'email') IS NOT NULL
     OR (v_pub_json->'public_locations'->0->>'phone') IS DISTINCT FROM '+91 8000000000' THEN
    RAISE EXCEPTION 'FAIL [public_contact_toggles]: Unexpected public_contact or public location phone output.';
  END IF;
  IF jsonb_array_length(v_pub_json->'public_locations') <> 1
     OR (v_pub_json->'public_locations'->0->>'label') <> 'Public Showroom' THEN
    RAISE EXCEPTION 'FAIL [public_locations_filter]: Private or wholesale-only locations leaked.';
  END IF;
  IF jsonb_array_length(v_pub_json->'public_delivery_methods') <> 1
     OR (v_pub_json->'public_delivery_methods'->0->>'title') <> 'Public City Delivery' THEN
    RAISE EXCEPTION 'FAIL [public_delivery_filter]: Wholesale-only or inactive delivery method leaked.';
  END IF;
  IF position('PRIVATE WAREHOUSE 99 SECRET LANE' in v_pub_json::text) > 0
     OR position('29ABCDE1234F1Z5' in v_pub_json::text) > 0
     OR position('PRIVATE WHOLESALE MOQ' in v_pub_json::text) > 0
     OR position('9999999999' in v_pub_json::text) > 0
     OR position('Private Godown' in v_pub_json::text) > 0
     OR position('Trade Depot' in v_pub_json::text) > 0 THEN
    RAISE EXCEPTION 'FAIL [sensitive_leak]: Restricted address, GSTIN, or wholesale data leaked into RPC JSON.';
  END IF;

  -- Test contact_public = false suppresses ALL public contact fields & location phone
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_owner_a::text, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  UPDATE public.business_profiles SET contact_public = false WHERE id = v_biz_id;
  RESET ROLE;

  PERFORM set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  SET LOCAL ROLE anon;
  v_pub_json := public.get_public_business_growprofile(v_biz_id);
  RESET ROLE;

  IF (v_pub_json->'public_contact'->>'phone') IS NOT NULL
     OR (v_pub_json->'public_contact'->>'email') IS NOT NULL
     OR (v_pub_json->'public_contact'->>'website_url') IS NOT NULL
     OR (v_pub_json->'public_locations'->0->>'phone') IS NOT NULL THEN
    RAISE EXCEPTION 'FAIL [contact_public_false]: Contact channels or location phone leaked when contact_public = false.';
  END IF;

  RAISE NOTICE 'ALL PHASE 1C SQL SECURITY TESTS PASSED';
END;
$$;

ROLLBACK;
