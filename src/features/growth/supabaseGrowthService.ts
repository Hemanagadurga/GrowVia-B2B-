import { getOptionalSupabaseClient } from '../../lib/supabase';
import type {
  CollaborationOpportunity,
  CollaborationRequest,
  FeedPost,
  FeedPostType,
  BusinessReview,
} from '../../types/growviaApp';
import type { GrowviaRole } from '../../types/growvia';

export async function fetchFeedPostsFromSupabase(): Promise<FeedPost[]> {
  const client = getOptionalSupabaseClient();
  if (!client) {
    return [];
  }

  try {
    const { data: postsData, error: postsError } = await client
      .from('feed_posts')
      .select('*')
      .order('created_at', { ascending: false });

    if (postsError || !postsData) {
      return [];
    }

    const { data: reviewsData } = await client
      .from('feed_reviews')
      .select('*')
      .order('created_at', { ascending: true });

    const reviewsByPostId = new Map<string, BusinessReview[]>();
    if (reviewsData) {
      for (const rev of reviewsData as any[]) {
        const list = reviewsByPostId.get(rev.post_id) ?? [];
        list.push({
          id: rev.id,
          author_name: rev.author_name,
          author_role: rev.author_role as GrowviaRole,
          rating: Number(rev.rating ?? 5),
          text: rev.text,
          created_at: rev.created_at,
          is_demo_seeded: false,
        });
        reviewsByPostId.set(rev.post_id, list);
      }
    }

    return (postsData as any[]).map((row) => ({
      id: row.id,
      author_id: row.owner_id,
      author_name: row.author_name,
      author_role: row.author_role as GrowviaRole,
      business_id: row.business_profile_id ?? null,
      business_name: row.business_name,
      location: row.location ?? 'India',
      post_type: row.post_type as FeedPostType,
      title: row.title,
      body: row.body,
      offer_badge: row.offer_badge ?? null,
      linked_product_name: row.linked_product_name ?? null,
      image_url: row.image_url ?? null,
      partners_count: Number(row.partners_count ?? 0),
      reviews: reviewsByPostId.get(row.id) ?? [],
      created_at: row.created_at,
      is_demo_seeded: false,
    }));
  } catch {
    return [];
  }
}

export async function createFeedPostInSupabase(params: {
  ownerId: string;
  authorName: string;
  authorRole: GrowviaRole;
  businessId?: string | null;
  businessName: string;
  location: string;
  post_type: FeedPostType;
  title: string;
  body: string;
  offer_badge?: string;
  linked_product_name?: string;
  image_url?: string | null;
}): Promise<{ ok: boolean; post: FeedPost | null; errorMessage: string | null }> {
  const client = getOptionalSupabaseClient();
  if (!client) {
    return { ok: false, post: null, errorMessage: 'Supabase is not configured or available.' };
  }

  const payload = {
    business_profile_id: params.businessId ?? null,
    owner_id: params.ownerId,
    author_name: params.authorName,
    author_role: params.authorRole,
    business_name: params.businessName,
    location: params.location,
    post_type: params.post_type,
    title: params.title.trim(),
    body: params.body.trim(),
    offer_badge: params.offer_badge?.trim() || null,
    linked_product_name: params.linked_product_name?.trim() || null,
    image_url: params.image_url ?? null,
    partners_count: 0,
    updated_at: new Date().toISOString(),
  };

  try {
    const { data, error } = await client
      .from('feed_posts')
      .insert([payload])
      .select()
      .single();

    if (error || !data) {
      return { ok: false, post: null, errorMessage: error?.message ?? 'Failed to publish post.' };
    }

    const created: FeedPost = {
      id: data.id,
      author_id: data.owner_id,
      author_name: data.author_name,
      author_role: data.author_role as GrowviaRole,
      business_id: data.business_profile_id ?? null,
      business_name: data.business_name,
      location: data.location ?? 'India',
      post_type: data.post_type as FeedPostType,
      title: data.title,
      body: data.body,
      offer_badge: data.offer_badge ?? null,
      linked_product_name: data.linked_product_name ?? null,
      image_url: data.image_url ?? null,
      partners_count: Number(data.partners_count ?? 0),
      reviews: [],
      created_at: data.created_at,
      is_demo_seeded: false,
    };

    return { ok: true, post: created, errorMessage: null };
  } catch (err: any) {
    return { ok: false, post: null, errorMessage: err?.message ?? 'Unexpected error publishing post.' };
  }
}

