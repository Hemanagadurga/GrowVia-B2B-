import { type FormEvent, type ReactNode, useEffect, useState } from 'react';
import {
  AlertCircle,
  Building2,
  Check,
  CheckCircle2,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
} from 'lucide-react';
import type { BusinessProfile } from '../../types/growvia';
import { useAuth } from '../auth/AuthContext';
import { WholesalerProfileWorkspace } from '../business-profile/WholesalerProfileWorkspace';
import { RoleBusinessWorkspace } from '../workspace/RoleBusinessWorkspace';
import { GROWVIA_ROLE_LABELS } from '../onboarding/activityDefinitions';
import {
  type CreateBusinessFieldsInput,
  type SelectBusinessResult,
  useBusinesses,
} from './BusinessContext';
import {
  type BusinessMutationResult,
  isBusinessProfileEligibleRole,
} from './businessService';

type PanelMode = 'view' | 'create' | 'edit';

interface BusinessFormState {
  business_name: string;
  category: string;
  location: string;
  introduction: string;
  logo: string;
  cover_image: string;
  contact_public: boolean;
  store_front_enabled: boolean;
}

const EMPTY_FORM: BusinessFormState = {
  business_name: '',
  category: '',
  location: '',
  introduction: '',
  logo: '',
  cover_image: '',
  contact_public: true,
  store_front_enabled: true,
};

function formStateFromBusiness(business: BusinessProfile): BusinessFormState {
  return {
    business_name: business.business_name,
    category: business.category ?? '',
    location: business.location ?? '',
    introduction: business.introduction ?? '',
    logo: business.logo ?? '',
    cover_image: business.cover_image ?? '',
    contact_public: business.contact_public,
    store_front_enabled: business.store_front_enabled,
  };
}

export interface BusinessProfilePanelViewProps {
  activeRole?: string | null;
  onboardingComplete?: boolean | null;
  roleBusinesses: readonly BusinessProfile[];
  activeBusiness: BusinessProfile | null;
  loading: boolean;
  loadError: string | null;
  creating: boolean;
  updating: boolean;
  onRefresh: () => Promise<void>;
  onSelectBusiness: (businessId: string) => SelectBusinessResult;
  onCreateBusiness: (
    fields: CreateBusinessFieldsInput
  ) => Promise<BusinessMutationResult>;
  onUpdateBusiness: (params: {
    businessId: string;
    fields: CreateBusinessFieldsInput;
  }) => Promise<BusinessMutationResult>;
  renderBusinessWorkspace?: (business: BusinessProfile) => ReactNode;
}

