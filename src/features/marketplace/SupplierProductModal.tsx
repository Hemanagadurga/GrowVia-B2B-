import { type FormEvent, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  Lock,
  MessageSquare,
  Send,
  ShieldCheck,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import type { DemoProduct, DemoSupplier } from '../../types/demoMarketplace';
import { type GrowviaRole, parseGrowviaRole } from '../../types/growvia';
import { useGrowviaApp } from '../app-state/GrowviaAppContext';
import { useAuth } from '../auth/AuthContext';
import { PublicGrowProfileView } from '../business-profile/components/PublicGrowProfileView';
import { useBusinesses } from '../businesses/BusinessContext';
import { useDemoMarketplace } from './DemoMarketplaceContext';
import { formatWholesaleInr } from './demoMarketplaceService';
import { ProductVisual } from './ProductVisual';

interface SupplierProductModalProps {
  supplier: DemoSupplier;
  initialProduct: DemoProduct | null;
  initialTab?: 'product' | 'profile';
  onClose: () => void;
  onOpenConnections?: () => void;
  onOpenMessages?: () => void;
}

export function SupplierProductModal({
  supplier,
  initialProduct,
  initialTab = 'product',
  onClose,
  onOpenConnections,
  onOpenMessages,
}: SupplierProductModalProps) {
  const { profile, assignedRoles, switchActiveRole, switchingRole } = useAuth();
  const { businessProfiles, activeBusiness } = useBusinesses();
  const {
    discoverProducts,
    retailerRequests,
    sendConnectionRequest,
  } = useDemoMarketplace();
  const {
    partneredBusinessIds,
    togglePartner,
    startOrOpenConversation,
  } = useGrowviaApp();

  const isPartnered = partneredBusinessIds.includes(supplier.id);

  const [tab, setTab] = useState<'product' | 'profile'>(
    initialProduct ? initialTab : 'profile'
  );
  const [selectedProduct, setSelectedProduct] = useState<DemoProduct | null>(
    initialProduct
  );

  const supplierProducts = discoverProducts.filter(
    (item) => item.supplier_id === supplier.id
  );

  const retailerBusinesses = businessProfiles.filter(
    (biz) => biz.role === 'retailer'
  );
  const defaultRetailerBizId =
    activeBusiness?.role === 'retailer'
      ? activeBusiness.id
      : retailerBusinesses[0]?.id ?? '';

  const [selectedRetailerBizId, setSelectedRetailerBizId] =
    useState<string>(defaultRetailerBizId);
  const [inquiryMessage, setInquiryMessage] = useState<string>(
    initialProduct
      ? `Interested in wholesale sourcing for "${initialProduct.name}" (MOQ ${initialProduct.moq} ${initialProduct.unit_label}). Please share bulk availability and trade terms.`
      : `Interested in connecting with ${supplier.business_name} for wholesale sourcing.`
  );
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);
  const [sendingRequest, setSendingRequest] = useState(false);
  const [switchingToRetailer, setSwitchingToRetailer] = useState(false);

  useEffect(() => {
    setSelectedProduct(initialProduct);
    setTab(initialProduct ? initialTab : 'profile');
  }, [initialProduct, initialTab, supplier.id]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const activeRole = parseGrowviaRole(profile?.active_role);
  const isRetailerActive = activeRole === 'retailer';
  const hasRetailerRoleAssigned = assignedRoles.some(
    (entry) => entry.role === ('retailer' as GrowviaRole)
  );

  const effectiveRetailerBizId = selectedRetailerBizId || null;
  const matchingRetailerRequests = retailerRequests.filter(
    (req) =>
      req.supplier_id === supplier.id &&
      (req.retailer_business_id ?? null) === effectiveRetailerBizId
  );

  const activeConnection = matchingRetailerRequests.find(
    (req) => req.status === 'pending' || req.status === 'accepted'
  );
  const latestDeclinedConnection = !activeConnection
    ? matchingRetailerRequests.find((req) => req.status === 'declined')
    : undefined;
  const isWholesaleUnlocked = activeConnection?.status === 'accepted';

  async function handleQuickSwitchToRetailer() {
    setSubmitError(null);
    setSwitchingToRetailer(true);
    const res = await switchActiveRole('retailer');
    setSwitchingToRetailer(false);
    if (!res.ok) {
      setSubmitError(
        res.errorMessage ?? 'Unable to switch to Retailer role right now.'
      );
    }
  }

  async function handleSendConnection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);
    setSubmitSuccess(null);

    const chosenBiz =
      retailerBusinesses.find((biz) => biz.id === selectedRetailerBizId) ?? null;

    setSendingRequest(true);
    const res = await sendConnectionRequest({
      supplier,
      product: selectedProduct,
      retailerBusiness: chosenBiz,
      message: inquiryMessage,
    });
    setSendingRequest(false);

    if (!res.ok || !res.request) {
      setSubmitError(
        res.errorMessage ?? 'Unable to send connection request.'
      );
      return;
    }

    setSubmitSuccess(
      `Connection request sent to ${supplier.business_name}. Track its status in Connections.`
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="supplier-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 sm:p-6 overflow-y-auto"
    >
      <div className="relative w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl">
        {/* Modal Header */}
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-slate-200 bg-white px-6 py-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500">
              {supplier.is_demo_seeded
                ? 'Demo sample supplier'
                : 'Registered Growvia business'}
              {' · '}
              {supplier.category}
              {' · '}
              {supplier.location}
            </p>
            <h2
              id="supplier-modal-title"
              className="mt-0.5 text-lg font-bold tracking-tight text-slate-900 truncate"
            >
              {supplier.business_name}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close supplier and product detail view"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Sub-navigation inside Detail View */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-6 py-3">
          <div
            role="tablist"
            aria-label="Supplier view"
            className="inline-flex rounded-lg border border-slate-200 bg-white p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'product'}
              onClick={() => setTab('product')}
              className={`min-h-[36px] rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                tab === 'product'
                  ? 'bg-emerald-700 text-white'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              Product &amp; Wholesale Inquiry
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'profile'}
              onClick={() => setTab('profile')}
              className={`min-h-[36px] rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                tab === 'profile'
                  ? 'bg-emerald-700 text-white'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              Public GrowProfile
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => togglePartner(supplier.id, supplier.business_name)}
              aria-pressed={isPartnered}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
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

            {onOpenMessages && (
              <button
                type="button"
                onClick={() => {
                  startOrOpenConversation({
                    counterparty_id: supplier.id,
                    counterparty_name: supplier.business_name,
                    counterparty_role: 'wholesaler',
                    counterparty_location: supplier.location,
                    subject: selectedProduct
                      ? `Inquiry: ${selectedProduct.name}`
                      : `Inquiry for ${supplier.business_name}`,
                    sender_role: activeRole ?? 'retailer',
                  });
                  onClose();
                  onOpenMessages();
                }}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                <span>Message</span>
              </button>
            )}

            {onOpenConnections && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenConnections();
                }}
                className="text-xs font-semibold text-emerald-800 hover:underline whitespace-nowrap shrink-0 ml-1"
              >
                Open Connections
              </button>
            )}
          </div>
        </div>

        <div className="p-6 space-y-6">
          {tab === 'product' && (
            <>
              {selectedProduct ? (
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
                  <div className="lg:col-span-6 overflow-hidden rounded-xl border border-slate-200">
                    <ProductVisual
                      imageUrl={selectedProduct.image_url}
                      productName={selectedProduct.name}
                      category={selectedProduct.category}
                      className="aspect-[4/3] w-full"
                    />
                  </div>

                  <div className="lg:col-span-6 space-y-4">
                    <div>
                      <p className="text-xs font-medium text-slate-500">
                        {selectedProduct.is_demo_seeded
                          ? 'Demo sample product'
                          : 'Registered supplier listing'}
                        {' · '}
                        {selectedProduct.category}
                      </p>
                      <h3 className="mt-1 text-xl font-bold tracking-tight text-slate-900">
                        {selectedProduct.name}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-slate-600">
                        {selectedProduct.description ||
                          'Bulk wholesale supply available via direct retailer connection.'}
                      </p>
                    </div>

                    <dl className="grid grid-cols-2 gap-4 border-y border-slate-200 py-4">
                      <div>
                        <dt className="text-xs font-medium text-slate-500">
                          {selectedProduct.is_demo_seeded
                            ? 'Wholesale price'
                            : 'Main listed price'}
                        </dt>
                        <dd className="mt-0.5 text-lg font-bold text-slate-900 tabular-nums">
                          {formatWholesaleInr(
                            selectedProduct.selling_price != null &&
                              selectedProduct.selling_price > 0
                              ? selectedProduct.selling_price
                              : selectedProduct.wholesale_price
                          )}{' '}
                          <span className="text-xs font-medium text-slate-600">
                            / {selectedProduct.unit_label}
                          </span>
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs font-medium text-slate-500">
                          Minimum order quantity
                        </dt>
                        <dd className="mt-0.5 text-lg font-bold text-slate-900 tabular-nums">
                          {selectedProduct.moq}{' '}
                          <span className="text-xs font-medium text-slate-600">
                            {selectedProduct.unit_label}
                          </span>
                        </dd>
                      </div>
                      {selectedProduct.trade_wholesale_price != null && (
                        <div>
                          <dt className="text-xs font-medium text-slate-500">
                            Wholesale rate
                          </dt>
                          <dd className="mt-0.5 text-sm font-semibold text-emerald-800 tabular-nums">
                            {formatWholesaleInr(selectedProduct.trade_wholesale_price)} /{' '}
                            {selectedProduct.unit_label}
                          </dd>
                        </div>
                      )}
                      {selectedProduct.availability_status && (
                        <div>
                          <dt className="text-xs font-medium text-slate-500">
                            Availability
                          </dt>
                          <dd className="mt-0.5 text-sm font-medium text-slate-900">
                            {selectedProduct.availability_status}
                            {selectedProduct.stock_quantity != null
                              ? ` · Stock: ${selectedProduct.stock_quantity}`
                              : ''}
                          </dd>
                        </div>
                      )}
                      <div>
                        <dt className="text-xs font-medium text-slate-500">
                          Supplier
                        </dt>
                        <dd className="mt-0.5 text-sm font-medium text-slate-900">
                          {supplier.business_name}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs font-medium text-slate-500">
                          Location
                        </dt>
                        <dd className="mt-0.5 text-sm font-medium text-slate-900">
                          {supplier.location}
                        </dd>
                      </div>
                      {selectedProduct.bulk_pricing && (
                        <div className="col-span-2">
                          <dt className="text-xs font-medium text-slate-500">
                            Bulk pricing notes
                          </dt>
                          <dd className="mt-0.5 text-sm text-slate-800">
                            {selectedProduct.bulk_pricing}
                          </dd>
                        </div>
                      )}
                    </dl>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
                  Select a product below or switch to Public GrowProfile to review{' '}
                  {supplier.business_name}.
                </div>
              )}

              {/* Wholesale Details Lock / Unlock Gate */}
              {isWholesaleUnlocked ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-5 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-emerald-950">
                    <ShieldCheck className="h-4 w-4 text-emerald-700" />
                    <span>
                      Wholesale Buyer Terms Unlocked (Connection Accepted)
                    </span>
                  </div>
                  <dl className="grid grid-cols-1 gap-3 pt-1 text-xs sm:grid-cols-2">
                    <div>
                      <dt className="font-medium text-emerald-900">
                        Wholesale WhatsApp
                      </dt>
                      <dd className="mt-0.5 text-slate-800">
                        {supplier.wholesale_details.whatsapp_number ??
                          'Use supplier public phone'}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-medium text-emerald-900">
                        Warehouse / Dispatch Hub
                      </dt>
                      <dd className="mt-0.5 text-slate-800">
                        {supplier.wholesale_details.warehouse_location ??
                          supplier.location}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-medium text-emerald-900">
                        Bulk Delivery Terms
                      </dt>
                      <dd className="mt-0.5 text-slate-800">
                        {supplier.wholesale_details.bulk_delivery_terms ??
                          'Discussed directly with supplier'}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-medium text-emerald-900">
                        Wholesale Inquiry Note
                      </dt>
                      <dd className="mt-0.5 text-slate-800">
                        {supplier.wholesale_details.inquiry_note ??
                          'Direct bulk pricing available on request'}
                      </dd>
                    </div>
                  </dl>
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex items-start gap-3">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                  <p className="text-xs leading-relaxed text-slate-600">
                    Wholesale-only warehouse addresses, WhatsApp trade numbers,
                    and bulk inquiry notes stay hidden until this supplier accepts
                    your Retailer connection request.
                  </p>
                </div>
              )}

              {/* Retailer Connection Composer */}
              <div className="border-t border-slate-200 pt-5 space-y-4">
                <h4 className="text-sm font-semibold text-slate-900">
                  Retailer–Wholesaler Connection Request
                </h4>

                {submitError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900 flex items-start gap-2.5"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
                    <p>{submitError}</p>
                  </div>
                )}

                {submitSuccess && (
                  <div
                    role="status"
                    className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-950 flex items-start gap-2.5"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                    <p>{submitSuccess}</p>
                  </div>
                )}

                {!isRetailerActive ? (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-xs leading-relaxed text-amber-950">
                      You are currently browsing in the{' '}
                      <span className="font-semibold">
                        {activeRole ?? 'current'}
                      </span>{' '}
                      role. Switch to your{' '}
                      <span className="font-semibold">Retailer</span> role to
                      send a wholesale connection request.
                    </p>
                    {hasRetailerRoleAssigned && (
                      <button
                        type="button"
                        onClick={() => void handleQuickSwitchToRetailer()}
                        disabled={switchingRole || switchingToRetailer}
                        className="flex min-h-[40px] items-center justify-center rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap shrink-0 disabled:opacity-60"
                      >
                        {switchingToRetailer
                          ? 'Switching...'
                          : 'Switch to Retailer'}
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-4">
                    {retailerBusinesses.length > 0 && (
                      <div>
                        <label
                          htmlFor="demo-retailer-business-select"
                          className="block text-xs font-medium text-slate-700 mb-1.5"
                        >
                          Requesting as Retailer business
                        </label>
                        <select
                          id="demo-retailer-business-select"
                          value={selectedRetailerBizId}
                          onChange={(e) => {
                            setSelectedRetailerBizId(e.target.value);
                            setSubmitError(null);
                            setSubmitSuccess(null);
                          }}
                          className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                        >
                          {retailerBusinesses.map((biz) => (
                            <option key={biz.id} value={biz.id}>
                              {biz.business_name}
                              {biz.location ? ` (${biz.location})` : ''}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {activeConnection ? (
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700 space-y-1.5">
                        <p className="font-semibold text-slate-900">
                          Connection status:{' '}
                          <span className="capitalize">
                            {activeConnection.status}
                          </span>
                        </p>
                        <p>
                          Sent as{' '}
                          <span className="font-medium">
                            {activeConnection.retailer_business_name}
                          </span>
                          : “{activeConnection.message}”
                        </p>
                        {activeConnection.response_note && (
                          <p className="text-slate-600">
                            Supplier note: {activeConnection.response_note}
                          </p>
                        )}
                      </div>
                    ) : (
                      <>
                        {latestDeclinedConnection && (
                          <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 text-xs text-rose-950 space-y-1">
                            <p className="font-semibold">
                              Previous request as{' '}
                              {latestDeclinedConnection.retailer_business_name}{' '}
                              was declined
                            </p>
                            {latestDeclinedConnection.response_note && (
                              <p className="text-rose-900">
                                Supplier note:{' '}
                                {latestDeclinedConnection.response_note}
                              </p>
                            )}
                            <p className="text-rose-900">
                              You can update your inquiry and send a new
                              connection request below.
                            </p>
                          </div>
                        )}

                        <form onSubmit={handleSendConnection} className="space-y-3">
                          <div>
                            <label
                              htmlFor="demo-connection-message"
                              className="block text-xs font-medium text-slate-700 mb-1.5"
                            >
                              Trade inquiry message
                            </label>
                            <textarea
                              id="demo-connection-message"
                              rows={3}
                              value={inquiryMessage}
                              onChange={(e) =>
                                setInquiryMessage(e.target.value)
                              }
                              placeholder="Share estimated order volume, city, and delivery questions..."
                              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                            />
                          </div>

                          <div className="flex flex-wrap items-center gap-3">
                            <button
                              type="submit"
                              disabled={sendingRequest}
                              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 disabled:opacity-60"
                            >
                              <Send className="h-3.5 w-3.5" />
                              <span>
                                {sendingRequest
                                  ? 'Sending enquiry...'
                                  : latestDeclinedConnection
                                    ? 'Send new connection request'
                                    : 'Send connection request'}
                              </span>
                            </button>
                            <span className="text-xs text-slate-500">
                              {supplier.is_demo_seeded
                                ? 'Stored locally for demo sample suppliers.'
                                : 'Saved directly to Growvia Supabase for this supplier.'}
                            </span>
                          </div>
                        </form>
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Other Products from this Supplier */}
              {supplierProducts.length > 1 && (
                <div className="border-t border-slate-200 pt-5 space-y-3">
                  <h4 className="text-sm font-semibold text-slate-900">
                    More products from {supplier.business_name}
                  </h4>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {supplierProducts.map((prod) => {
                      const active = selectedProduct?.id === prod.id;
                      return (
                        <button
                          key={prod.id}
                          type="button"
                          onClick={() => setSelectedProduct(prod)}
                          className={`flex items-center justify-between gap-3 rounded-xl border p-3 text-left transition-colors ${
                            active
                              ? 'border-emerald-700 bg-emerald-50/50'
                              : 'border-slate-200 bg-white hover:bg-slate-50'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-900 truncate">
                              {prod.name}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-600 tabular-nums">
                              {formatWholesaleInr(prod.wholesale_price)} /{' '}
                              {prod.unit_label} · MOQ {prod.moq}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}

          {tab === 'profile' && (
            <div className="space-y-4">
              {supplier.public_profile.is_public_published ? (
                <PublicGrowProfileView profile={supplier.public_profile} />
              ) : (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 text-sm text-slate-600">
                  This supplier profile is currently unpublished.
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
