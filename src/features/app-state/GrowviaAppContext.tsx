import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { GrowviaRole } from '../../types/growvia';
import type {
  ProductAudienceVisibility,
  ProductAvailabilityStatus,
} from '../../types/demoMarketplace';
import type {
  AppSection,
  CartItem,
  CollaborationOpportunity,
  CollaborationRequest,
  ConversationThread,
  CreatorPortfolioData,
  CustomerPreferencesData,
  FeedPost,
  FeedPostType,
  NotificationCategory,
  NotificationItem,
  NotificationPreferences,
  OrderRecord,
  PersonalProfileExtras,
  RoleCatalogProduct,
  SupportTicketRecord,
} from '../../types/growviaApp';
import { useAuth } from '../auth/AuthContext';
import { useBusinesses } from '../businesses/BusinessContext';
import { useDemoMarketplace } from '../marketplace/DemoMarketplaceContext';
import {
  deleteProductFromSupabase,
  saveProductToSupabase,
  toRoleCatalogProduct,
} from '../marketplace/supabaseProductService';
import {
  fetchFeedPostsFromSupabase,
  createFeedPostInSupabase,
  addReviewToPostInSupabase,
  fetchCollaborationOpportunitiesFromSupabase,
  createCollaborationOpportunityInSupabase,
  fetchCollaborationRequestsFromSupabase,
  sendCollaborationRequestInSupabase,
  respondCollaborationRequestInSupabase,
} from '../growth/supabaseGrowthService';
import {
  DEFAULT_CREATOR_PORTFOLIO,
  DEFAULT_CUSTOMER_PREFERENCES,
  DEFAULT_NOTIFICATION_PREFERENCES,
  DEFAULT_PERSONAL_EXTRAS,
  SEEDED_COLLABORATIONS,
  SEEDED_COLLAB_REQUESTS,
  SEEDED_CONVERSATIONS,
  SEEDED_FEED_POSTS,
  SEEDED_NOTIFICATIONS,
  SEEDED_ROLE_PRODUCTS,
} from './growviaMockSeed';

interface PersistedGrowviaAppState {
  feedPosts: FeedPost[];
  partneredBusinessIds: string[];
  collaborationOpportunities: CollaborationOpportunity[];
  collaborationRequests: CollaborationRequest[];
  conversations: ConversationThread[];
  notifications: NotificationItem[];
  notificationPreferences: NotificationPreferences;
  personalExtras: PersonalProfileExtras;
  creatorPortfolio: CreatorPortfolioData;
  customerPreferences: CustomerPreferencesData;
  supportTickets: SupportTicketRecord[];
  compareProductIds: string[];
  cartItems: CartItem[];
  orders: OrderRecord[];
  likedProductIds: string[];
}

function getStorageKey(userId: string | null): string {
  return `growvia:frontend-app-state:v1:${userId ?? 'guest'}`;
}

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function createInitialState(): PersistedGrowviaAppState {
  return {
    feedPosts: [...SEEDED_FEED_POSTS],
    partneredBusinessIds: ['demo-supplier-deccan-spice'],
    collaborationOpportunities: [...SEEDED_COLLABORATIONS],
    collaborationRequests: [...SEEDED_COLLAB_REQUESTS],
    conversations: [...SEEDED_CONVERSATIONS],
    notifications: [...SEEDED_NOTIFICATIONS],
    notificationPreferences: { ...DEFAULT_NOTIFICATION_PREFERENCES },
    personalExtras: { ...DEFAULT_PERSONAL_EXTRAS },
    creatorPortfolio: { ...DEFAULT_CREATOR_PORTFOLIO },
    customerPreferences: { ...DEFAULT_CUSTOMER_PREFERENCES },
    supportTickets: [],
    compareProductIds: [],
    cartItems: [],
    orders: [],
    likedProductIds: [],
  };
}

