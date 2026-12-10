import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Eye,
  Loader2,
  Lock,
  RefreshCw,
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
} from '../business-profile/businessProfileModulesService';
import { BusinessInfoEditor } from '../business-profile/components/BusinessInfoEditor';
import { BusinessLocationsSection } from '../business-profile/components/BusinessLocationsSection';
import { DeliveryMethodsSection } from '../business-profile/components/DeliveryMethodsSection';
import { OperatingScheduleSection } from '../business-profile/components/OperatingScheduleSection';
import { PublicGrowProfileView } from '../business-profile/components/PublicGrowProfileView';
import { VerificationCentreSection } from '../business-profile/components/VerificationCentreSection';
import type { CreateBusinessFieldsInput } from '../businesses/BusinessContext';
import type { BusinessMutationResult } from '../businesses/businessService';
import { GROWVIA_ROLE_LABELS } from '../onboarding/activityDefinitions';
import { RoleCatalogSection } from './RoleCatalogSection';

type WorkspaceMode = 'owner' | 'public_growprofile';
type RoleSectionTab =
  | 'info'
  | 'products'
  | 'locations'
  | 'operating'
  | 'delivery'
  | 'verification';

interface RoleBusinessWorkspaceProps {
  business: BusinessProfile;
  updatingCore: boolean;
  onSaveCoreBusiness: (params: {
    businessId: string;
    fields: CreateBusinessFieldsInput;
  }) => Promise<BusinessMutationResult>;
}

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

