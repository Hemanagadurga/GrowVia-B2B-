import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { useAuth } from '../auth/AuthContext';
import {
  EMPTY_ROLE_WEBSITE_ACTIVATIONS,
  fetchRoleWebsiteActivations,
  isWebsiteEligibleRole,
  type RoleWebsiteActivationMap,
  updateRoleWebsiteActivation,
  type WebsiteEligibleRole,
} from './roleWebsiteService';

interface RoleWebsiteContextValue {
  activations: RoleWebsiteActivationMap;
  loadingActivations: boolean;
  updatingRole: WebsiteEligibleRole | null;
  persistenceMode: 'supabase' | 'local_fallback';
  isRoleActivated: (role: string | null | undefined) => boolean;
  setRoleActivated: (
    role: WebsiteEligibleRole,
    isActivated: boolean
  ) => Promise<{ ok: boolean; errorMessage: string | null }>;
  refreshActivations: () => Promise<void>;
}

const RoleWebsiteContext = createContext<RoleWebsiteContextValue | null>(null);

export function RoleWebsiteProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const [activations, setActivations] = useState<RoleWebsiteActivationMap>({
    ...EMPTY_ROLE_WEBSITE_ACTIVATIONS,
  });
  const [loadingActivations, setLoadingActivations] = useState<boolean>(false);
  const [updatingRole, setUpdatingRole] = useState<WebsiteEligibleRole | null>(
    null
  );
  const [persistenceMode, setPersistenceMode] = useState<
    'supabase' | 'local_fallback'
  >('supabase');

  const refreshActivations = useCallback(async () => {
    if (!userId) {
      setActivations({ ...EMPTY_ROLE_WEBSITE_ACTIVATIONS });
      setLoadingActivations(false);
      return;
    }

    setLoadingActivations(true);
    const res = await fetchRoleWebsiteActivations(userId);
    setActivations(res.activations);
    setPersistenceMode(res.persistenceMode);
    setLoadingActivations(false);
  }, [userId]);

  useEffect(() => {
    void refreshActivations();
  }, [refreshActivations]);

  const isRoleActivated = useCallback(
    (role: string | null | undefined): boolean => {
      if (!isWebsiteEligibleRole(role)) return false;
      return activations[role] === true;
    },
    [activations]
  );

  const setRoleActivated = useCallback(
    async (role: WebsiteEligibleRole, isActivated: boolean) => {
      if (!userId) {
        return {
          ok: false,
          errorMessage: 'Sign in to manage website activation.',
        };
      }

      setUpdatingRole(role);
      const res = await updateRoleWebsiteActivation({
        userId,
        role,
        isActivated,
      });
      setActivations(res.activations);
      setPersistenceMode(res.persistenceMode);
      setUpdatingRole(null);

      return { ok: res.ok, errorMessage: res.errorMessage };
    },
    [userId]
  );

  return (
    <RoleWebsiteContext.Provider
      value={{
        activations,
        loadingActivations,
        updatingRole,
        persistenceMode,
        isRoleActivated,
        setRoleActivated,
        refreshActivations,
      }}
    >
      {children}
    </RoleWebsiteContext.Provider>
  );
}

export function useRoleWebsites(): RoleWebsiteContextValue {
  const ctx = useContext(RoleWebsiteContext);
  if (!ctx) {
    throw new Error('useRoleWebsites must be used within RoleWebsiteProvider');
  }
  return ctx;
}