function loadState(userId: string | null): PersistedGrowviaAppState {
  const fallback = createInitialState();
  if (typeof window === 'undefined' || !window.localStorage) {
    return fallback;
  }
  try {
    const raw = window.localStorage.getItem(getStorageKey(userId));
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedGrowviaAppState>;
    return {
      feedPosts:
        Array.isArray(parsed.feedPosts) && parsed.feedPosts.length > 0
          ? parsed.feedPosts
          : fallback.feedPosts,
      partneredBusinessIds: Array.isArray(parsed.partneredBusinessIds)
        ? parsed.partneredBusinessIds
        : fallback.partneredBusinessIds,
      collaborationOpportunities:
        Array.isArray(parsed.collaborationOpportunities) &&
        parsed.collaborationOpportunities.length > 0
          ? parsed.collaborationOpportunities
          : fallback.collaborationOpportunities,
      collaborationRequests: Array.isArray(parsed.collaborationRequests)
        ? parsed.collaborationRequests
        : fallback.collaborationRequests,
      conversations:
        Array.isArray(parsed.conversations) && parsed.conversations.length > 0
          ? parsed.conversations
          : fallback.conversations,
      notifications:
        Array.isArray(parsed.notifications) && parsed.notifications.length > 0
          ? parsed.notifications
          : fallback.notifications,
      notificationPreferences: parsed.notificationPreferences
        ? { ...DEFAULT_NOTIFICATION_PREFERENCES, ...parsed.notificationPreferences }
        : fallback.notificationPreferences,
      personalExtras: parsed.personalExtras
        ? { ...DEFAULT_PERSONAL_EXTRAS, ...parsed.personalExtras }
        : fallback.personalExtras,
      creatorPortfolio: parsed.creatorPortfolio
        ? { ...DEFAULT_CREATOR_PORTFOLIO, ...parsed.creatorPortfolio }
        : fallback.creatorPortfolio,
      customerPreferences: parsed.customerPreferences
        ? { ...DEFAULT_CUSTOMER_PREFERENCES, ...parsed.customerPreferences }
        : fallback.customerPreferences,
      supportTickets: Array.isArray(parsed.supportTickets)
        ? parsed.supportTickets
        : [],
      compareProductIds: Array.isArray(parsed.compareProductIds)
        ? parsed.compareProductIds.slice(0, 3)
        : [],
      cartItems: Array.isArray(parsed.cartItems) ? parsed.cartItems : [],
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      likedProductIds: Array.isArray(parsed.likedProductIds)
        ? parsed.likedProductIds
        : [],
    };
  } catch {
    return fallback;
  }
}

export interface RoleCatalogProductInput {
  name: string;
  category: string;
  subcategory?: string | null;
  product_type?: string | null;
  description: string;
  image_url: string | null;
  image_file?: File | null;
  price: number;
  selling_price?: number;
  wholesale_price?: number | null;
  unit_label: string;
  moq: number;
  bulk_pricing?: string | null;
  stock_quantity?: number | null;
  availability_status?: ProductAvailabilityStatus;
  audience_visibility?: ProductAudienceVisibility;
  lead_time: string;
  specifications: string;
  is_published: boolean;
  is_promoted: boolean;
}

interface GrowviaAppContextValue {
  feedPosts: FeedPost[];
  partneredBusinessIds: string[];
  collaborationOpportunities: CollaborationOpportunity[];
  collaborationRequests: CollaborationRequest[];
  roleCatalogProducts: RoleCatalogProduct[];
  conversations: ConversationThread[];
  activeThreadId: string | null;
  notifications: NotificationItem[];
  unreadNotificationsCount: number;
  unreadMessagesCount: number;
  notificationPreferences: NotificationPreferences;
  personalExtras: PersonalProfileExtras;
  creatorPortfolio: CreatorPortfolioData;
  customerPreferences: CustomerPreferencesData;
  supportTickets: SupportTicketRecord[];
  compareProductIds: string[];

  setActiveThreadId: (threadId: string | null) => void;
  togglePartner: (businessId: string, businessName?: string) => void;
  createFeedPost: (input: {
    post_type: FeedPostType;
    title: string;
    body: string;
    offer_badge?: string;
    linked_product_name?: string;
    business_id?: string | null;
    business_name: string;
    location: string;
    author_role: GrowviaRole;
    image_url?: string | null;
  }) => { ok: boolean; errorMessage: string | null };
  addReviewToPost: (params: {
    postId: string;
    rating: number;
    text: string;
    author_role: GrowviaRole;
    image_url?: string | null;
  }) => { ok: boolean; errorMessage: string | null };

  cartItems: CartItem[];
  orders: OrderRecord[];
  likedProductIds: string[];
  addToCart: (item: Omit<CartItem, 'id' | 'quantity'> & { quantity?: number }) => void;
  removeFromCart: (itemId: string) => void;
  updateCartQuantity: (itemId: string, quantity: number) => void;
  clearCart: () => void;
  placeOrder: () => { ok: boolean; orderId: string | null; errorMessage: string | null };
  toggleLikeProduct: (productId: string) => void;

  createCollaborationOpportunity: (input: {
    brand_name: string;
    brand_role: GrowviaRole;
    location: string;
    category: string;
    title: string;
    deliverables: string;
    compensation: string;
    preferred_creator_niche: string;
  }) => { ok: boolean; errorMessage: string | null };
  sendCollaborationRequest: (input: {
    opportunity: CollaborationOpportunity;
    pitch_message: string;
    proposed_deliverables: string;
  }) => { ok: boolean; errorMessage: string | null };
  respondCollaborationRequest: (params: {
    requestId: string;
    status: 'accepted' | 'declined';
    response_note?: string;
  }) => void;

  saveRoleCatalogProduct: (params: {
    businessId: string;
    role: 'seller' | 'manufacturer' | 'wholesaler';
    productId?: string;
    input: RoleCatalogProductInput;
  }) => Promise<{
    ok: boolean;
    product: RoleCatalogProduct | null;
    errorMessage: string | null;
  }>;
  deleteRoleCatalogProduct: (
    productId: string
  ) => Promise<{ ok: boolean; errorMessage: string | null }>;

