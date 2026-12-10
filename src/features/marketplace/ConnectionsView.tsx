import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Handshake,
  Loader2,
  MessageSquare,
  Plus,
  RefreshCw,
  Store,
  Users,
  X,
} from 'lucide-react';
import type {
  DemoConnectionRequest,
  DemoConnectionStatus,
} from '../../types/demoMarketplace';
import { type GrowviaRole, parseGrowviaRole } from '../../types/growvia';
import { useGrowviaApp } from '../app-state/GrowviaAppContext';
import { useAuth } from '../auth/AuthContext';
import { useBusinesses } from '../businesses/BusinessContext';
import { GROWVIA_ROLE_LABELS } from '../onboarding/activityDefinitions';
import type { BusinessNavigationTarget } from '../workspace/CustomerWorkspaceView';
import { useDemoMarketplace } from './DemoMarketplaceContext';

interface ConnectionsViewProps {
  onOpenDiscover: () => void;
  onOpenMessages?: () => void;
  onOpenBusinessProfile?: (business: BusinessNavigationTarget) => void;
}

const STATUS_LABELS: Record<DemoConnectionStatus, string> = {
  pending: 'Pending',
  accepted: 'Accepted',
  declined: 'Declined',
};

function formatShortDate(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleDateString('en-IN', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function ConnectionsView({
  onOpenDiscover,
  onOpenMessages,
  onOpenBusinessProfile,
}: ConnectionsViewProps) {
  const { profile, assignedRoles, switchActiveRole, switchingRole } = useAuth();
  const { activeBusiness, roleBusinessProfiles } = useBusinesses();
  const {
    loading: marketplaceLoading,
    errorMessage: marketplaceError,
    refreshMarketplace,
    discoverSuppliers,
    retailerRequests,
    wholesalerRequests,
    getProductsForSupplier,
    getSupplierById,
    respondToConnectionRequest,
    simulateIncomingRequestForWholesaler,
  } = useDemoMarketplace();
  const {
    partneredBusinessIds,
    togglePartner,
    collaborationRequests,
    startOrOpenConversation,
  } = useGrowviaApp();

  const [viewTab, setViewTab] = useState<'requests' | 'partners'>('requests');
  const [retailerFilter, setRetailerFilter] = useState<
    'all' | DemoConnectionStatus
  >('all');
  const [wholesalerFilter, setWholesalerFilter] = useState<
    'all' | DemoConnectionStatus
  >('all');
  const [responseNotes, setResponseNotes] = useState<Record<string, string>>({});
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const activeRole = parseGrowviaRole(profile?.active_role);
  const isRetailer = activeRole === 'retailer';
  const isWholesaler = activeRole === 'wholesaler';

  const hasRetailerRole = assignedRoles.some((r) => r.role === 'retailer');
  const hasWholesalerRole = assignedRoles.some((r) => r.role === 'wholesaler');

  const filteredRetailerRequests = useMemo(() => {
    if (retailerFilter === 'all') return retailerRequests;
    return retailerRequests.filter((req) => req.status === retailerFilter);
  }, [retailerFilter, retailerRequests]);

  const scopedWholesalerRequests = useMemo(() => {
    const base = activeBusiness
      ? wholesalerRequests.filter((req) => req.supplier_id === activeBusiness.id)
      : wholesalerRequests;
    if (wholesalerFilter === 'all') return base;
    return base.filter((req) => req.status === wholesalerFilter);
  }, [activeBusiness, wholesalerFilter, wholesalerRequests]);

  const partnerSuppliers = useMemo(() => {
    return discoverSuppliers.filter((sup) =>
      partneredBusinessIds.includes(sup.id)
    );
  }, [discoverSuppliers, partneredBusinessIds]);

  async function handleRoleQuickSwitch(role: GrowviaRole) {
    setActionError(null);
    setActionSuccess(null);
    const res = await switchActiveRole(role);
    if (!res.ok) {
      setActionError(res.errorMessage ?? 'Unable to switch active role.');
    }
  }

  async function handleRespond(
    request: DemoConnectionRequest,
    nextStatus: Exclude<DemoConnectionStatus, 'pending'>,
    allowDemoSupplierSimulation = false
  ) {
    setActionError(null);
    setActionSuccess(null);

    const note = responseNotes[request.id] ?? '';
    const defaultNote =
      nextStatus === 'accepted'
        ? allowDemoSupplierSimulation
          ? 'Demo supplier accepted your inquiry. Wholesale details are now unlocked.'
          : 'Accepted wholesale trade connection.'
        : allowDemoSupplierSimulation
          ? 'Demo supplier declined this request.'
          : 'Declined at this time.';

    const res = await respondToConnectionRequest({
      requestId: request.id,
      nextStatus,
      responseNote: note.trim() || defaultNote,
      allowDemoSupplierSimulation,
    });

    if (!res.ok) {
      setActionError(res.errorMessage ?? 'Unable to update connection status.');
      return;
    }

    setActionSuccess(
      nextStatus === 'accepted'
        ? `Accepted connection with ${
            allowDemoSupplierSimulation
              ? request.supplier_name
              : request.retailer_business_name
          }.`
        : `Declined connection request.`
    );
  }

  function handleSimulateIncoming() {
    setActionError(null);
    setActionSuccess(null);
    if (!activeBusiness || activeBusiness.role !== 'wholesaler') {
      setActionError(
        'Select or create an active Wholesaler business profile first.'
      );
      return;
    }
    const products = getProductsForSupplier(activeBusiness.id);
    const res = simulateIncomingRequestForWholesaler({
      supplier: activeBusiness,
      product: products[0] ?? null,
    });
    if (!res.ok) {
      setActionError(
        res.errorMessage ?? 'Unable to create sample incoming demo request.'
      );
      return;
    }
    setActionSuccess(
      `Added a sample incoming demo request for ${activeBusiness.business_name}.`
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs font-medium text-emerald-700">
              Trade &amp; Partner Network · Synced with Supabase
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
              Connections &amp; Business Partners
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600 max-w-2xl">
              {isRetailer
                ? 'Track your outgoing wholesale requests. Accepted connections unlock supplier wholesale-only terms.'
                : isWholesaler
                  ? 'Review incoming retailer inquiries for your active wholesaler business and manage trade partners.'
                  : 'View your Growvia Business Partners and collaboration connections across roles.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void refreshMarketplace()}
              disabled={marketplaceLoading}
              className="flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${marketplaceLoading ? 'animate-spin' : ''}`}
              />
              <span>Refresh</span>
            </button>
            {hasRetailerRole && !isRetailer && (
              <button
                type="button"
                onClick={() => void handleRoleQuickSwitch('retailer')}
                disabled={switchingRole}
                className="flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap disabled:opacity-60"
              >
                {switchingRole && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Switch to Retailer view</span>
              </button>
            )}
            {hasWholesalerRole && !isWholesaler && (
              <button
                type="button"
                onClick={() => void handleRoleQuickSwitch('wholesaler')}
                disabled={switchingRole}
                className="flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap disabled:opacity-60"
              >
                {switchingRole && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Switch to Wholesaler view</span>
              </button>
            )}
          </div>
        </div>

        {/* Top Tabs: Trade Requests vs Business Partners */}
        <div className="flex flex-wrap gap-2 border-t border-slate-200 pt-5">
          <button
            type="button"
            onClick={() => setViewTab('requests')}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap ${
              viewTab === 'requests'
                ? 'border-emerald-700 bg-emerald-50 text-emerald-950'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Handshake className="h-3.5 w-3.5" />
            <span>Connection Requests</span>
          </button>
          <button
            type="button"
            onClick={() => setViewTab('partners')}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap tabular-nums ${
              viewTab === 'partners'
                ? 'border-emerald-700 bg-emerald-50 text-emerald-950'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span>Business Partners ({partnerSuppliers.length})</span>
          </button>
        </div>

        {(actionError || marketplaceError) && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900 flex items-start gap-2.5"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
            <p>{actionError ?? marketplaceError}</p>
          </div>
        )}

        {!actionError && actionSuccess && (
          <div
            role="status"
            className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-950 flex items-start gap-2.5"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
            <p>{actionSuccess}</p>
          </div>
        )}

        {/* BUSINESS PARTNERS VIEW */}
        {viewTab === 'partners' && (
          <div className="space-y-4 border-t border-slate-200 pt-5">
            {partnerSuppliers.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center space-y-2.5">
                <Users className="mx-auto h-7 w-7 text-slate-400" />
                <p className="text-sm font-semibold text-slate-900">
                  No Business Partners added yet
                </p>
                <p className="text-xs text-slate-600 max-w-md mx-auto">
                  Add Partners from Discover or Business Growth to keep your
                  trusted suppliers and brands in one place.
                </p>
                <button
                  type="button"
                  onClick={onOpenDiscover}
                  className="inline-flex min-h-[38px] items-center rounded-lg bg-emerald-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  Explore Discover
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {partnerSuppliers.map((sup) => (
                  <article
                    key={sup.id}
                    className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between gap-4"
                  >
                    <div>
                      <p className="text-xs text-slate-500">
                        {sup.category} · {sup.location}
                      </p>
                      <h2 className="mt-1 text-base font-semibold text-slate-900">
                        {sup.business_name}
                      </h2>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-600 line-clamp-2">
                        {sup.introduction}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                      {onOpenBusinessProfile && (
                        <button
                          type="button"
                          onClick={() =>
                            onOpenBusinessProfile({
                              id: sup.id,
                              name: sup.business_name,
                              role: 'wholesaler',
                              location: sup.location,
                              category: sup.category,
                              summary: sup.introduction,
                              ownerId: sup.owner_id,
                            })
                          }
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                        >
                          <Store className="h-3.5 w-3.5" />
                          <span>Profile</span>
                        </button>
                      )}
                      {onOpenMessages && (
                        <button
                          type="button"
                          onClick={() => {
                            startOrOpenConversation({
                              counterparty_id: sup.id,
                              counterparty_name: sup.business_name,
                              counterparty_role: 'wholesaler',
                              counterparty_location: sup.location,
                              subject: `Partner check-in with ${sup.business_name}`,
                              sender_role: activeRole ?? 'retailer',
                            });
                            onOpenMessages();
                          }}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                          <span>Message</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => togglePartner(sup.id, sup.business_name)}
                        className="inline-flex min-h-[36px] items-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                      >
                        Remove Partner
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {/* RETAILER REQUESTS VIEW */}
        {viewTab === 'requests' && isRetailer && (
          <div className="space-y-4 border-t border-slate-200 pt-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div
                role="tablist"
                aria-label="Filter retailer requests by status"
                className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1"
              >
                {(['all', 'pending', 'accepted', 'declined'] as const).map(
                  (statusKey) => {
                    const active = retailerFilter === statusKey;
                    const count =
                      statusKey === 'all'
                        ? retailerRequests.length
                        : retailerRequests.filter((r) => r.status === statusKey)
                            .length;
                    return (
                      <button
                        key={statusKey}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setRetailerFilter(statusKey)}
                        className={`min-h-[36px] rounded-md px-3 py-1.5 text-xs font-semibold capitalize transition-colors whitespace-nowrap tabular-nums ${
                          active
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {statusKey} ({count})
                      </button>
                    );
                  }
                )}
              </div>

              <button
                type="button"
                onClick={onOpenDiscover}
                className="flex min-h-[40px] items-center rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
              >
                Find wholesalers in Discover
              </button>
            </div>

            {filteredRetailerRequests.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center space-y-2.5">
                <Handshake className="mx-auto h-7 w-7 text-slate-400" />
                <p className="text-sm font-semibold text-slate-900">
                  {retailerRequests.length === 0
                    ? 'No connection requests sent yet'
                    : `No ${retailerFilter} requests`}
                </p>
                <p className="text-xs text-slate-600 max-w-md mx-auto">
                  Open Discover to browse demo suppliers or your own published
                  wholesaler profile and send a trade connection request.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredRetailerRequests.map((req) => {
                  const supplier = getSupplierById(req.supplier_id);
                  return (
                    <article
                      key={req.id}
                      className="rounded-xl border border-slate-200 bg-white p-5 space-y-3"
                    >
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                          <p className="text-xs text-slate-500">
                            {req.supplier_is_demo_seeded
                              ? 'Demo sample supplier'
                              : 'Registered Growvia supplier'}
                            {' · '}
                            Sent as {req.retailer_business_name}
                            {' · '}
                            <span className="tabular-nums">
                              {formatShortDate(req.created_at)}
                            </span>
                          </p>
                          <h2 className="mt-0.5 text-base font-semibold text-slate-900">
                            {req.supplier_name}
                          </h2>
                          {req.product_name && (
                            <p className="mt-0.5 text-xs text-slate-600">
                              Product inquiry: {req.product_name}
                            </p>
                          )}
                        </div>

                        <span
                          className={`inline-flex items-center gap-1.5 self-start text-xs font-semibold ${
                            req.status === 'accepted'
                              ? 'text-emerald-800'
                              : req.status === 'declined'
                                ? 'text-rose-700'
                                : 'text-amber-800'
                          }`}
                        >
                          {req.status === 'accepted' && (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          )}
                          <span>Status: {STATUS_LABELS[req.status]}</span>
                        </span>
                      </div>

                      <p className="text-xs leading-relaxed text-slate-700">
                        Your message: “{req.message}”
                      </p>

                      {req.response_note && (
                        <p className="text-xs text-slate-600">
                          Supplier response: {req.response_note}
                        </p>
                      )}

                      {req.status === 'accepted' && supplier && (
                        <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="font-semibold text-emerald-950">
                              Unlocked Wholesale Buyer Details
                            </p>
                            {onOpenBusinessProfile && (
                              <button
                                type="button"
                                onClick={() =>
                                  onOpenBusinessProfile({
                                    id: supplier.id,
                                    name: supplier.business_name,
                                    role: 'wholesaler',
                                    location: supplier.location,
                                    category: supplier.category,
                                    summary: supplier.introduction,
                                    ownerId: supplier.owner_id,
                                  })
                                }
                                className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-emerald-700 bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-900 hover:bg-emerald-50"
                              >
                                <Store className="h-3 w-3" />
                                <span>Supplier Profile</span>
                              </button>
                            )}
                          </div>
                          <p className="text-slate-700">
                            WhatsApp:{' '}
                            {supplier.wholesale_details.whatsapp_number ??
                              supplier.public_contact.phone ??
                              'Not set'}
                            {' · '}
                            Warehouse:{' '}
                            {supplier.wholesale_details.warehouse_location ??
                              supplier.location}
                          </p>
                          {supplier.wholesale_details.bulk_delivery_terms && (
                            <p className="text-slate-700">
                              Delivery:{' '}
                              {supplier.wholesale_details.bulk_delivery_terms}
                            </p>
                          )}
                        </div>
                      )}

                      {req.status === 'pending' && req.supplier_is_demo_seeded && (
                        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                          <span className="text-xs text-slate-500">
                            Demo sample supplier action:
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleRespond(req, 'accepted', true)
                            }
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-emerald-700 bg-white px-3 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-50"
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>Simulate Accept</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleRespond(req, 'declined', true)
                            }
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <X className="h-3.5 w-3.5" />
                            <span>Simulate Decline</span>
                          </button>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* WHOLESALER REQUESTS VIEW */}
        {viewTab === 'requests' && isWholesaler && (
          <div className="space-y-4 border-t border-slate-200 pt-5">
            {!activeBusiness ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-sm text-slate-600">
                Create or select a Wholesaler business profile in the Workspace
                tab to receive and respond to incoming retailer requests.
              </div>
            ) : (
              <>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-xs text-slate-500">
                      Active Wholesaler Business ({roleBusinessProfiles.length}{' '}
                      available)
                    </p>
                    <h2 className="text-base font-semibold text-slate-900">
                      Incoming requests for {activeBusiness.business_name}
                    </h2>
                  </div>

                  <button
                    type="button"
                    onClick={handleSimulateIncoming}
                    className="flex min-h-[40px] items-center gap-1.5 self-start rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add sample incoming demo request</span>
                  </button>
                </div>

                <div
                  role="tablist"
                  aria-label="Filter incoming wholesaler requests"
                  className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1"
                >
                  {(['all', 'pending', 'accepted', 'declined'] as const).map(
                    (statusKey) => {
                      const active = wholesalerFilter === statusKey;
                      const allForBiz = wholesalerRequests.filter(
                        (r) => r.supplier_id === activeBusiness.id
                      );
                      const count =
                        statusKey === 'all'
                          ? allForBiz.length
                          : allForBiz.filter((r) => r.status === statusKey)
                              .length;
                      return (
                        <button
                          key={statusKey}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setWholesalerFilter(statusKey)}
                          className={`min-h-[36px] rounded-md px-3 py-1.5 text-xs font-semibold capitalize transition-colors whitespace-nowrap tabular-nums ${
                            active
                              ? 'bg-white text-slate-900 shadow-sm'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {statusKey} ({count})
                        </button>
                      );
                    }
                  )}
                </div>

                {scopedWholesalerRequests.length === 0 ? (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center space-y-2">
                    <Handshake className="mx-auto h-7 w-7 text-slate-400" />
                    <p className="text-sm font-semibold text-slate-900">
                      No incoming requests for {activeBusiness.business_name}
                    </p>
                    <p className="text-xs text-slate-600 max-w-lg mx-auto leading-relaxed">
                      Publish your Wholesaler GrowProfile in Workspace, switch
                      to Retailer, and send a request to your business in
                      Discover—or click “Add sample incoming demo request” above.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {scopedWholesalerRequests.map((req) => (
                      <article
                        key={req.id}
                        className="rounded-xl border border-slate-200 bg-white p-5 space-y-3"
                      >
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                          <div>
                            <p className="text-xs text-slate-500">
                              {req.retailer_is_demo_seeded
                                ? 'Demo sample retailer'
                                : 'Registered retailer request'}
                              {req.retailer_location
                                ? ` · ${req.retailer_location}`
                                : ''}
                              {' · '}
                              <span className="tabular-nums">
                                {formatShortDate(req.created_at)}
                              </span>
                            </p>
                            <h3 className="mt-0.5 text-base font-semibold text-slate-900">
                              {req.retailer_business_name}
                            </h3>
                            {req.product_name && (
                              <p className="mt-0.5 text-xs text-slate-600">
                                Requested product: {req.product_name}
                              </p>
                            )}
                          </div>

                          <span
                            className={`text-xs font-semibold ${
                              req.status === 'accepted'
                                ? 'text-emerald-800'
                                : req.status === 'declined'
                                  ? 'text-rose-700'
                                  : 'text-amber-800'
                            }`}
                          >
                            Status: {STATUS_LABELS[req.status]}
                          </span>
                        </div>

                        <p className="text-xs leading-relaxed text-slate-700">
                          Message: “{req.message}”
                        </p>

                        {req.status === 'pending' ? (
                          <div className="border-t border-slate-100 pt-3 space-y-2.5">
                            <input
                              type="text"
                              value={responseNotes[req.id] ?? ''}
                              onChange={(e) =>
                                setResponseNotes((prev) => ({
                                  ...prev,
                                  [req.id]: e.target.value,
                                }))
                              }
                              placeholder="Optional response note for this retailer..."
                              aria-label="Response note"
                              className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                            />
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleRespond(req, 'accepted')}
                                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
                              >
                                <Check className="h-3.5 w-3.5" />
                                <span>Accept connection</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRespond(req, 'declined')}
                                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                              >
                                <X className="h-3.5 w-3.5" />
                                <span>Decline</span>
                              </button>
                            </div>
                          </div>
                        ) : (
                          req.response_note && (
                            <p className="text-xs text-slate-600">
                              Your response: {req.response_note}
                            </p>
                          )
                        )}
                      </article>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* OTHER ROLES */}
        {viewTab === 'requests' && !isRetailer && !isWholesaler && (
          <div className="space-y-4 border-t border-slate-200 pt-5">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 space-y-2">
              <p className="text-sm font-semibold text-slate-900">
                Active Role:{' '}
                {activeRole ? GROWVIA_ROLE_LABELS[activeRole] : 'Member'}
              </p>
              <p className="text-xs leading-relaxed text-slate-600">
                Retailer–Wholesaler B2B requests appear when browsing in Retailer
                or Wholesaler roles. Below are your active collaboration
                requests and Business Partners.
              </p>
            </div>

            {collaborationRequests.length > 0 && (
              <div className="space-y-2.5">
                <h2 className="text-sm font-semibold text-slate-900">
                  Collaboration Requests ({collaborationRequests.length})
                </h2>
                {collaborationRequests.map((req) => (
                  <article
                    key={req.id}
                    className="rounded-xl border border-slate-200 bg-white p-4 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">
                        {req.opportunity_title}
                      </span>
                      <span className="capitalize font-semibold text-emerald-800">
                        {req.status}
                      </span>
                    </div>
                    <p className="text-slate-600">
                      {req.brand_name} · Creator: {req.creator_name}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
