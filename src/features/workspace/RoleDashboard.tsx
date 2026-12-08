import {
  ArrowRight,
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

  const statsByRole: Record<GrowviaRole, StatCard[]> = {
    retailer: [
      {
        label: 'Wholesale Listings',
        value: String(discoverProducts.length),
        note: `${discoverSuppliers.length} published suppliers`,
        target: 'discover',
      },
      {
        label: 'Pending Requests',
        value: String(
          scopedRetailerRequests.filter((r) => r.status === 'pending').length
        ),
        note: `${scopedRetailerRequests.filter((r) => r.status === 'accepted').length} accepted partners`,
        target: 'connections',
      },
      {
        label: 'Compare Queue',
        value: `${compareProductIds.length}/3`,
        note: 'Side-by-side wholesale check',
        target: 'discover',
      },
      {
        label: 'Unread Inquiries',
        value: String(unreadMessagesCount),
        note: `${unreadNotificationsCount} new alerts`,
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
        note: activeBusiness ? activeBusiness.business_name : 'Select wholesaler profile',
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
        note: activeBusiness ? activeBusiness.business_name : 'Create storefront profile',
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
          feedPosts.filter((p) => p.post_type === 'promotion' || p.post_type === 'offer')
            .length
        ),
        note: 'In Business Growth feed',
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
        note: activeBusiness ? activeBusiness.business_name : 'Create plant profile',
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
          feedPosts.filter((p) => p.post_type === 'offer' || p.post_type === 'promotion')
            .length
        ),
        note: 'Live in Business Growth',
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
        note: 'Following in Business Growth',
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

  const roleGuidance: Record<GrowviaRole, { title: string; summary: string; primaryAction: { label: string; section: AppSection }; secondaryAction: { label: string; section: AppSection } }> = {
    retailer: {
      title: 'Source wholesale inventory & manage trade terms',
      summary:
        'Browse verified demo wholesalers and published Growvia suppliers, compare wholesale pricing side-by-side, and send connection requests from your active Retailer business.',
      primaryAction: { label: 'Open Discover Catalog', section: 'discover' },
      secondaryAction: { label: 'Track Connections', section: 'connections' },
    },
    wholesaler: {
      title: 'Publish your GrowProfile while protecting wholesale terms',
      summary:
        'Manage multiple wholesaler business locations, wholesale-only warehouses, operating schedules, verification evidence, and incoming retailer connection requests.',
      primaryAction: { label: 'Manage Wholesaler Workspace', section: 'workspace' },
      secondaryAction: { label: 'Review Incoming Requests', section: 'connections' },
    },
    seller: {
      title: 'Showcase your retail storefront & launch offers',
      summary:
        'Organize storefront products, publish seasonal offers in Business Growth, and respond to direct customer inquiries or creator collaboration pitches.',
      primaryAction: { label: 'Manage Storefront Products', section: 'products' },
      secondaryAction: { label: 'Publish Growth Offer', section: 'growth' },
    },
    manufacturer: {
      title: 'Present OEM capacity, MOQ specs & bulk production',
      summary:
        'Keep factory profiles, lead times, and production capabilities updated for wholesalers and retailers sourcing direct manufacturing runs.',
      primaryAction: { label: 'Manage OEM Catalog', section: 'products' },
      secondaryAction: { label: 'Open Business Workspace', section: 'workspace' },
    },
    customer: {
      title: 'Discover trusted shops, product updates & offers',
      summary:
        'Save favorite storefronts, browse public GrowProfiles, leave product reviews, and message sellers directly.',
      primaryAction: { label: 'Discover Shops & Offers', section: 'discover' },
      secondaryAction: { label: 'Open Business Growth', section: 'growth' },
    },
    creator: {
      title: 'Partner with commerce brands on product storytelling',
      summary:
        'Keep your creator media kit updated, pitch open collaboration briefs in Business Growth, and coordinate deliverables directly in Messages.',
      primaryAction: { label: 'Explore Collaboration Briefs', section: 'growth' },
      secondaryAction: { label: 'Update Creator Media Kit', section: 'workspace' },
    },
  };

  const guidance = roleGuidance[activeRole];
  const latestPosts = feedPosts.slice(0, 3);

  return (
    <div className="space-y-6">
      {/* Role Header Banner */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1.5 max-w-2xl">
            <p className="text-xs font-medium text-emerald-700">
              {roleLabel} Workspace Overview
              {activeBusiness ? ` · Active business: ${activeBusiness.business_name}` : ''}
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Welcome back, {displayName}
            </h1>
            <p className="text-sm leading-relaxed text-slate-600">
              {guidance.summary}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate(guidance.primaryAction.section)}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
            >
              <span>{guidance.primaryAction.label}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate(guidance.secondaryAction.section)}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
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
              <p className="text-xs font-medium text-slate-500">{card.label}</p>
              <p className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
                {card.value}
              </p>
              <p className="mt-1 text-xs text-slate-600 truncate">{card.note}</p>
            </button>
          ))}
        </div>
      </section>

      {/* Quick Workspace Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Recent Business Growth Highlights */}
        <section className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Recent Business Growth Activity
              </h2>
              <p className="text-xs text-slate-500">
                Promotions, offers, and collaboration updates from Growvia partners
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('growth')}
              className="text-xs font-semibold text-emerald-800 hover:underline whitespace-nowrap shrink-0"
            >
              Open Growth Feed
            </button>
          </div>

          <div className="divide-y divide-slate-200">
            {latestPosts.map((post) => (
              <div key={post.id} className="py-3.5 first:pt-0 last:pb-0 space-y-1">
                <p className="text-xs text-slate-500">
                  {post.business_name} · {GROWVIA_ROLE_LABELS[post.author_role]} ·{' '}
                  {post.partners_count} Partners · {post.reviews.length} Reviews
                </p>
                <p className="text-sm font-semibold text-slate-900">{post.title}</p>
                <p className="text-xs text-slate-600 line-clamp-2">{post.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Active Context & Navigation Shortcuts */}
        <section className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Your Active Context
            </h2>
            <p className="text-xs text-slate-500">
              Account, role, and business context synced with Supabase &amp; demo state
            </p>
          </div>

          <dl className="space-y-3 border-y border-slate-200 py-4 text-xs">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-slate-500">Active Role</dt>
              <dd className="font-semibold text-slate-900">{roleLabel}</dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-slate-500">Assigned Roles</dt>
              <dd className="font-medium text-slate-800 text-right">
                {assignedRoles.map((r) => GROWVIA_ROLE_LABELS[r.role]).join(' · ') || '—'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-slate-500">Active Business</dt>
              <dd className="font-semibold text-slate-900 truncate max-w-[200px]">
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
              <Compass className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
              <span>Discover</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('connections')}
              className="flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100"
            >
              <Handshake className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
              <span>Connections</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('growth')}
              className="flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100"
            >
              <TrendingUp className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
              <span>Business Growth</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('messages')}
              className="flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100"
            >
              <MessageSquare className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
              <span>Messages</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('workspace')}
              className="flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100"
            >
              {activeRole === 'creator' ? (
                <Sparkles className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
              ) : (
                <Building2 className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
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
                  <Package className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
                  <span>Products</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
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