  toggleCompareProduct: (productId: string) => { added: boolean; limitReached: boolean };
  clearCompareProducts: () => void;

  startOrOpenConversation: (params: {
    counterparty_id: string;
    counterparty_name: string;
    counterparty_role: GrowviaRole;
    counterparty_location: string;
    subject: string;
    initial_message?: string;
    sender_role: GrowviaRole;
  }) => string;
  sendThreadMessage: (params: {
    threadId: string;
    body: string;
    sender_role: GrowviaRole;
  }) => { ok: boolean; errorMessage: string | null };
  markThreadRead: (threadId: string) => void;

  pushNotification: (params: {
    category: NotificationCategory;
    title: string;
    body: string;
    target_section: AppSection;
  }) => void;
  markNotificationRead: (notificationId: string) => void;
  markAllNotificationsRead: () => void;
  updateNotificationPreferences: (next: Partial<NotificationPreferences>) => void;

  updatePersonalProfileExtras: (next: PersonalProfileExtras) => void;
  updateCreatorPortfolio: (next: CreatorPortfolioData) => void;
  updateCustomerPreferences: (next: CustomerPreferencesData) => void;
  toggleSavedSupplier: (supplierId: string) => void;
  submitSupportTicket: (input: {
    subject: string;
    category: string;
    message: string;
  }) => { ok: boolean; ticket: SupportTicketRecord | null; errorMessage: string | null };
}

const GrowviaAppContext = createContext<GrowviaAppContextValue | null>(null);

