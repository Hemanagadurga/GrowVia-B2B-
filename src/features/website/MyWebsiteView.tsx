import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe,
  Loader2,
  Mail,
  MessageSquare,
  Package,
  Power,
  Sparkles,
} from 'lucide-react';
import { parseGrowviaRole } from '../../types/growvia';
import type { AppSection } from '../../types/growviaApp';
import { useAuth } from '../auth/AuthContext';
import { useBusinesses } from '../businesses/BusinessContext';
import { useDemoMarketplace } from '../marketplace/DemoMarketplaceContext';
import { formatWholesaleInr } from '../marketplace/demoMarketplaceService';
import { ProductVisual } from '../marketplace/ProductVisual';
import { GROWVIA_ROLE_LABELS } from '../onboarding/activityDefinitions';
import { RoleMarketplaceCatalog } from './PublicRoleWebsitePage';
import { useRoleWebsites } from './RoleWebsiteContext';
import {
  fetchOwnerRoleWebsiteEnquiries,
  getRoleWebsitePath,
  isWebsiteEligibleRole,
  ROLE_WEBSITE_DESCRIPTORS,
  type RoleWebsiteEnquiryRecord,
  type WebsiteEligibleRole,
} from './roleWebsiteService';

interface MyWebsiteViewProps {
  onNavigate: (section: AppSection) => void;
}

type WebsiteManagementTab = 'marketplace' | 'my_listings' | 'enquiries';

