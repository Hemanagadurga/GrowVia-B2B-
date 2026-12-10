import { type FormEvent, useMemo, useState } from 'react';
import {
  Building2,
  Camera,
  Check,
  Heart,
  Image as ImageIcon,
  Lock,
  MapPin,
  MessageSquare,
  Package,
  Plus,
  Send,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Store,
  Tag,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import {
  DEMO_PRODUCT_CATEGORIES,
  type DemoProduct,
  type DemoSupplier,
} from '../../types/demoMarketplace';
import { type GrowviaRole, parseGrowviaRole } from '../../types/growvia';
import type {
  AppSection,
  FeedPost,
  FeedPostType,
  RoleCatalogProduct,
} from '../../types/growviaApp';
import { useGrowviaApp } from '../app-state/GrowviaAppContext';
import { useAuth } from '../auth/AuthContext';
import { useBusinesses } from '../businesses/BusinessContext';
import { formatWholesaleInr } from '../marketplace/demoMarketplaceService';
import { useDemoMarketplace } from '../marketplace/DemoMarketplaceContext';
import { ProductVisual } from '../marketplace/ProductVisual';
import { SupplierProductModal } from '../marketplace/SupplierProductModal';
import { isProductVisibleToViewer } from '../marketplace/supabaseProductService';
import { GROWVIA_ROLE_LABELS } from '../onboarding/activityDefinitions';
import type { BusinessNavigationTarget } from '../workspace/CustomerWorkspaceView';

interface HomeProductFeedProps {
  onNavigate: (section: AppSection) => void;
  onOpenBusinessProfile?: (business: BusinessNavigationTarget) => void;
}

type FeedFilter = 'all' | 'products' | 'offers' | 'updates' | 'partners';

interface BusinessCardProfile {
  id: string;
  name: string;
  role: GrowviaRole;
  location: string;
  category: string;
  summary: string;
  ownerId?: string;
}

type UnifiedFeedItem =
  | {
      kind: 'wholesale_product';
      id: string;
      sortDate: string;
      isNewArrival: boolean;
      product: DemoProduct;
      supplier: DemoSupplier;
    }
  | {
      kind: 'catalog_product';
      id: string;
      sortDate: string;
      isNewArrival: boolean;
      product: RoleCatalogProduct;
      business: BusinessCardProfile;
    }
  | {
      kind: 'feed_post';
      id: string;
      sortDate: string;
      post: FeedPost;
    };

const SEEDED_BUSINESS_DIRECTORY: Record<string, BusinessCardProfile> = {
  'demo-seller-crafthome': {
    id: 'demo-seller-crafthome',
    name: 'CraftHome Direct Storefront',
    role: 'seller',
    location: 'Jaipur, Rajasthan',
    category: 'Home & Kitchenware',
    summary:
      'Direct-to-shopper brass & stainless kitchenware studio with same-week metro delivery.',
    ownerId: 'demo-owner-crafthome-seller',
  },
  'demo-seller-urbanloom': {
    id: 'demo-seller-urbanloom',
    name: 'UrbanLoom Retail Studio',
    role: 'seller',
    location: 'Bengaluru, Karnataka',
    category: 'Apparel & Textiles',
    summary:
      'Small-batch mineral-dyed combed organic cotton essentials crafted for daily wear.',
    ownerId: 'demo-owner-urbanloom-seller',
  },
  'demo-mfg-apex': {
    id: 'demo-mfg-apex',
    name: 'Apex Precision Packaging & Moulds',
    role: 'manufacturer',
    location: 'Ahmedabad, Gujarat',
    category: 'Packaging & Supplies',
    summary:
      'OEM corrugated mailer and flexo print manufacturing facility with 7-day custom turnarounds.',
    ownerId: 'demo-owner-apex-mfg',
  },
  'demo-mfg-solaris': {
    id: 'demo-mfg-solaris',
    name: 'Solaris Architectural Luminaires',
    role: 'manufacturer',
    location: 'Pune, Maharashtra',
    category: 'Electrical & Lighting',
    summary:
      'BIS-certified commercial lighting OEM supplying die-cast luminaire assemblies nationwide.',
    ownerId: 'demo-owner-solaris-mfg',
  },
};

const POST_TYPE_LABELS: Record<FeedPostType, string> = {
  update: 'Business Update',
  promotion: 'Promotion',
  offer: 'Offer & Deal',
  collaboration: 'Brand Opportunity',
};

function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'GV';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0] ?? ''}${words[1][0] ?? ''}`.toUpperCase();
}

function formatFeedDate(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return 'Recent';
  return parsed.toLocaleDateString('en-IN', {
    month: 'short',
    day: 'numeric',
  });
}

function isRecentArrival(iso: string): boolean {
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return false;
  const ageDays = (Date.now() - ts) / (1000 * 60 * 60 * 24);
  return ageDays <= 14;
}

export function HomeProductFeed({
  onNavigate,
  onOpenBusinessProfile,
}: HomeProductFeedProps) {
  const { user, profile } = useAuth();
  const { activeBusiness, roleBusinessProfiles } = useBusinesses();
  const {
    discoverProducts,
    getSupplierById,
    retailerRequests,
  } = useDemoMarketplace();
  const {
    feedPosts,
    roleCatalogProducts,
    partneredBusinessIds,
    likedProductIds,
    customerPreferences,
    updateCustomerPreferences,
    addToCart,
    togglePartner,
    toggleLikeProduct,
    addReviewToPost,
    startOrOpenConversation,
  } = useGrowviaApp();

  const activeRole: GrowviaRole =
    parseGrowviaRole(profile?.active_role) ?? 'retailer';
  const userId = user?.id ?? null;
  const canCreateBusinessContent = activeRole !== 'customer';
  const isCustomer = activeRole === 'customer';

  const [filter, setFilter] = useState<FeedFilter>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [addedCartId, setAddedCartId] = useState<string | null>(null);
  const [editingCategories, setEditingCategories] = useState(false);
  const [discoveryNewArrivals, setDiscoveryNewArrivals] = useState(false);
  const [discoveryOffers, setDiscoveryOffers] = useState(false);
  const [openReviewPostId, setOpenReviewPostId] = useState<string | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewText, setReviewText] = useState('');
  const [reviewError, setReviewError] = useState<string | null>(null);

  // Wholesale supplier / product modal
  const [supplierModal, setSupplierModal] = useState<{
    supplier: DemoSupplier;
    product: DemoProduct | null;
    initialTab: 'product' | 'profile';
  } | null>(null);

  // Seller / Manufacturer / Business update detail modals
  const [detailProduct, setDetailProduct] = useState<{
    product: RoleCatalogProduct;
    business: BusinessCardProfile;
  } | null>(null);
  const [detailPost, setDetailPost] = useState<FeedPost | null>(null);
  const [profilePreview, setProfilePreview] =
    useState<BusinessCardProfile | null>(null);

  const activeRetailerBizId =
    activeRole === 'retailer' && activeBusiness?.role === 'retailer'
      ? activeBusiness.id
      : null;
  const awaitingActiveRetailerBiz =
    activeRole === 'retailer' &&
    roleBusinessProfiles.length > 0 &&
    !activeBusiness;

  function isWholesaleAuthorized(params: {
    ownerId: string;
    supplierId: string;
  }): {
    authorized: boolean;
    connectionStatus: 'accepted' | 'pending' | 'declined' | null;
  } {
    if (userId && params.ownerId === userId) {
      return { authorized: true, connectionStatus: null };
    }
    if (activeRole !== 'retailer' || awaitingActiveRetailerBiz) {
      return { authorized: false, connectionStatus: null };
    }
    const matching = retailerRequests.filter(
      (req) =>
        req.supplier_id === params.supplierId &&
        (req.retailer_business_id ?? null) === activeRetailerBizId
    );
    const accepted = matching.find((req) => req.status === 'accepted');
    if (accepted) {
      return { authorized: true, connectionStatus: 'accepted' };
    }
    const pending = matching.find((req) => req.status === 'pending');
    if (pending) {
      return { authorized: false, connectionStatus: 'pending' };
    }
    const declined = matching.find((req) => req.status === 'declined');
    return {
      authorized: false,
      connectionStatus: declined ? 'declined' : null,
    };
  }

  function resolveBusinessProfile(item: RoleCatalogProduct): BusinessCardProfile {
    const seeded = SEEDED_BUSINESS_DIRECTORY[item.business_id];
    if (seeded) return seeded;
    return {
      id: item.business_id,
      name:
        item.business_name?.trim() ||
        `${GROWVIA_ROLE_LABELS[item.role]} Partner`,
      role: item.role,
      location: 'India',
      category: item.category,
      summary: `Verified ${GROWVIA_ROLE_LABELS[item.role]} business listing products on Growvia.`,
      ownerId: item.owner_id,
    };
  }

  const unifiedFeed = useMemo<UnifiedFeedItem[]>(() => {
    const items: UnifiedFeedItem[] = [];

    // 1. Wholesale products visible to current viewer role
    for (const product of discoverProducts) {
      const supplier = getSupplierById(product.supplier_id);
      if (!supplier) continue;

      // Customers focus on consumer-facing shops/updates unless a product has an explicit retail selling price
      if (
        activeRole === 'customer' &&
        (product.selling_price == null || product.selling_price <= 0)
      ) {
        continue;
      }

      items.push({
        kind: 'wholesale_product',
        id: `feed-wp-${product.id}`,
        sortDate: product.updated_at || '2026-12-05T09:00:00.000Z',
        isNewArrival:
          !product.is_demo_seeded ||
          isRecentArrival(product.updated_at || '2026-12-05T09:00:00.000Z'),
        product,
        supplier,
      });
    }

    // 2. Seller & Manufacturer catalog products respecting audience visibility
    for (const product of roleCatalogProducts) {
      if (!product.is_published) continue;
      if (
        !isProductVisibleToViewer({
          visibility: product.audience_visibility ?? 'public',
          ownerId: product.owner_id,
          viewerUserId: userId,
          viewerRole: activeRole,
        })
      ) {
        continue;
      }
      // Customers mainly discover Seller storefront products rather than high-MOQ OEM factory runs
      if (activeRole === 'customer' && product.role === 'manufacturer') {
        continue;
      }
      items.push({
        kind: 'catalog_product',
        id: `feed-cp-${product.id}`,
        sortDate: product.updated_at || product.created_at,
        isNewArrival:
          !product.is_demo_seeded || isRecentArrival(product.updated_at),
        product,
        business: resolveBusinessProfile(product),
      });
    }

    // 3. Business offers, promotions & updates
    for (const post of feedPosts) {
      // Customers don't need creator-only B2B casting briefs in their shopping feed
      if (activeRole === 'customer' && post.post_type === 'collaboration') {
        continue;
      }
      items.push({
        kind: 'feed_post',
        id: `feed-post-${post.id}`,
        sortDate: post.created_at,
        post,
      });
    }

    return items.sort((a, b) => {
      // Prioritize non-seeded user uploads and newest items while blending types
      const dateA = new Date(a.sortDate).getTime() || 0;
      const dateB = new Date(b.sortDate).getTime() || 0;
      return dateB - dateA;
    });
  }, [
    activeRole,
    discoverProducts,
    feedPosts,
    getSupplierById,
    roleCatalogProducts,
    userId,
  ]);

  const filteredFeed = useMemo(() => {
    return unifiedFeed.filter((item) => {
      if (filter === 'products') {
        return (
          item.kind === 'wholesale_product' || item.kind === 'catalog_product'
        );
      }
      if (filter === 'offers') {
        if (item.kind === 'feed_post') {
          return (
            item.post.post_type === 'offer' ||
            item.post.post_type === 'promotion' ||
            Boolean(item.post.offer_badge)
          );
        }
        if (item.kind === 'wholesale_product') {
          return Boolean(item.product.bulk_pricing);
        }
        return Boolean(item.product.bulk_pricing || item.product.is_promoted);
      }
      if (filter === 'updates') {
        return item.kind === 'feed_post';
      }
      if (filter === 'partners') {
        const key =
          item.kind === 'wholesale_product'
            ? item.supplier.id
            : item.kind === 'catalog_product'
              ? item.business.id
              : item.post.business_id ?? item.post.id;
        return partneredBusinessIds.includes(key);
      }
      return true;
    });
  }, [filter, partneredBusinessIds, unifiedFeed]);

  const selectedInterests = customerPreferences.interests;

  const customerBaseItems = useMemo(() => {
    return unifiedFeed.filter((item) => {
      if (item.kind === 'feed_post') {
        return item.post.author_role !== 'manufacturer';
      }
      return true;
    });
  }, [unifiedFeed]);

  const customerAvailableCategories = useMemo(() => {
    const categories = new Set<string>(DEMO_PRODUCT_CATEGORIES);
    for (const item of customerBaseItems) {
      if (item.kind !== 'feed_post' && item.product.category) {
        categories.add(item.product.category);
      }
    }
    return Array.from(categories);
  }, [customerBaseItems]);

  function getFeedPostCategory(post: FeedPost): string | null {
    if (post.business_id) {
      const sup = getSupplierById(post.business_id);
      if (sup?.category) return sup.category;
      const dir = SEEDED_BUSINESS_DIRECTORY[post.business_id];
      if (dir?.category) return dir.category;
    }
    const text = `${post.title} ${post.linked_product_name ?? ''} ${post.body}`.toLowerCase();
    if (
      text.includes('spice') ||
      text.includes('turmeric') ||
      text.includes('cardamom') ||
      text.includes('grocery')
    ) {
      return 'Grocery & Spices';
    }
    if (
      text.includes('brass') ||
      text.includes('kitchen') ||
      text.includes('canister') ||
      text.includes('cookware')
    ) {
      return 'Home & Kitchenware';
    }
    if (
      text.includes('cotton') ||
      text.includes('tee') ||
      text.includes('apparel') ||
      text.includes('textile')
    ) {
      return 'Apparel & Textiles';
    }
    if (text.includes('box') || text.includes('packaging') || text.includes('carton')) {
      return 'Packaging & Supplies';
    }
    if (text.includes('led') || text.includes('light') || text.includes('electrical')) {
      return 'Electrical & Lighting';
    }
    return null;
  }

  function isItemNewArrival(item: UnifiedFeedItem): boolean {
    if (item.kind === 'feed_post') {
      return !item.post.is_demo_seeded || isRecentArrival(item.post.created_at);
    }
    return item.isNewArrival;
  }

  function isItemOffer(item: UnifiedFeedItem): boolean {
    if (item.kind === 'feed_post') {
      return (
        item.post.post_type === 'offer' ||
        item.post.post_type === 'promotion' ||
        Boolean(item.post.offer_badge)
      );
    }
    if (item.kind === 'wholesale_product') {
      return Boolean(item.product.bulk_pricing);
    }
    return Boolean(item.product.bulk_pricing || item.product.is_promoted);
  }

  const customerCategoryFilteredItems = useMemo(() => {
    if (selectedInterests.length === 0) {
      return customerBaseItems;
    }
    const lowerInterests = selectedInterests.map((c) => c.toLowerCase());
    return customerBaseItems.filter((item) => {
      if (item.kind === 'feed_post') {
        const cat = getFeedPostCategory(item.post);
        return cat ? lowerInterests.includes(cat.toLowerCase()) : false;
      }
      return lowerInterests.includes(item.product.category.toLowerCase());
    });
  }, [customerBaseItems, selectedInterests]);

  const customerNewArrivalsCount = useMemo(
    () => customerCategoryFilteredItems.filter(isItemNewArrival).length,
    [customerCategoryFilteredItems]
  );

  const customerOffersCount = useMemo(
    () => customerCategoryFilteredItems.filter(isItemOffer).length,
    [customerCategoryFilteredItems]
  );

  const customerFilteredProducts = useMemo(() => {
    const filtered = customerCategoryFilteredItems.filter((item) => {
      if (!discoveryNewArrivals && !discoveryOffers) {
        return true;
      }
      const matchesNew = discoveryNewArrivals && isItemNewArrival(item);
      const matchesOffer = discoveryOffers && isItemOffer(item);
      return matchesNew || matchesOffer;
    });

    // Keep actual catalog/storefront products ahead of promotional/community feed entries
    return [...filtered].sort((a, b) => {
      const aIsProduct = a.kind !== 'feed_post' ? 0 : 1;
      const bIsProduct = b.kind !== 'feed_post' ? 0 : 1;
      if (aIsProduct !== bIsProduct) return aIsProduct - bIsProduct;
      const dateA = new Date(a.sortDate).getTime() || 0;
      const dateB = new Date(b.sortDate).getTime() || 0;
      return dateB - dateA;
    });
  }, [customerCategoryFilteredItems, discoveryNewArrivals, discoveryOffers]);

  const showCategorySelectorCard =
    isCustomer &&
    (editingCategories ||
      (!customerPreferences.category_prompt_skipped &&
        !customerPreferences.category_selection_saved));

  function toggleCategoryInterest(category: string) {
    const exists = selectedInterests.includes(category);
    const nextInterests = exists
      ? selectedInterests.filter((item) => item !== category)
      : [...selectedInterests, category];
    updateCustomerPreferences({
      ...customerPreferences,
      interests: nextInterests,
      category_prompt_skipped: false,
    });
  }

  function handleSaveCategories() {
    updateCustomerPreferences({
      ...customerPreferences,
      category_selection_saved: true,
      category_prompt_skipped: false,
    });
    setEditingCategories(false);
  }

  function handleSkipCategories() {
    updateCustomerPreferences({
      ...customerPreferences,
      interests: [],
      category_prompt_skipped: true,
      category_selection_saved: false,
    });
    setEditingCategories(false);
  }

  function handleClearCustomerFilters() {
    updateCustomerPreferences({
      ...customerPreferences,
      interests: [],
      category_prompt_skipped: false,
      category_selection_saved: false,
    });
    setDiscoveryNewArrivals(false);
    setDiscoveryOffers(false);
  }

  function handleQuickAddToCart(item: {
    productId: string;
    name: string;
    price: number;
    imageUrl: string | null;
    businessName: string;
    unitLabel: string;
  }) {
    addToCart(item);
    setAddedCartId(item.productId);
    window.setTimeout(() => {
      setAddedCartId((curr) => (curr === item.productId ? null : curr));
    }, 1800);
  }

  function openBusinessTarget(biz: BusinessCardProfile) {
    if (onOpenBusinessProfile) {
      onOpenBusinessProfile(biz);
      return;
    }
    setProfilePreview(biz);
  }

  function openBusinessProfileForPost(post: FeedPost) {
    const matchedSupplier = post.business_id
      ? getSupplierById(post.business_id)
      : null;
    if (matchedSupplier) {
      if (onOpenBusinessProfile) {
        onOpenBusinessProfile({
          id: matchedSupplier.id,
          name: matchedSupplier.business_name,
          role: 'wholesaler',
          location: matchedSupplier.location,
          category: matchedSupplier.category,
          summary: matchedSupplier.introduction,
          ownerId: matchedSupplier.owner_id,
        });
        return;
      }
      setSupplierModal({
        supplier: matchedSupplier,
        product: null,
        initialTab: 'profile',
      });
      return;
    }
    openBusinessTarget({
      id: post.business_id ?? post.id,
      name: post.business_name,
      role: post.author_role,
      location: post.location,
      category:
        post.linked_product_name || GROWVIA_ROLE_LABELS[post.author_role],
      summary: post.body,
      ownerId: post.author_id,
    });
  }

  async function handleShare(id: string, summaryText: string) {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(
          `${summaryText} — ${window.location.origin}`
        );
      }
    } catch {
      // Ignore clipboard permission errors inside embedded previews
    }
    setCopiedId(id);
    window.setTimeout(() => {
      setCopiedId((curr) => (curr === id ? null : curr));
    }, 2000);
  }

  function handleReviewSubmit(postId: string, event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setReviewError(null);
    const res = addReviewToPost({
      postId,
      rating: reviewRating,
      text: reviewText,
      author_role: activeRole,
    });
    if (!res.ok) {
      setReviewError(res.errorMessage ?? 'Unable to submit review.');
      return;
    }
    setReviewText('');
    setReviewRating(5);
  }

  const hasAnyCustomerFilter =
    selectedInterests.length > 0 || discoveryNewArrivals || discoveryOffers;

  const customerProductsHeading =
    discoveryNewArrivals && discoveryOffers
      ? 'New Arrivals & Offers'
      : discoveryNewArrivals
        ? 'New Arrivals'
        : discoveryOffers
          ? 'Special Offers'
          : selectedInterests.length > 0
            ? 'Matching Products'
            : 'Products';

  return (
    <section aria-label="Growvia home product feed" className="space-y-5">
      {isCustomer ? (
        <div className="space-y-4">
          {/* 1. Category Section */}
          <section
            aria-label="Product categories"
            className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3"
          >
            {showCategorySelectorCard ? (
              <>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-sm sm:text-base font-bold text-slate-900">
                      Browse by Category
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Optional — select one or more categories, or skip to see all products.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleSkipCategories}
                    className="inline-flex min-h-[36px] shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    Skip
                  </button>
                </div>

                <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
                  {customerAvailableCategories.map((category) => {
                    const selected = selectedInterests.includes(category);
                    return (
                      <button
                        key={category}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleCategoryInterest(category)}
                        className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                          selected
                            ? 'border-emerald-700 bg-emerald-700 text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {selected && <Check className="h-3.5 w-3.5 shrink-0" />}
                        <span>{category}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                  <span className="text-xs text-slate-500 tabular-nums">
                    {selectedInterests.length === 0
                      ? 'All categories shown'
                      : `${selectedInterests.length} ${selectedInterests.length === 1 ? 'category' : 'categories'} selected`}
                  </span>
                  <div className="flex items-center gap-2">
                    {selectedInterests.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          updateCustomerPreferences({
                            ...customerPreferences,
                            interests: [],
                            category_selection_saved: false,
                          })
                        }
                        className="inline-flex min-h-[34px] items-center rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Clear
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleSaveCategories}
                      className="inline-flex min-h-[34px] items-center rounded-lg bg-emerald-700 px-3.5 py-1 text-xs font-semibold text-white hover:bg-emerald-800"
                    >
                      Done
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 truncate">
                    {selectedInterests.length > 0
                      ? `Categories: ${selectedInterests.join(', ')}`
                      : 'All Categories'}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {selectedInterests.length > 0
                      ? 'Showing products matching your selected categories'
                      : 'Optional category filter skipped — showing all products'}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {selectedInterests.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        updateCustomerPreferences({
                          ...customerPreferences,
                          interests: [],
                          category_selection_saved: false,
                        })
                      }
                      className="text-xs font-medium text-slate-600 hover:text-slate-900"
                    >
                      Clear
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setEditingCategories(true)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-50"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Change Categories</span>
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* 2. Optional Discovery Options (Compact Selectable Choices) */}
          <section
            aria-label="Optional discovery options"
            className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-700">
                Optional Choices{' '}
                <span className="font-normal text-slate-500">
                  · Select one, both, or neither
                </span>
              </p>
              {(discoveryNewArrivals || discoveryOffers) && (
                <button
                  type="button"
                  onClick={() => {
                    setDiscoveryNewArrivals(false);
                    setDiscoveryOffers(false);
                  }}
                  className="text-xs font-semibold text-emerald-800 hover:underline"
                >
                  Clear choices
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                aria-pressed={discoveryNewArrivals}
                onClick={() => setDiscoveryNewArrivals((prev) => !prev)}
                className={`flex min-h-[52px] items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                  discoveryNewArrivals
                    ? 'border-emerald-700 bg-emerald-50 text-emerald-950 ring-1 ring-emerald-700/20'
                    : 'border-slate-200 bg-slate-50/70 text-slate-800 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                      discoveryNewArrivals
                        ? 'bg-emerald-700 text-white'
                        : 'bg-white border border-slate-200 text-emerald-700'
                    }`}
                  >
                    <Sparkles className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-bold">
                      New Arrivals
                    </span>
                    <span className="block truncate text-[11px] text-slate-500 tabular-nums">
                      {customerNewArrivalsCount} items
                    </span>
                  </span>
                </span>
                {discoveryNewArrivals && (
                  <Check className="h-4 w-4 shrink-0 text-emerald-700" />
                )}
              </button>

              <button
                type="button"
                aria-pressed={discoveryOffers}
                onClick={() => setDiscoveryOffers((prev) => !prev)}
                className={`flex min-h-[52px] items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                  discoveryOffers
                    ? 'border-emerald-700 bg-emerald-50 text-emerald-950 ring-1 ring-emerald-700/20'
                    : 'border-slate-200 bg-slate-50/70 text-slate-800 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                      discoveryOffers
                        ? 'bg-emerald-700 text-white'
                        : 'bg-white border border-slate-200 text-emerald-700'
                    }`}
                  >
                    <Tag className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-bold">
                      Offers
                    </span>
                    <span className="block truncate text-[11px] text-slate-500 tabular-nums">
                      {customerOffersCount} deals
                    </span>
                  </span>
                </span>
                {discoveryOffers && (
                  <Check className="h-4 w-4 shrink-0 text-emerald-700" />
                )}
              </button>
            </div>
          </section>

          {/* 3. Products Section */}
          <section
            aria-label="Products collection"
            className="space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2.5 px-0.5">
              <div>
                <h2 className="text-base sm:text-lg font-bold tracking-tight text-slate-900">
                  {customerProductsHeading}
                </h2>
                <p className="text-xs text-slate-500 tabular-nums">
                  {customerFilteredProducts.length}{' '}
                  {customerFilteredProducts.length === 1 ? 'item' : 'items'}{' '}
                  available
                  {selectedInterests.length > 0
                    ? ` in ${selectedInterests.join(', ')}`
                    : ''}
                </p>
              </div>

              <div className="flex items-center gap-2">
                {hasAnyCustomerFilter && (
                  <button
                    type="button"
                    onClick={handleClearCustomerFilters}
                    className="inline-flex min-h-[36px] items-center rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    View All
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onNavigate('discover')}
                  className="inline-flex min-h-[36px] items-center rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100/70"
                >
                  {hasAnyCustomerFilter ? 'Explore More' : 'View All'}
                </button>
              </div>
            </div>

            {customerFilteredProducts.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-3">
                <Package className="mx-auto h-7 w-7 text-slate-400" />
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-slate-900">
                    No matching products right now
                  </p>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Try adjusting your selected categories or optional discovery
                    filters, or view all available items.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleClearCustomerFilters}
                  className="inline-flex min-h-[40px] items-center rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  View All Products
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {customerFilteredProducts.map((entry) => {
                  if (
                    entry.kind === 'wholesale_product' ||
                    entry.kind === 'catalog_product'
                  ) {
                    const prodId = entry.product.id;
                    const isLiked = likedProductIds.includes(prodId);
                    const isAdded = addedCartId === prodId;
                    const isOffer = isItemOffer(entry);
                    const isNew = isItemNewArrival(entry);
                    const businessName =
                      entry.kind === 'wholesale_product'
                        ? entry.supplier.business_name
                        : entry.business.name;
                    const price =
                      entry.kind === 'wholesale_product'
                        ? entry.product.selling_price ??
                          entry.product.wholesale_price
                        : entry.product.selling_price ?? entry.product.price;
                    const businessTarget: BusinessNavigationTarget =
                      entry.kind === 'wholesale_product'
                        ? {
                            id: entry.supplier.id,
                            name: entry.supplier.business_name,
                            role: 'wholesaler',
                            location: entry.supplier.location,
                            category: entry.supplier.category,
                            summary: entry.supplier.introduction,
                            ownerId: entry.supplier.owner_id,
                          }
                        : entry.business;

                    return (
                      <article
                        key={entry.id}
                        className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition-transform duration-150 hover:-translate-y-0.5"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            entry.kind === 'wholesale_product'
                              ? setSupplierModal({
                                  supplier: entry.supplier,
                                  product: entry.product,
                                  initialTab: 'product',
                                })
                              : setDetailProduct({
                                  product: entry.product,
                                  business: entry.business,
                                })
                          }
                          className="block w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-600"
                        >
                          <ProductVisual
                            imageUrl={entry.product.image_url}
                            productName={entry.product.name}
                            category={entry.product.category}
                            className="aspect-[4/3] w-full"
                          />
                        </button>

                        <div className="flex flex-1 flex-col p-4 space-y-2.5">
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-slate-500">
                            <span className="truncate">{entry.product.category}</span>
                            {isNew && (
                              <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 font-semibold text-emerald-800">
                                New
                              </span>
                            )}
                            {isOffer && (
                              <span className="rounded-md bg-amber-50 px-1.5 py-0.5 font-semibold text-amber-800">
                                Offer
                              </span>
                            )}
                          </div>

                          <div className="space-y-1">
                            <h3 className="text-sm sm:text-base font-bold text-slate-900 line-clamp-2">
                              {entry.product.name}
                            </h3>
                            <button
                              type="button"
                              onClick={() => openBusinessTarget(businessTarget)}
                              className="text-xs font-medium text-slate-600 hover:text-emerald-800 truncate block text-left"
                            >
                              {businessName}
                            </button>
                          </div>

                          {entry.product.description && (
                            <p className="text-xs text-slate-600 line-clamp-2">
                              {entry.product.description}
                            </p>
                          )}

                          <div className="mt-auto pt-2 border-t border-slate-100 flex items-baseline justify-between gap-2 tabular-nums">
                            <div>
                              <span className="text-base font-bold text-slate-900">
                                {formatWholesaleInr(price)}
                              </span>
                              <span className="text-xs text-slate-500">
                                {' '}
                                / {entry.product.unit_label}
                              </span>
                            </div>
                            <span className="text-[11px] text-slate-500 truncate">
                              {entry.product.availability_status || 'Available'}
                            </span>
                          </div>

                          <div className="flex items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => toggleLikeProduct(prodId)}
                              aria-label={`Like ${entry.product.name}`}
                              aria-pressed={isLiked}
                              className={`inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                                isLiked
                                  ? 'border-rose-200 bg-rose-50 text-rose-700'
                                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              <Heart
                                className={`h-3.5 w-3.5 ${
                                  isLiked ? 'fill-rose-600 text-rose-600' : ''
                                }`}
                              />
                              <span>{isLiked ? 'Liked' : 'Like'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                handleQuickAddToCart({
                                  productId: prodId,
                                  name: entry.product.name,
                                  price,
                                  imageUrl: entry.product.image_url,
                                  businessName,
                                  unitLabel: entry.product.unit_label,
                                })
                              }
                              className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
                            >
                              {isAdded ? (
                                <>
                                  <Check className="h-3.5 w-3.5" />
                                  <span>Added</span>
                                </>
                              ) : (
                                <>
                                  <ShoppingBag className="h-3.5 w-3.5" />
                                  <span>Add to Cart</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  }

                  // Feed Product / Offer / Customer Share Card
                  const { post } = entry;
                  const isLiked = likedProductIds.includes(post.id);
                  const isOffer = isItemOffer(entry);
                  const isNew = isItemNewArrival(entry);

                  return (
                    <article
                      key={entry.id}
                      className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white"
                    >
                      {post.image_url && (
                        <button
                          type="button"
                          onClick={() => setDetailPost(post)}
                          className="block w-full bg-slate-100 aspect-[4/3] overflow-hidden text-left"
                        >
                          <img
                            src={post.image_url}
                            alt={post.title}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        </button>
                      )}

                      <div className="flex flex-1 flex-col p-4 space-y-2.5">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-slate-500">
                          <span className="font-semibold text-emerald-800">
                            {post.offer_badge || POST_TYPE_LABELS[post.post_type]}
                          </span>
                          {isNew && (
                            <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 font-semibold text-emerald-800">
                              New
                            </span>
                          )}
                          {isOffer && !post.offer_badge && (
                            <span className="rounded-md bg-amber-50 px-1.5 py-0.5 font-semibold text-amber-800">
                              Offer
                            </span>
                          )}
                        </div>

                        <div className="space-y-1">
                          <h3 className="text-sm sm:text-base font-bold text-slate-900 line-clamp-2">
                            {post.title}
                          </h3>
                          <button
                            type="button"
                            onClick={() => openBusinessProfileForPost(post)}
                            className="text-xs font-medium text-slate-600 hover:text-emerald-800 truncate block text-left"
                          >
                            {post.business_name} · {post.location}
                          </button>
                        </div>

                        <p className="text-xs text-slate-600 line-clamp-2">
                          {post.body}
                        </p>

                        {post.linked_product_name && (
                          <p className="text-[11px] font-medium text-slate-700 truncate">
                            Item: {post.linked_product_name}
                          </p>
                        )}

                        <div className="mt-auto flex items-center gap-2 border-t border-slate-100 pt-2.5">
                          <button
                            type="button"
                            onClick={() => toggleLikeProduct(post.id)}
                            aria-label={`Like ${post.title}`}
                            aria-pressed={isLiked}
                            className={`inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                              isLiked
                                ? 'border-rose-200 bg-rose-50 text-rose-700'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <Heart
                              className={`h-3.5 w-3.5 ${
                                isLiked ? 'fill-rose-600 text-rose-600' : ''
                              }`}
                            />
                            <span>{isLiked ? 'Liked' : 'Like'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setDetailPost(post)}
                            className="inline-flex min-h-[40px] flex-1 items-center justify-center rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
                          >
                            {isOffer ? 'View Offer' : 'View Details'}
                          </button>

                          <button
                            type="button"
                            onClick={() => openBusinessProfileForPost(post)}
                            aria-label={`Open ${post.business_name} profile`}
                            className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <Store className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      ) : (
        <>
          {/* Growvia Business Stream Header & Filters */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
                  Growvia Business Stream
                </p>
                <h2 className="mt-0.5 text-lg font-bold tracking-tight text-slate-900">
                  Product Feed, New Arrivals &amp; Business Offers
                </h2>
              </div>

              {canCreateBusinessContent ? (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigate('create')}
                    className="inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
                  >
                    <Camera className="h-4 w-4" />
                    <span>Add Product Photo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('create')}
                    className="inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Share Business Update</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigate('create')}
                  className="inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap self-start sm:self-auto"
                >
                  <Camera className="h-4 w-4" />
                  <span>Share Photo or Appreciation</span>
                </button>
              )}
            </div>

        {/* Feed Filter Strip */}
        <div
          role="tablist"
          aria-label="Home feed filters"
          className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1 border-t border-slate-100 pt-3 sm:flex-wrap sm:overflow-visible sm:pb-0"
        >
          {(
            [
              { id: 'all', label: `All (${unifiedFeed.length})` },
              { id: 'products', label: 'Products & New Arrivals' },
              { id: 'offers', label: 'Offers & Promotions' },
              {
                id: 'updates',
                label: isCustomer ? 'Community & Updates' : 'Business Updates',
              },
              {
                id: 'partners',
                label: isCustomer
                  ? `Followed Shops (${partneredBusinessIds.length})`
                  : `My Partners (${partneredBusinessIds.length})`,
              },
            ] as const
          ).map((item) => {
            const active = filter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(item.id)}
                className={`min-h-[40px] sm:min-h-[34px] shrink-0 rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap tabular-nums ${
                  active
                    ? 'border-emerald-700 bg-emerald-700 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Instagram-style Scrollable Single-Column Business Feed */}
      {filteredFeed.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-2">
          <Package className="mx-auto h-7 w-7 text-slate-400" />
          <p className="text-sm font-semibold text-slate-800">
            {filter === 'partners'
              ? 'No partner updates yet'
              : 'No matching feed items yet'}
          </p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {filter === 'partners'
              ? 'Tap Add Partner on any business post to follow their products, offers, and new arrivals here.'
              : 'Add a product photo or share a business update to populate your feed.'}
          </p>
        </div>
      ) : (
        <div className="mx-auto max-w-2xl space-y-5">
          {filteredFeed.map((entry) => {
            if (entry.kind === 'wholesale_product') {
              const { product, supplier, isNewArrival } = entry;
              const isPartnered = partneredBusinessIds.includes(supplier.id);
              const auth = isWholesaleAuthorized({
                ownerId: product.owner_id,
                supplierId: supplier.id,
              });
              const listedPrice =
                product.selling_price != null && product.selling_price > 0
                  ? product.selling_price
                  : product.wholesale_price;
              const showWholesaleTerms = auth.authorized;

              return (
                <article
                  key={entry.id}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
                >
                  {/* Business Header */}
                  <div className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
                    <button
                      type="button"
                      onClick={() =>
                        setSupplierModal({
                          supplier,
                          product,
                          initialTab: 'profile',
                        })
                      }
                      className="flex min-w-0 items-center gap-3 text-left group"
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-emerald-50 text-xs font-bold text-emerald-900">
                        {getInitials(supplier.business_name)}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-bold text-slate-900 group-hover:text-emerald-800">
                          {supplier.business_name}
                        </span>
                        <span className="flex items-center gap-1 truncate text-[11px] text-slate-500">
                          <span>Wholesaler</span>
                          <span>·</span>
                          <MapPin className="h-3 w-3 shrink-0 text-slate-400" />
                          <span className="truncate">{supplier.location}</span>
                          {isNewArrival && (
                            <>
                              <span>·</span>
                              <span className="font-semibold text-emerald-700">
                                New Arrival
                              </span>
                            </>
                          )}
                        </span>
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        togglePartner(supplier.id, supplier.business_name)
                      }
                      aria-pressed={isPartnered}
                      className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                        isPartnered
                          ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                          : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                      }`}
                    >
                      {isPartnered ? (
                        <UserCheck className="h-3.5 w-3.5 text-emerald-700" />
                      ) : (
                        <UserPlus className="h-3.5 w-3.5" />
                      )}
                      <span>{isPartnered ? 'Partnered' : 'Add Partner'}</span>
                    </button>
                  </div>

                  {/* Full-bleed Product Photo */}
                  <button
                    type="button"
                    onClick={() =>
                      setSupplierModal({
                        supplier,
                        product,
                        initialTab: 'product',
                      })
                    }
                    className="block w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-600"
                  >
                    <ProductVisual
                      imageUrl={product.image_url}
                      productName={product.name}
                      category={product.category}
                      className="aspect-[4/3] w-full"
                    />
                  </button>

                  {/* Body + Price + Authorized Wholesale Information */}
                  <div className="p-4 sm:p-5 space-y-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium text-slate-500">
                          {product.category}
                          {product.subcategory ? ` · ${product.subcategory}` : ''}
                          {product.availability_status
                            ? ` · ${product.availability_status}`
                            : ''}
                        </p>
                        <h3 className="mt-0.5 text-base font-bold text-slate-900">
                          {product.name}
                        </h3>
                      </div>

                      <div className="text-right shrink-0 tabular-nums">
                        <p className="text-base font-bold text-slate-900">
                          {formatWholesaleInr(listedPrice)}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          per {product.unit_label}
                        </p>
                      </div>
                    </div>

                    {product.description && (
                      <p className="text-xs sm:text-sm leading-relaxed text-slate-600 line-clamp-3">
                        {product.description}
                      </p>
                    )}

                    {/* Wholesale Info Gate: Only visible when viewer is authorized */}
                    {showWholesaleTerms ? (
                      <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-950 space-y-1">
                        <div className="flex items-center gap-1.5 font-semibold">
                          <ShieldCheck className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
                          <span>Authorized Wholesale Terms</span>
                        </div>
                        <p className="tabular-nums">
                          {product.trade_wholesale_price != null
                            ? `Wholesale Rate: ${formatWholesaleInr(product.trade_wholesale_price)} / ${product.unit_label} · `
                            : ''}
                          MOQ {product.moq} {product.unit_label}
                          {product.bulk_pricing ? ` · ${product.bulk_pricing}` : ''}
                        </p>
                        {supplier.wholesale_details.warehouse_location && (
                          <p className="text-[11px] text-emerald-900">
                            Dispatch Hub: {supplier.wholesale_details.warehouse_location}
                          </p>
                        )}
                      </div>
                    ) : activeRole === 'retailer' ? (
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 min-w-0">
                          <Lock className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                          <span className="truncate">
                            {auth.connectionStatus === 'pending'
                              ? 'Retailer request pending — wholesale terms unlock on acceptance'
                              : `MOQ ${product.moq} ${product.unit_label} · Connect to unlock wholesale rates`}
                          </span>
                        </span>
                      </div>
                    ) : null}

                    {/* Action Row */}
                    <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        onClick={() => toggleLikeProduct(product.id)}
                        aria-label={`Like ${product.name}`}
                        aria-pressed={likedProductIds.includes(product.id)}
                        className={`inline-flex min-h-[44px] sm:min-h-[38px] items-center justify-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                          likedProductIds.includes(product.id)
                            ? 'border-rose-200 bg-rose-50 text-rose-700'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <Heart
                          className={`h-3.5 w-3.5 ${
                            likedProductIds.includes(product.id)
                              ? 'fill-rose-600 text-rose-600'
                              : ''
                          }`}
                        />
                        <span>
                          {likedProductIds.includes(product.id)
                            ? 'Liked'
                            : 'Like'}
                        </span>
                      </button>

                      {isCustomer ? (
                        <button
                          type="button"
                          onClick={() =>
                            handleQuickAddToCart({
                              productId: product.id,
                              name: product.name,
                              price: listedPrice,
                              imageUrl: product.image_url,
                              businessName: supplier.business_name,
                              unitLabel: product.unit_label,
                            })
                          }
                          className="inline-flex min-h-[44px] sm:min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
                        >
                          {addedCartId === product.id ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              <span>Added to Cart</span>
                            </>
                          ) : (
                            <>
                              <ShoppingBag className="h-3.5 w-3.5" />
                              <span>Add to Cart</span>
                            </>
                          )}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            setSupplierModal({
                              supplier,
                              product,
                              initialTab: 'product',
                            })
                          }
                          className="inline-flex min-h-[44px] sm:min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
                        >
                          <Package className="h-3.5 w-3.5" />
                          <span>Product Details</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          onOpenBusinessProfile
                            ? onOpenBusinessProfile({
                                id: supplier.id,
                                name: supplier.business_name,
                                role: 'wholesaler',
                                location: supplier.location,
                                category: supplier.category,
                                summary: supplier.introduction,
                                ownerId: supplier.owner_id,
                              })
                            : setSupplierModal({
                                supplier,
                                product,
                                initialTab: 'profile',
                              })
                        }
                        className="inline-flex min-h-[44px] sm:min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                      >
                        <Store className="h-3.5 w-3.5" />
                        <span>Business Profile</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          startOrOpenConversation({
                            counterparty_id: supplier.id,
                            counterparty_name: supplier.business_name,
                            counterparty_role: 'wholesaler',
                            counterparty_location: supplier.location,
                            subject: `Enquiry: ${product.name}`,
                            sender_role: activeRole,
                          });
                          onNavigate('messages');
                        }}
                        className="inline-flex min-h-[44px] sm:min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                        <span>Send Enquiry</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            }

            if (entry.kind === 'catalog_product') {
              const { product, business, isNewArrival } = entry;
              const isPartnered = partneredBusinessIds.includes(business.id);
              const isOwner = Boolean(userId && product.owner_id === userId);
              const canViewWholesale =
                product.wholesale_price != null &&
                (isOwner ||
                  isPartnered ||
                  activeRole === 'retailer' ||
                  activeRole === 'wholesaler' ||
                  activeRole === 'manufacturer');
              const displayPrice =
                product.selling_price != null && product.selling_price > 0
                  ? product.selling_price
                  : product.price;

              return (
                <article
                  key={entry.id}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
                >
                  {/* Business Header */}
                  <div className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
                    <button
                      type="button"
                      onClick={() => setProfilePreview(business)}
                      className="flex min-w-0 items-center gap-3 text-left group"
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-emerald-50 text-xs font-bold text-emerald-900">
                        {getInitials(business.name)}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-bold text-slate-900 group-hover:text-emerald-800">
                          {business.name}
                        </span>
                        <span className="flex items-center gap-1 truncate text-[11px] text-slate-500">
                          <span>{GROWVIA_ROLE_LABELS[business.role]}</span>
                          <span>·</span>
                          <MapPin className="h-3 w-3 shrink-0 text-slate-400" />
                          <span className="truncate">{business.location}</span>
                          {isNewArrival && (
                            <>
                              <span>·</span>
                              <span className="font-semibold text-emerald-700">
                                New Arrival
                              </span>
                            </>
                          )}
                        </span>
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => togglePartner(business.id, business.name)}
                      aria-pressed={isPartnered}
                      className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                        isPartnered
                          ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                          : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                      }`}
                    >
                      {isPartnered ? (
                        <UserCheck className="h-3.5 w-3.5 text-emerald-700" />
                      ) : (
                        <UserPlus className="h-3.5 w-3.5" />
                      )}
                      <span>{isPartnered ? 'Partnered' : 'Add Partner'}</span>
                    </button>
                  </div>

                  {/* Product Photo */}
                  <button
                    type="button"
                    onClick={() => setDetailProduct({ product, business })}
                    className="block w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-600"
                  >
                    <ProductVisual
                      imageUrl={product.image_url}
                      productName={product.name}
                      category={product.category}
                      className="aspect-[4/3] w-full"
                    />
                  </button>

                  {/* Body */}
                  <div className="p-4 sm:p-5 space-y-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium text-slate-500">
                          {product.category}
                          {product.subcategory ? ` · ${product.subcategory}` : ''}
                          {' · '}
                          {product.availability_status || product.lead_time}
                        </p>
                        <h3 className="mt-0.5 text-base font-bold text-slate-900">
                          {product.name}
                        </h3>
                      </div>

                      <div className="text-right shrink-0 tabular-nums">
                        <p className="text-base font-bold text-slate-900">
                          {formatWholesaleInr(displayPrice)}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          per {product.unit_label}
                        </p>
                      </div>
                    </div>

                    <p className="text-xs sm:text-sm leading-relaxed text-slate-600 line-clamp-3">
                      {product.description}
                    </p>

                    {canViewWholesale && (
                      <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-950">
                        <p className="font-semibold tabular-nums">
                          Authorized Trade Price:{' '}
                          {formatWholesaleInr(product.wholesale_price!)} /{' '}
                          {product.unit_label} · MOQ {product.moq}
                        </p>
                        {product.bulk_pricing && (
                          <p className="mt-0.5 text-[11px] text-emerald-900">
                            {product.bulk_pricing}
                          </p>
                        )}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        onClick={() => toggleLikeProduct(product.id)}
                        aria-label={`Like ${product.name}`}
                        aria-pressed={likedProductIds.includes(product.id)}
                        className={`inline-flex min-h-[44px] sm:min-h-[38px] items-center justify-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                          likedProductIds.includes(product.id)
                            ? 'border-rose-200 bg-rose-50 text-rose-700'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <Heart
                          className={`h-3.5 w-3.5 ${
                            likedProductIds.includes(product.id)
                              ? 'fill-rose-600 text-rose-600'
                              : ''
                          }`}
                        />
                        <span>
                          {likedProductIds.includes(product.id)
                            ? 'Liked'
                            : 'Like'}
                        </span>
                      </button>

                      {isCustomer ? (
                        <button
                          type="button"
                          onClick={() =>
                            handleQuickAddToCart({
                              productId: product.id,
                              name: product.name,
                              price: displayPrice,
                              imageUrl: product.image_url,
                              businessName: business.name,
                              unitLabel: product.unit_label,
                            })
                          }
                          className="inline-flex min-h-[44px] sm:min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
                        >
                          {addedCartId === product.id ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              <span>Added to Cart</span>
                            </>
                          ) : (
                            <>
                              <ShoppingBag className="h-3.5 w-3.5" />
                              <span>Add to Cart</span>
                            </>
                          )}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setDetailProduct({ product, business })}
                          className="inline-flex min-h-[44px] sm:min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
                        >
                          <Package className="h-3.5 w-3.5" />
                          <span>Product Details</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => openBusinessTarget(business)}
                        className="inline-flex min-h-[44px] sm:min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                      >
                        <Store className="h-3.5 w-3.5" />
                        <span>Business Profile</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          startOrOpenConversation({
                            counterparty_id: business.id,
                            counterparty_name: business.name,
                            counterparty_role: business.role,
                            counterparty_location: business.location,
                            subject: `Enquiry: ${product.name}`,
                            sender_role: activeRole,
                          });
                          onNavigate('messages');
                        }}
                        className="inline-flex min-h-[44px] sm:min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                        <span>Send Enquiry</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            }

            // FeedPost: Business Offer, Promotion, Update, or Brand Collaboration
            const { post } = entry;
            const partnerKey = post.business_id ?? post.id;
            const isPartnered = partneredBusinessIds.includes(partnerKey);
            const isReviewOpen = openReviewPostId === post.id;
            const isCopied = copiedId === post.id;

            return (
              <article
                key={entry.id}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
              >
                {/* Business Header */}
                <div className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
                  <button
                    type="button"
                    onClick={() => openBusinessProfileForPost(post)}
                    className="flex min-w-0 items-center gap-3 text-left group"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-emerald-50 text-xs font-bold text-emerald-900">
                      {getInitials(post.business_name)}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-bold text-slate-900 group-hover:text-emerald-800">
                        {post.business_name}
                      </span>
                      <span className="flex items-center gap-1 truncate text-[11px] text-slate-500">
                        <span className="font-semibold text-emerald-800">
                          {POST_TYPE_LABELS[post.post_type]}
                        </span>
                        <span>·</span>
                        <span>{GROWVIA_ROLE_LABELS[post.author_role]}</span>
                        <span>·</span>
                        <span className="truncate">{post.location}</span>
                        <span>·</span>
                        <span>{formatFeedDate(post.created_at)}</span>
                      </span>
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => togglePartner(partnerKey, post.business_name)}
                    aria-pressed={isPartnered}
                    className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 tabular-nums transition-colors ${
                      isPartnered
                        ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                        : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    {isPartnered ? (
                      <UserCheck className="h-3.5 w-3.5 text-emerald-700" />
                    ) : (
                      <UserPlus className="h-3.5 w-3.5" />
                    )}
                    <span>{isPartnered ? 'Partnered' : 'Add Partner'}</span>
                  </button>
                </div>

                {/* Visual Media */}
                {post.image_url && (
                  <button
                    type="button"
                    onClick={() => setDetailPost(post)}
                    className="block w-full bg-slate-100 aspect-[4/3] overflow-hidden text-left"
                  >
                    <img
                      src={post.image_url}
                      alt={post.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </button>
                )}

                {/* Content */}
                <div className="p-4 sm:p-5 space-y-3.5">
                  <div className="space-y-1.5">
                    <h3 className="text-base font-bold text-slate-900">
                      {post.title}
                    </h3>
                    <p className="text-xs sm:text-sm leading-relaxed text-slate-600">
                      {post.body}
                    </p>
                  </div>

                  {(post.offer_badge || post.linked_product_name) && (
                    <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/50 px-3.5 py-2.5 text-xs text-slate-800 space-y-1">
                      {post.offer_badge && (
                        <p className="flex items-center gap-1.5 font-semibold text-emerald-950">
                          <Tag className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
                          <span>{post.offer_badge}</span>
                        </p>
                      )}
                      {post.linked_product_name && (
                        <p className="text-slate-600">
                          Featured item:{' '}
                          <span className="font-medium text-slate-900">
                            {post.linked_product_name}
                          </span>
                        </p>
                      )}
                    </div>
                  )}

                  {/* Action Row */}
                  <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={() => setDetailPost(post)}
                      className="inline-flex min-h-[44px] sm:min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
                    >
                      <span>View Update</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openBusinessProfileForPost(post)}
                      className="inline-flex min-h-[44px] sm:min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                    >
                      <Store className="h-3.5 w-3.5" />
                      <span>Profile</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        startOrOpenConversation({
                          counterparty_id: partnerKey,
                          counterparty_name: post.business_name,
                          counterparty_role: post.author_role,
                          counterparty_location: post.location,
                          subject: `Enquiry: ${post.title}`,
                          sender_role: activeRole,
                        });
                        onNavigate('messages');
                      }}
                      className="inline-flex min-h-[44px] sm:min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      <span>Send Enquiry</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleLikeProduct(post.id)}
                      aria-label={`Appreciate ${post.title}`}
                      aria-pressed={likedProductIds.includes(post.id)}
                      className={`inline-flex min-h-[44px] sm:min-h-[38px] items-center justify-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                        likedProductIds.includes(post.id)
                          ? 'border-rose-200 bg-rose-50 text-rose-700'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <Heart
                        className={`h-3.5 w-3.5 ${
                          likedProductIds.includes(post.id)
                            ? 'fill-rose-600 text-rose-600'
                            : ''
                        }`}
                      />
                      <span>
                        {likedProductIds.includes(post.id) ? 'Liked' : 'Like'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setOpenReviewPostId(isReviewOpen ? null : post.id);
                        setReviewError(null);
                      }}
                      className="inline-flex min-h-[44px] sm:min-h-[38px] items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 tabular-nums whitespace-nowrap"
                    >
                      <Star className="h-3.5 w-3.5 text-amber-600" />
                      <span>{post.reviews.length}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        void handleShare(
                          post.id,
                          `${post.business_name}: ${post.title}`
                        )
                      }
                      aria-label={`Share ${post.title}`}
                      className="inline-flex min-h-[44px] sm:min-h-[38px] items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                    >
                      {isCopied ? (
                        <Check className="h-3.5 w-3.5 text-emerald-700" />
                      ) : (
                        <Share2 className="h-3.5 w-3.5" />
                      )}
                      <span>{isCopied ? 'Copied' : 'Share'}</span>
                    </button>
                  </div>

                  {/* Inline Reviews Drawer */}
                  {isReviewOpen && (
                    <div className="border-t border-slate-200 pt-3.5 space-y-3">
                      <form
                        onSubmit={(e) => handleReviewSubmit(post.id, e)}
                        className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
                      >
                        {reviewError && (
                          <p className="text-xs font-medium text-rose-700">
                            {reviewError}
                          </p>
                        )}
                        <div className="flex items-center gap-2">
                          <label
                            htmlFor={`home-rev-rating-${post.id}`}
                            className="text-xs font-medium text-slate-700"
                          >
                            Rating
                          </label>
                          <select
                            id={`home-rev-rating-${post.id}`}
                            value={reviewRating}
                            onChange={(e) =>
                              setReviewRating(Number(e.target.value))
                            }
                            className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-900"
                          >
                            <option value={5}>5 / 5</option>
                            <option value={4}>4 / 5</option>
                            <option value={3}>3 / 5</option>
                            <option value={2}>2 / 5</option>
                            <option value={1}>1 / 5</option>
                          </select>
                        </div>
                        <div className="flex flex-col gap-2 sm:flex-row">
                          <input
                            type="text"
                            value={reviewText}
                            onChange={(e) => setReviewText(e.target.value)}
                            placeholder="Write a partner or buyer review..."
                            className="h-10 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900"
                          />
                          <button
                            type="submit"
                            className="inline-flex min-h-[40px] items-center justify-center rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
                          >
                            Post Review
                          </button>
                        </div>
                      </form>

                      {post.reviews.length > 0 && (
                        <ul className="space-y-2">
                          {post.reviews.map((rev) => (
                            <li
                              key={rev.id}
                              className="rounded-xl border border-slate-200 bg-white p-3 text-xs space-y-1"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-slate-900">
                                  {rev.author_name} ·{' '}
                                  <span className="font-normal text-slate-500">
                                    {GROWVIA_ROLE_LABELS[rev.author_role]}
                                  </span>
                                </span>
                                <span className="font-semibold text-amber-700 tabular-nums">
                                  {rev.rating}/5 ★
                                </span>
                              </div>
                              <p className="text-slate-700">{rev.text}</p>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
        </>
      )}

      {/* Wholesale Supplier & Product Detail / Profile Modal */}
      {supplierModal && (
        <SupplierProductModal
          supplier={supplierModal.supplier}
          initialProduct={supplierModal.product}
          initialTab={supplierModal.initialTab}
          onClose={() => setSupplierModal(null)}
          onOpenConnections={() => onNavigate('connections')}
          onOpenMessages={() => onNavigate('messages')}
        />
      )}

      {/* Seller / Manufacturer Product Detail Modal */}
      {detailProduct && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={detailProduct.product.name}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 overflow-y-auto"
          onClick={() => setDetailProduct(null)}
        >
          <div
            className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <ProductVisual
              imageUrl={detailProduct.product.image_url}
              productName={detailProduct.product.name}
              category={detailProduct.product.category}
              className="aspect-[16/10] w-full"
            />
            <div className="p-5 sm:p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-emerald-800">
                    {detailProduct.business.name} ·{' '}
                    {GROWVIA_ROLE_LABELS[detailProduct.business.role]}
                  </p>
                  <h2 className="mt-1 text-lg font-bold text-slate-900">
                    {detailProduct.product.name}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailProduct(null)}
                  aria-label="Close product details"
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <p className="text-sm leading-relaxed text-slate-700">
                {detailProduct.product.description}
              </p>

              <dl className="grid grid-cols-2 gap-3 border-y border-slate-200 py-3.5 text-xs tabular-nums">
                <div>
                  <dt className="text-slate-500">Price</dt>
                  <dd className="mt-0.5 text-base font-bold text-slate-900">
                    {formatWholesaleInr(
                      detailProduct.product.selling_price != null &&
                        detailProduct.product.selling_price > 0
                        ? detailProduct.product.selling_price
                        : detailProduct.product.price
                    )}{' '}
                    / {detailProduct.product.unit_label}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Availability</dt>
                  <dd className="mt-0.5 font-semibold text-slate-900">
                    {detailProduct.product.availability_status ||
                      detailProduct.product.lead_time}
                  </dd>
                </div>
                {detailProduct.product.specifications && (
                  <div className="col-span-2">
                    <dt className="text-slate-500">Specifications</dt>
                    <dd className="mt-0.5 text-slate-800">
                      {detailProduct.product.specifications}
                    </dd>
                  </div>
                )}
              </dl>

              <div className="flex flex-wrap items-center gap-2">
                {isCustomer && (
                  <button
                    type="button"
                    onClick={() => {
                      const price =
                        detailProduct.product.selling_price != null &&
                        detailProduct.product.selling_price > 0
                          ? detailProduct.product.selling_price
                          : detailProduct.product.price;
                      handleQuickAddToCart({
                        productId: detailProduct.product.id,
                        name: detailProduct.product.name,
                        price,
                        imageUrl: detailProduct.product.image_url,
                        businessName: detailProduct.business.name,
                        unitLabel: detailProduct.product.unit_label,
                      });
                    }}
                    className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                  >
                    {addedCartId === detailProduct.product.id ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>Added to Cart</span>
                      </>
                    ) : (
                      <>
                        <ShoppingBag className="h-3.5 w-3.5" />
                        <span>Add to Cart</span>
                      </>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    startOrOpenConversation({
                      counterparty_id: detailProduct.business.id,
                      counterparty_name: detailProduct.business.name,
                      counterparty_role: detailProduct.business.role,
                      counterparty_location: detailProduct.business.location,
                      subject: `Enquiry: ${detailProduct.product.name}`,
                      sender_role: activeRole,
                    });
                    setDetailProduct(null);
                    onNavigate('messages');
                  }}
                  className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ${
                    isCustomer
                      ? 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                      : 'flex-1 bg-emerald-700 text-white hover:bg-emerald-800'
                  }`}
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  <span>Send Enquiry</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const biz = detailProduct.business;
                    setDetailProduct(null);
                    openBusinessTarget(biz);
                  }}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  <Store className="h-3.5 w-3.5" />
                  <span>Business Profile</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Feed Post / Business Update Detail Modal */}
      {detailPost && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={detailPost.title}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 overflow-y-auto"
          onClick={() => setDetailPost(null)}
        >
          <div
            className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            {detailPost.image_url && (
              <div className="aspect-[16/10] w-full bg-slate-100">
                <img
                  src={detailPost.image_url}
                  alt={detailPost.title}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
            )}
            <div className="p-5 sm:p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-emerald-800">
                    {detailPost.business_name} · {detailPost.location}
                  </p>
                  <h2 className="mt-1 text-lg font-bold text-slate-900">
                    {detailPost.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailPost(null)}
                  aria-label="Close update details"
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {detailPost.offer_badge && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-950">
                  {detailPost.offer_badge}
                </div>
              )}

              <p className="text-sm leading-relaxed text-slate-700">
                {detailPost.body}
              </p>

              {detailPost.linked_product_name && (
                <p className="text-xs text-slate-600">
                  Featured product:{' '}
                  <span className="font-semibold text-slate-900">
                    {detailPost.linked_product_name}
                  </span>
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    const key = detailPost.business_id ?? detailPost.id;
                    startOrOpenConversation({
                      counterparty_id: key,
                      counterparty_name: detailPost.business_name,
                      counterparty_role: detailPost.author_role,
                      counterparty_location: detailPost.location,
                      subject: `Enquiry: ${detailPost.title}`,
                      sender_role: activeRole,
                    });
                    setDetailPost(null);
                    onNavigate('messages');
                  }}
                  className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Send Enquiry</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const p = detailPost;
                    setDetailPost(null);
                    openBusinessProfileForPost(p);
                  }}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  <Building2 className="h-3.5 w-3.5" />
                  <span>Business Profile</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Lightweight Business Profile Preview Modal (for Sellers / Manufacturers / Feed Businesses) */}
      {profilePreview && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={profilePreview.name}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 overflow-y-auto"
          onClick={() => setProfilePreview(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-emerald-50 text-sm font-bold text-emerald-900">
                  {getInitials(profilePreview.name)}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-emerald-800">
                    {GROWVIA_ROLE_LABELS[profilePreview.role]} ·{' '}
                    {profilePreview.location}
                  </p>
                  <h2 className="text-lg font-bold text-slate-900 truncate">
                    {profilePreview.name}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setProfilePreview(null)}
                aria-label="Close business profile"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2 text-xs text-slate-700">
              <p className="font-semibold text-slate-900">
                Category: {profilePreview.category}
              </p>
              <p className="leading-relaxed">{profilePreview.summary}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={() => {
                  startOrOpenConversation({
                    counterparty_id: profilePreview.id,
                    counterparty_name: profilePreview.name,
                    counterparty_role: profilePreview.role,
                    counterparty_location: profilePreview.location,
                    subject: `Business enquiry for ${profilePreview.name}`,
                    sender_role: activeRole,
                  });
                  setProfilePreview(null);
                  onNavigate('messages');
                }}
                className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                <span>Send Enquiry</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  togglePartner(profilePreview.id, profilePreview.name)
                }
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <Sparkles className="h-3.5 w-3.5 text-emerald-700" />
                <span>
                  {partneredBusinessIds.includes(profilePreview.id)
                    ? 'Partnered'
                    : 'Add Partner'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setProfilePreview(null);
                  onNavigate('discover');
                }}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <ImageIcon className="h-3.5 w-3.5" />
                <span>Explore Catalog</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
