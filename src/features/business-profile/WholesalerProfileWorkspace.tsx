import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Eye,
  Loader2,
  Lock,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import type {
  BusinessContactPreferences,
  BusinessLocationType,
  BusinessOperatingConfig,
  BusinessProfileModulesBundle,
  BusinessVerificationEvidenceItem,
  DeliveryMethodType,
  DeliveryVisibility,
  LocationVisibility,
  VerificationTrustLevel,
} from '../../types/businessProfile';
import type { BusinessProfile } from '../../types/growvia';
import type {
  CreateBusinessFieldsInput,
} from '../businesses/BusinessContext';
import type { BusinessMutationResult } from '../businesses/businessService';
import {
  AVAILABILITY_STATUS_LABELS,
  buildPublicGrowProfile,
  createDefaultContactPreferences,
  createDefaultOperatingConfig,
  createDefaultVerificationRecord,
  deleteBusinessDeliveryMethod,
  deleteBusinessLocation,
  fetchBusinessProfileModules,
  saveBusinessContactPreferences,
  saveBusinessOperatingConfig,
  submitBusinessVerification,
  upsertBusinessDeliveryMethod,
  upsertBusinessLocation,
  VERIFICATION_STATUS_LABELS,
} from './businessProfileModulesService';
import { useDemoMarketplace } from '../marketplace/DemoMarketplaceContext';
import { BusinessInfoEditor } from './components/BusinessInfoEditor';
import { BusinessLocationsSection } from './components/BusinessLocationsSection';
import { DeliveryMethodsSection } from './components/DeliveryMethodsSection';
import { OperatingScheduleSection } from './components/OperatingScheduleSection';
import { PublicGrowProfileView } from './components/PublicGrowProfileView';
import { VerificationCentreSection } from './components/VerificationCentreSection';
import { WholesalerProductsSection } from './components/WholesalerProductsSection';

type WorkspaceMode = 'owner' | 'public_growprofile';
type OwnerSectionTab =
  | 'info'
  | 'products'
  | 'locations'
  | 'operating'
  | 'delivery'
  | 'verification'
  | 'privacy';

interface WholesalerProfileWorkspaceProps {
  business: BusinessProfile;
  updatingCore: boolean;
  onSaveCoreBusiness: (params: {
    businessId: string;
    fields: CreateBusinessFieldsInput;
  }) => Promise<BusinessMutationResult>;
}

const OWNER_TABS: ReadonlyArray<{ id: OwnerSectionTab; label: string }> = [
  { id: 'info', label: 'Business Info' },
  { id: 'products', label: 'Products' },
  { id: 'locations', label: 'Locations' },
  { id: 'operating', label: 'Hours & Availability' },
  { id: 'delivery', label: 'Delivery' },
  { id: 'verification', label: 'Verification Centre' },
  { id: 'privacy', label: 'Privacy & Public Scope' },
];

function createEmptyBundle(business: BusinessProfile): BusinessProfileModulesBundle {
  return {
    contactPreferences: createDefaultContactPreferences(
      business.id,
      business.owner_id
    ),
    verification: createDefaultVerificationRecord(business.id, business.owner_id),
    locations: [],
    operating: createDefaultOperatingConfig(business.id, business.owner_id),
    deliveryMethods: [],
    persistenceMode: 'supabase',
    schemaWarning: null,
  };
}

