import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { BusinessProfile, GrowviaRole } from '../../types/growvia';
import { useAuth } from '../auth/AuthContext';
import {
  type BusinessMutationResult,
  createBusinessProfile as createBusinessProfileRequest,
  fetchMyBusinessProfiles,
  isBusinessProfileEligibleRole,
  updateBusinessProfile as updateBusinessProfileRequest,
} from './businessService';

const ACTIVE_BUSINESS_STORAGE_PREFIX = 'growvia:active-business:';

export interface CreateBusinessFieldsInput {
  business_name: string;
  logo?: string | null;
  cover_image?: string | null;
  introduction?: string | null;
  category?: string | null;
  location?: string | null;
  contact_public?: boolean;
  store_front_enabled?: boolean;
}

export interface SelectBusinessResult {
  ok: boolean;
  errorMessage: string | null;
}

interface BusinessContextValue {
  businessProfiles: BusinessProfile[];
  roleBusinessProfiles: BusinessProfile[];
  activeBusinessId: string | null;
  activeBusiness: BusinessProfile | null;
  businessProfilesLoading: boolean;
  businessProfilesError: string | null;
  creatingBusiness: boolean;
  updatingBusiness: boolean;
  refreshBusinessProfiles: () => Promise<void>;
  selectActiveBusiness: (businessId: string) => SelectBusinessResult;
  createBusinessProfile: (
    fields: CreateBusinessFieldsInput
  ) => Promise<BusinessMutationResult>;
  updateBusinessProfile: (params: {
    businessId: string;
    fields: CreateBusinessFieldsInput;
  }) => Promise<BusinessMutationResult>;
}

const BusinessContext = createContext<BusinessContextValue | null>(null);

export function getActiveBusinessStorageKey(
  userId: string,
  role: GrowviaRole
): string {
  return `${ACTIVE_BUSINESS_STORAGE_PREFIX}${userId}:${role}`;
}

export function readStoredActiveBusinessId(
  userId: string,
  role: GrowviaRole
): string | null {
  if (typeof window === 'undefined' || !window.localStorage) {
    return null;
  }

  try {
    const raw = window.localStorage.getItem(
      getActiveBusinessStorageKey(userId, role)
    );
    if (typeof raw !== 'string') {
      return null;
    }
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith('{') || trimmed.startsWith('[')) {
      return null;
    }
    return trimmed;
  } catch {
    return null;
  }
}

export function writeStoredActiveBusinessId(
  userId: string,
  role: GrowviaRole,
  businessId: string | null
): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }

  const key = getActiveBusinessStorageKey(userId, role);
  try {
    if (businessId) {
      window.localStorage.setItem(key, businessId);
    } else {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage quota or private-browsing storage errors.
  }
}

/**
 * Pure selection resolver ensuring activeBusinessId always belongs to the
 * current activeRole (and eligible business role) or falls back to null.
 */
export function resolveActiveBusinessIdForRole(params: {
  profiles: readonly BusinessProfile[];
  activeRole: unknown;
  storedBusinessId?: string | null;
  currentSelectedId?: string | null;
}): string | null {
  if (!isBusinessProfileEligibleRole(params.activeRole)) {
    return null;
  }

  const matching = params.profiles.filter(
    (item) => item.role === params.activeRole
  );
  if (matching.length === 0) {
    return null;
  }

  if (
    params.currentSelectedId &&
    matching.some((item) => item.id === params.currentSelectedId)
  ) {
    return params.currentSelectedId;
  }

  if (
    params.storedBusinessId &&
    matching.some((item) => item.id === params.storedBusinessId)
  ) {
    return params.storedBusinessId;
  }

  return matching[0].id;
}