export function BusinessProfilePanelView({
  activeRole,
  onboardingComplete,
  roleBusinesses,
  activeBusiness,
  loading,
  loadError,
  creating,
  updating,
  onRefresh,
  onSelectBusiness,
  onCreateBusiness,
  onUpdateBusiness,
  renderBusinessWorkspace,
}: BusinessProfilePanelViewProps) {
  const [mode, setMode] = useState<PanelMode>('view');
  const [formState, setFormState] = useState<BusinessFormState>(EMPTY_FORM);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  useEffect(() => {
    setMode('view');
    setFormState(EMPTY_FORM);
    setActionError(null);
    setActionSuccess(null);
  }, [activeRole]);

  useEffect(() => {
    if (mode === 'edit' && activeBusiness) {
      setFormState(formStateFromBusiness(activeBusiness));
    } else if (mode === 'edit' && !activeBusiness) {
      setMode('view');
    }
  }, [activeBusiness, mode]);

  if (onboardingComplete !== true || !isBusinessProfileEligibleRole(activeRole)) {
    return null;
  }

  const roleLabel = GROWVIA_ROLE_LABELS[activeRole];
  const busy = creating || updating;

  function openCreateForm() {
    setActionError(null);
    setActionSuccess(null);
    setFormState(EMPTY_FORM);
    setMode('create');
  }

  function openEditForm() {
    if (!activeBusiness) return;
    setActionError(null);
    setActionSuccess(null);
    setFormState(formStateFromBusiness(activeBusiness));
    setMode('edit');
  }

  function cancelForm() {
    setActionError(null);
    setFormState(EMPTY_FORM);
    setMode('view');
  }

  function handleSelect(business: BusinessProfile) {
    if (busy) return;
    setActionError(null);
    setActionSuccess(null);

    const res = onSelectBusiness(business.id);
    if (!res.ok) {
      setActionError(res.errorMessage ?? 'Unable to select business profile.');
      return;
    }

    if (activeBusiness?.id !== business.id) {
      setActionSuccess(`Active ${roleLabel.toLowerCase()} business set to ${business.business_name}.`);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setActionError(null);
    setActionSuccess(null);

    const trimmedName = formState.business_name.trim();
    if (trimmedName.length < 2) {
      setActionError('Business name must be at least 2 characters.');
      return;
    }

    const payload: CreateBusinessFieldsInput = {
      business_name: trimmedName,
      category: formState.category.trim() || null,
      location: formState.location.trim() || null,
      introduction: formState.introduction.trim() || null,
      logo: formState.logo.trim() || null,
      cover_image: formState.cover_image.trim() || null,
      contact_public: formState.contact_public,
      store_front_enabled: formState.store_front_enabled,
    };

    if (mode === 'create') {
      const result = await onCreateBusiness(payload);
      if (!result.ok || !result.profile) {
        setActionError(
          result.errorMessage ?? 'Unable to create your business profile.'
        );
        return;
      }

      setMode('view');
      setFormState(EMPTY_FORM);
      setActionSuccess(
        `Created ${roleLabel.toLowerCase()} business "${result.profile.business_name}".`
      );
      return;
    }

    if (mode === 'edit' && activeBusiness) {
      const result = await onUpdateBusiness({
        businessId: activeBusiness.id,
        fields: payload,
      });

      if (!result.ok || !result.profile) {
        setActionError(
          result.errorMessage ?? 'Unable to update your business profile.'
        );
        return;
      }

      setMode('view');
      setActionSuccess(
        `Updated "${result.profile.business_name}".`
      );
    }
  }

  return (
    <section
      aria-labelledby="business-profiles-heading"
      className="mt-8 border-t border-slate-200 pt-6"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2
            id="business-profiles-heading"
            className="text-sm font-semibold text-slate-900"
          >
            {roleLabel} Business Profiles
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Manage one or more {roleLabel.toLowerCase()} businesses under your account.
            Switching businesses changes only your active business context, not your
            active role.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void onRefresh()}
            disabled={loading || busy}
            className="flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          {mode !== 'create' && (
            <button
              type="button"
              onClick={openCreateForm}
              disabled={busy}
              className="flex min-h-[40px] items-center gap-2 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 disabled:opacity-60"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New {roleLabel} business</span>
            </button>
          )}
        </div>
      </div>

      {loading && (
        <p
          role="status"
          className="mt-4 flex items-center gap-2 text-sm text-slate-600"
        >
          <Loader2 className="h-4 w-4 animate-spin text-emerald-700" />
          <span>Loading your {roleLabel.toLowerCase()} business profiles...</span>
        </p>
      )}

      {!loading && loadError && (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
            <p>{loadError}</p>
          </div>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-900"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
            <p>{actionError}</p>
          </div>
        </div>
      )}

      {!actionError && actionSuccess && (
        <div
          role="status"
          className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-950"
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
            <p>{actionSuccess}</p>
          </div>
        </div>
      )}

      {!loading && !loadError && roleBusinesses.length === 0 && mode !== 'create' && (
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/70 p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <Building2 className="mt-0.5 h-5 w-5 shrink-0 text-slate-500" />
              <div>
                <p className="text-sm font-medium text-slate-900">
                  No {roleLabel.toLowerCase()} business profiles yet
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  Create your first {roleLabel.toLowerCase()} business profile to
                  manage its details separately under your {roleLabel} role.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={openCreateForm}
              disabled={busy}
              className="flex min-h-[40px] items-center gap-2 self-start rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 sm:self-center"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Create first business</span>
            </button>
          </div>
        </div>
      )}

      {!loading && roleBusinesses.length > 0 && (
        <div className="mt-4 space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Select active {roleLabel.toLowerCase()} business</span>
            <span className="tabular-nums">
              {roleBusinesses.length}{' '}
              {roleBusinesses.length === 1 ? 'profile' : 'profiles'}
            </span>
          </div>

          <div
            role="group"
            aria-label={`${roleLabel} business profiles`}
            className="grid grid-cols-1 gap-2.5 sm:grid-cols-2"
          >
            {roleBusinesses.map((business) => {
              const isSelected = activeBusiness?.id === business.id;
              const metaParts = [business.category, business.location].filter(
                (part): part is string => Boolean(part)
              );

              return (
                <button
                  key={business.id}
                  type="button"
                  aria-pressed={isSelected}
                  disabled={busy}
                  onClick={() => handleSelect(business)}
                  className={`flex min-h-[68px] w-full items-start justify-between gap-3 rounded-xl border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${
                    isSelected
                      ? 'border-emerald-700 bg-emerald-50/60'
                      : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {business.business_name}
                    </p>
                    <p className="mt-1 text-xs text-slate-600 truncate">
                      {metaParts.length > 0
                        ? metaParts.join(' · ')
                        : `${roleLabel} profile`}
                    </p>
                  </div>

                  {isSelected && (
                    <span className="flex items-center gap-1 text-xs font-semibold text-emerald-800 whitespace-nowrap shrink-0">
                      <Check className="h-3.5 w-3.5" />
                      <span>Active</span>
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {activeBusiness && mode === 'view' && (
            <div className="border-t border-slate-200 pt-4">
              {renderBusinessWorkspace ? (
                renderBusinessWorkspace(activeBusiness)
              ) : (
                <>
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <p className="text-xs font-medium text-slate-500">
                        Active {roleLabel} business
                      </p>
                      <h3 className="mt-0.5 text-base font-semibold text-slate-900">
                        {activeBusiness.business_name}
                      </h3>
                      {activeBusiness.introduction && (
                        <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                          {activeBusiness.introduction}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={openEditForm}
                      disabled={busy}
                      className="flex min-h-[40px] items-center gap-2 self-start rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Edit business details</span>
                    </button>
                  </div>

                  <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <dt className="text-xs font-medium text-slate-500">Category</dt>
                      <dd className="mt-0.5 text-sm text-slate-800">
                        {activeBusiness.category ?? 'Not set'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-slate-500">Location</dt>
                      <dd className="mt-0.5 text-sm text-slate-800">
                        {activeBusiness.location ?? 'Not set'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-slate-500">
                        Contact visibility
                      </dt>
                      <dd className="mt-0.5 text-sm text-slate-800">
                        {activeBusiness.contact_public ? 'Public' : 'Private'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-slate-500">
                        Storefront flag
                      </dt>
                      <dd className="mt-0.5 text-sm text-slate-800">
                        {activeBusiness.store_front_enabled ? 'Enabled' : 'Disabled'}
                      </dd>
                    </div>
                  </dl>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {(mode === 'create' || mode === 'edit') && (
        <form
          onSubmit={handleSubmit}
          noValidate
          className="mt-5 border-t border-slate-200 pt-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              {mode === 'create'
                ? `Create new ${roleLabel.toLowerCase()} business`
                : `Edit ${activeBusiness?.business_name ?? 'business'}`}
            </h3>
            <span className="text-xs text-slate-500">Role · {roleLabel}</span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label
                htmlFor="growvia-business-name"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Business name <span className="text-rose-700">*</span>
              </label>
              <input
                id="growvia-business-name"
                type="text"
                required
                value={formState.business_name}
                onChange={(e) =>
                  setFormState((prev) => ({
                    ...prev,
                    business_name: e.target.value,
                  }))
                }
                disabled={busy}
                placeholder={`e.g., Northside ${roleLabel} Supply`}
                className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="growvia-business-category"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Category
              </label>
              <input
                id="growvia-business-category"
                type="text"
                value={formState.category}
                onChange={(e) =>
                  setFormState((prev) => ({ ...prev, category: e.target.value }))
                }
                disabled={busy}
                placeholder="e.g., Home & Hardware"
                className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="growvia-business-location"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Location
              </label>
              <input
                id="growvia-business-location"
                type="text"
                value={formState.location}
                onChange={(e) =>
                  setFormState((prev) => ({ ...prev, location: e.target.value }))
                }
                disabled={busy}
                placeholder="e.g., Austin, TX"
                className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-100"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="growvia-business-introduction"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Introduction
              </label>
              <textarea
                id="growvia-business-introduction"
                rows={3}
                value={formState.introduction}
                onChange={(e) =>
                  setFormState((prev) => ({
                    ...prev,
                    introduction: e.target.value,
                  }))
                }
                disabled={busy}
                placeholder="Brief description of what this business offers."
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="growvia-business-logo"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Logo URL (optional)
              </label>
              <input
                id="growvia-business-logo"
                type="url"
                value={formState.logo}
                onChange={(e) =>
                  setFormState((prev) => ({ ...prev, logo: e.target.value }))
                }
                disabled={busy}
                placeholder="https://..."
                className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="growvia-business-cover"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Cover image URL (optional)
              </label>
              <input
                id="growvia-business-cover"
                type="url"
                value={formState.cover_image}
                onChange={(e) =>
                  setFormState((prev) => ({
                    ...prev,
                    cover_image: e.target.value,
                  }))
                }
                disabled={busy}
                placeholder="https://..."
                className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-100"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-6 pt-1">
            <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={formState.contact_public}
                onChange={(e) =>
                  setFormState((prev) => ({
                    ...prev,
                    contact_public: e.target.checked,
                  }))
                }
                disabled={busy}
                className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
              />
              <span>Contact details public</span>
            </label>

            <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={formState.store_front_enabled}
                onChange={(e) =>
                  setFormState((prev) => ({
                    ...prev,
                    store_front_enabled: e.target.checked,
                  }))
                }
                disabled={busy}
                className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
              />
              <span>Storefront enabled</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="submit"
              disabled={busy}
              className="flex min-h-[40px] items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 disabled:opacity-60"
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>
                {mode === 'create'
                  ? creating
                    ? 'Creating business...'
                    : 'Create business'
                  : updating
                    ? 'Saving changes...'
                    : 'Save changes'}
              </span>
            </button>

            <button
              type="button"
              onClick={cancelForm}
              disabled={busy}
              className="flex min-h-[40px] items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 disabled:opacity-60"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

export function BusinessProfilePanel() {
  const { profile } = useAuth();
  const {
    roleBusinessProfiles,
    activeBusiness,
    businessProfilesLoading,
    businessProfilesError,
    creatingBusiness,
    updatingBusiness,
    refreshBusinessProfiles,
    selectActiveBusiness,
    createBusinessProfile,
    updateBusinessProfile,
  } = useBusinesses();

  const activeRole = profile?.active_role ?? null;

  return (
    <BusinessProfilePanelView
      activeRole={activeRole}
      onboardingComplete={profile?.onboarding_complete ?? null}
      roleBusinesses={roleBusinessProfiles}
      activeBusiness={activeBusiness}
      loading={businessProfilesLoading}
      loadError={businessProfilesError}
      creating={creatingBusiness}
      updating={updatingBusiness}
      onRefresh={refreshBusinessProfiles}
      onSelectBusiness={selectActiveBusiness}
      onCreateBusiness={createBusinessProfile}
      onUpdateBusiness={updateBusinessProfile}
      renderBusinessWorkspace={
        activeRole === 'wholesaler'
          ? (business) => (
              <WholesalerProfileWorkspace
                business={business}
                updatingCore={updatingBusiness}
                onSaveCoreBusiness={updateBusinessProfile}
              />
            )
          : activeRole === 'seller' ||
              activeRole === 'manufacturer' ||
              activeRole === 'retailer'
            ? (business) => (
                <RoleBusinessWorkspace
                  business={business}
                  updatingCore={updatingBusiness}
                  onSaveCoreBusiness={updateBusinessProfile}
                />
              )
            : undefined
      }
    />
  );
}
