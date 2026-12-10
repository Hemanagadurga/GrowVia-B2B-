import { useState } from 'react';
import {
  ArrowRight,
  Bell,
  Building2,
  Camera,
  Check,
  Compass,
  ExternalLink,
  Globe,
  Handshake,
  MapPin,
  MessageSquare,
  Package,
  Plus,
  Share2,
  ShoppingBag,
  Sparkles,
  Store,
  Tag,
} from 'lucide-react';
import { type GrowviaRole, parseGrowviaRole } from '../../types/growvia';
import type { AppSection } from '../../types/growviaApp';
import { useGrowviaApp } from '../app-state/GrowviaAppContext';
import { useAuth } from '../auth/AuthContext';
import { useBusinesses } from '../businesses/BusinessContext';
import { HomeProductFeed } from '../feed/HomeProductFeed';
import { formatWholesaleInr } from '../marketplace/demoMarketplaceService';
import { useDemoMarketplace } from '../marketplace/DemoMarketplaceContext';
import { GROWVIA_ROLE_LABELS } from '../onboarding/activityDefinitions';
import { useStorefrontSlug } from '../storefront/storefrontSlug';
import { useRoleWebsites } from '../website/RoleWebsiteContext';
import {
  getRoleWebsitePath,
  isWebsiteEligibleRole,
  ROLE_WEBSITE_DESCRIPTORS,
} from '../website/roleWebsiteService';
import type { BusinessNavigationTarget } from './CustomerWorkspaceView';

interface RoleDashboardProps {
  onNavigate: (section: AppSection) => void;
  onOpenBusinessProfile?: (business: BusinessNavigationTarget) => void;
}

interface StatCard {
  label: string;
  value: string;
  note: string;
  target: AppSection;
}