export function GrowviaAppProvider({ children }: { children: ReactNode }) {
  const { user, profile, initializing, envStatus } = useAuth();
  const { businessProfiles } = useBusinesses();
  const { allDatabaseProducts, refreshMarketplace } = useDemoMarketplace();
  const userId = user?.id ?? null;

  const displayName =
    profile?.display_name?.trim() ||
    (typeof user?.user_metadata?.display_name === 'string'
      ? user.user_metadata.display_name.trim()
      : '') ||
    user?.email ||
    'Growvia Member';

  const [state, setState] = useState<PersistedGrowviaAppState>(() =>
    loadState(userId)
  );
  const [activeThreadId, setActiveThreadId] = useState<string | null>(
    () => loadState(userId).conversations[0]?.id ?? null
  );

  useEffect(() => {
    const loaded = loadState(userId);
    setState(loaded);
    setActiveThreadId((prev) =>
      loaded.conversations.some((c) => c.id === prev)
        ? prev
        : loaded.conversations[0]?.id ?? null
    );
  }, [userId]);

  useEffect(() => {
    if (initializing || !envStatus.isValid) {
      return;
    }

    let active = true;
    Promise.all([
      fetchFeedPostsFromSupabase(),
      fetchCollaborationOpportunitiesFromSupabase(),
      fetchCollaborationRequestsFromSupabase(),
    ]).then(([posts, opps, reqs]) => {
      if (!active) return;
      setState((prev) => {
        const mergedPosts = posts.length > 0 ? [...posts, ...prev.feedPosts.filter(p => p.is_demo_seeded)] : prev.feedPosts;
        const mergedOpps = opps.length > 0 ? [...opps, ...prev.collaborationOpportunities.filter(o => o.is_demo_seeded)] : prev.collaborationOpportunities;
        const mergedReqs = reqs.length > 0 ? [...reqs, ...prev.collaborationRequests.filter(r => r.is_demo_seeded)] : prev.collaborationRequests;
        return {
          ...prev,
          feedPosts: mergedPosts,
          collaborationOpportunities: mergedOpps,
          collaborationRequests: mergedReqs,
        };
      });
    });
    return () => {
      active = false;
    };
  }, [envStatus.isValid, initializing, userId]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      window.localStorage.setItem(getStorageKey(userId), JSON.stringify(state));
    } catch {
      // Ignore storage quota errors cleanly in demo mode
    }
  }, [state, userId]);

  const pushNotification = useCallback(
    (params: {
      category: NotificationCategory;
      title: string;
      body: string;
      target_section: AppSection;
    }) => {
      const item: NotificationItem = {
        id: createId('notif'),
        user_id: userId ?? 'guest',
        category: params.category,
        title: params.title,
        body: params.body,
        target_section: params.target_section,
        read: false,
        created_at: new Date().toISOString(),
        is_demo_seeded: false,
      };
      setState((prev) => ({
        ...prev,
        notifications: [item, ...prev.notifications],
      }));
    },
    [userId]
  );

  const togglePartner = useCallback(
    (businessId: string, businessName?: string) => {
      setState((prev) => {
        const exists = prev.partneredBusinessIds.includes(businessId);
        const nextPartners = exists
          ? prev.partneredBusinessIds.filter((id) => id !== businessId)
          : [businessId, ...prev.partneredBusinessIds];

        const nextPosts = prev.feedPosts.map((post) => {
          if (post.business_id !== businessId && post.id !== businessId) {
            return post;
          }
          return {
            ...post,
            partners_count: Math.max(0, post.partners_count + (exists ? -1 : 1)),
          };
        });

        const nextNotifs =
          !exists && businessName
            ? [
                {
                  id: createId('notif'),
                  user_id: userId ?? 'guest',
                  category: 'growth' as const,
                  title: `Added ${businessName} as a Partner`,
                  body: 'Partner updates, promotions, and product offers will appear on your Growvia Home feed.',
                  target_section: 'dashboard' as const,
                  read: false,
                  created_at: new Date().toISOString(),
                  is_demo_seeded: false,
                },
                ...prev.notifications,
              ]
            : prev.notifications;

        return {
          ...prev,
          partneredBusinessIds: nextPartners,
          feedPosts: nextPosts,
          notifications: nextNotifs,
        };
      });
    },
    [userId]
  );

  const createFeedPost = useCallback<GrowviaAppContextValue['createFeedPost']>(
    (input) => {
      const title = input.title.trim();
      const body = input.body.trim();
      if (title.length < 4) {
        return {
          ok: false,
          errorMessage: 'Enter a headline of at least 4 characters.',
        };
      }
      if (body.length < 10) {
        return {
          ok: false,
          errorMessage: 'Write at least 10 characters for your post update.',
        };
      }

      const created: FeedPost = {
        id: createId('post'),
        author_id: userId ?? 'local-user',
        author_name: displayName,
        author_role: input.author_role,
        business_id: input.business_id ?? null,
        business_name: input.business_name.trim() || displayName,
        location: input.location.trim() || 'India',
        post_type: input.post_type,
        title,
        body,
        offer_badge: input.offer_badge?.trim() || null,
        linked_product_name: input.linked_product_name?.trim() || null,
        image_url: input.image_url ?? null,
        partners_count: 1,
        reviews: [],
        created_at: new Date().toISOString(),
        is_demo_seeded: false,
      };

      setState((prev) => ({
        ...prev,
        feedPosts: [created, ...prev.feedPosts],
      }));

      void createFeedPostInSupabase({
        ownerId: userId ?? 'local-user',
        authorName: displayName,
        authorRole: input.author_role,
        businessId: input.business_id,
        businessName: input.business_name.trim() || displayName,
        location: input.location.trim() || 'India',
        post_type: input.post_type,
        title,
        body,
        offer_badge: input.offer_badge,
        linked_product_name: input.linked_product_name,
        image_url: input.image_url,
      });

      return { ok: true, errorMessage: null };
    },
    [displayName, userId]
  );

  const addReviewToPost = useCallback<GrowviaAppContextValue['addReviewToPost']>(
    ({ postId, rating, text, author_role, image_url }) => {
      const trimmed = text.trim();
      if (trimmed.length < 3) {
        return {
          ok: false,
          errorMessage: 'Write at least a brief review before submitting.',
        };
      }
      const clampedRating = Math.min(5, Math.max(1, Math.round(rating)));
      const review = {
        id: createId('rev'),
        author_name: displayName,
        author_role,
        rating: clampedRating,
        text: trimmed,
        image_url: image_url ?? null,
        created_at: new Date().toISOString(),
        is_demo_seeded: false,
      };

      setState((prev) => ({
        ...prev,
        feedPosts: prev.feedPosts.map((post) =>
          post.id === postId
            ? { ...post, reviews: [review, ...post.reviews] }
            : post
        ),
      }));

      void addReviewToPostInSupabase({
        postId,
        authorId: userId ?? 'local-user',
        authorName: displayName,
        authorRole: author_role,
        rating: clampedRating,
        text: trimmed,
      });

      return { ok: true, errorMessage: null };
    },
    [displayName, userId]
  );

  const createCollaborationOpportunity = useCallback<
    GrowviaAppContextValue['createCollaborationOpportunity']
  >(
    (input) => {
      if (input.title.trim().length < 5) {
        return {
          ok: false,
          errorMessage: 'Enter a collaboration title of at least 5 characters.',
        };
      }
      if (input.deliverables.trim().length < 5) {
        return {
          ok: false,
          errorMessage: 'Describe the expected deliverables.',
        };
      }
      const created: CollaborationOpportunity = {
        id: createId('collab-opp'),
        owner_id: userId ?? 'local-user',
        brand_name: input.brand_name.trim() || displayName,
        brand_role: input.brand_role,
        location: input.location.trim() || 'India',
        category: input.category.trim() || 'General Commerce',
        title: input.title.trim(),
        deliverables: input.deliverables.trim(),
        compensation: input.compensation.trim() || 'Negotiable upon pitch',
        preferred_creator_niche:
          input.preferred_creator_niche.trim() || 'Product & Retail Storytelling',
        status: 'open',
        is_demo_seeded: false,
      };
      setState((prev) => ({
        ...prev,
        collaborationOpportunities: [created, ...prev.collaborationOpportunities],
      }));

      void createCollaborationOpportunityInSupabase({
        ownerId: userId ?? 'local-user',
        brandName: input.brand_name.trim() || displayName,
        brandRole: input.brand_role,
        location: input.location.trim() || 'India',
        category: input.category.trim() || 'General Commerce',
        title: input.title.trim(),
        deliverables: input.deliverables.trim(),
        compensation: input.compensation.trim() || 'Negotiable upon pitch',
        preferred_creator_niche:
          input.preferred_creator_niche.trim() || 'Product & Retail Storytelling',
      });

      return { ok: true, errorMessage: null };
    },
    [displayName, userId]
  );

  const sendCollaborationRequest = useCallback<
    GrowviaAppContextValue['sendCollaborationRequest']
  >(
    ({ opportunity, pitch_message, proposed_deliverables }) => {
      const pitch = pitch_message.trim();
      if (pitch.length < 10) {
        return {
          ok: false,
          errorMessage: 'Enter a brief pitch message (at least 10 characters).',
        };
      }

      const created: CollaborationRequest = {
        id: createId('collab-req'),
        opportunity_id: opportunity.id,
        opportunity_title: opportunity.title,
        brand_name: opportunity.brand_name,
        creator_user_id: userId ?? 'local-user',
        creator_name: displayName,
        pitch_message: pitch,
        proposed_deliverables:
          proposed_deliverables.trim() || opportunity.deliverables,
        status: 'pending',
        response_note: null,
        created_at: new Date().toISOString(),
        is_demo_seeded: false,
      };

      setState((prev) => ({
        ...prev,
        collaborationRequests: [created, ...prev.collaborationRequests],
        notifications: [
          {
            id: createId('notif'),
            user_id: userId ?? 'guest',
            category: 'collaboration',
            title: `Collaboration pitch sent to ${opportunity.brand_name}`,
            body: `Submitted pitch for "${opportunity.title}".`,
            target_section: 'growth',
            read: false,
            created_at: new Date().toISOString(),
            is_demo_seeded: false,
          },
          ...prev.notifications,
        ],
      }));

      void sendCollaborationRequestInSupabase({
        opportunity,
        creatorUserId: userId ?? 'local-user',
        creatorName: displayName,
        pitch_message: pitch,
        proposed_deliverables: proposed_deliverables.trim() || opportunity.deliverables,
      });

      return { ok: true, errorMessage: null };
    },
    [displayName, userId]
  );

  const respondCollaborationRequest = useCallback<
    GrowviaAppContextValue['respondCollaborationRequest']
  >(({ requestId, status, response_note }) => {
    const resolvedNote =
      response_note?.trim() ||
      (status === 'accepted'
        ? 'Collaboration brief accepted in Growvia workspace.'
        : 'Declined at this time.');

    setState((prev) => ({
      ...prev,
      collaborationRequests: prev.collaborationRequests.map((req) =>
        req.id === requestId
          ? {
              ...req,
              status,
              response_note: resolvedNote,
            }
          : req
      ),
    }));

    void respondCollaborationRequestInSupabase({
      requestId,
      status,
      response_note: resolvedNote,
    });
  }, []);

  const roleCatalogProducts = useMemo<RoleCatalogProduct[]>(() => {
    const dbSellerAndMfg = allDatabaseProducts
      .filter(
        (prod) =>
          prod.catalog_role === 'seller' ||
          prod.catalog_role === 'manufacturer'
      )
      .map(toRoleCatalogProduct);

    return [...dbSellerAndMfg, ...SEEDED_ROLE_PRODUCTS];
  }, [allDatabaseProducts]);

  const saveRoleCatalogProduct = useCallback<
    GrowviaAppContextValue['saveRoleCatalogProduct']
  >(
    async ({ businessId, role, productId, input }) => {
      if (!userId) {
        return {
          ok: false,
          product: null,
          errorMessage: 'Sign in before managing catalog products.',
        };
      }

      const business = businessProfiles.find((b) => b.id === businessId);
      if (!business) {
        return {
          ok: false,
          product: null,
          errorMessage: 'Select or create an active business profile first.',
        };
      }

      const existing = productId
        ? allDatabaseProducts.find((item) => item.id === productId)
        : undefined;

      const resolvedSellingPrice =
        input.selling_price != null ? input.selling_price : input.price;
      const resolvedVisibility =
        input.audience_visibility ?? (input.is_published ? 'public' : 'private');
      const resolvedAvailability =
        input.availability_status ?? 'Ready to Ship';
      const defaultType =
        role === 'wholesaler'
          ? 'wholesale'
          : role === 'manufacturer'
            ? 'oem'
            : 'retail';

      const res = await saveProductToSupabase({
        business,
        expectedUserId: userId,
        productId,
        existingStoragePath: existing?.image_storage_path ?? null,
        existingBucket: existing?.image_bucket ?? null,
        input: {
          name: input.name,
          category: input.category,
          subcategory: input.subcategory ?? null,
          product_type: input.product_type?.trim() || defaultType,
          description: input.description,
          image_url: input.image_url,
          image_file: input.image_file,
          selling_price: resolvedSellingPrice,
          wholesale_price:
            input.wholesale_price !== undefined ? input.wholesale_price : null,
          moq: input.moq,
          bulk_pricing:
            input.bulk_pricing !== undefined
              ? input.bulk_pricing
              : input.specifications.trim() || null,
          stock_quantity:
            input.stock_quantity !== undefined ? input.stock_quantity : null,
          availability_status: resolvedAvailability,
          audience_visibility: resolvedVisibility,
          is_published: resolvedVisibility !== 'private',
        },
      });

      if (!res.ok || !res.product) {
        return {
          ok: false,
          product: null,
          errorMessage:
            res.errorMessage ?? 'Unable to save product to Supabase.',
        };
      }

      await refreshMarketplace();

      return {
        ok: true,
        product: toRoleCatalogProduct(res.product),
        errorMessage: null,
      };
    },
    [allDatabaseProducts, businessProfiles, refreshMarketplace, userId]
  );

  const deleteRoleCatalogProduct = useCallback<
    GrowviaAppContextValue['deleteRoleCatalogProduct']
  >(
    async (productId: string) => {
      if (!userId) {
        return {
          ok: false,
          errorMessage: 'Sign in before deleting catalog products.',
        };
      }

      const target = allDatabaseProducts.find((item) => item.id === productId);
      const res = await deleteProductFromSupabase({
        productId,
        expectedUserId: userId,
        storagePath: target?.image_storage_path ?? null,
        bucket: target?.image_bucket ?? null,
      });

      if (!res.ok) {
        return {
          ok: false,
          errorMessage:
            res.errorMessage ?? 'Failed to delete product from Supabase.',
        };
      }

      await refreshMarketplace();
      return { ok: true, errorMessage: null };
    },
    [allDatabaseProducts, refreshMarketplace, userId]
  );

  const toggleCompareProduct = useCallback((productId: string) => {
    let added = false;
    let limitReached = false;
    setState((prev) => {
      if (prev.compareProductIds.includes(productId)) {
        added = false;
        return {
          ...prev,
          compareProductIds: prev.compareProductIds.filter((id) => id !== productId),
        };
      }
      if (prev.compareProductIds.length >= 3) {
        limitReached = true;
        return prev;
      }
      added = true;
      return {
        ...prev,
        compareProductIds: [...prev.compareProductIds, productId],
      };
    });
    return { added, limitReached };
  }, []);

  const clearCompareProducts = useCallback(() => {
    setState((prev) => ({ ...prev, compareProductIds: [] }));
  }, []);

  const startOrOpenConversation = useCallback<
    GrowviaAppContextValue['startOrOpenConversation']
  >(
    ({
      counterparty_id,
      counterparty_name,
      counterparty_role,
      counterparty_location,
      subject,
      initial_message,
      sender_role,
    }) => {
      const existing = state.conversations.find(
        (c) => c.counterparty_id === counterparty_id
      );
      if (existing) {
        setActiveThreadId(existing.id);
        if (initial_message?.trim()) {
          const msg = {
            id: createId('msg'),
            sender_id: userId ?? 'local-user',
            sender_name: displayName,
            sender_role,
            body: initial_message.trim(),
            sent_at: new Date().toISOString(),
            is_own: true,
          };
          setState((prev) => ({
            ...prev,
            conversations: prev.conversations.map((thread) =>
              thread.id === existing.id
                ? {
                    ...thread,
                    unread_count: 0,
                    updated_at: msg.sent_at,
                    messages: [...thread.messages, msg],
                  }
                : thread
            ),
          }));
        }
        return existing.id;
      }

      const now = new Date().toISOString();
      const newThreadId = createId('thread');
      const initialMsgs = initial_message?.trim()
        ? [
            {
              id: createId('msg'),
              sender_id: userId ?? 'local-user',
              sender_name: displayName,
              sender_role,
              body: initial_message.trim(),
              sent_at: now,
              is_own: true,
            },
          ]
        : [];

      const created: ConversationThread = {
        id: newThreadId,
        owner_user_id: userId ?? 'local-user',
        counterparty_id,
        counterparty_name,
        counterparty_role,
        counterparty_location: counterparty_location || 'India',
        subject: subject.trim() || `Inquiry with ${counterparty_name}`,
        unread_count: 0,
        updated_at: now,
        is_demo_seeded: false,
        messages: initialMsgs,
      };

      setState((prev) => ({
        ...prev,
        conversations: [created, ...prev.conversations],
      }));
      setActiveThreadId(newThreadId);
      return newThreadId;
    },
    [displayName, state.conversations, userId]
  );

  const sendThreadMessage = useCallback<
    GrowviaAppContextValue['sendThreadMessage']
  >(
    ({ threadId, body, sender_role }) => {
      const trimmed = body.trim();
      if (!trimmed) {
        return { ok: false, errorMessage: 'Enter a message before sending.' };
      }
      const now = new Date().toISOString();
      const message = {
        id: createId('msg'),
        sender_id: userId ?? 'local-user',
        sender_name: displayName,
        sender_role,
        body: trimmed,
        sent_at: now,
        is_own: true,
      };
      setState((prev) => ({
        ...prev,
        conversations: prev.conversations.map((thread) =>
          thread.id === threadId
            ? {
                ...thread,
                unread_count: 0,
                updated_at: now,
                messages: [...thread.messages, message],
              }
            : thread
        ),
      }));
      return { ok: true, errorMessage: null };
    },
    [displayName, userId]
  );

  const markThreadRead = useCallback((threadId: string) => {
    setState((prev) => ({
      ...prev,
      conversations: prev.conversations.map((thread) =>
        thread.id === threadId ? { ...thread, unread_count: 0 } : thread
      ),
    }));
  }, []);

  const markNotificationRead = useCallback((notificationId: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.id === notificationId ? { ...n, read: true } : n
      ),
    }));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  }, []);

  const updateNotificationPreferences = useCallback(
    (next: Partial<NotificationPreferences>) => {
      setState((prev) => ({
        ...prev,
        notificationPreferences: { ...prev.notificationPreferences, ...next },
      }));
    },
    []
  );

  const updatePersonalProfileExtras = useCallback((next: PersonalProfileExtras) => {
    setState((prev) => ({ ...prev, personalExtras: next }));
  }, []);

  const updateCreatorPortfolio = useCallback((next: CreatorPortfolioData) => {
    setState((prev) => ({ ...prev, creatorPortfolio: next }));
  }, []);

  const updateCustomerPreferences = useCallback((next: CustomerPreferencesData) => {
    setState((prev) => ({ ...prev, customerPreferences: next }));
  }, []);

  const toggleSavedSupplier = useCallback((supplierId: string) => {
    setState((prev) => {
      const exists = prev.customerPreferences.saved_supplier_ids.includes(supplierId);
      return {
        ...prev,
        customerPreferences: {
          ...prev.customerPreferences,
          saved_supplier_ids: exists
            ? prev.customerPreferences.saved_supplier_ids.filter(
                (id) => id !== supplierId
              )
            : [supplierId, ...prev.customerPreferences.saved_supplier_ids],
        },
      };
    });
  }, []);

  const submitSupportTicket = useCallback<
    GrowviaAppContextValue['submitSupportTicket']
  >(({ subject, category, message }) => {
    if (subject.trim().length < 4) {
      return {
        ok: false,
        ticket: null,
        errorMessage: 'Enter a support subject of at least 4 characters.',
      };
    }
    if (message.trim().length < 10) {
      return {
        ok: false,
        ticket: null,
        errorMessage: 'Describe your request in at least 10 characters.',
      };
    }
    const ticket: SupportTicketRecord = {
      id: createId('ticket'),
      subject: subject.trim(),
      category: category.trim() || 'General',
      message: message.trim(),
      status: 'submitted',
      created_at: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      supportTickets: [ticket, ...prev.supportTickets],
    }));
    return { ok: true, ticket, errorMessage: null };
  }, []);

  const addToCart = useCallback(
    (input: Omit<CartItem, 'id' | 'quantity'> & { quantity?: number }) => {
      setState((prev) => {
        const existingIndex = prev.cartItems.findIndex(
          (item) => item.productId === input.productId
        );
        const qty = input.quantity ?? 1;
        if (existingIndex >= 0) {
          const next = [...prev.cartItems];
          const curr = next[existingIndex];
          if (curr) {
            next[existingIndex] = {
              ...curr,
              quantity: curr.quantity + qty,
            };
          }
          return { ...prev, cartItems: next };
        }
        const newItem: CartItem = {
          id: createId('cart'),
          productId: input.productId,
          name: input.name,
          price: input.price,
          imageUrl: input.imageUrl,
          businessName: input.businessName,
          quantity: qty,
          unitLabel: input.unitLabel,
        };
        return { ...prev, cartItems: [newItem, ...prev.cartItems] };
      });
    },
    []
  );

  const removeFromCart = useCallback((itemId: string) => {
    setState((prev) => ({
      ...prev,
      cartItems: prev.cartItems.filter((item) => item.id !== itemId),
    }));
  }, []);

  const updateCartQuantity = useCallback((itemId: string, quantity: number) => {
    const q = Math.max(1, quantity);
    setState((prev) => ({
      ...prev,
      cartItems: prev.cartItems.map((item) =>
        item.id === itemId ? { ...item, quantity: q } : item
      ),
    }));
  }, []);

  const clearCart = useCallback(() => {
    setState((prev) => ({ ...prev, cartItems: [] }));
  }, []);

  const placeOrder = useCallback(() => {
    if (state.cartItems.length === 0) {
      return { ok: false, orderId: null, errorMessage: 'Your cart is empty.' };
    }
    const totalAmount = state.cartItems.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0
    );
    const order: OrderRecord = {
      id: createId('order'),
      items: [...state.cartItems],
      totalAmount,
      status: 'placed',
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      orders: [order, ...prev.orders],
      cartItems: [],
      notifications: [
        {
          id: createId('notif'),
          user_id: userId ?? 'guest',
          category: 'growth',
          title: `Order Placed Successfully`,
          body: `Order #${order.id.slice(-6)} placed for ₹${totalAmount.toLocaleString('en-IN')}.`,
          target_section: 'workspace',
          read: false,
          created_at: new Date().toISOString(),
          is_demo_seeded: false,
        },
        ...prev.notifications,
      ],
    }));
    return { ok: true, orderId: order.id, errorMessage: null };
  }, [state.cartItems, userId]);

  const toggleLikeProduct = useCallback((productId: string) => {
    setState((prev) => {
      const exists = prev.likedProductIds.includes(productId);
      return {
        ...prev,
        likedProductIds: exists
          ? prev.likedProductIds.filter((id) => id !== productId)
          : [...prev.likedProductIds, productId],
      };
    });
  }, []);

  const unreadNotificationsCount = useMemo(
    () => state.notifications.filter((n) => !n.read).length,
    [state.notifications]
  );

  const unreadMessagesCount = useMemo(
    () => state.conversations.reduce((acc, thread) => acc + thread.unread_count, 0),
    [state.conversations]
  );

  const value = useMemo<GrowviaAppContextValue>(
    () => ({
      feedPosts: state.feedPosts,
      partneredBusinessIds: state.partneredBusinessIds,
      collaborationOpportunities: state.collaborationOpportunities,
      collaborationRequests: state.collaborationRequests,
      roleCatalogProducts,
      conversations: state.conversations,
      activeThreadId,
      notifications: state.notifications,
      unreadNotificationsCount,
      unreadMessagesCount,
      notificationPreferences: state.notificationPreferences,
      personalExtras: state.personalExtras,
      creatorPortfolio: state.creatorPortfolio,
      customerPreferences: state.customerPreferences,
      supportTickets: state.supportTickets,
      compareProductIds: state.compareProductIds,
      cartItems: state.cartItems,
      orders: state.orders,
      likedProductIds: state.likedProductIds,
      setActiveThreadId,
      togglePartner,
      createFeedPost,
      addReviewToPost,
      createCollaborationOpportunity,
      sendCollaborationRequest,
      respondCollaborationRequest,
      saveRoleCatalogProduct,
      deleteRoleCatalogProduct,
      toggleCompareProduct,
      clearCompareProducts,
      startOrOpenConversation,
      sendThreadMessage,
      markThreadRead,
      pushNotification,
      markNotificationRead,
      markAllNotificationsRead,
      updateNotificationPreferences,
      updatePersonalProfileExtras,
      updateCreatorPortfolio,
      updateCustomerPreferences,
      toggleSavedSupplier,
      submitSupportTicket,
      addToCart,
      removeFromCart,
      updateCartQuantity,
      clearCart,
      placeOrder,
      toggleLikeProduct,
    }),
    [
      activeThreadId,
      addReviewToPost,
      addToCart,
      clearCart,
      clearCompareProducts,
      createCollaborationOpportunity,
      createFeedPost,
      deleteRoleCatalogProduct,
      markAllNotificationsRead,
      markNotificationRead,
      markThreadRead,
      placeOrder,
      pushNotification,
      removeFromCart,
      respondCollaborationRequest,
      roleCatalogProducts,
      saveRoleCatalogProduct,
      sendCollaborationRequest,
      sendThreadMessage,
      startOrOpenConversation,
      state,
      submitSupportTicket,
      toggleCompareProduct,
      toggleLikeProduct,
      togglePartner,
      toggleSavedSupplier,
      updateCartQuantity,
      unreadMessagesCount,
      unreadNotificationsCount,
      updateCreatorPortfolio,
      updateCustomerPreferences,
      updateNotificationPreferences,
      updatePersonalProfileExtras,
    ]
  );

  return (
    <GrowviaAppContext.Provider value={value}>
      {children}
    </GrowviaAppContext.Provider>
  );
}

export function useGrowviaApp(): GrowviaAppContextValue {
  const ctx = useContext(GrowviaAppContext);
  if (!ctx) {
    throw new Error('useGrowviaApp must be used within a GrowviaAppProvider.');
  }
  return ctx;
}