export function BusinessProvider({ children }: { children: ReactNode }) {
  const { user, profile, assignedRoles } = useAuth();
  const userId = user?.id ?? null;
  const activeRole = profile?.active_role ?? null;
  const onboardingComplete = profile?.onboarding_complete === true;

  const [businessProfiles, setBusinessProfiles] = useState<BusinessProfile[]>([]);
  const [activeBusinessId, setActiveBusinessId] = useState<string | null>(null);
  const [businessProfilesLoading, setBusinessProfilesLoading] =
    useState<boolean>(false);
  const [businessProfilesError, setBusinessProfilesError] = useState<
    string | null
  >(null);
  const [creatingBusiness, setCreatingBusiness] = useState<boolean>(false);
  const [updatingBusiness, setUpdatingBusiness] = useState<boolean>(false);

  const activeUserIdRef = useRef<string | null>(null);
  const activeFetchRequestIdRef = useRef(0);
  const activeBusinessIdRef = useRef<string | null>(null);

  useEffect(() => {
    activeBusinessIdRef.current = activeBusinessId;
  }, [activeBusinessId]);

  const clearBusinessState = useCallback(() => {
    activeFetchRequestIdRef.current += 1;
    activeBusinessIdRef.current = null;
    setBusinessProfiles([]);
    setActiveBusinessId(null);
    setBusinessProfilesLoading(false);
    setBusinessProfilesError(null);
    setCreatingBusiness(false);
    setUpdatingBusiness(false);
  }, []);

  const loadBusinessesForUser = useCallback(async (targetUserId: string) => {
    const requestId = ++activeFetchRequestIdRef.current;
    setBusinessProfilesLoading(true);
    setBusinessProfilesError(null);

    const result = await fetchMyBusinessProfiles(targetUserId);
    if (
      requestId !== activeFetchRequestIdRef.current ||
      activeUserIdRef.current !== targetUserId
    ) {
      return;
    }

    setBusinessProfiles(result.profiles);
    setBusinessProfilesError(result.errorMessage);
    setBusinessProfilesLoading(false);
  }, []);

  // Reset on logout/user switch and load when an onboarded user is active.
  useEffect(() => {
    const previousUserId = activeUserIdRef.current;
    activeUserIdRef.current = userId;

    if (!userId) {
      clearBusinessState();
      return;
    }

    if (previousUserId !== userId) {
      clearBusinessState();
      activeUserIdRef.current = userId;
    }

    if (!onboardingComplete) {
      setBusinessProfiles([]);
      setActiveBusinessId(null);
      setBusinessProfilesError(null);
      setBusinessProfilesLoading(false);
      return;
    }

    void loadBusinessesForUser(userId);
  }, [clearBusinessState, loadBusinessesForUser, onboardingComplete, userId]);

  // Re-scope activeBusinessId whenever fetched profiles or active_role changes.
  useEffect(() => {
    if (!userId || !onboardingComplete || !isBusinessProfileEligibleRole(activeRole)) {
      if (activeBusinessIdRef.current !== null) {
        activeBusinessIdRef.current = null;
        setActiveBusinessId(null);
      }
      return;
    }

    const storedId = readStoredActiveBusinessId(userId, activeRole);
    const resolvedId = resolveActiveBusinessIdForRole({
      profiles: businessProfiles,
      activeRole,
      storedBusinessId: storedId,
      currentSelectedId: activeBusinessIdRef.current,
    });

    if (resolvedId !== activeBusinessIdRef.current) {
      activeBusinessIdRef.current = resolvedId;
      setActiveBusinessId(resolvedId);
    }

    if (!businessProfilesLoading && !businessProfilesError) {
      writeStoredActiveBusinessId(userId, activeRole, resolvedId);
    }
  }, [
    activeRole,
    businessProfiles,
    businessProfilesError,
    businessProfilesLoading,
    onboardingComplete,
    userId,
  ]);

  const roleBusinessProfiles = useMemo(() => {
    if (!isBusinessProfileEligibleRole(activeRole)) {
      return [];
    }
    return businessProfiles.filter((item) => item.role === activeRole);
  }, [activeRole, businessProfiles]);

  const activeBusiness = useMemo(() => {
    if (!activeBusinessId || !isBusinessProfileEligibleRole(activeRole)) {
      return null;
    }
    return (
      businessProfiles.find(
        (item) => item.id === activeBusinessId && item.role === activeRole
      ) ?? null
    );
  }, [activeBusinessId, activeRole, businessProfiles]);

  const refreshBusinessProfiles = useCallback(async () => {
    if (!userId || !onboardingComplete) {
      return;
    }
    await loadBusinessesForUser(userId);
  }, [loadBusinessesForUser, onboardingComplete, userId]);

  const selectActiveBusiness = useCallback(
    (businessId: string): SelectBusinessResult => {
      if (!userId || !onboardingComplete) {
        return {
          ok: false,
          errorMessage: 'Sign in and complete onboarding before selecting a business.',
        };
      }

      if (!isBusinessProfileEligibleRole(activeRole)) {
        return {
          ok: false,
          errorMessage: 'The current active role does not support business profiles.',
        };
      }

      const matching = businessProfiles.find(
        (item) =>
          item.id === businessId &&
          item.owner_id === userId &&
          item.role === activeRole
      );

      if (!matching) {
        return {
          ok: false,
          errorMessage:
            'Selected business profile does not belong to your current active role.',
        };
      }

      activeBusinessIdRef.current = matching.id;
      setActiveBusinessId(matching.id);
      writeStoredActiveBusinessId(userId, activeRole, matching.id);

      return { ok: true, errorMessage: null };
    },
    [activeRole, businessProfiles, onboardingComplete, userId]
  );

  const createBusinessProfile = useCallback(
    async (
      fields: CreateBusinessFieldsInput
    ): Promise<BusinessMutationResult> => {
      if (!userId) {
        return {
          ok: false,
          profile: null,
          errorMessage: 'You must be signed in to create a business profile.',
        };
      }

      setCreatingBusiness(true);
      try {
        const result = await createBusinessProfileRequest({
          ...fields,
          role: activeRole,
          assignedRoles,
          onboardingComplete,
          expectedUserId: userId,
        });

        if (activeUserIdRef.current !== userId) {
          return {
            ok: false,
            profile: null,
            errorMessage: 'Your session changed before the business was saved.',
          };
        }

        if (!result.ok || !result.profile) {
          return result;
        }

        const created = result.profile;
        setBusinessProfiles((prev) => {
          if (prev.some((item) => item.id === created.id)) {
            return prev.map((item) => (item.id === created.id ? created : item));
          }
          return [...prev, created];
        });

        if (created.role === activeRole && isBusinessProfileEligibleRole(created.role)) {
          activeBusinessIdRef.current = created.id;
          setActiveBusinessId(created.id);
          writeStoredActiveBusinessId(userId, created.role, created.id);
        }

        return result;
      } finally {
        if (activeUserIdRef.current === userId) {
          setCreatingBusiness(false);
        }
      }
    },
    [activeRole, assignedRoles, onboardingComplete, userId]
  );

  const updateBusinessProfile = useCallback(
    async (params: {
      businessId: string;
      fields: CreateBusinessFieldsInput;
    }): Promise<BusinessMutationResult> => {
      if (!userId) {
        return {
          ok: false,
          profile: null,
          errorMessage: 'You must be signed in to update a business profile.',
        };
      }

      const owned = businessProfiles.some(
        (item) => item.id === params.businessId && item.owner_id === userId
      );
      if (!owned) {
        return {
          ok: false,
          profile: null,
          errorMessage: 'Selected business profile was not found on your account.',
        };
      }

      setUpdatingBusiness(true);
      try {
        const result = await updateBusinessProfileRequest({
          businessId: params.businessId,
          fields: params.fields,
          expectedUserId: userId,
        });

        if (activeUserIdRef.current !== userId) {
          return {
            ok: false,
            profile: null,
            errorMessage: 'Your session changed before the update finished.',
          };
        }

        if (!result.ok || !result.profile) {
          return result;
        }

        const updated = result.profile;
        setBusinessProfiles((prev) =>
          prev.map((item) => (item.id === updated.id ? updated : item))
        );

        return result;
      } finally {
        if (activeUserIdRef.current === userId) {
          setUpdatingBusiness(false);
        }
      }
    },
    [businessProfiles, userId]
  );

  const value = useMemo<BusinessContextValue>(
    () => ({
      businessProfiles,
      roleBusinessProfiles,
      activeBusinessId,
      activeBusiness,
      businessProfilesLoading,
      businessProfilesError,
      creatingBusiness,
      updatingBusiness,
      refreshBusinessProfiles,
      selectActiveBusiness,
      createBusinessProfile,
      updateBusinessProfile,
    }),
    [
      activeBusiness,
      activeBusinessId,
      businessProfiles,
      businessProfilesError,
      businessProfilesLoading,
      createBusinessProfile,
      creatingBusiness,
      refreshBusinessProfiles,
      roleBusinessProfiles,
      selectActiveBusiness,
      updateBusinessProfile,
      updatingBusiness,
    ]
  );

  return (
    <BusinessContext.Provider value={value}>{children}</BusinessContext.Provider>
  );
}

export function useBusinesses(): BusinessContextValue {
  const ctx = useContext(BusinessContext);
  if (!ctx) {
    throw new Error('useBusinesses must be used within a BusinessProvider.');
  }
  return ctx;
}