export async function addReviewToPostInSupabase(params: {
  postId: string;
  authorId: string;
  authorName: string;
  authorRole: GrowviaRole;
  rating: number;
  text: string;
}): Promise<{ ok: boolean; review: BusinessReview | null; errorMessage: string | null }> {
  const client = getOptionalSupabaseClient();
  if (!client) {
    return { ok: false, review: null, errorMessage: 'Supabase is not configured or available.' };
  }

  const payload = {
    post_id: params.postId,
    author_id: params.authorId,
    author_name: params.authorName,
    author_role: params.authorRole,
    rating: Math.max(1, Math.min(5, params.rating)),
    text: params.text.trim(),
    updated_at: new Date().toISOString(),
  };

  try {
    const { data, error } = await client
      .from('feed_reviews')
      .insert([payload])
      .select()
      .single();

    if (error || !data) {
      return { ok: false, review: null, errorMessage: error?.message ?? 'Failed to submit review.' };
    }

    const review: BusinessReview = {
      id: data.id,
      author_name: data.author_name,
      author_role: data.author_role as GrowviaRole,
      rating: Number(data.rating),
      text: data.text,
      created_at: data.created_at,
      is_demo_seeded: false,
    };

    return { ok: true, review, errorMessage: null };
  } catch (err: any) {
    return { ok: false, review: null, errorMessage: err?.message ?? 'Unexpected error submitting review.' };
  }
}

export async function fetchCollaborationOpportunitiesFromSupabase(): Promise<CollaborationOpportunity[]> {
  const client = getOptionalSupabaseClient();
  if (!client) return [];

  try {
    const { data, error } = await client
      .from('collaboration_opportunities')
      .select('*')
      .order('created_at', { ascending: false });

    if (error || !data) return [];

    return (data as any[]).map((row) => ({
      id: row.id,
      owner_id: row.owner_id,
      brand_name: row.brand_name,
      brand_role: row.brand_role as GrowviaRole,
      location: row.location ?? 'India',
      category: row.category,
      title: row.title,
      deliverables: row.deliverables,
      compensation: row.compensation,
      preferred_creator_niche: row.preferred_creator_niche,
      status: row.status as 'open' | 'paused',
      is_demo_seeded: false,
    }));
  } catch {
    return [];
  }
}

export async function createCollaborationOpportunityInSupabase(params: {
  ownerId: string;
  brandName: string;
  brandRole: GrowviaRole;
  location: string;
  category: string;
  title: string;
  deliverables: string;
  compensation: string;
  preferred_creator_niche: string;
}): Promise<{ ok: boolean; opportunity: CollaborationOpportunity | null; errorMessage: string | null }> {
  const client = getOptionalSupabaseClient();
  if (!client) return { ok: false, opportunity: null, errorMessage: 'Supabase not available.' };

  const payload = {
    owner_id: params.ownerId,
    brand_name: params.brandName,
    brand_role: params.brandRole,
    location: params.location,
    category: params.category,
    title: params.title.trim(),
    deliverables: params.deliverables.trim(),
    compensation: params.compensation.trim(),
    preferred_creator_niche: params.preferred_creator_niche.trim(),
    status: 'open',
    updated_at: new Date().toISOString(),
  };

  try {
    const { data, error } = await client
      .from('collaboration_opportunities')
      .insert([payload])
      .select()
      .single();

    if (error || !data) {
      return { ok: false, opportunity: null, errorMessage: error?.message ?? 'Failed to create opportunity.' };
    }

    const created: CollaborationOpportunity = {
      id: data.id,
      owner_id: data.owner_id,
      brand_name: data.brand_name,
      brand_role: data.brand_role as GrowviaRole,
      location: data.location ?? 'India',
      category: data.category,
      title: data.title,
      deliverables: data.deliverables,
      compensation: data.compensation,
      preferred_creator_niche: data.preferred_creator_niche,
      status: data.status as 'open' | 'paused',
      is_demo_seeded: false,
    };

    return { ok: true, opportunity: created, errorMessage: null };
  } catch (err: any) {
    return { ok: false, opportunity: null, errorMessage: err?.message ?? 'Unexpected error.' };
  }
}