export function MyWebsiteView({ onNavigate }: MyWebsiteViewProps) {
  const { user, profile, assignedRoles } = useAuth();
  const { roleBusinessProfiles } = useBusinesses();
  const { myDatabaseProducts } = useDemoMarketplace();
  const {
    activations,
    isRoleActivated,
    setRoleActivated,
    updatingRole,
    loadingActivations,
  } = useRoleWebsites();

  const rawRole = parseGrowviaRole(profile?.active_role);
  const eligibleRole: WebsiteEligibleRole | null = isWebsiteEligibleRole(rawRole)
    ? rawRole
    : null;

  const [tab, setTab] = useState<WebsiteManagementTab>('marketplace');
  const [copiedUrl, setCopiedUrl] = useState<boolean>(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [enquiries, setEnquiries] = useState<RoleWebsiteEnquiryRecord[]>([]);
  const [loadingEnquiries, setLoadingEnquiries] = useState<boolean>(false);

  useEffect(() => {
    setActionError(null);
    setActionSuccess(null);
    setTab('marketplace');
  }, [eligibleRole]);

  useEffect(() => {
    if (!user?.id || !eligibleRole) {
      setEnquiries([]);
      return;
    }
    let active = true;
    setLoadingEnquiries(true);
    fetchOwnerRoleWebsiteEnquiries({
      ownerId: user.id,
      role: eligibleRole,
    }).then((items) => {
      if (!active) return;
      setEnquiries(items);
      setLoadingEnquiries(false);
    });
    return () => {
      active = false;
    };
  }, [eligibleRole, user?.id]);

  const roleBusinessIds = useMemo(
    () => new Set(roleBusinessProfiles.map((b) => b.id)),
    [roleBusinessProfiles]
  );

  const myRoleMarketplaceProducts = useMemo(() => {
    if (!eligibleRole) return [];
    return myDatabaseProducts.filter((prod) => {
      if (!roleBusinessIds.has(prod.business_profile_id)) return false;
      if (prod.audience_visibility === 'private') return false;
      if (eligibleRole === 'retailer' || eligibleRole === 'seller') {
        return (
          prod.audience_visibility === 'public' ||
          prod.audience_visibility === 'customers'
        );
      }
      return (
        prod.audience_visibility === 'public' ||
        prod.audience_visibility === 'business' ||
        prod.audience_visibility === 'retailers'
      );
    });
  }, [eligibleRole, myDatabaseProducts, roleBusinessIds]);

  const eligibleAssignedRoles = useMemo(
    () =>
      assignedRoles
        .map((r) => r.role)
        .filter((r): r is WebsiteEligibleRole => isWebsiteEligibleRole(r)),
    [assignedRoles]
  );

  if (!eligibleRole) {
    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-4">
        <Globe className="h-7 w-7 text-slate-400" />
        <div className="space-y-1">
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Role Marketplace Websites
          </h1>
          <p className="text-sm text-slate-600 max-w-xl">
            My Website is available for Retailer, Wholesaler, Seller, and
            Manufacturer roles. Your current active role does not have a
            role-based marketplace website.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('discover')}
          className="inline-flex min-h-[40px] items-center rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
        >
          Open Explore
        </button>
      </section>
    );
  }

  const descriptor = ROLE_WEBSITE_DESCRIPTORS[eligibleRole];
  const roleLabel = GROWVIA_ROLE_LABELS[eligibleRole];
  const activated = isRoleActivated(eligibleRole);
  const busy = loadingActivations || updatingRole === eligibleRole;
  const relativePath = getRoleWebsitePath(eligibleRole);
  const fullPublicUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${relativePath}`
      : relativePath;

  async function handleToggleActivation(nextState: boolean) {
    if (!eligibleRole) return;
    setActionError(null);
    setActionSuccess(null);
    const res = await setRoleActivated(eligibleRole, nextState);
    if (!res.ok) {
      setActionError(
        res.errorMessage ?? `Unable to update ${roleLabel} Website status.`
      );
      return;
    }
    setActionSuccess(
      nextState
        ? `${descriptor.shortLabel} activated for your ${roleLabel} role.`
        : `${descriptor.shortLabel} deactivated for your ${roleLabel} role.`
    );
  }

  async function handleCopyUrl() {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(fullPublicUrl);
      }
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      // Ignore clipboard failure cleanly
    }
  }

  return (
    <div className="space-y-6">
      {/* Role-Specific Activation & Management Banner */}
      <section
        className={`rounded-2xl border p-5 sm:p-7 transition-colors space-y-5 ${
          activated
            ? 'border-emerald-300 bg-emerald-50/70'
            : 'border-slate-200 bg-white'
        }`}
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex items-start gap-3.5 min-w-0">
            <div
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border ${
                activated
                  ? 'border-emerald-300 bg-emerald-700 text-white'
                  : 'border-slate-200 bg-slate-100 text-slate-500'
              }`}
            >
              <Globe className="h-6 w-6" />
            </div>

            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                  {roleLabel} Role · Shared Public Marketplace
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                    activated
                      ? 'bg-emerald-700 text-white'
                      : 'bg-slate-200/80 text-slate-600'
                  }`}
                >
                  {activated ? 'Active' : 'Inactive'}
                </span>
              </div>

              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                {descriptor.shortLabel}
              </h1>

              <p className="text-xs sm:text-sm leading-relaxed text-slate-600 max-w-2xl">
                {activated
                  ? `Your ${roleLabel} role is active on the shared ${descriptor.shortLabel}. All published ${roleLabel.toLowerCase()} products across Growvia appear together here while keeping each business's original identity and privacy boundaries.`
                  : `Activate your ${roleLabel} Website status to highlight quick access and share the public ${descriptor.shortLabel} (${relativePath}) with buyers. Activating applies only to your ${roleLabel} role.`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!activated ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleToggleActivation(true)}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
              >
                {busy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                <span>Activate {roleLabel} Website</span>
              </button>
            ) : (
              <>
                <a
                  href={relativePath}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Open Public Website</span>
                </a>

                <button
                  type="button"
                  onClick={() => void handleCopyUrl()}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3.5 py-2 text-xs font-semibold text-emerald-950 hover:bg-emerald-50"
                >
                  {copiedUrl ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-700" />
                      <span>Link Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5 text-emerald-700" />
                      <span>Copy Public URL</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleToggleActivation(false)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                >
                  <Power className="h-3.5 w-3.5" />
                  <span>Deactivate</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Public Route & Multi-Role Status Strip */}
        <div className="flex flex-col gap-3 border-t border-slate-200/80 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
            <span>
              Public Route:{' '}
              <code className="rounded bg-white/80 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-900 border border-slate-200">
                {relativePath}
              </code>
            </span>
            <span className="tabular-nums">
              Your eligible listings: <strong>{myRoleMarketplaceProducts.length}</strong>
            </span>
            <span className="tabular-nums">
              Enquiries: <strong>{enquiries.length}</strong>
            </span>
          </div>

          {eligibleAssignedRoles.length > 1 && (
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className="font-medium text-slate-500">
                Role independence:
              </span>
              {eligibleAssignedRoles.map((r) => (
                <span
                  key={r}
                  className={`rounded-md border px-2 py-0.5 font-semibold ${
                    activations[r]
                      ? 'border-emerald-300 bg-emerald-100/70 text-emerald-900'
                      : 'border-slate-200 bg-slate-100 text-slate-500'
                  }`}
                >
                  {GROWVIA_ROLE_LABELS[r]}:{' '}
                  {activations[r] ? 'Active' : 'Inactive'}
                </span>
              ))}
            </div>
          )}
        </div>

        {actionError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900 flex items-start gap-2"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
            <span>{actionError}</span>
          </div>
        )}

        {!actionError && actionSuccess && (
          <div
            role="status"
            className="rounded-xl border border-emerald-200 bg-white p-3 text-xs font-medium text-emerald-950 flex items-start gap-2"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
            <span>{actionSuccess}</span>
          </div>
        )}
      </section>

      {/* Management & Marketplace Tabs */}
      <div
        role="tablist"
        aria-label={`${descriptor.shortLabel} sections`}
        className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white p-1.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'marketplace'}
          onClick={() => setTab('marketplace')}
          className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
            tab === 'marketplace'
              ? 'bg-emerald-700 text-white'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          <Globe className="h-3.5 w-3.5" />
          <span>Shared {descriptor.shortLabel}</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={tab === 'my_listings'}
          onClick={() => setTab('my_listings')}
          className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
            tab === 'my_listings'
              ? 'bg-emerald-700 text-white'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          <Package className="h-3.5 w-3.5" />
          <span>
            My {roleLabel} Listings ({myRoleMarketplaceProducts.length})
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={tab === 'enquiries'}
          onClick={() => setTab('enquiries')}
          className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
            tab === 'enquiries'
              ? 'bg-emerald-700 text-white'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          <MessageSquare className="h-3.5 w-3.5" />
          <span>Website Enquiries ({enquiries.length})</span>
        </button>
      </div>

      {tab === 'marketplace' && (
        <RoleMarketplaceCatalog
          role={eligibleRole}
          onNavigateInApp={onNavigate}
        />
      )}

      {tab === 'my_listings' && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Your {roleLabel} Products Featured on {descriptor.shortLabel}
              </h2>
              <p className="mt-1 text-xs text-slate-600">
                Any non-private product published under your {roleLabel} business
                profile automatically appears in the shared {descriptor.shortLabel}{' '}
                with your business attribution.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('products')}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              <Package className="h-3.5 w-3.5" />
              <span>Manage {roleLabel} Products</span>
            </button>
          </div>

          {myRoleMarketplaceProducts.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center space-y-2">
              <p className="text-sm font-semibold text-slate-900">
                No {roleLabel.toLowerCase()} products published to the website yet
              </p>
              <p className="text-xs text-slate-600 max-w-md mx-auto">
                Add products under your {roleLabel} role with public or eligible
                audience visibility to showcase them on {descriptor.shortLabel}.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {myRoleMarketplaceProducts.map((prod) => (
                <article
                  key={prod.id}
                  className="overflow-hidden rounded-xl border border-slate-200 bg-white"
                >
                  <ProductVisual
                    imageUrl={prod.image_url}
                    productName={prod.name}
                    category={prod.category}
                    className="aspect-[4/3] w-full"
                  />
                  <div className="p-4 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span className="font-semibold text-emerald-800">
                        {prod.category}
                      </span>
                      <span>{prod.audience_visibility}</span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 truncate">
                      {prod.name}
                    </h3>
                    <p className="text-xs text-slate-500 truncate">
                      {prod.business_name}
                    </p>
                    <p className="text-sm font-bold text-slate-900 tabular-nums pt-1">
                      {formatWholesaleInr(prod.selling_price)}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {tab === 'enquiries' && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Incoming Enquiries from {descriptor.shortLabel}
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Enquiries sent by visitors viewing your {roleLabel.toLowerCase()}{' '}
              listings on {relativePath}.
            </p>
          </div>

          {loadingEnquiries ? (
            <div className="py-8 text-center text-xs text-slate-500">
              <Loader2 className="mx-auto h-5 w-5 animate-spin text-emerald-700" />
              <p className="mt-2">Loading website enquiries...</p>
            </div>
          ) : enquiries.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center space-y-1.5">
              <Mail className="mx-auto h-6 w-6 text-slate-400" />
              <p className="text-sm font-semibold text-slate-900">
                No website enquiries yet
              </p>
              <p className="text-xs text-slate-600">
                Share {relativePath} so buyers can browse your listings and send
                direct enquiries.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 rounded-xl border border-slate-200">
              {enquiries.map((enq) => (
                <article key={enq.id} className="p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-bold text-slate-900">
                        {enq.visitor_name}
                      </span>
                      {enq.visitor_company && (
                        <span className="text-slate-600">
                          · {enq.visitor_company}
                        </span>
                      )}
                      <span className="text-emerald-800 font-medium">
                        · {enq.visitor_contact}
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-500">
                      {new Date(enq.created_at).toLocaleDateString('en-IN', {
                        month: 'short',
                        day: 'numeric',
                      })}
                    </span>
                  </div>
                  {enq.product_name && (
                    <p className="text-xs font-medium text-slate-700">
                      Product: {enq.product_name}
                      {enq.requested_quantity
                        ? ` · Qty: ${enq.requested_quantity}`
                        : ''}
                    </p>
                  )}
                  <p className="text-xs leading-relaxed text-slate-600">
                    {enq.message}
                  </p>
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
