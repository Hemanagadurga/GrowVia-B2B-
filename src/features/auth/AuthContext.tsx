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
import type { Session, User } from '@supabase/supabase-js';
import type { SupabaseEnvValidationResult } from '../../lib/supabase';
import type { UserProfile } from '../../types/auth';
import type { GrowviaRole, UserRoleAssignment } from '../../types/growvia';
import {
  type OnboardingAssignmentInput,
  type OnboardingSubmissionResult,
  submitOnboardingRoles,
} from '../onboarding/onboardingService';
import {
  fetchAssignedRoles,
  type RoleSwitchResult,
  switchActiveRole as switchActiveRoleRequest,
} from '../roles/roleService';
import {
  fetchUserProfile,
  getAuthEnvironmentStatus,
  getInitialAuthSession,
  initializeAuthEnvironment,
  signOutAccount,
  subscribeToAuthState,
} from './authService';

interface AuthContextValue {
  envStatus: SupabaseEnvValidationResult;
  initializing: boolean;
  session: Session | null;
  user: User | null;
  profile: UserProfile | null;
  profileLoading: boolean;
  profileNotFound: boolean;
  profileError: string | null;
  assignedRoles: UserRoleAssignment[];
  assignedRolesLoading: boolean;
  assignedRolesError: string | null;
  authConnectionError: string | null;
  signingOut: boolean;
  switchingRole: boolean;
  roleSwitchError: string | null;
  refreshProfile: () => Promise<void>;
  refreshAssignedRoles: () => Promise<void>;
  completeOnboarding: (
    input: OnboardingAssignmentInput,
    options?: { onSubmitted?: (result: OnboardingSubmissionResult) => void }
  ) => Promise<OnboardingSubmissionResult>;
  switchActiveRole: (targetRole: GrowviaRole) => Promise<RoleSwitchResult>;
  signOut: () => Promise<{ ok: boolean; errorMessage?: string }>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [envStatus, setEnvStatus] = useState<SupabaseEnvValidationResult>(() =>
    getAuthEnvironmentStatus()
  );
  const [initializing, setInitializing] = useState<boolean>(true);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState<boolean>(false);
  const [profileNotFound, setProfileNotFound] = useState<boolean>(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [assignedRoles, setAssignedRoles] = useState<UserRoleAssignment[]>([]);
  const [assignedRolesLoading, setAssignedRolesLoading] = useState<boolean>(false);
  const [assignedRolesError, setAssignedRolesError] = useState<string | null>(null);
  const [authConnectionError, setAuthConnectionError] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState<boolean>(false);
  const [switchingRole, setSwitchingRole] = useState<boolean>(false);
  const [roleSwitchError, setRoleSwitchError] = useState<string | null>(null);

  const activeRequestIdRef = useRef(0);
  const activeRolesRequestIdRef = useRef(0);
  const activeSwitchRequestIdRef = useRef(0);
  const switchingRoleLockRef = useRef(false);
  const activeUserIdRef = useRef<string | null>(null);

  const loadProfileForUser = useCallback(
    async (userId: string, retryIfMissing: boolean) => {
      const requestId = ++activeRequestIdRef.current;
      setProfileLoading(true);
      setProfileError(null);
      setProfileNotFound(false);

      const result = await fetchUserProfile(userId, { retryIfMissing });
      if (
        requestId !== activeRequestIdRef.current ||
        activeUserIdRef.current !== userId
      ) {
        return;
      }

      setProfile(result.profile);
      setProfileError(result.errorMessage);
      setProfileNotFound(result.notFound);
      setProfileLoading(false);
    },
    []
  );

  const loadAssignedRolesForUser = useCallback(async (userId: string) => {
    const requestId = ++activeRolesRequestIdRef.current;
    setAssignedRolesLoading(true);
    setAssignedRolesError(null);

    const result = await fetchAssignedRoles(userId);
    if (
      requestId !== activeRolesRequestIdRef.current ||
      activeUserIdRef.current !== userId
    ) {
      return;
    }

    setAssignedRoles(result.roles);
    setAssignedRolesError(result.errorMessage);
    setAssignedRolesLoading(false);
  }, []);

  const clearSessionState = useCallback(() => {
    activeUserIdRef.current = null;
    activeRequestIdRef.current += 1;
    activeRolesRequestIdRef.current += 1;
    activeSwitchRequestIdRef.current += 1;
    switchingRoleLockRef.current = false;
    setSession(null);
    setProfile(null);
    setProfileLoading(false);
    setProfileError(null);
    setProfileNotFound(false);
    setAssignedRoles([]);
    setAssignedRolesLoading(false);
    setAssignedRolesError(null);
    setSwitchingRole(false);
    setRoleSwitchError(null);
  }, []);

  useEffect(() => {
    let mounted = true;
    let unsubscribe: (() => void) | null = null;

    async function bootstrapAuth() {
      const resolvedEnv = await initializeAuthEnvironment();
      if (!mounted) return;

      setEnvStatus(resolvedEnv);
      if (!resolvedEnv.isValid) {
        setInitializing(false);
        return;
      }

      const res = await getInitialAuthSession();
      if (!mounted) return;

      if (!res.ok) {
        setAuthConnectionError(res.errorMessage ?? 'Unable to restore session.');
        setInitializing(false);
      } else {
        const restoredSession = res.data ?? null;
        setAuthConnectionError(null);
        setSession(restoredSession);
        setInitializing(false);

        if (restoredSession?.user) {
          activeUserIdRef.current = restoredSession.user.id;
          void loadProfileForUser(restoredSession.user.id, false);
          void loadAssignedRolesForUser(restoredSession.user.id);
        } else {
          clearSessionState();
        }
      }

      unsubscribe = subscribeToAuthState((event, nextSession) => {
        if (!mounted) return;

        if (!nextSession?.user) {
          clearSessionState();
          setInitializing(false);
          return;
        }

        const nextUserId = nextSession.user.id;
        const userChanged = activeUserIdRef.current !== nextUserId;
        activeUserIdRef.current = nextUserId;

        if (userChanged) {
          activeSwitchRequestIdRef.current += 1;
          switchingRoleLockRef.current = false;
          setProfile(null);
          setAssignedRoles([]);
          setSwitchingRole(false);
          setRoleSwitchError(null);
        }

        setAuthConnectionError(null);
        setSession(nextSession);
        setInitializing(false);

        const shouldRetry = event === 'SIGNED_IN' || event === 'USER_UPDATED';
        void loadProfileForUser(nextUserId, shouldRetry);
        void loadAssignedRolesForUser(nextUserId);
      });
    }

    void bootstrapAuth();

    return () => {
      mounted = false;
      unsubscribe?.();
    };
  }, [clearSessionState, loadAssignedRolesForUser, loadProfileForUser]);

  const refreshAssignedRoles = useCallback(async () => {
    if (!session?.user) return;
    await loadAssignedRolesForUser(session.user.id);
  }, [loadAssignedRolesForUser, session]);

  const refreshProfile = useCallback(async () => {
    if (!session?.user) return;
    await Promise.all([
      loadProfileForUser(session.user.id, false),
      loadAssignedRolesForUser(session.user.id),
    ]);
  }, [loadAssignedRolesForUser, loadProfileForUser, session]);

  const completeOnboarding = useCallback(
    async (
      input: OnboardingAssignmentInput,
      options?: { onSubmitted?: (result: OnboardingSubmissionResult) => void }
    ): Promise<OnboardingSubmissionResult> => {
      const currentUserId = session?.user?.id;
      if (!currentUserId) {
        return {
          ok: false,
          assignedRoles: [],
          preferredActiveRole: null,
          errorMessage: 'You must be signed in to complete initial onboarding.',
        };
      }

      const result = await submitOnboardingRoles(input);
      if (!result.ok) {
        return result;
      }

      options?.onSubmitted?.(result);

      await Promise.all([
        loadProfileForUser(currentUserId, false),
        loadAssignedRolesForUser(currentUserId),
      ]);

      return result;
    },
    [loadAssignedRolesForUser, loadProfileForUser, session]
  );

  const switchActiveRole = useCallback(
    async (targetRole: GrowviaRole): Promise<RoleSwitchResult> => {
      if (switchingRoleLockRef.current) {
        return {
          ok: false,
          activeRole: null,
          isNoOp: false,
          errorMessage: 'A role switch is already in progress.',
        };
      }

      const currentUserId = session?.user?.id;
      if (!currentUserId || activeUserIdRef.current !== currentUserId) {
        const message = 'You must be signed in to switch your active role.';
        setRoleSwitchError(message);
        return {
          ok: false,
          activeRole: null,
          isNoOp: false,
          errorMessage: message,
        };
      }

      switchingRoleLockRef.current = true;
      const switchRequestId = ++activeSwitchRequestIdRef.current;
      setSwitchingRole(true);
      setRoleSwitchError(null);

      try {
        const result = await switchActiveRoleRequest({
          targetRole,
          assignedRoles,
          currentActiveRole: profile?.active_role ?? null,
          onboardingComplete: profile?.onboarding_complete ?? null,
          expectedUserId: currentUserId,
        });

        if (
          switchRequestId !== activeSwitchRequestIdRef.current ||
          activeUserIdRef.current !== currentUserId
        ) {
          return {
            ok: false,
            activeRole: null,
            isNoOp: false,
            errorMessage: 'Your session changed before the role switch completed.',
          };
        }

        if (!result.ok) {
          setRoleSwitchError(
            result.errorMessage ?? 'Unable to switch your active role.'
          );
          return result;
        }

        if (!result.isNoOp) {
          await Promise.all([
            loadProfileForUser(currentUserId, false),
            loadAssignedRolesForUser(currentUserId),
          ]);
        }

        return result;
      } catch (err) {
        const fallback =
          err instanceof Error && err.message
            ? err.message
            : 'Unable to switch your active role right now.';
        if (
          switchRequestId === activeSwitchRequestIdRef.current &&
          activeUserIdRef.current === currentUserId
        ) {
          setRoleSwitchError(fallback);
        }
        return {
          ok: false,
          activeRole: null,
          isNoOp: false,
          errorMessage: fallback,
        };
      } finally {
        switchingRoleLockRef.current = false;
        if (switchRequestId === activeSwitchRequestIdRef.current) {
          setSwitchingRole(false);
        }
      }
    },
    [
      assignedRoles,
      loadAssignedRolesForUser,
      loadProfileForUser,
      profile?.active_role,
      profile?.onboarding_complete,
      session,
    ]
  );

  const signOut = useCallback(async () => {
    setSigningOut(true);
    const result = await signOutAccount();
    setSigningOut(false);
    if (result.ok) {
      clearSessionState();
    }
    return result;
  }, [clearSessionState]);

  const value = useMemo<AuthContextValue>(
    () => ({
      envStatus,
      initializing,
      session,
      user: session?.user ?? null,
      profile,
      profileLoading,
      profileNotFound,
      profileError,
      assignedRoles,
      assignedRolesLoading,
      assignedRolesError,
      authConnectionError,
      signingOut,
      switchingRole,
      roleSwitchError,
      refreshProfile,
      refreshAssignedRoles,
      completeOnboarding,
      switchActiveRole,
      signOut,
    }),
    [
      assignedRoles,
      assignedRolesError,
      assignedRolesLoading,
      authConnectionError,
      completeOnboarding,
      envStatus,
      initializing,
      profile,
      profileError,
      profileLoading,
      profileNotFound,
      refreshAssignedRoles,
      refreshProfile,
      roleSwitchError,
      session,
      signOut,
      signingOut,
      switchActiveRole,
      switchingRole,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }
  return ctx;
}
