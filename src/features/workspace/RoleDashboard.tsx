
import {
  ArrowRight,
  Bell,
  Building2,
  Compass,
  Handshake,
  MessageSquare,
  Package,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { type GrowviaRole, parseGrowviaRole } from '../../types/growvia';
import type { AppSection } from '../../types/growviaApp';
import { useGrowviaApp } from '../app-state/GrowviaAppContext';
import { useAuth } from '../auth/AuthContext';
import { useBusinesses } from '../businesses/BusinessContext';
import { useDemoMarketplace } from '../marketplace/DemoMarketplaceContext';
import { GROWVIA_ROLE_LABELS } from '../onboarding/activityDefinitions';

interface RoleDashboardProps {
  onNavigate: (section: AppSection) => void;
}

interface StatCard {
  label: string;
  value: string;
  note: string;
  target: AppSection;
}

export function RoleDashboard({ onNavigate }: RoleDashboardProps) {
  const { user, profile, assignedRoles } = useAuth();
  const { activeBusiness, roleBusinessProfiles } = useBusinesses();

  const {
    discoverProducts,
    discoverSuppliers,
    retailerRequests,
    wholesalerRequests,
    getProductsForSupplier,
  } = useDemoMarketplace();

  const {
    feedPosts,
    partneredBusinessIds,
    collaborationOpportunities,
    collaborationRequests,
    roleCatalogProducts,
    unreadMessagesCount,
    unreadNotificationsCount,
    notifications,
    markNotificationRead,
    customerPreferences,
    compareProductIds,
  } = useGrowviaApp();

  const activeRole: GrowviaRole =
    parseGrowviaRole(profile?.active_role) ?? 'retailer';

  const roleLabel = GROWVIA_ROLE_LABELS[activeRole];

  const displayName =
    profile?.display_name?.trim() ||
    (typeof user?.user_metadata?.display_name === 'string'
      ? user.user_metadata.display_name.trim()
      : '') ||
    user?.email ||
    'Growvia Member';

  const activeRetailerBizId =
    activeRole === 'retailer' && activeBusiness?.role === 'retailer'
      ? activeBusiness.id
      : null;

  const scopedRetailerRequests =
    activeRole === 'retailer'
      ? roleBusinessProfiles.length > 0 && !activeBusiness
        ? []
        : retailerRequests.filter(
            (r) => (r.retailer_business_id ?? null) === activeRetailerBizId
          )
      : [];

  const scopedWholesalerRequests =
    activeRole === 'wholesaler' && activeBusiness?.role === 'wholesaler'
      ? wholesalerRequests.filter((r) => r.supplier_id === activeBusiness.id)
      : [];

  const activeWholesalerProductCount =
    activeRole === 'wholesaler' && activeBusiness
      ? getProductsForSupplier(activeBusiness.id).length
      : 0;

  const activeSellerOrMfgCount =
    (activeRole === 'seller' || activeRole === 'manufacturer') && activeBusiness
      ? roleCatalogProducts.filter(
          (p) => p.business_id === activeBusiness.id && p.role === activeRole
        ).length
      : roleCatalogProducts.filter((p) => p.role === activeRole).length;

  const retailerPendingRequests = scopedRetailerRequests.filter(
    (request) => request.status === 'pending'
  );

  const retailerAcceptedRequests = scopedRetailerRequests.filter(
    (request) => request.status === 'accepted'
  );

  const retailerRecentRequests = [...scopedRetailerRequests]
    .sort(
      (a, b) =>
        new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
    )
    .slice(0, 4);

  const retailerImportantUpdates = notifications
    .filter((item) => !item.read)
    .slice(0, 4);

  const retailerPartnerUpdates = feedPosts
    .filter(
      (post) =>
        post.business_id &&
        partneredBusinessIds.includes(post.business_id)
    )
    .slice(0, 3);

  const statsByRole: Record<GrowviaRole, StatCard[]> = {
    retailer: [
      {
        label: 'Wholesale Products',
        value: String(discoverProducts.length),
        note: `${discoverSuppliers.length} published suppliers`,
        target: 'discover',
      },
      {
        label: 'Pending Requests',
        value: String(retailerPendingRequests.length),
        note: `${retailerAcceptedRequests.length} accepted requests`,
        target: 'connections',
      },
      {
        label: 'Partners',
        value: String(partneredBusinessIds.length),
        note: 'Businesses in your partner network',
        target: 'connections',
      },
      {
        label: 'Unread Enquiries',
        value: String(unreadMessagesCount),
        note: `${unreadNotificationsCount} unread updates`,
        target: 'messages',
      },
    ],

    wholesaler: [
      {
        label: 'Incoming Requests',
        value: String(
          scopedWholesalerRequests.filter((r) => r.status === 'pending').length
        ),
        note: `${scopedWholesalerRequests.filter((r) => r.status === 'accepted').length} connected retailers`,
        target: 'connections',
      },
      {
        label: 'Catalog SKUs',
        value: String(activeWholesalerProductCount),
        note: activeBusiness
          ? activeBusiness.business_name
          : 'Select wholesaler profile',
        target: 'products',
      },
      {
        label: 'Business Profiles',
        value: String(roleBusinessProfiles.length),
        note: 'Wholesaler workspace',
        target: 'workspace',
      },
      {
        label: 'Growth Partners',
        value: String(partneredBusinessIds.length),
        note: `${feedPosts.length} feed updates`,
        target: 'growth',
      },
    ],

    seller: [
      {
        label: 'Storefront Profiles',
        value: String(roleBusinessProfiles.length),
        note: activeBusiness
          ? activeBusiness.business_name
          : 'Create storefront profile',
        target: 'workspace',
      },
      {
        label: 'Storefront Items',
        value: String(activeSellerOrMfgCount),
        note: 'Published & draft retail SKUs',
        target: 'products',
      },
      {
        label: 'Active Promotions',
        value: String(
          feedPosts.filter(
            (p) => p.post_type === 'promotion' || p.post_type === 'offer'
          ).length
        ),
        note: 'In Feed',
        target: 'growth',
      },
      {
        label: 'Customer Inquiries',
        value: String(unreadMessagesCount),
        note: 'Direct message threads',
        target: 'messages',
      },
    ],

    manufacturer: [
      {
        label: 'Factory Profiles',
        value: String(roleBusinessProfiles.length),
        note: activeBusiness
          ? activeBusiness.business_name
          : 'Create plant profile',
        target: 'workspace',
      },
      {
        label: 'OEM Product Lines',
        value: String(activeSellerOrMfgCount),
        note: 'MOQ & lead time catalog',
        target: 'products',
      },
      {
        label: 'Trade Connections',
        value: String(partneredBusinessIds.length),
        note: 'Wholesale & retail partners',
        target: 'connections',
      },
      {
        label: 'Open Inquiries',
        value: String(unreadMessagesCount),
        note: `${unreadNotificationsCount} notifications`,
        target: 'messages',
      },
    ],

    customer: [
      {
        label: 'Saved Storefronts',
        value: String(customerPreferences.saved_supplier_ids.length),
        note: customerPreferences.preferred_city,
        target: 'workspace',
      },
      {
        label: 'Discover Catalog',
        value: String(discoverProducts.length + roleCatalogProducts.length),
        note: 'Verified shops & listings',
        target: 'discover',
      },
      {
        label: 'Offers & Promos',
        value: String(
          feedPosts.filter(
            (p) => p.post_type === 'offer' || p.post_type === 'promotion'
          ).length
        ),
        note: 'Live in Feed',
        target: 'growth',
      },
      {
        label: 'Direct Messages',
        value: String(unreadMessagesCount),
        note: 'Shop conversations',
        target: 'messages',
      },
    ],

    creator: [
      {
        label: 'Open Brand Briefs',
        value: String(
          collaborationOpportunities.filter((o) => o.status === 'open').length
        ),
        note: 'Paid & sample collaborations',
        target: 'growth',
      },
      {
        label: 'Sent Pitches',
        value: String(collaborationRequests.length),
        note: `${collaborationRequests.filter((r) => r.status === 'accepted').length} accepted`,
        target: 'growth',
      },
      {
        label: 'Partner Brands',
        value: String(partneredBusinessIds.length),
        note: 'Your business partners',
        target: 'connections',
      },
      {
        label: 'Creator Messages',
        value: String(unreadMessagesCount),
        note: 'Brand collaboration threads',
        target: 'messages',
      },
    ],
  };

  const cards = statsByRole[activeRole];

  const roleGuidance: Record<
    GrowviaRole,
    {
      title: string;
      summary: string;
      primaryAction: { label: string; section: AppSection };
      secondaryAction: { label: string; section: AppSection };
    }
  > = {
    retailer: {
      title: 'Source wholesale inventory & manage trade terms',
      summary:
        'Discover wholesale suppliers, compare products and pricing, manage sourcing requests, and build reliable business partnerships through Growvia.',
      primaryAction: {
        label: 'Explore Wholesale Products',
        section: 'discover',
      },
      secondaryAction: {
        label: 'View Network',
        section: 'connections',
      },
    },

    wholesaler: {
      title: 'Publish your GrowProfile while protecting wholesale terms',
      summary:
        'Manage multiple wholesaler business locations, wholesale-only warehouses, operating schedules, verification evidence, and incoming retailer connection requests.',
      primaryAction: {
        label: 'Manage Wholesaler Workspace',
        section: 'workspace',
      },
      secondaryAction: {
        label: 'Review Incoming Requests',
        section: 'connections',
      },
    },

    seller: {
      title: 'Showcase your retail storefront & launch offers',
      summary:
        'Organize storefront products, publish seasonal offers in Feed, and respond to direct customer inquiries or creator collaboration pitches.',
      primaryAction: {
        label: 'Manage Storefront Products',
        section: 'products',
      },
      secondaryAction: {
        label: 'Publish Feed Update',
        section: 'growth',
      },
    },

    manufacturer: {
      title: 'Present OEM capacity, MOQ specs & bulk production',
      summary:
        'Keep factory profiles, lead times, and production capabilities updated for wholesalers and retailers sourcing direct manufacturing runs.',
      primaryAction: {
        label: 'Manage OEM Catalog',
        section: 'products',
      },
      secondaryAction: {
        label: 'Open Business Workspace',
        section: 'workspace',
      },
    },

    customer: {
      title: 'Discover trusted shops, product updates & offers',
      summary:
        'Save favorite storefronts, browse public GrowProfiles, leave product reviews, and message sellers directly.',
      primaryAction: {
        label: 'Discover Shops & Offers',
        section: 'discover',
      },
      secondaryAction: {
        label: 'Open Feed',
        section: 'growth',
      },
    },

    creator: {
      title: 'Partner with commerce brands on product storytelling',
      summary:
        'Keep your creator media kit updated, pitch open collaboration briefs in Feed, and coordinate deliverables directly in Messages.',
      primaryAction: {
        label: 'Explore Collaboration Briefs',
        section: 'growth',
      },
      secondaryAction: {
        label: 'Update Creator Media Kit',
        section: 'workspace',
      },
    },
  };

  const guidance = roleGuidance[activeRole];
  const latestPosts = feedPosts.slice(0, 3);

  // Retailer-specific workspace overview
  if (activeRole === 'retailer') {
    return (
      <div className="space-y-6">
        {/* Retailer Welcome Header */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="p-6 sm:p-8">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="max-w-2xl space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
                  Retailer Workspace
                  {activeBusiness
                    ? ` · ${activeBusiness.business_name}`
                    : ''}
                </p>

                <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                  Welcome back, {displayName}
                </h1>

                <p className="text-sm leading-relaxed text-slate-600">
                  Your business activity, sourcing requests, partners and
                  important updates — all in one place.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('discover')}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-800"
                >
                  Explore Products
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('growth')}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  Open Feed
                </button>
              </div>
            </div>
          </div>

          {/* Retailer Overview Cards */}
          <div className="grid grid-cols-2 border-t border-slate-200 sm:grid-cols-4">
            {cards.map((card, index) => (
              <button
                key={card.label}
                type="button"
                onClick={() => onNavigate(card.target)}
                className={`min-w-0 p-4 text-left transition-colors hover:bg-emerald-50/50 sm:p-5 ${
                  index > 0 ? 'border-l border-slate-200' : ''
                } ${index > 1 ? 'border-t border-slate-200 sm:border-t-0' : ''}`}
              >
                <p className="text-xs font-medium text-slate-500">
                  {card.label}
                </p>

                <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
                  {card.value}
                </p>

                <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                  {card.note}
                </p>
              </button>
            ))}
          </div>
        </section>

        {/* Retailer Activity */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Sourcing Requests */}
          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-7">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Sourcing Activity
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Track your connection requests to wholesale suppliers.
                </p>
              </div>

              <button
                type="button"
                onClick={() => onNavigate('connections')}
                className="shrink-0 text-xs font-semibold text-emerald-800 hover:underline"
              >
                View all
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-amber-50 p-4">
                <p className="text-xs font-medium text-amber-800">
                  Awaiting response
                </p>
                <p className="mt-1 text-2xl font-bold text-amber-950 tabular-nums">
                  {retailerPendingRequests.length}
                </p>
                <p className="mt-1 text-[11px] text-amber-800">
                  Pending requests
                </p>
              </div>

              <div className="rounded-xl bg-emerald-50 p-4">
                <p className="text-xs font-medium text-emerald-800">
                  Connected
                </p>
                <p className="mt-1 text-2xl font-bold text-emerald-950 tabular-nums">
                  {retailerAcceptedRequests.length}
                </p>
                <p className="mt-1 text-[11px] text-emerald-800">
                  Accepted requests
                </p>
              </div>
            </div>

            <div className="divide-y divide-slate-100">
              {retailerRecentRequests.length > 0 ? (
                retailerRecentRequests.map((request) => (
                  <div
                    key={request.id}
                    className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {request.supplier_name}
                      </p>
                      <p className="mt-1 truncate text-xs text-slate-500">
                        {request.product_name || 'Supplier connection request'}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-400">
                        Updated{' '}
                        {new Date(request.updated_at).toLocaleDateString()}
                      </p>
                    </div>

                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize ${
                        request.status === 'accepted'
                          ? 'bg-emerald-50 text-emerald-800'
                          : request.status === 'declined'
                            ? 'bg-rose-50 text-rose-700'
                            : 'bg-amber-50 text-amber-800'
                      }`}
                    >
                      {request.status}
                    </span>
                  </div>
                ))
              ) : (
                <div className="rounded-xl border border-dashed border-slate-200 px-4 py-7 text-center">
                  <Package className="mx-auto h-6 w-6 text-slate-400" />
                  <p className="mt-2 text-sm font-semibold text-slate-700">
                    No sourcing requests yet
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Explore wholesale products and connect with suppliers to
                    start building your sourcing network.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('discover')}
                    className="mt-3 text-xs font-semibold text-emerald-800 hover:underline"
                  >
                    Explore suppliers
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* Important Updates */}
          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Bell className="h-4 w-4 text-emerald-700" />
                  <h2 className="text-base font-semibold text-slate-900">
                    Important Updates
                  </h2>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Notifications that may need your attention.
                </p>
              </div>

              <button
                type="button"
                onClick={() => onNavigate('notifications')}
                className="shrink-0 text-xs font-semibold text-emerald-800 hover:underline"
              >
                View all
              </button>
            </div>

            {retailerImportantUpdates.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {retailerImportantUpdates.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      markNotificationRead(item.id);
                      onNavigate(item.target_section);
                    }}
                    className="w-full rounded-lg py-3 text-left first:pt-1 hover:bg-slate-50"
                  >
                    <div className="flex items-start gap-2.5">
                      <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-emerald-600" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900">
                          {item.title}
                        </p>
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-500">
                          {item.body}
                        </p>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-200 px-4 py-7 text-center">
                <Bell className="mx-auto h-6 w-6 text-slate-400" />
                <p className="mt-2 text-sm font-semibold text-slate-700">
                  You're all caught up
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  New business notifications will appear here.
                </p>
              </div>
            )}

            <div className="rounded-xl bg-slate-50 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-slate-600">
                  Unread notifications
                </span>
                <span className="text-sm font-bold text-slate-900 tabular-nums">
                  {unreadNotificationsCount}
                </span>
              </div>
            </div>
          </section>
        </div>

        {/* Partner Updates */}
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Handshake className="h-4 w-4 text-emerald-700" />
                <h2 className="text-base font-semibold text-slate-900">
                  Partner Updates
                </h2>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Recent posts from businesses in your partner network.
              </p>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('growth')}
              className="shrink-0 text-xs font-semibold text-emerald-800 hover:underline"
            >
              Open Feed
            </button>
          </div>

          {retailerPartnerUpdates.length > 0 ? (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {retailerPartnerUpdates.map((post) => (
                <button
                  key={post.id}
                  type="button"
                  onClick={() => onNavigate('growth')}
                  className="rounded-xl border border-slate-200 p-4 text-left transition-colors hover:border-emerald-300 hover:bg-emerald-50/30"
                >
                  <p className="text-[11px] font-medium text-emerald-800">
                    {post.business_name}
                  </p>
                  <p className="mt-2 line-clamp-2 text-sm font-semibold text-slate-900">
                    {post.title}
                  </p>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-500">
                    {post.body}
                  </p>
                  <p className="mt-3 text-[11px] text-slate-400">
                    {post.reviews.length} reviews
                  </p>
                </button>
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center">
              <Handshake className="mx-auto h-6 w-6 text-slate-400" />
              <p className="mt-2 text-sm font-semibold text-slate-700">
                Your partner updates will appear here
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Connect with businesses and add them as partners to keep up
                with their updates.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('discover')}
                className="mt-3 text-xs font-semibold text-emerald-800 hover:underline"
              >
                Discover businesses
              </button>
            </div>
          )}
        </section>

        {/* Quick Actions */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Quick Actions
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Get to the important parts of your business quickly.
            </p>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <button
              type="button"
              onClick={() => onNavigate('discover')}
              className="flex min-h-[76px] flex-col items-start justify-center gap-2 rounded-xl border border-slate-200 p-3 text-left transition-colors hover:border-emerald-300 hover:bg-emerald-50/40"
            >
              <Compass className="h-5 w-5 text-emerald-700" />
              <span className="text-xs font-semibold text-slate-800">
                Explore Products
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('connections')}
              className="flex min-h-[76px] flex-col items-start justify-center gap-2 rounded-xl border border-slate-200 p-3 text-left transition-colors hover:border-emerald-300 hover:bg-emerald-50/40"
            >
              <Handshake className="h-5 w-5 text-emerald-700" />
              <span className="text-xs font-semibold text-slate-800">
                Manage Network
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('growth')}
              className="flex min-h-[76px] flex-col items-start justify-center gap-2 rounded-xl border border-slate-200 p-3 text-left transition-colors hover:border-emerald-300 hover:bg-emerald-50/40"
            >
              <TrendingUp className="h-5 w-5 text-emerald-700" />
              <span className="text-xs font-semibold text-slate-800">
                Open Feed
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('messages')}
              className="flex min-h-[76px] flex-col items-start justify-center gap-2 rounded-xl border border-slate-200 p-3 text-left transition-colors hover:border-emerald-300 hover:bg-emerald-50/40"
            >
              <MessageSquare className="h-5 w-5 text-emerald-700" />
              <span className="text-xs font-semibold text-slate-800">
                Messages
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('create')}
              className="flex min-h-[76px] flex-col items-start justify-center gap-2 rounded-xl border border-slate-200 p-3 text-left transition-colors hover:border-emerald-300 hover:bg-emerald-50/40"
            >
              <Sparkles className="h-5 w-5 text-emerald-700" />
              <span className="text-xs font-semibold text-slate-800">
                Create Update
              </span>
            </button>
          </div>
        </section>
      </div>
    );
  }

  // Existing dashboards for all other roles
  return (
    <div className="space-y-6">
      {/* Role Header Banner */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-1.5">
            <p className="text-xs font-medium text-emerald-700">
              {roleLabel} Workspace Overview
              {activeBusiness
                ? ` · Active business: ${activeBusiness.business_name}`
                : ''}
            </p>

            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Welcome back, {displayName}
            </h1>

            <p className="text-sm leading-relaxed text-slate-600">
              {guidance.summary}
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate(guidance.primaryAction.section)}
              className="inline-flex min-h-[42px] items-center gap-2 whitespace-nowrap rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              <span>{guidance.primaryAction.label}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate(guidance.secondaryAction.section)}
              className="inline-flex min-h-[42px] items-center gap-2 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <span>{guidance.secondaryAction.label}</span>
            </button>
          </div>
        </div>

        {/* Role KPI Row */}
        <div className="mt-6 grid grid-cols-1 gap-4 border-t border-slate-200 pt-6 sm:grid-cols-2 lg:grid-cols-4">
          {cards.map((card) => (
            <button
              key={card.label}
              type="button"
              onClick={() => onNavigate(card.target)}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-left transition-colors hover:border-emerald-700 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
            >
              <p className="text-xs font-medium text-slate-500">
                {card.label}
              </p>
              <p className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
                {card.value}
              </p>
              <p className="mt-1 truncate text-xs text-slate-600">
                {card.note}
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* Quick Workspace Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Recent Feed Highlights */}
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Recent Feed Activity
              </h2>
              <p className="text-xs text-slate-500">
                Promotions, offers, and collaboration updates from Growvia
                businesses.
              </p>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('growth')}
              className="shrink-0 whitespace-nowrap text-xs font-semibold text-emerald-800 hover:underline"
            >
              Open Feed
            </button>
          </div>

          <div className="divide-y divide-slate-200">
            {latestPosts.map((post) => (
              <div
                key={post.id}
                className="space-y-1 py-3.5 first:pt-0 last:pb-0"
              >
                <p className="text-xs text-slate-500">
                  {post.business_name} · {GROWVIA_ROLE_LABELS[post.author_role]} ·{' '}
                  {post.partners_count} Partners · {post.reviews.length} Reviews
                </p>
                <p className="text-sm font-semibold text-slate-900">
                  {post.title}
                </p>
                <p className="line-clamp-2 text-xs text-slate-600">
                  {post.body}
                </p>
              </div>
            ))}

            {latestPosts.length === 0 && (
              <p className="py-5 text-center text-xs text-slate-500">
                No feed updates yet.
              </p>
            )}
          </div>
        </section>

        {/* Active Context & Navigation Shortcuts */}
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Your Active Context
            </h2>
            <p className="text-xs text-slate-500">
              Account, role, and business context synced with Growvia.
            </p>
          </div>

          <dl className="space-y-3 border-y border-slate-200 py-4 text-xs">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-slate-500">Active Role</dt>
              <dd className="font-semibold text-slate-900">{roleLabel}</dd>
            </div>

            <div className="flex items-center justify-between gap-2">
              <dt className="text-slate-500">Assigned Roles</dt>
              <dd className="text-right font-medium text-slate-800">
                {assignedRoles.map((r) => GROWVIA_ROLE_LABELS[r.role]).join(' · ') ||
                  '—'}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-2">
              <dt className="text-slate-500">Active Business</dt>
              <dd className="max-w-[200px] truncate font-semibold text-slate-900">
                {activeBusiness?.business_name ?? 'Personal / Role Mode'}
              </dd>
            </div>
          </dl>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('discover')}
              className="flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100"
            >
              <Compass className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
              <span>Discover</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('connections')}
              className="flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100"
            >
              <Handshake className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
              <span>Connections</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('growth')}
              className="flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100"
            >
              <TrendingUp className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
              <span>Feed</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('messages')}
              className="flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100"
            >
              <MessageSquare className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
              <span>Messages</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('workspace')}
              className="flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100"
            >
              {activeRole === 'creator' ? (
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
              ) : (
                <Building2 className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
              )}
              <span>Workspace</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onNavigate(
                  activeRole === 'wholesaler' ||
                    activeRole === 'seller' ||
                    activeRole === 'manufacturer'
                    ? 'products'
                    : 'account'
                )
              }
              className="flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100"
            >
              {activeRole === 'wholesaler' ||
              activeRole === 'seller' ||
              activeRole === 'manufacturer' ? (
                <>
                  <Package className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                  <span>Products</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                  <span>Account Hub</span>
                </>
              )}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
