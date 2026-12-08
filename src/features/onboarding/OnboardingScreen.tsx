import { type FormEvent, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Layers,
  Loader2,
  LogOut,
  ShieldCheck,
  User,
} from 'lucide-react';
import type { GrowviaActivityId, GrowviaRole } from '../../types/growvia';
import { useAuth } from '../auth/AuthContext';
import { useBusinesses } from '../businesses/BusinessContext';
import {
  createBusinessProfile as createBusinessProfileRequest,
  isBusinessProfileEligibleRole,
} from '../businesses/businessService';
import {
  ADDITIONAL_ONBOARDING_ROLES,
  GROWVIA_ROLE_LABELS,
  ONBOARDING_ACTIVITIES,
  resolveOnboardingRoles,
} from './activityDefinitions';

type OnboardingStep = 1 | 2 | 3 | 4;

const STEP_LABELS: ReadonlyArray<{ step: OnboardingStep; label: string }> = [
  { step: 1, label: 'Welcome' },
  { step: 2, label: 'Activities & Roles' },
  { step: 3, label: 'Profile & Business' },
  { step: 4, label: 'Complete Setup' },
];

export function OnboardingScreen() {
  const { user, profile, signingOut, completeOnboarding, signOut } = useAuth();
  const { refreshBusinessProfiles } = useBusinesses();

  const [step, setStep] = useState<OnboardingStep>(1);
  const [selectedActivityIds, setSelectedActivityIds] = useState<
    GrowviaActivityId[]
  >([]);
  const [selectedAdditionalRoles, setSelectedAdditionalRoles] = useState<
    GrowviaRole[]
  >([]);
  const [preferredActiveRole, setPreferredActiveRole] =
    useState<GrowviaRole | null>(null);

  // Step 3: Basic profile completion + optional first business profile setup
  const initialDisplayName =
    profile?.display_name?.trim() ||
    (typeof user?.user_metadata?.display_name === 'string'
      ? user.user_metadata.display_name.trim()
      : '') ||
    '';

  const [profileHeadline, setProfileHeadline] = useState('');
  const [profileCity, setProfileCity] = useState('');
  const [createInitialBusiness, setCreateInitialBusiness] = useState(true);
  const [initialBusinessName, setInitialBusinessName] = useState('');
  const [initialBusinessCategory, setInitialBusinessCategory] = useState('');
  const [initialBusinessLocation, setInitialBusinessLocation] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);
  const [signOutError, setSignOutError] = useState<string | null>(null);

  const resolvedRoles = useMemo(
    () => resolveOnboardingRoles(selectedActivityIds, selectedAdditionalRoles),
    [selectedActivityIds, selectedAdditionalRoles]
  );

  const effectivePreferredRole: GrowviaRole | null = useMemo(() => {
    if (resolvedRoles.length === 0) {
      return null;
    }
    if (preferredActiveRole && resolvedRoles.includes(preferredActiveRole)) {
      return preferredActiveRole;
    }
    return resolvedRoles[0];
  }, [preferredActiveRole, resolvedRoles]);

  const resolvedDisplayName =
    initialDisplayName || user?.email || 'Growvia Member';

  const eligibleInitialBusinessRole =
    effectivePreferredRole &&
    isBusinessProfileEligibleRole(effectivePreferredRole)
      ? effectivePreferredRole
      : resolvedRoles.find((r) => isBusinessProfileEligibleRole(r)) ?? null;

  function toggleActivity(activityId: GrowviaActivityId) {
    setSubmitError(null);
    setSelectedActivityIds((prev) => {
      const next = prev.includes(activityId)
        ? prev.filter((id) => id !== activityId)
        : [...prev, activityId];

      const nextResolved = resolveOnboardingRoles(next, selectedAdditionalRoles);
      setPreferredActiveRole((currentPreferred) =>
        currentPreferred && nextResolved.includes(currentPreferred)
          ? currentPreferred
          : null
      );
      return next;
    });
  }

  function toggleAdditionalRole(role: GrowviaRole) {
    setSubmitError(null);
    setSelectedAdditionalRoles((prev) => {
      const next = prev.includes(role)
        ? prev.filter((item) => item !== role)
        : [...prev, role];

      const nextResolved = resolveOnboardingRoles(selectedActivityIds, next);
      setPreferredActiveRole((currentPreferred) =>
        currentPreferred && nextResolved.includes(currentPreferred)
          ? currentPreferred
          : null
      );
      return next;
    });
  }

  async function handleSignOut() {
    setSignOutError(null);
    const res = await signOut();
    if (!res.ok) {
      setSignOutError(res.errorMessage ?? 'Unable to sign out right now.');
    }
  }

  function goToStep(nextStep: OnboardingStep) {
    setSubmitError(null);
    if (nextStep > 2 && resolvedRoles.length === 0) {
      setSubmitError(
        'Select at least one business activity or role before continuing.'
      );
      setStep(2);
      return;
    }
    setStep(nextStep);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);
    setSubmitSuccess(null);

    if (resolvedRoles.length === 0) {
      setSubmitError('Select at least one activity or role before continuing.');
      setStep(2);
      return;
    }

    const validPreferred =
      preferredActiveRole && resolvedRoles.includes(preferredActiveRole)
        ? preferredActiveRole
        : null;

    setSubmitting(true);

    // Save optional local profile extras if provided
    if (user?.id && typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem(
          `growvia:app:personal-profile:${user.id}`,
          JSON.stringify({
            headline: profileHeadline.trim(),
            city: profileCity.trim(),
            phone: '',
            bio: '',
          })
        );
      } catch {
        // Ignore storage errors
      }
    }

    const result = await completeOnboarding(
      {
        selectedActivityIds,
        additionalRoles: selectedAdditionalRoles,
        preferredActiveRole: validPreferred,
      },
      {
        onSubmitted: (saved) => {
          const activeLabel = saved.preferredActiveRole
            ? GROWVIA_ROLE_LABELS[saved.preferredActiveRole]
            : 'your workspace';
          setSubmitSuccess(
            `Activities saved (${saved.assignedRoles
              .map((role) => GROWVIA_ROLE_LABELS[role])
              .join(', ')}). Opening ${activeLabel}...`
          );
        },
      }
    );

    if (
      result.ok &&
      user?.id &&
      createInitialBusiness &&
      eligibleInitialBusinessRole &&
      initialBusinessName.trim().length >= 2
    ) {
      await createBusinessProfileRequest({
        role: eligibleInitialBusinessRole,
        assignedRoles: result.assignedRoles.map((role) => ({
          user_id: user.id,
          role,
        })),
        onboardingComplete: true,
        business_name: initialBusinessName.trim(),
        category: initialBusinessCategory.trim() || null,
        location:
          initialBusinessLocation.trim() || profileCity.trim() || null,
        contact_public: true,
        store_front_enabled: eligibleInitialBusinessRole !== 'retailer',
        expectedUserId: user.id,
      });
      await refreshBusinessProfiles();
    }

    setSubmitting(false);

    if (!result.ok) {
      setSubmitSuccess(null);
      setSubmitError(
        result.errorMessage ?? 'Unable to save your onboarding selections.'
      );
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
          <a
            href="/"
            className="text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded"
          >
            Growvia
          </a>

          <div className="hidden sm:flex items-center gap-3 text-sm text-slate-600 truncate">
            <span className="font-medium text-slate-900 truncate max-w-[200px]">
              {resolvedDisplayName}
            </span>
            <span aria-hidden="true">·</span>
            <span className="truncate max-w-[240px]">{user?.email}</span>
          </div>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut || submitting}
              className="flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 disabled:opacity-60"
            >
              {signingOut ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <LogOut className="h-4 w-4" />
              )}
              <span>{signingOut ? 'Signing out...' : 'Sign out'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-10 space-y-6">
        {signOutError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" />
              <p>{signOutError}</p>
            </div>
          </div>
        )}

        {/* Stepper Bar */}
        <nav
          aria-label="Onboarding steps"
          className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-white p-3 sm:grid-cols-4"
        >
          {STEP_LABELS.map((item) => {
            const isCurrent = step === item.step;
            const isPast = step > item.step;
            return (
              <button
                key={item.step}
                type="button"
                disabled={submitting}
                onClick={() => goToStep(item.step)}
                className={`flex min-h-[44px] items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors ${
                  isCurrent
                    ? 'bg-emerald-700 text-white'
                    : isPast
                      ? 'bg-emerald-50 text-emerald-950 hover:bg-emerald-100/70'
                      : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                <span className="font-mono tabular-nums">
                  {isPast ? '✓' : `0${item.step}`}
                </span>
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6"
        >
          {/* STEP 1: WELCOME */}
          {step === 1 && (
            <div className="space-y-6">
              <div className="max-w-2xl space-y-2">
                <p className="text-sm font-medium text-emerald-700">
                  Step 01 · Welcome to Growvia
                </p>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl text-balance">
                  Welcome, {resolvedDisplayName}. Let’s tailor your workspace.
                </h1>
                <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
                  Growvia lets you combine wholesale trade, public storefronts,
                  retail procurement, manufacturing, shopping, and creator
                  collaborations inside one account.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 border-t border-slate-200 pt-6 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2">
                  <Layers className="h-5 w-5 text-emerald-700" />
                  <h2 className="text-sm font-semibold text-slate-900">
                    Multi-Role Switching
                  </h2>
                  <p className="text-xs leading-relaxed text-slate-600">
                    Select multiple roles now or update them later without
                    creating extra logins.
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2">
                  <Building2 className="h-5 w-5 text-emerald-700" />
                  <h2 className="text-sm font-semibold text-slate-900">
                    Multiple Businesses
                  </h2>
                  <p className="text-xs leading-relaxed text-slate-600">
                    Run multiple wholesale, retail, seller, or manufacturing
                    profiles under one owner account.
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2">
                  <ShieldCheck className="h-5 w-5 text-emerald-700" />
                  <h2 className="text-sm font-semibold text-slate-900">
                    Role vs. Verification
                  </h2>
                  <p className="text-xs leading-relaxed text-slate-600">
                    Roles control workspace access only. Business verification
                    tiers are reviewed separately in Verification Centre.
                  </p>
                </div>
              </div>

              <div className="flex justify-end border-t border-slate-200 pt-6">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-emerald-700 px-6 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
                >
                  <span>Choose activities &amp; roles</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: ACTIVITY & ROLE SELECTION (Existing Core Logic Preserved) */}
          {step === 2 && (
            <div className="space-y-8">
              <div className="max-w-2xl">
                <p className="text-sm font-medium text-emerald-700">
                  Step 02 · Role &amp; Activity Selection
                </p>
                <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl text-balance">
                  How do you plan to use Growvia?
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Choose every activity that fits how you buy, sell, supply, or
                  collaborate. Your selections configure your database account
                  roles.
                </p>
              </div>

              <section aria-labelledby="primary-activities-heading">
                <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
                  <h2
                    id="primary-activities-heading"
                    className="text-base font-semibold text-slate-900"
                  >
                    01. Primary activities
                  </h2>
                  <span className="text-xs text-slate-500">
                    Select one or more options
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {ONBOARDING_ACTIVITIES.map((activity) => {
                    const isSelected = selectedActivityIds.includes(
                      activity.id
                    );
                    const roleLabel = GROWVIA_ROLE_LABELS[activity.role];

                    return (
                      <button
                        key={activity.id}
                        type="button"
                        role="checkbox"
                        aria-checked={isSelected}
                        disabled={submitting}
                        onClick={() => toggleActivity(activity.id)}
                        className={`flex min-h-[88px] w-full items-start justify-between gap-4 rounded-xl border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${
                          isSelected
                            ? 'border-emerald-600 bg-emerald-50/50'
                            : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-slate-900">
                            {activity.title}
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-slate-600">
                            {activity.description}
                          </p>
                          <p className="mt-2 text-xs text-slate-500">
                            Role <span aria-hidden="true">·</span>{' '}
                            <span className="font-medium text-slate-700">
                              {roleLabel}
                            </span>
                          </p>
                        </div>

                        <span
                          aria-hidden="true"
                          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors ${
                            isSelected
                              ? 'border-emerald-700 bg-emerald-700 text-white'
                              : 'border-slate-300 bg-white text-transparent'
                          }`}
                        >
                          <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section
                aria-labelledby="additional-roles-heading"
                className="border-t border-slate-200 pt-6"
              >
                <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
                  <h2
                    id="additional-roles-heading"
                    className="text-base font-semibold text-slate-900"
                  >
                    02. Additional standalone role
                  </h2>
                  <span className="text-xs text-slate-500">
                    Optional independent selection
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-3">
                  {ADDITIONAL_ONBOARDING_ROLES.map((option) => {
                    const isSelected = selectedAdditionalRoles.includes(
                      option.role
                    );
                    const roleLabel = GROWVIA_ROLE_LABELS[option.role];

                    return (
                      <button
                        key={option.role}
                        type="button"
                        role="checkbox"
                        aria-checked={isSelected}
                        disabled={submitting}
                        onClick={() => toggleAdditionalRole(option.role)}
                        className={`flex min-h-[80px] w-full items-start justify-between gap-4 rounded-xl border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${
                          isSelected
                            ? 'border-emerald-600 bg-emerald-50/50'
                            : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-slate-900">
                            {roleLabel} <span aria-hidden="true">·</span>{' '}
                            <span className="font-medium text-slate-700">
                              {option.title}
                            </span>
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-slate-600">
                            {option.description}
                          </p>
                        </div>

                        <span
                          aria-hidden="true"
                          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors ${
                            isSelected
                              ? 'border-emerald-700 bg-emerald-700 text-white'
                              : 'border-slate-300 bg-white text-transparent'
                          }`}
                        >
                          <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {resolvedRoles.length > 0 && (
                <section
                  aria-labelledby="preferred-role-heading"
                  className="border-t border-slate-200 pt-6"
                >
                  <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
                    <h2
                      id="preferred-role-heading"
                      className="text-base font-semibold text-slate-900"
                    >
                      03. Starting active role
                    </h2>
                    <span className="text-xs text-slate-500">
                      {resolvedRoles.length > 1
                        ? 'Choose which selected role opens first'
                        : 'Defaults to your selected role'}
                    </span>
                  </div>

                  <div
                    role="radiogroup"
                    aria-labelledby="preferred-role-heading"
                    className="mt-4 flex flex-wrap gap-2.5"
                  >
                    {resolvedRoles.map((role, index) => {
                      const isPreferred = effectivePreferredRole === role;
                      return (
                        <button
                          key={role}
                          type="button"
                          role="radio"
                          aria-checked={isPreferred}
                          disabled={submitting}
                          onClick={() => {
                            setSubmitError(null);
                            setPreferredActiveRole(role);
                          }}
                          className={`flex min-h-[40px] items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 disabled:cursor-not-allowed disabled:opacity-60 ${
                            isPreferred
                              ? 'border-emerald-700 bg-emerald-700 text-white'
                              : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                          }`}
                        >
                          <span>{GROWVIA_ROLE_LABELS[role]}</span>
                          {index === 0 && !preferredActiveRole && (
                            <span
                              className={`text-xs ${
                                isPreferred
                                  ? 'text-emerald-100'
                                  : 'text-slate-500'
                              }`}
                            >
                              · Default
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-6">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  onClick={() => goToStep(3)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-emerald-700 px-6 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
                >
                  <span>Continue to profile setup</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: BASIC PROFILE & BUSINESS PROFILE SETUP */}
          {step === 3 && (
            <div className="space-y-6">
              <div className="max-w-2xl">
                <p className="text-sm font-medium text-emerald-700">
                  Step 03 · Basic Profile &amp; Business Setup
                </p>
                <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
                  Add basic details before entering your workspace
                </h1>
                <p className="mt-1.5 text-sm text-slate-600">
                  These details are optional during onboarding and can be updated
                  anytime from Account or Workspace.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 border-t border-slate-200 pt-6 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="onboard-headline"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Role headline (optional)
                  </label>
                  <input
                    id="onboard-headline"
                    type="text"
                    value={profileHeadline}
                    onChange={(e) => setProfileHeadline(e.target.value)}
                    placeholder="e.g., Procurement Manager / Store Owner"
                    className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  />
                </div>
                <div>
                  <label
                    htmlFor="onboard-city"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Primary city / region (optional)
                  </label>
                  <input
                    id="onboard-city"
                    type="text"
                    value={profileCity}
                    onChange={(e) => setProfileCity(e.target.value)}
                    placeholder="e.g., Pune, Maharashtra"
                    className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  />
                </div>
              </div>

              {eligibleInitialBusinessRole && (
                <div className="border-t border-slate-200 pt-6 space-y-4">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h2 className="text-sm font-semibold text-slate-900">
                        Optional first{' '}
                        {GROWVIA_ROLE_LABELS[eligibleInitialBusinessRole]}{' '}
                        business profile
                      </h2>
                      <p className="text-xs text-slate-600">
                        Leave the business name blank if you prefer to set up
                        businesses later inside Workspace.
                      </p>
                    </div>
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={createInitialBusiness}
                        onChange={(e) =>
                          setCreateInitialBusiness(e.target.checked)
                        }
                        className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                      />
                      <span>Create on completion</span>
                    </label>
                  </div>

                  {createInitialBusiness && (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                      <div>
                        <label
                          htmlFor="onboard-biz-name"
                          className="block text-xs font-medium text-slate-700 mb-1.5"
                        >
                          Business name
                        </label>
                        <input
                          id="onboard-biz-name"
                          type="text"
                          value={initialBusinessName}
                          onChange={(e) =>
                            setInitialBusinessName(e.target.value)
                          }
                          placeholder={`e.g., Kaveri ${GROWVIA_ROLE_LABELS[eligibleInitialBusinessRole]}`}
                          className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="onboard-biz-category"
                          className="block text-xs font-medium text-slate-700 mb-1.5"
                        >
                          Category
                        </label>
                        <input
                          id="onboard-biz-category"
                          type="text"
                          value={initialBusinessCategory}
                          onChange={(e) =>
                            setInitialBusinessCategory(e.target.value)
                          }
                          placeholder="e.g., Grocery & Spices"
                          className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="onboard-biz-location"
                          className="block text-xs font-medium text-slate-700 mb-1.5"
                        >
                          Business location
                        </label>
                        <input
                          id="onboard-biz-location"
                          type="text"
                          value={initialBusinessLocation}
                          onChange={(e) =>
                            setInitialBusinessLocation(e.target.value)
                          }
                          placeholder="e.g., Bengaluru, Karnataka"
                          className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-6">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Back to roles</span>
                </button>
                <button
                  type="button"
                  onClick={() => goToStep(4)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-emerald-700 px-6 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
                >
                  <span>Review &amp; finish</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 4: ONBOARDING COMPLETION */}
          {step === 4 && (
            <div className="space-y-6">
              <div className="max-w-2xl">
                <p className="text-sm font-medium text-emerald-700">
                  Step 04 · Onboarding Summary
                </p>
                <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
                  Ready to enter your Growvia workspace
                </h1>
                <p className="mt-1.5 text-sm text-slate-600">
                  Confirm your selected roles and starting profile details below.
                </p>
              </div>

              <dl className="grid grid-cols-1 gap-4 border-t border-slate-200 pt-6 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                    <User className="h-3.5 w-3.5" />
                    <span>Account display name</span>
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-slate-900">
                    {resolvedDisplayName}
                    {profileCity.trim() ? ` · ${profileCity.trim()}` : ''}
                  </dd>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <dt className="text-xs font-medium text-slate-500">
                    Starting active role
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-emerald-800">
                    {effectivePreferredRole
                      ? GROWVIA_ROLE_LABELS[effectivePreferredRole]
                      : 'None'}
                  </dd>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 sm:col-span-2">
                  <dt className="text-xs font-medium text-slate-500">
                    Assigned Growvia roles ({resolvedRoles.length})
                  </dt>
                  <dd className="mt-1 text-sm font-medium text-slate-900">
                    {resolvedRoles
                      .map((r) => GROWVIA_ROLE_LABELS[r])
                      .join(' · ')}
                  </dd>
                </div>
                {createInitialBusiness &&
                  eligibleInitialBusinessRole &&
                  initialBusinessName.trim().length >= 2 && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 sm:col-span-2">
                      <dt className="text-xs font-medium text-emerald-900">
                        Initial{' '}
                        {GROWVIA_ROLE_LABELS[eligibleInitialBusinessRole]}{' '}
                        business to create
                      </dt>
                      <dd className="mt-1 text-sm font-semibold text-emerald-950">
                        {initialBusinessName.trim()}
                        {initialBusinessCategory.trim()
                          ? ` · ${initialBusinessCategory.trim()}`
                          : ''}
                        {initialBusinessLocation.trim()
                          ? ` · ${initialBusinessLocation.trim()}`
                          : ''}
                      </dd>
                    </div>
                  )}
              </dl>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-6">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setStep(3)}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Back</span>
                </button>

                <button
                  type="submit"
                  disabled={submitting || Boolean(submitSuccess)}
                  className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-emerald-700 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Saving your setup...</span>
                    </>
                  ) : (
                    <>
                      <span>Complete setup</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {submitError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900"
            >
              <div className="flex items-start gap-3">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" />
                <p className="leading-relaxed">{submitError}</p>
              </div>
            </div>
          )}

          {submitSuccess && (
            <div
              role="status"
              className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950"
            >
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
                <p className="leading-relaxed">{submitSuccess}</p>
              </div>
            </div>
          )}
        </form>
      </main>
    </div>
  );
}