export async function fetchCollaborationRequestsFromSupabase(): Promise<CollaborationRequest[]> {
  const client = getOptionalSupabaseClient();
  if (!client) return [];

  try {
    const { data, error } = await client
      .from('collaboration_requests')
      .select('*')
      .order('created_at', { ascending: false });

    if (error || !data) return [];

    return (data as any[]).map((row) => ({
      id: row.id,
      opportunity_id: row.opportunity_id,
      opportunity_title: row.opportunity_title,
      brand_name: row.brand_name,
      creator_user_id: row.creator_user_id,
      creator_name: row.creator_name,
      pitch_message: row.pitch_message,
      proposed_deliverables: row.proposed_deliverables,
      status: row.status as 'pending' | 'accepted' | 'declined',
      response_note: row.response_note ?? null,
      created_at: row.created_at,
      is_demo_seeded: false,
    }));
  } catch {
    return [];
  }
}

export async function sendCollaborationRequestInSupabase(params: {
  opportunity: CollaborationOpportunity;
  creatorUserId: string;
  creatorName: string;
  pitch_message: string;
  proposed_deliverables: string;
}): Promise<{ ok: boolean; request: CollaborationRequest | null; errorMessage: string | null }> {
  const client = getOptionalSupabaseClient();
  if (!client) return { ok: false, request: null, errorMessage: 'Supabase not available.' };

  const payload = {
    opportunity_id: params.opportunity.id,
    opportunity_title: params.opportunity.title,
    brand_name: params.opportunity.brand_name,
    creator_user_id: params.creatorUserId,
    creator_name: params.creatorName,
    pitch_message: params.pitch_message.trim(),
    proposed_deliverables: params.proposed_deliverables.trim(),
    status: 'pending',
    response_note: null,
    updated_at: new Date().toISOString(),
  };

  try {
    const { data, error } = await client
      .from('collaboration_requests')
      .insert([payload])
      .select()
      .single();

    if (error || !data) {
      return { ok: false, request: null, errorMessage: error?.message ?? 'Failed to send pitch.' };
    }

    const created: CollaborationRequest = {
      id: data.id,
      opportunity_id: data.opportunity_id,
      opportunity_title: data.opportunity_title,
      brand_name: data.brand_name,
      creator_user_id: data.creator_user_id,
      creator_name: data.creator_name,
      pitch_message: data.pitch_message,
      proposed_deliverables: data.proposed_deliverables,
      status: data.status as 'pending' | 'accepted' | 'declined',
      response_note: data.response_note ?? null,
      created_at: data.created_at,
      is_demo_seeded: false,
    };

    return { ok: true, request: created, errorMessage: null };
  } catch (err: any) {
    return { ok: false, request: null, errorMessage: err?.message ?? 'Unexpected error.' };
  }
}

export async function respondCollaborationRequestInSupabase(params: {
  requestId: string;
  status: 'accepted' | 'declined';
  response_note?: string;
}): Promise<{ ok: boolean; request: CollaborationRequest | null; errorMessage: string | null }> {
  const client = getOptionalSupabaseClient();
  if (!client) return { ok: false, request: null, errorMessage: 'Supabase not available.' };

  const payload = {
    status: params.status,
    response_note: params.response_note?.trim() || (params.status === 'accepted' ? 'Accepted collaboration brief.' : 'Declined at this time.'),
    updated_at: new Date().toISOString(),
  };

  try {
    const { data, error } = await client
      .from('collaboration_requests')
      .update(payload)
      .eq('id', params.requestId)
      .select()
      .single();

    if (error || !data) {
      return { ok: false, request: null, errorMessage: error?.message ?? 'Failed to update request.' };
    }

    const updated: CollaborationRequest = {
      id: data.id,
      opportunity_id: data.opportunity_id,
      opportunity_title: data.opportunity_title,
      brand_name: data.brand_name,
      creator_user_id: data.creator_user_id,
      creator_name: data.creator_name,
      pitch_message: data.pitch_message,
      proposed_deliverables: data.proposed_deliverables,
      status: data.status as 'pending' | 'accepted' | 'declined',
      response_note: data.response_note ?? null,
      created_at: data.created_at,
      is_demo_seeded: false,
    };

    return { ok: true, request: updated, errorMessage: null };
  } catch (err: any) {
    return { ok: false, request: null, errorMessage: err?.message ?? 'Unexpected error.' };
  }
}