export function RoleBusinessWorkspace({
  business,
  updatingCore,
  onSaveCoreBusiness,
}: RoleBusinessWorkspaceProps) {
  const [viewMode, setViewMode] = useState<WorkspaceMode>('owner');
  const [activeTab, setActiveTab] = useState<RoleSectionTab>('info');
  const [modules, setModules] = useState<BusinessProfileModulesBundle>(() =>
    createEmptyBundle(business)
  );
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const requestCounterRef = useRef(0);
  const activeBusinessIdRef = useRef(business.id);

  const hasCatalogTab =
    business.role === 'retailer' ||
    business.role === 'seller' ||
    business.role === 'manufacturer';

  const tabs = useMemo<ReadonlyArray<{ id: RoleSectionTab; label: string }>>(() => {
    const base: { id: RoleSectionTab; label: string }[] = [
      { id: 'info', label: 'Business Info' },
    ];
    if (hasCatalogTab) {
      base.push({
        id: 'products',
        label:
          business.role === 'manufacturer'
            ? 'OEM Products'
            : business.role === 'retailer'
              ? 'Retail Products'
              : 'Storefront Products',
      });
    }
    base.push(
      { id: 'locations', label: 'Locations' },
      { id: 'operating', label: 'Hours & Availability' },
      { id: 'delivery', label: 'Delivery' },
      { id: 'verification', label: 'Verification Centre' }
    );
    return base;
  }, [business.role, hasCatalogTab]);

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
    setActiveTab('info');
    void loadModules(business);
  }, [business.id, business.owner_id, loadModules]);

  const publicProfile = useMemo(
    () => buildPublicGrowProfile({ business, modules }),
    [business, modules]
  );

  async function handleSaveContactPreferences(
    input: Omit<
      BusinessContactPreferences,
      'business_profile_id' | 'owner_id' | 'updated_at'
    >
  ) {
    const res = await saveBusinessContactPreferences({
      businessId: business.id,
      expectedUserId: business.owner_id,
      input,
    });
    if (!res.data) return { ok: false, errorMessage: res.errorMessage };
    if (activeBusinessIdRef.current === business.id) {
      setModules((prev) => ({ ...prev, contactPreferences: res.data! }));
    }
    return { ok: true, errorMessage: null };
  }

  async function handleSubmitVerification(input: {
    requested_level: VerificationTrustLevel;
    gstin_number?: string | null;
    uses_alternative_evidence: boolean;
    evidence_items: BusinessVerificationEvidenceItem[];
    submission_notes?: string | null;
  }) {
    const res = await submitBusinessVerification({
      businessId: business.id,
      expectedUserId: business.owner_id,
      ...input,
    });
    if (!res.data) return { ok: false, errorMessage: res.errorMessage };
    if (activeBusinessIdRef.current === business.id) {
      setModules((prev) => ({ ...prev, verification: res.data! }));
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
  }) {
    const res = await upsertBusinessLocation({
      businessId: business.id,
      expectedUserId: business.owner_id,
      locationId: params.locationId,
      input: params.input,
    });
    if (!res.data) return { ok: false, errorMessage: res.errorMessage };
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

  async function handleDeleteLocation(locationId: string) {
    const res = await deleteBusinessLocation({
      businessId: business.id,
      locationId,
      expectedUserId: business.owner_id,
    });
    if (!res.ok) return { ok: false, errorMessage: res.errorMessage };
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
  ) {
    const res = await saveBusinessOperatingConfig({
      businessId: business.id,
      expectedUserId: business.owner_id,
      input,
    });
    if (!res.data) return { ok: false, errorMessage: res.errorMessage };
    if (activeBusinessIdRef.current === business.id) {
      setModules((prev) => ({ ...prev, operating: res.data! }));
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
  }) {
    const res = await upsertBusinessDeliveryMethod({
      businessId: business.id,
      expectedUserId: business.owner_id,
      methodId: params.methodId,
      input: params.input,
    });
    if (!res.data) return { ok: false, errorMessage: res.errorMessage };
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

  async function handleDeleteDeliveryMethod(methodId: string) {
    const res = await deleteBusinessDeliveryMethod({
      businessId: business.id,
      methodId,
      expectedUserId: business.owner_id,
    });
    if (!res.ok) return { ok: false, errorMessage: res.errorMessage };
    if (activeBusinessIdRef.current === business.id) {
      setModules((prev) => ({
        ...prev,
        deliveryMethods: prev.deliveryMethods.filter((m) => m.id !== methodId),
      }));
    }
    return { ok: true, errorMessage: null };
  }

  const roleLabel = GROWVIA_ROLE_LABELS[business.role];

  return (
    <section
      aria-labelledby="role-business-workspace-heading"
      className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {roleLabel} Business Workspace · Shared GrowProfile Identity
          </p>
          <h3
            id="role-business-workspace-heading"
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
            aria-label={`${roleLabel} profile perspective`}
            className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'owner'}
              onClick={() => setViewMode('owner')}
              className={`flex min-h-[36px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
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
              className={`flex min-h-[36px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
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
            className="flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Reload</span>
          </button>
        </div>
      </div>

      {loading && (
        <p role="status" className="flex items-center gap-2 text-sm text-slate-600 py-2">
          <Loader2 className="h-4 w-4 animate-spin text-emerald-700" />
          <span>Loading {roleLabel.toLowerCase()} business modules...</span>
        </p>
      )}

      {!loading && loadError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900 flex items-start gap-2.5"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
          <p>{loadError}</p>
        </div>
      )}

      {!loading && viewMode === 'owner' && (
        <div className="space-y-6">
          <nav
            aria-label={`${roleLabel} management sections`}
            className="flex flex-wrap gap-2 border-b border-slate-200 pb-4"
          >
            {tabs.map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-current={selected ? 'page' : undefined}
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[38px] rounded-lg border px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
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

          {activeTab === 'products' &&
            (business.role === 'retailer' ||
              business.role === 'seller' ||
              business.role === 'manufacturer') && (
              <RoleCatalogSection
                business={business}
                role={business.role}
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
        </div>
      )}

      {!loading && viewMode === 'public_growprofile' && (
        <div className="space-y-3">
          {publicProfile ? (
            <PublicGrowProfileView profile={publicProfile} />
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 space-y-3">
              <div className="flex items-start gap-3">
                <Lock className="mt-0.5 h-5 w-5 shrink-0 text-slate-600" />
                <div className="space-y-1">
                  <h4 className="text-sm font-semibold text-slate-900">
                    Public GrowProfile is unpublished
                  </h4>
                  <p className="text-xs leading-relaxed text-slate-600">
                    Enable “Publish Public GrowProfile to visitors” inside Business
                    Info to preview and share {business.business_name} publicly.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setViewMode('owner');
                  setActiveTab('info');
                }}
                className="inline-flex min-h-[38px] items-center rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
              >
                Open Business Info to publish
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
