-- ============================================================================
-- Growvia Phase 2C: Business Growth, Feed, Reviews & Collaboration Backend Migration
-- ============================================================================
-- IMPORTANT:
-- - Strictly additive: preserves ALL existing tables, columns, RLS policies,
--   functions, and triggers from Phase 1A through Phase 2B.
-- - Safe to re-run: drops only explicitly named policies, triggers, and constraints.
-- - Transaction-wrapped (BEGIN ... COMMIT): transactional atomicity.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Feed Posts Table
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.feed_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_profile_id UUID REFERENCES public.business_profiles(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL,
  author_role TEXT NOT NULL,
  business_name TEXT NOT NULL,
  location TEXT,
  post_type TEXT NOT NULL CHECK (post_type IN ('update', 'promotion', 'offer', 'collaboration')),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  offer_badge TEXT,
  linked_product_name TEXT,
  image_url TEXT,
  partners_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 2. Feed Reviews Table
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.feed_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES public.feed_posts(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL,
  author_role TEXT NOT NULL,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  text TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 3. Collaboration Opportunities Table
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.collaboration_opportunities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  brand_name TEXT NOT NULL,
  brand_role TEXT NOT NULL,
  location TEXT,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  deliverables TEXT NOT NULL,
  compensation TEXT NOT NULL,
  preferred_creator_niche TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'paused')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 4. Collaboration Requests Table
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.collaboration_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  opportunity_id UUID NOT NULL REFERENCES public.collaboration_opportunities(id) ON DELETE CASCADE,
  opportunity_title TEXT NOT NULL,
  brand_name TEXT NOT NULL,
  creator_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  creator_name TEXT NOT NULL,
  pitch_message TEXT NOT NULL,
  proposed_deliverables TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')),
  response_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 5. Supporting Indexes
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_feed_posts_owner ON public.feed_posts(owner_id);
CREATE INDEX IF NOT EXISTS idx_feed_posts_type ON public.feed_posts(post_type);
CREATE INDEX IF NOT EXISTS idx_feed_reviews_post ON public.feed_reviews(post_id);
CREATE INDEX IF NOT EXISTS idx_collab_opps_owner ON public.collaboration_opportunities(owner_id);
CREATE INDEX IF NOT EXISTS idx_collab_requests_opp ON public.collaboration_requests(opportunity_id);
CREATE INDEX IF NOT EXISTS idx_collab_requests_creator ON public.collaboration_requests(creator_user_id);

-- ----------------------------------------------------------------------------
-- 6. Row-Level Security & Grants
-- ----------------------------------------------------------------------------
ALTER TABLE public.feed_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feed_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collaboration_opportunities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collaboration_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS feed_posts_select ON public.feed_posts;
DROP POLICY IF EXISTS feed_posts_owner_all ON public.feed_posts;
DROP POLICY IF EXISTS feed_reviews_select ON public.feed_reviews;
DROP POLICY IF EXISTS feed_reviews_insert ON public.feed_reviews;
DROP POLICY IF EXISTS collab_opps_select ON public.collaboration_opportunities;
DROP POLICY IF EXISTS collab_opps_owner_all ON public.collaboration_opportunities;
DROP POLICY IF EXISTS collab_requests_select ON public.collaboration_requests;
DROP POLICY IF EXISTS collab_requests_insert ON public.collaboration_requests;
DROP POLICY IF EXISTS collab_requests_update ON public.collaboration_requests;

REVOKE ALL ON TABLE public.feed_posts FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.feed_reviews FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.collaboration_opportunities FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.collaboration_requests FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE public.feed_posts TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.feed_posts TO authenticated;

GRANT SELECT, INSERT ON TABLE public.feed_reviews TO anon, authenticated;

GRANT SELECT ON TABLE public.collaboration_opportunities TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.collaboration_opportunities TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.collaboration_requests TO authenticated;

GRANT ALL ON TABLE public.feed_posts TO service_role;
GRANT ALL ON TABLE public.feed_reviews TO service_role;
GRANT ALL ON TABLE public.collaboration_opportunities TO service_role;
GRANT ALL ON TABLE public.collaboration_requests TO service_role;

-- Policies
CREATE POLICY feed_posts_select ON public.feed_posts FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY feed_posts_owner_all ON public.feed_posts FOR ALL TO authenticated USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());

CREATE POLICY feed_reviews_select ON public.feed_reviews FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY feed_reviews_insert ON public.feed_reviews FOR INSERT TO authenticated WITH CHECK (author_id = auth.uid());

CREATE POLICY collab_opps_select ON public.collaboration_opportunities FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY collab_opps_owner_all ON public.collaboration_opportunities FOR ALL TO authenticated USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());

CREATE POLICY collab_requests_select ON public.collaboration_requests FOR SELECT TO authenticated USING (creator_user_id = auth.uid() OR EXISTS (SELECT 1 FROM public.collaboration_opportunities co WHERE co.id = opportunity_id AND co.owner_id = auth.uid()));
CREATE POLICY collab_requests_insert ON public.collaboration_requests FOR INSERT TO authenticated WITH CHECK (creator_user_id = auth.uid());
CREATE POLICY collab_requests_update ON public.collaboration_requests FOR UPDATE TO authenticated USING (creator_user_id = auth.uid() OR EXISTS (SELECT 1 FROM public.collaboration_opportunities co WHERE co.id = opportunity_id AND co.owner_id = auth.uid())) WITH CHECK (creator_user_id = auth.uid() OR EXISTS (SELECT 1 FROM public.collaboration_opportunities co WHERE co.id = opportunity_id AND co.owner_id = auth.uid()));

COMMIT;