function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'GV';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0] ?? ''}${words[1][0] ?? ''}`.toUpperCase();
}

export function RoleDashboard({
  onNavigate,
  onOpenBusinessProfile,
}: RoleDashboardProps) {
  const { user, profile, assignedRoles } = useAuth();
  const { activeBusiness, roleBusinessProfiles } = useBusinesses();
  const { slug: storefrontSlug } = useStorefrontSlug(activeBusiness);
  const { isRoleActivated } = useRoleWebsites();
  const [linkCopied, setLinkCopied] = useState(false);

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
    creatorPortfolio,
    cartItems,
    orders,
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

  const activeWholesalerProducts =
    activeRole === 'wholesaler' && activeBusiness
      ? getProductsForSupplier(activeBusiness.id)
      : [];

  const activeSellerOrMfgProducts =
    (activeRole === 'seller' || activeRole === 'manufacturer') && activeBusiness
      ? roleCatalogProducts.filter(
          (p) => p.business_id === activeBusiness.id && p.role === activeRole
        )
      : roleCatalogProducts.filter((p) => p.role === activeRole);

  const retailerPending = scopedRetailerRequests.filter(
    (r) => r.status === 'pending'
  );
  const retailerAccepted = scopedRetailerRequests.filter(
    (r) => r.status === 'accepted'
  );
  const recentRetailerRequests = [...scopedRetailerRequests]
    .sort(
      (a, b) =>
        new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
    )
    .slice(0, 4);

  const recentWholesalerRequests = [...scopedWholesalerRequests]
    .sort(
      (a, b) =>
        new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
    )
    .slice(0, 4);

  const unreadAlerts = notifications.filter((n) => !n.read).slice(0, 4);

  const statsByRole: Record<GrowviaRole, StatCard[]> = {
    retailer: [
      {
        label: 'Wholesale Supply',
        value: String(discoverProducts.length),
        note: `${discoverSuppliers.length} suppliers`,
        target: 'discover',
      },
      {
        label: 'Sourcing Requests',
        value: String(retailerPending.length),
        note: `${retailerAccepted.length} accepted`,
        target: 'connections',
      },
      {
        label: 'Business Partners',
        value: String(partneredBusinessIds.length),
        note: 'Following updates',
        target: 'connections',
      },
    {
      label: 'Unread Enquiries',
      value: String(unreadMessagesCount),
      note: `${unreadNotificationsCount} alerts`,
      target: 'messages',
    },
    ],
    wholesaler: [
      {
        label: 'Incoming Requests',
        value: String(
          scopedWholesalerRequests.filter((r) => r.status === 'pending').length
        ),
        note: `${scopedWholesalerRequests.filter((r) => r.status === 'accepted').length} connected`,
        target: 'connections',
      },
      {
        label: 'Catalog SKUs',
        value: String(activeWholesalerProducts.length),
        note: activeBusiness ? activeBusiness.business_name : 'Select profile',
        target: 'products',
      },
      {
        label: 'Business Profiles',
        value: String(roleBusinessProfiles.length),
        note: 'Wholesaler hubs',
        target: 'workspace',
      },
      {
        label: 'Network Partners',
        value: String(partneredBusinessIds.length),
        note: `${feedPosts.length} updates on Home`,
        target: 'connections',
      },
    ],
    seller: [
      {
        label: 'Storefront Items',
        value: String(activeSellerOrMfgProducts.length),
        note: 'Live & draft SKUs',
        target: 'products',
      },
      {
        label: 'Storefronts',
        value: String(roleBusinessProfiles.length),
        note: activeBusiness ? activeBusiness.business_name : 'Create storefront',
        target: 'workspace',
      },
      {
        label: 'Active Offers',
        value: String(
          feedPosts.filter(
            (p) => p.post_type === 'promotion' || p.post_type === 'offer'
          ).length
        ),
        note: 'Live on Home',
        target: 'create',
      },
      {
        label: 'Customer Enquiries',
        value: String(unreadMessagesCount),
        note: `${unreadNotificationsCount} alerts`,
        target: 'messages',
      },
    ],
    manufacturer: [
      {
        label: 'OEM Lines',
        value: String(activeSellerOrMfgProducts.length),
        note: 'Factory catalog',
        target: 'products',
      },
      {
        label: 'Factory Profiles',
        value: String(roleBusinessProfiles.length),
        note: activeBusiness ? activeBusiness.business_name : 'Create profile',
        target: 'workspace',
      },
      {
        label: 'Trade Partners',
        value: String(partneredBusinessIds.length),
        note: 'Network links',
        target: 'connections',
      },
      {
        label: 'Open Enquiries',
        value: String(unreadMessagesCount),
        note: `${unreadNotificationsCount} alerts`,
        target: 'messages',
      },
    ],
    customer: [
      {
        label: 'Cart Bag',
        value: String(cartItems.length),
        note: cartItems.length > 0 ? 'Ready to checkout' : 'Add items to bag',
        target: 'cart',
      },
      {
        label: 'My Orders',
        value: String(orders.length),
        note: orders.length > 0 ? 'Track dispatch' : 'No orders yet',
        target: 'orders',
      },
      {
        label: 'Explore Items',
        value: String(discoverProducts.length + roleCatalogProducts.length),
        note: 'Shops & listings',
        target: 'discover',
      },
      {
        label: 'Shop Enquiries',
        value: String(unreadMessagesCount),
        note: 'Direct replies',
        target: 'messages',
      },
    ],
    creator: [
      {
        label: 'Open Brand Briefs',
        value: String(
          collaborationOpportunities.filter((o) => o.status === 'open').length
        ),
        note: 'Campaigns open',
        target: 'discover',
      },
      {
        label: 'Sent Pitches',
        value: String(collaborationRequests.length),
        note: `${collaborationRequests.filter((r) => r.status === 'accepted').length} accepted`,
        target: 'discover',
      },
      {
        label: 'Partner Brands',
        value: String(partneredBusinessIds.length),
        note: 'Brand network',
        target: 'connections',
      },
      {
        label: 'Brand Enquiries',
        value: String(unreadMessagesCount),
        note: 'Direct threads',
        target: 'messages',
      },
    ],
  };

  const primaryActionsByRole: Record<
    GrowviaRole,
    { label: string; section: AppSection }
  > = {
    retailer: { label: 'Explore Suppliers', section: 'discover' },
    wholesaler: { label: 'Add Product', section: 'create' },
    seller: { label: 'Add Product', section: 'create' },
    manufacturer: { label: 'Add OEM Product', section: 'create' },
    customer: { label: 'Explore Shops', section: 'discover' },
    creator: { label: 'Explore Opportunities', section: 'discover' },
  };

  const cards = statsByRole[activeRole];
  const primaryAction = primaryActionsByRole[activeRole];

  const headerTitle =
    activeBusiness?.business_name ??
    (activeRole === 'creator'
      ? `${displayName} · ${creatorPortfolio.handle}`
      : displayName);

  const headerSummary =
    activeBusiness?.introduction?.trim() ||
    (activeRole === 'creator'
      ? creatorPortfolio.bio
      : activeRole === 'customer'
        ? `Local shopping preferences set for ${customerPreferences.preferred_city}.`
        : 'Run your products, share offers, connect with local trade partners, and message buyers directly from your phone.');

  const headerLocation =
    activeBusiness?.location ||
    (activeRole === 'creator'
      ? creatorPortfolio.location
      : activeRole === 'customer'
        ? customerPreferences.preferred_city
        : null);

  function handleShareBusinessLink() {
    const shareUrl = storefrontSlug
      ? `${window.location.origin}/store/${storefrontSlug}`
      : window.location.origin;
    const shareText = activeBusiness
      ? `${activeBusiness.business_name} on Growvia — ${shareUrl}`
      : `${headerTitle} on Growvia — ${shareUrl}`;
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(shareText);
    }
    setLinkCopied(true);
    window.setTimeout(() => setLinkCopied(false), 2000);
  }

  return (
    <div className="space-y-6">
      {activeRole !== 'customer' && (
        <>
          {/* Business Profile / Role Header Card */}
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="p-5 sm:p-7">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-4 min-w-0">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-emerald-50 text-base font-bold text-emerald-900">
                {activeBusiness?.logo ? (
                  <img
                    src={activeBusiness.logo}
                    alt={activeBusiness.business_name}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span>{getInitials(headerTitle)}</span>
                )}
              </div>

              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                  <span className="font-semibold text-emerald-800">
                    {roleLabel}
                  </span>
                  {activeBusiness?.category && (
                    <span>· {activeBusiness.category}</span>
                  )}
                  {headerLocation && (
                    <span className="inline-flex items-center gap-1">
                      · <MapPin className="h-3 w-3 text-slate-400" />
                      {headerLocation}
                    </span>
                  )}
                  {assignedRoles.length > 1 && (
                    <span>· {assignedRoles.length} roles enabled</span>
                  )}
                </div>

                <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl truncate">
                  {headerTitle}
                </h1>

                <p className="max-w-2xl text-xs leading-relaxed text-slate-600 sm:text-sm line-clamp-2">
                  {headerSummary}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate(primaryAction.section)}
                className="inline-flex min-h-[44px] sm:min-h-[40px] flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
              >
                <span>{primaryAction.label}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>

              {(activeRole === 'retailer' ||
                activeRole === 'wholesaler' ||
                activeRole === 'seller' ||
                activeRole === 'manufacturer') && (
                <button
                  type="button"
                  onClick={() => onNavigate('products')}
                  className="inline-flex min-h-[44px] sm:min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                >
                  <Package className="h-3.5 w-3.5 text-emerald-700" />
                  <span>Manage Products</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigate('create')}
                className="inline-flex min-h-[44px] sm:min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Create Offer</span>
              </button>

              {activeBusiness && (
                <button
                  type="button"
                  onClick={handleShareBusinessLink}
                  className="inline-flex min-h-[44px] sm:min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                >
                  {linkCopied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-700" />
                      <span className="text-emerald-700">Copied</span>
                    </>
                  ) : (
                    <>
                      <Share2 className="h-3.5 w-3.5 text-emerald-700" />
                      <span>Share</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* 4-Column KPI Strip */}
        <div className="grid grid-cols-2 border-t border-slate-200 sm:grid-cols-4">
          {cards.map((card, index) => (
            <button
              key={card.label}
              type="button"
              onClick={() => onNavigate(card.target)}
              className={`min-w-0 p-4 text-left transition-colors hover:bg-slate-50/90 sm:px-5 sm:py-4 ${
                index % 2 === 1 ? 'border-l border-slate-200' : ''
              } ${index > 0 ? 'sm:border-l sm:border-slate-200' : ''} ${
                index >= 2 ? 'border-t border-slate-200 sm:border-t-0' : ''
              }`}
            >
              <p className="text-[11px] font-medium text-slate-500">
                {card.label}
              </p>
              <p className="mt-1 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
                {card.value}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-slate-500">
                {card.note}
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* Role-Based Quick Actions */}
      <section aria-label="Quick actions" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <button
              type="button"
              onClick={() => onNavigate('create')}
              className="flex min-h-[60px] items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 text-left transition-colors hover:border-emerald-300 hover:bg-emerald-50/40"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <Camera className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-xs font-bold text-slate-900">
                  {activeRole === 'retailer' ||
                  activeRole === 'wholesaler' ||
                  activeRole === 'seller' ||
                  activeRole === 'manufacturer'
                    ? 'Add Product'
                    : 'Add to Business'}
                </span>
                <span className="block truncate text-[11px] text-slate-500">
                  {activeRole === 'retailer' ||
                  activeRole === 'wholesaler' ||
                  activeRole === 'seller' ||
                  activeRole === 'manufacturer'
                    ? 'Photo, pricing & visibility'
                    : 'Updates & offers'}
                </span>
              </span>
            </button>

            {activeRole === 'retailer' ||
            activeRole === 'wholesaler' ||
            activeRole === 'seller' ||
            activeRole === 'manufacturer' ? (
              <button
                type="button"
                onClick={() => onNavigate('products')}
                className="flex min-h-[60px] items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 text-left transition-colors hover:border-emerald-300 hover:bg-emerald-50/40"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                  <Package className="h-5 w-5" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-xs font-bold text-slate-900">
                    Manage Products
                  </span>
                  <span className="block truncate text-[11px] text-slate-500">
                    Stock &amp; pricing
                  </span>
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate('create')}
                className="flex min-h-[60px] items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 text-left transition-colors hover:border-emerald-300 hover:bg-emerald-50/40"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                  <Tag className="h-5 w-5" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-xs font-bold text-slate-900">
                    Create Offer
                  </span>
                  <span className="block truncate text-[11px] text-slate-500">
                    Deals &amp; updates
                  </span>
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onNavigate('discover')}
              className="flex min-h-[60px] items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 text-left transition-colors hover:border-emerald-300 hover:bg-emerald-50/40"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <Compass className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-xs font-bold text-slate-900">
                  Explore Directory
                </span>
                <span className="block truncate text-[11px] text-slate-500">
                  Suppliers &amp; brands
                </span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('messages')}
              className="flex min-h-[60px] items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 text-left transition-colors hover:border-emerald-300 hover:bg-emerald-50/40"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <MessageSquare className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-xs font-bold text-slate-900">
                  Enquiries
                </span>
                <span className="block truncate text-[11px] text-slate-500 tabular-nums">
                  {unreadMessagesCount} unread
                </span>
              </span>
            </button>
      </section>

      {/* Role-Specific Shared Marketplace Website Quick Access */}
      {isWebsiteEligibleRole(activeRole) && (() => {
        const siteDescriptor = ROLE_WEBSITE_DESCRIPTORS[activeRole];
        const sitePath = getRoleWebsitePath(activeRole);
        const siteActive = isRoleActivated(activeRole);

        return (
          <section
            aria-label="My Website quick access"
            className={`rounded-2xl border p-4 sm:p-5 transition-colors flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between ${
              siteActive
                ? 'border-emerald-300 bg-emerald-50/70'
                : 'border-slate-200 bg-slate-50/80'
            }`}
          >
            <div className="flex items-start gap-3.5 min-w-0">
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${
                  siteActive
                    ? 'border-emerald-300 bg-emerald-700 text-white'
                    : 'border-slate-200 bg-white text-slate-400'
                }`}
              >
                <Globe className="h-5 w-5" />
              </div>

              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-bold text-slate-900">
                    My Website · {siteDescriptor.shortLabel}
                  </h2>
                  <span
                    className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                      siteActive
                        ? 'bg-emerald-700 text-white'
                        : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {siteActive ? 'Active' : 'Inactive'}
                  </span>
                </div>
                <p className="text-xs text-slate-600">
                  {siteActive
                    ? `Your ${roleLabel} Website access is active. Open the shared ${siteDescriptor.shortLabel} (${sitePath}) or manage your featured listings.`
                    : `Activate your ${roleLabel} Website to highlight access and share the public ${siteDescriptor.shortLabel} with buyers.`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('my-website')}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  siteActive
                    ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                    : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
                }`}
              >
                <Globe className="h-3.5 w-3.5" />
                <span>
                  {siteActive ? `Open ${siteDescriptor.shortLabel}` : 'Activate Website'}
                </span>
              </button>

              {siteActive && (
                <a
                  href={sitePath}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3.5 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-50 whitespace-nowrap"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Public Page</span>
                </a>
              )}
            </div>
          </section>
        );
      })()}
        </>
      )}

      {/* Main Split Grid: Product Feed + Role Workspace Rail */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Primary Scrollable Product Feed */}
        <div className="lg:col-span-8">
          <HomeProductFeed
            onNavigate={onNavigate}
            onOpenBusinessProfile={onOpenBusinessProfile}
          />
        </div>

        {/* Right Role-Specific Summary & Inbox Rail */}
        <div className="space-y-6 lg:col-span-4">
          {activeRole === 'customer' && (
            <section
              aria-label="Customer quick summary"
              className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-emerald-50 text-sm font-bold text-emerald-900">
                  {getInitials(headerTitle)}
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
                    {roleLabel}
                  </p>
                  <h1 className="text-base font-bold text-slate-900 truncate">
                    {headerTitle}
                  </h1>
                  {headerLocation && (
                    <p className="flex items-center gap-1 text-[11px] text-slate-500 truncate">
                      <MapPin className="h-3 w-3 shrink-0 text-slate-400" />
                      <span>{headerLocation}</span>
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onNavigate('cart')}
                  className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 text-left hover:border-emerald-300 hover:bg-emerald-50/40"
                >
                  <ShoppingBag className="h-4 w-4 shrink-0 text-emerald-700" />
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-bold text-slate-900">
                      Cart Bag
                    </span>
                    <span className="block truncate text-[11px] text-slate-500 tabular-nums">
                      {cartItems.length} {cartItems.length === 1 ? 'item' : 'items'}
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('orders')}
                  className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 text-left hover:border-emerald-300 hover:bg-emerald-50/40"
                >
                  <Package className="h-4 w-4 shrink-0 text-emerald-700" />
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-bold text-slate-900">
                      My Orders
                    </span>
                    <span className="block truncate text-[11px] text-slate-500 tabular-nums">
                      {orders.length} placed
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('create')}
                  className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 text-left hover:border-emerald-300 hover:bg-emerald-50/40"
                >
                  <Camera className="h-4 w-4 shrink-0 text-emerald-700" />
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-bold text-slate-900">
                      Add / Share
                    </span>
                    <span className="block truncate text-[11px] text-slate-500">
                      Photo &amp; note
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('discover')}
                  className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 text-left hover:border-emerald-300 hover:bg-emerald-50/40"
                >
                  <Compass className="h-4 w-4 shrink-0 text-emerald-700" />
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-bold text-slate-900">
                      Explore
                    </span>
                    <span className="block truncate text-[11px] text-slate-500">
                      All shops
                    </span>
                  </span>
                </button>
              </div>
            </section>
          )}

          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          {activeRole === 'retailer' ? (
            <>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Sourcing Requests
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Supplier connections and unlocked wholesale details.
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

              <div className="grid grid-cols-2 gap-3 tabular-nums">
                <div className="rounded-xl border border-amber-200/80 bg-amber-50/70 p-3.5">
                  <p className="text-[11px] font-medium text-amber-800">
                    Awaiting response
                  </p>
                  <p className="mt-1 text-xl font-bold text-amber-950">
                    {retailerPending.length}
                  </p>
                </div>
                <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/70 p-3.5">
                  <p className="text-[11px] font-medium text-emerald-800">
                    Accepted
                  </p>
                  <p className="mt-1 text-xl font-bold text-emerald-950">
                    {retailerAccepted.length}
                  </p>
                </div>
              </div>

              {recentRetailerRequests.length > 0 ? (
                <div className="divide-y divide-slate-100">
                  {recentRetailerRequests.map((req) => (
                    <div
                      key={req.id}
                      className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {req.supplier_name}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-slate-500">
                          {req.product_name || 'Supplier connection'} ·{' '}
                          <span className="tabular-nums">
                            {new Date(req.updated_at).toLocaleDateString()}
                          </span>
                        </p>
                      </div>
                      <span
                        className={`shrink-0 text-xs font-semibold capitalize ${
                          req.status === 'accepted'
                            ? 'text-emerald-800'
                            : req.status === 'declined'
                              ? 'text-rose-700'
                              : 'text-amber-800'
                        }`}
                      >
                        {req.status}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center">
                  <Package className="mx-auto h-6 w-6 text-slate-400" />
                  <p className="mt-2 text-sm font-semibold text-slate-700">
                    No sourcing requests yet
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Explore wholesale products and connect with suppliers.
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
            </>
          ) : activeRole === 'wholesaler' ? (
            <>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Incoming Retailer Requests
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Approve requests to share private wholesale terms.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('connections')}
                  className="shrink-0 text-xs font-semibold text-emerald-800 hover:underline"
                >
                  Manage requests
                </button>
              </div>

              {recentWholesalerRequests.length > 0 ? (
                <div className="divide-y divide-slate-100">
                  {recentWholesalerRequests.map((req) => (
                    <div
                      key={req.id}
                      className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {req.retailer_business_name}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-slate-500">
                          {req.product_name || 'General wholesale inquiry'} ·{' '}
                          {req.retailer_location || 'India'}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 text-xs font-semibold capitalize ${
                          req.status === 'accepted'
                            ? 'text-emerald-800'
                            : req.status === 'declined'
                              ? 'text-rose-700'
                              : 'text-amber-800'
                        }`}
                      >
                        {req.status}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center">
                  <Handshake className="mx-auto h-6 w-6 text-slate-400" />
                  <p className="mt-2 text-sm font-semibold text-slate-700">
                    No retailer requests yet
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Publish wholesale products to receive direct retailer inquiries.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('products')}
                    className="mt-3 text-xs font-semibold text-emerald-800 hover:underline"
                  >
                    Open catalog
                  </button>
                </div>
              )}
            </>
          ) : activeRole === 'seller' || activeRole === 'manufacturer' ? (
            <>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    {activeRole === 'manufacturer'
                      ? 'OEM Production Catalog'
                      : 'Storefront Product Catalog'}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Recent listings and availability across your active business.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('products')}
                  className="shrink-0 text-xs font-semibold text-emerald-800 hover:underline"
                >
                  Manage all
                </button>
              </div>

              {activeSellerOrMfgProducts.length > 0 ? (
                <div className="divide-y divide-slate-100">
                  {activeSellerOrMfgProducts.slice(0, 4).map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {item.name}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-slate-500">
                          {item.category} ·{' '}
                          {item.availability_status ?? item.lead_time} · MOQ{' '}
                          <span className="tabular-nums">{item.moq}</span>
                        </p>
                      </div>
                      <span className="shrink-0 text-sm font-bold text-slate-900 tabular-nums">
                        {formatWholesaleInr(item.selling_price ?? item.price)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center">
                  <Package className="mx-auto h-6 w-6 text-slate-400" />
                  <p className="mt-2 text-sm font-semibold text-slate-700">
                    No catalog products yet
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('create')}
                    className="mt-2 text-xs font-semibold text-emerald-800 hover:underline"
                  >
                    Add your first product
                  </button>
                </div>
              )}
            </>
          ) : activeRole === 'creator' ? (
            <>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Open Collaboration Briefs
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Brand storytelling campaigns ready for creator pitches.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('discover')}
                  className="shrink-0 text-xs font-semibold text-emerald-800 hover:underline"
                >
                  Explore Briefs
                </button>
              </div>
              <div className="divide-y divide-slate-100">
                {collaborationOpportunities.slice(0, 3).map((opp) => (
                  <div
                    key={opp.id}
                    className="py-3 first:pt-1 last:pb-1 space-y-1"
                  >
                    <p className="text-[11px] font-medium text-emerald-800">
                      {opp.brand_name} · {opp.location}
                    </p>
                    <p className="text-sm font-semibold text-slate-900">
                      {opp.title}
                    </p>
                    <p className="text-xs text-slate-500">
                      {opp.deliverables} ·{' '}
                      <span className="font-semibold text-slate-700">
                        {opp.compensation}
                      </span>
                    </p>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Featured Shops &amp; New Listings
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Verified businesses matching {customerPreferences.preferred_city}.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('discover')}
                  className="shrink-0 text-xs font-semibold text-emerald-800 hover:underline"
                >
                  Explore all
                </button>
              </div>
              <div className="divide-y divide-slate-100">
                {discoverSuppliers.slice(0, 4).map((sup) => (
                  <div
                    key={sup.id}
                    className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {sup.business_name}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-slate-500">
                        {sup.category} · {sup.location}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (onOpenBusinessProfile) {
                          onOpenBusinessProfile({
                            id: sup.id,
                            name: sup.business_name,
                            role: 'wholesaler',
                            location: sup.location,
                            category: sup.category,
                            summary: sup.introduction,
                            ownerId: sup.owner_id,
                          });
                        } else {
                          onNavigate('discover');
                        }
                      }}
                      className="shrink-0 text-xs font-semibold text-emerald-800 hover:underline"
                    >
                      View
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>

        {/* Notifications & Enquiries Inbox Card */}
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-emerald-700" />
                <h2 className="text-base font-semibold text-slate-900">
                  Notifications &amp; Inbox
                </h2>
              </div>
              <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                {unreadNotificationsCount} unread alerts · {unreadMessagesCount}{' '}
                unread enquiries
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

          {unreadAlerts.length > 0 ? (
            <div className="divide-y divide-slate-100">
              {unreadAlerts.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    markNotificationRead(item.id);
                    onNavigate(item.target_section);
                  }}
                  className="w-full py-3 text-left first:pt-1 last:pb-1 hover:bg-slate-50 rounded-lg px-2 -mx-2 transition-colors"
                >
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-800">
                    {item.category}
                  </p>
                  <p className="mt-0.5 text-xs font-semibold text-slate-900">
                    {item.title}
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">
                    {item.body}
                  </p>
                </button>
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center">
              <Bell className="mx-auto h-6 w-6 text-slate-400" />
              <p className="mt-2 text-sm font-semibold text-slate-700">
                All caught up
              </p>
              <p className="mt-1 text-xs text-slate-500">
                New enquiries, partner updates, and replies appear here.
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => onNavigate('messages')}
              className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100"
            >
              <MessageSquare className="h-3.5 w-3.5 text-emerald-700" />
              <span>Enquiries</span>
            </button>
            {activeRole === 'customer' ? (
              <button
                type="button"
                onClick={() => onNavigate('orders')}
                className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100"
              >
                <Package className="h-3.5 w-3.5 text-emerald-700" />
                <span>My Orders</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate('workspace')}
                className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100"
              >
                <Building2 className="h-3.5 w-3.5 text-emerald-700" />
                <span>Business</span>
              </button>
            )}
          </div>
        </section>

        {/* Compact Quick Shortcuts */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <p className="text-xs font-semibold text-slate-700 mb-3">
            Quick shortcuts
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {(
              activeRole === 'customer'
                ? [
                    { label: 'Explore Marketplace', icon: Compass, section: 'discover' as AppSection },
                    { label: 'Add / Share', icon: Plus, section: 'create' as AppSection },
                    { label: 'Cart', icon: ShoppingBag, section: 'cart' as AppSection },
                    { label: 'My Orders', icon: Package, section: 'orders' as AppSection },
                  ]
                : [
                    {
                      label:
                        activeRole === 'wholesaler' ||
                        activeRole === 'seller' ||
                        activeRole === 'manufacturer'
                          ? 'Add Product'
                          : 'Add to Business',
                      icon: Plus,
                      section: 'create' as AppSection,
                    },
                    { label: 'Explore Marketplace', icon: Compass, section: 'discover' as AppSection },
                    { label: 'Partners & Requests', icon: Handshake, section: 'connections' as AppSection },
                    ...(activeRole === 'wholesaler' ||
                    activeRole === 'seller' ||
                    activeRole === 'manufacturer'
                      ? [{ label: 'Products', icon: Package, section: 'products' as AppSection }]
                      : []),
                    ...(activeRole === 'retailer'
                      ? [{ label: 'Business Profile', icon: Building2, section: 'workspace' as AppSection }]
                      : []),
                    ...(activeRole === 'creator'
                      ? [{ label: 'Creator Kit', icon: Sparkles, section: 'workspace' as AppSection }]
                      : []),
                  ] as Array<{ label: string; icon: typeof Plus; section: AppSection }>
            ).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => onNavigate(item.section)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-emerald-300 hover:bg-emerald-50/50 hover:text-emerald-900 whitespace-nowrap"
                >
                  <Icon className="h-3.5 w-3.5 text-emerald-700" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </section>
        </div>
      </div>
    </div>
  );
}