export function WholesalerProfileWorkspace({
  business,
  updatingCore,
  onSaveCoreBusiness,
}: WholesalerProfileWorkspaceProps) {
  const { syncRegisteredWholesalerModules } = useDemoMarketplace();
  const [viewMode, setViewMode] = useState<WorkspaceMode>('owner');
  const [activeTab, setActiveTab] = useState<OwnerSectionTab>('info');
  const [modules, setModules] = useState<BusinessProfileModulesBundle>(() =>
    createEmptyBundle(business)
  );
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const requestCounterRef = useRef(0);
  const activeBusinessIdRef = useRef(business.id);

  const loadModules = useCallback(async (targetBusiness: BusinessProfile) => {
    const requestId = ++requestCounterRef.current;
    activeBusinessIdRef.current = targetBusiness.id;
    setLoading(true);
    setLoadError(null);

    const res = await fetchBusinessProfileModules({
      businessId: targetBusiness.id,
      expectedUserId: targetBusiness.owner_id,
    });

    if (
      requestId !== requestCounterRef.current ||
      activeBusinessIdRef.current !== targetBusiness.id
    ) {
      return;
    }

    if (res.bundle) {
      setModules(res.bundle);
    } else {
      setModules(createEmptyBundle(targetBusiness));
    }
    setLoadError(res.errorMessage);
    setLoading(false);
  }, []);

  useEffect(() => {
    activeBusinessIdRef.current = business.id;
    setModules(createEmptyBundle(business));
    void loadModules(business);
  }, [business.id, business.owner_id, loadModules]);

  useEffect(() => {
    if (!loading) {
      syncRegisteredWholesalerModules(business, modules);
    }
  }, [business, loading, modules, syncRegisteredWholesalerModules]);

  const publicProfile = useMemo(
    () => buildPublicGrowProfile({ business, modules }),
    [business, modules]
  );

  async function handleSaveContactPreferences(
    input: Omit<
      BusinessContactPreferences,
      'business_profile_id' | 'owner_id' | 'updated_at'
    >
  ): Promise<{ ok: boolean; errorMessage: string | null }> {
    const res = await saveBusinessContactPreferences({
      businessId: business.id,
      expectedUserId: business.owner_id,
      input,
    });

    if (!res.data) {
      return { ok: false, errorMessage: res.errorMessage };
    }

    if (activeBusinessIdRef.current === business.id) {
      setModules((prev) => ({
        ...prev,
        contactPreferences: res.data!,
      }));
    }

    return { ok: true, errorMessage: null };
  }

  async function handleSubmitVerification(input: {
    requested_level: VerificationTrustLevel;
    gstin_number?: string | null;
    uses_alternative_evidence: boolean;
    evidence_items: BusinessVerificationEvidenceItem[];
    submission_notes?: string | null;
  }): Promise<{ ok: boolean; errorMessage: string | null }> {
    const res = await submitBusinessVerification({
      businessId: business.id,
      expectedUserId: business.owner_id,
      ...input,
    });

    if (!res.data) {
      return { ok: false, errorMessage: res.errorMessage };
    }

    if (activeBusinessIdRef.current === business.id) {
      setModules((prev) => ({
        ...prev,
        verification: res.data!,
      }));
    }

    return { ok: true, errorMessage: null };
  }

  async function handleSaveLocation(params: {
    locationId?: string;
    input: {
      location_type: BusinessLocationType;
      label: string;
      address_line1: string;
      address_line2?: string | null;
      city: string;
      state: string;
      postal_code?: string | null;
      country?: string;
      phone?: string | null;
      is_primary?: boolean;
      visibility: LocationVisibility;
    };
  }): Promise<{ ok: boolean; errorMessage: string | null }> {
    const res = await upsertBusinessLocation({
      businessId: business.id,
      expectedUserId: business.owner_id,
      locationId: params.locationId,
      input: params.input,
    });

    if (!res.data) {
      return { ok: false, errorMessage: res.errorMessage };
    }

    const saved = res.data;
    if (activeBusinessIdRef.current === business.id) {
      setModules((prev) => {
        let next = prev.locations;
        if (saved.is_primary) {
          next = next.map((loc) =>
            loc.id === saved.id ? loc : { ...loc, is_primary: false }
          );
        }
        const exists = next.some((loc) => loc.id === saved.id);
        return {
          ...prev,
          locations: exists
            ? next.map((loc) => (loc.id === saved.id ? saved : loc))
            : [...next, saved],
        };
      });
    }

    return { ok: true, errorMessage: null };
  }

  async function handleDeleteLocation(
    locationId: string
  ): Promise<{ ok: boolean; errorMessage: string | null }> {
    const res = await deleteBusinessLocation({
      businessId: business.id,
      locationId,
      expectedUserId: business.owner_id,
    });

    if (!res.ok) {
      return { ok: false, errorMessage: res.errorMessage };
    }

    if (activeBusinessIdRef.current === business.id) {
      setModules((prev) => ({
        ...prev,
        locations: prev.locations.filter((loc) => loc.id !== locationId),
      }));
    }

    return { ok: true, errorMessage: null };
  }

  async function handleSaveOperating(
    input: Omit<
      BusinessOperatingConfig,
      'business_profile_id' | 'owner_id' | 'updated_at'
    >
  ): Promise<{ ok: boolean; errorMessage: string | null }> {
    const res = await saveBusinessOperatingConfig({
      businessId: business.id,
      expectedUserId: business.owner_id,
      input,
    });

    if (!res.data) {
      return { ok: false, errorMessage: res.errorMessage };
    }

    if (activeBusinessIdRef.current === business.id) {
      setModules((prev) => ({
        ...prev,
        operating: res.data!,
      }));
    }

    return { ok: true, errorMessage: null };
  }

  async function handleSaveDeliveryMethod(params: {
    methodId?: string;
    input: {
      method_type: DeliveryMethodType;
      title: string;
      description?: string | null;
      coverage_area?: string | null;
      estimated_timeline?: string | null;
      is_active: boolean;
      visibility: DeliveryVisibility;
    };
  }): Promise<{ ok: boolean; errorMessage: string | null }> {
    const res = await upsertBusinessDeliveryMethod({
      businessId: business.id,
      expectedUserId: business.owner_id,
      methodId: params.methodId,
      input: params.input,
    });

    if (!res.data) {
      return { ok: false, errorMessage: res.errorMessage };
    }

    const saved = res.data;
    if (activeBusinessIdRef.current === business.id) {
      setModules((prev) => {
        const exists = prev.deliveryMethods.some((m) => m.id === saved.id);
        return {
          ...prev,
          deliveryMethods: exists
            ? prev.deliveryMethods.map((m) => (m.id === saved.id ? saved : m))
            : [...prev.deliveryMethods, saved],
        };
      });
    }

    return { ok: true, errorMessage: null };
  }

  async function handleDeleteDeliveryMethod(
    methodId: string
  ): Promise<{ ok: boolean; errorMessage: string | null }> {
    const res = await deleteBusinessDeliveryMethod({
      businessId: business.id,
      methodId,
      expectedUserId: business.owner_id,
    });

    if (!res.ok) {
      return { ok: false, errorMessage: res.errorMessage };
    }

    if (activeBusinessIdRef.current === business.id) {
      setModules((prev) => ({
        ...prev,
        deliveryMethods: prev.deliveryMethods.filter((m) => m.id !== methodId),
      }));
    }

    return { ok: true, errorMessage: null };
  }

  const publicLocationsCount = modules.locations.filter(
    (loc) => loc.visibility === 'public'
  ).length;
  const wholesaleOnlyLocationsCount = modules.locations.filter(
    (loc) => loc.visibility === 'wholesale_only'
  ).length;
  const ownerPrivateLocationsCount = modules.locations.filter(
    (loc) => loc.visibility === 'owner_private'
  ).length;
  const publicDeliveryCount = modules.deliveryMethods.filter(
    (method) => method.is_active && method.visibility === 'public'
  ).length;
  const wholesaleOnlyDeliveryCount = modules.deliveryMethods.filter(
    (method) => method.visibility === 'wholesale_only'
  ).length;
  const hasApprovedVerification =
    modules.verification.status === 'approved' &&
    Boolean(modules.verification.approved_level);

  return (
    <section
      aria-labelledby="wholesaler-workspace-heading"
      className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5"
    >
      {/* Workspace Header & Owner vs Public GrowProfile Switcher */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Wholesaler Business Profile System · Shared Business Identity
          </p>
          <h3
            id="wholesaler-workspace-heading"
            className="mt-0.5 text-lg font-bold tracking-tight text-slate-900"
          >
            {business.business_name}
          </h3>
          <p className="mt-1 text-xs text-slate-600 tabular-nums">
            {modules.contactPreferences.is_public_published
              ? 'Public GrowProfile: Published'
              : 'Public GrowProfile: Unpublished draft'}{' '}
            · Verification: {VERIFICATION_STATUS_LABELS[modules.verification.status]} ·{' '}
            {modules.locations.length}{' '}
            {modules.locations.length === 1 ? 'location' : 'locations'} ·{' '}
            {AVAILABILITY_STATUS_LABELS[modules.operating.availability_status]}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div
            role="tablist"
            aria-label="Wholesaler profile perspective"
            className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'owner'}
              onClick={() => setViewMode('owner')}
              className={`flex min-h-[36px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                viewMode === 'owner'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Lock className="h-3.5 w-3.5" />
              <span>Owner View</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'public_growprofile'}
              onClick={() => setViewMode('public_growprofile')}
              className={`flex min-h-[36px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                viewMode === 'public_growprofile'
                  ? 'bg-emerald-700 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              <span>Public GrowProfile</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => void loadModules(business)}
            disabled={loading}
            className="flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Reload</span>
          </button>
        </div>
      </div>

      {modules.persistenceMode === 'local_preview' && modules.schemaWarning && (
        <div
          role="status"
          className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-950"
        >
          {modules.schemaWarning}
        </div>
      )}

      {loading && (
        <p
          role="status"
          className="flex items-center gap-2 text-sm text-slate-600 py-2"
        >
          <Loader2 className="h-4 w-4 animate-spin text-emerald-700" />
          <span>Loading wholesaler profile modules...</span>
        </p>
      )}

      {!loading && loadError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
            <p>{loadError}</p>
          </div>
        </div>
      )}

      {!loading && viewMode === 'owner' && (
        <div className="space-y-6">
          {/* Owner Section Navigation */}
          <nav
            aria-label="Wholesaler management sections"
            className="flex flex-wrap gap-2 border-b border-slate-200 pb-4"
          >
            {OWNER_TABS.map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-current={selected ? 'page' : undefined}
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[38px] rounded-lg border px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                    selected
                      ? 'border-emerald-700 bg-emerald-50 font-semibold text-emerald-950'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {activeTab === 'info' && (
            <BusinessInfoEditor
              business={business}
              contactPreferences={modules.contactPreferences}
              updatingCore={updatingCore}
              onSaveCoreBusiness={onSaveCoreBusiness}
              onSaveContactPreferences={handleSaveContactPreferences}
            />
          )}

          {activeTab === 'products' && (
            <WholesalerProductsSection
              business={business}
              isPublicPublished={modules.contactPreferences.is_public_published}
              onOpenBusinessInfo={() => setActiveTab('info')}
            />
          )}

          {activeTab === 'locations' && (
            <BusinessLocationsSection
              locations={modules.locations}
              onSaveLocation={handleSaveLocation}
              onDeleteLocation={handleDeleteLocation}
            />
          )}

          {activeTab === 'operating' && (
            <OperatingScheduleSection
              operating={modules.operating}
              onSaveOperating={handleSaveOperating}
            />
          )}

          {activeTab === 'delivery' && (
            <DeliveryMethodsSection
              deliveryMethods={modules.deliveryMethods}
              onSaveMethod={handleSaveDeliveryMethod}
              onDeleteMethod={handleDeleteDeliveryMethod}
            />
          )}

          {activeTab === 'verification' && (
            <VerificationCentreSection
              verification={modules.verification}
              onSubmitVerification={handleSubmitVerification}
            />
          )}

          {activeTab === 'privacy' && (
            <div className="space-y-4">
              <div>
                <h4 className="text-base font-semibold text-slate-900">
                  Public vs. Wholesale Privacy Summary
                </h4>
                <p className="mt-1 text-xs text-slate-600">
                  Your Owner View and Public GrowProfile share the exact same
                  business record while strictly filtering private and
                  wholesale-only fields out of the visitor projection.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                    <Eye className="h-4 w-4 text-emerald-700" />
                    <span>Visible on Public GrowProfile</span>
                  </div>
                  <ul className="space-y-1.5 text-xs text-slate-700 tabular-nums">
                    <li>
                      Public visibility:{' '}
                      {publicProfile !== null
                        ? 'Published to visitors'
                        : 'Unpublished draft (blocked for anonymous visitors)'}
                    </li>
                    <li>
                      Business name, category, introduction, logo &amp; cover
                    </li>
                    <li>
                      Approved Growvia trust tier:{' '}
                      {hasApprovedVerification ? 'Approved' : 'Hidden until approved'}
                    </li>
                    <li>
                      Public locations: {publicLocationsCount} of{' '}
                      {modules.locations.length}
                    </li>
                    <li>
                      Public active delivery methods: {publicDeliveryCount} of{' '}
                      {modules.deliveryMethods.length}
                    </li>
                    <li>
                      Public contact toggle:{' '}
                      {business.contact_public ? 'Enabled' : 'Hidden'}
                    </li>
                  </ul>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                    <ShieldCheck className="h-4 w-4 text-slate-700" />
                    <span>Hidden from Ordinary Public Visitors</span>
                  </div>
                  <ul className="space-y-1.5 text-xs text-slate-700 tabular-nums">
                    <li>
                      Wholesale-only locations withheld: {wholesaleOnlyLocationsCount}
                    </li>
                    <li>
                      Owner-private locations withheld: {ownerPrivateLocationsCount}
                    </li>
                    <li>
                      Wholesale-only delivery methods withheld:{' '}
                      {wholesaleOnlyDeliveryCount}
                    </li>
                    <li>
                      Wholesale WhatsApp number &amp; wholesale inquiry notes
                    </li>
                    <li>
                      Raw GSTIN, verification evidence items &amp; reviewer notes
                    </li>
                    <li>
                      Wholesale prices, MOQ, bulk discounts &amp; restricted stock
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {!loading && viewMode === 'public_growprofile' && (
        <div className="space-y-3">
          {publicProfile ? (
            <>
              <p className="text-xs text-slate-600">
                Published visitor-facing GrowProfile generated from the same{' '}
                <span className="font-medium text-slate-800">
                  {business.business_name}
                </span>{' '}
                business identity.
              </p>
              <PublicGrowProfileView profile={publicProfile} />
            </>
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 space-y-3">
              <div className="flex items-start gap-3">
                <Lock className="mt-0.5 h-5 w-5 shrink-0 text-slate-600" />
                <div className="space-y-1">
                  <h4 className="text-sm font-semibold text-slate-900">
                    Public GrowProfile is unpublished
                  </h4>
                  <p className="text-xs leading-relaxed text-slate-600">
                    <span className="font-medium text-slate-800">
                      {business.business_name}
                    </span>{' '}
                    is currently an unpublished draft and cannot be rendered as a
                    public visitor profile. Enable{' '}
                    <span className="font-medium text-slate-800">
                      Publish Public GrowProfile to visitors
                    </span>{' '}
                    in Business Info when you are ready to publish.
                  </p>
                </div>
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => {
                    setViewMode('owner');
                    setActiveTab('info');
                  }}
                  className="inline-flex min-h-[38px] items-center rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                >
                  Open Business Info to publish
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
