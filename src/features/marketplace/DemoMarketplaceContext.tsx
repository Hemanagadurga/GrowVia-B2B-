import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { BusinessProfileModulesBundle } from '../../types/businessProfile';
import type {
  DemoConnectionRequest,
  DemoConnectionStatus,
  DemoProduct,
  DemoProductInput,
  DemoSupplier,
} from '../../types/demoMarketplace';
import type { BusinessProfile } from '../../types/growvia';
import { useAuth } from '../auth/AuthContext';
import { fetchBusinessProfileModules } from '../business-profile/businessProfileModulesService';
import { useBusinesses } from '../businesses/BusinessContext';
import { SEEDED_DEMO_PRODUCTS, SEEDED_DEMO_SUPPLIERS } from './demoMarketplaceSeed';
import {
  buildSupplierFromRegisteredBusiness,
  createDemoConnectionRequest,
  createSampleIncomingDemoRequestForWholesaler,
  deleteWholesalerDemoProduct,
  loadDemoConnectionRequests,
  loadUserDemoProducts,
  respondToDemoConnectionRequest,
  saveWholesalerDemoProduct,
} from './demoMarketplaceService';
import {
  fetchConnectionRequestsFromSupabase,
  createConnectionRequestInSupabase,
  respondToConnectionRequestInSupabase,
} from './supabaseConnectionService';

interface DemoMarketplaceContextValue {
  loading: boolean;
  errorMessage: string | null;
  suppliers: DemoSupplier[];
  discoverSuppliers: DemoSupplier[];
  allProducts: DemoProduct[];
  discoverProducts: DemoProduct[];
  connectionRequests: DemoConnectionRequest[];
  retailerRequests: DemoConnectionRequest[];
  wholesalerRequests: DemoConnectionRequest[];
  refreshMarketplace: () => Promise<void>;
  syncRegisteredWholesalerModules: (
    business: BusinessProfile,
    modules: BusinessProfileModulesBundle
  ) => void;
  getProductsForSupplier: (supplierId: string) => DemoProduct[];
  getSupplierById: (supplierId: string) => DemoSupplier | null;
  saveWholesalerProduct: (params: {
    supplier: BusinessProfile;
    productId?: string;
    input: DemoProductInput;
  }) => { ok: boolean; product: DemoProduct | null; errorMessage: string | null };
  deleteWholesalerProduct: (params: {
    supplier: BusinessProfile;
    productId: string;
  }) => { ok: boolean; errorMessage: string | null };
  sendConnectionRequest: (params: {
    supplier: DemoSupplier;
    product: DemoProduct | null;
    retailerBusiness: BusinessProfile | null;
    message: string;
  }) => Promise<{ ok: boolean; request: DemoConnectionRequest | null; errorMessage: string | null }> | { ok: boolean; request: DemoConnectionRequest | null; errorMessage: string | null };
  respondToConnectionRequest: (params: {
    requestId: string;
    nextStatus: Exclude<DemoConnectionStatus, 'pending'>;
    responseNote?: string;
    allowDemoSupplierSimulation?: boolean;
  }) => Promise<{ ok: boolean; request: DemoConnectionRequest | null; errorMessage: string | null }> | { ok: boolean; request: DemoConnectionRequest | null; errorMessage: string | null };
  simulateIncomingRequestForWholesaler: (params: {
    supplier: BusinessProfile;
    product: DemoProduct | null;
  }) => { ok: boolean; request: DemoConnectionRequest | null; errorMessage: string | null };
}

const DemoMarketplaceContext = createContext<DemoMarketplaceContextValue | null>(
  null
);

export function DemoMarketplaceProvider({ children }: { children: ReactNode }) {
  const { user, profile } = useAuth();
  const { businessProfiles } = useBusinesses();

  const userId = user?.id ?? null;
  const displayName =
    profile?.display_name?.trim() ||
    (typeof user?.user_metadata?.display_name === 'string'
      ? user.user_metadata.display_name.trim()
      : '') ||
    user?.email ||
    'Growvia Buyer';

  const [loading, setLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [userProducts, setUserProducts] = useState<DemoProduct[]>(() =>
    loadUserDemoProducts()
  );
  const [connectionRequests, setConnectionRequests] = useState<
    DemoConnectionRequest[]
  >(() => loadDemoConnectionRequests());
  const [modulesByBusinessId, setModulesByBusinessId] = useState<
    Record<string, BusinessProfileModulesBundle>
  >({});

  const wholesalerBusinesses = useMemo(
    () => businessProfiles.filter((item) => item.role === 'wholesaler'),
    [businessProfiles]
  );

  const loadMarketplace = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);

    try {
      setUserProducts(loadUserDemoProducts());
      const localConns = loadDemoConnectionRequests();
      const supabaseConns = await fetchConnectionRequestsFromSupabase();

      const mergedConns = [...supabaseConns];
      for (const lc of localConns) {
        if (!mergedConns.some((sc) => sc.id === lc.id)) {
          mergedConns.push(lc);
        }
      }
      setConnectionRequests(mergedConns);

      if (!userId || wholesalerBusinesses.length === 0) {
        setModulesByBusinessId({});
        setLoading(false);
        return;
      }

      const entries = await Promise.all(
        wholesalerBusinesses.map(async (biz) => {
          const res = await fetchBusinessProfileModules({
            businessId: biz.id,
            expectedUserId: biz.owner_id,
          });
          return [biz.id, res.bundle] as const;
        })
      );

      const nextMap: Record<string, BusinessProfileModulesBundle> = {};
      for (const [id, bundle] of entries) {
        if (bundle) {
          nextMap[id] = bundle;
        }
      }
      setModulesByBusinessId(nextMap);
    } catch {
      setErrorMessage('Unable to refresh demo marketplace records.');
    } finally {
      setLoading(false);
    }
  }, [userId, wholesalerBusinesses]);

  useEffect(() => {
    void loadMarketplace();
  }, [loadMarketplace]);

  const syncRegisteredWholesalerModules = useCallback(
    (business: BusinessProfile, modules: BusinessProfileModulesBundle) => {
      if (business.role !== 'wholesaler') return;
      setModulesByBusinessId((prev) => ({
        ...prev,
        [business.id]: modules,
      }));
    },
    []
  );

  const registeredSuppliers = useMemo<DemoSupplier[]>(() => {
    return wholesalerBusinesses
      .map((biz) => {
        const modules = modulesByBusinessId[biz.id];
        if (!modules) return null;
        return buildSupplierFromRegisteredBusiness({
          business: biz,
          modules,
        });
      })
      .filter((item): item is DemoSupplier => item !== null);
  }, [modulesByBusinessId, wholesalerBusinesses]);

  const suppliers = useMemo<DemoSupplier[]>(
    () => [...registeredSuppliers, ...SEEDED_DEMO_SUPPLIERS],
    [registeredSuppliers]
  );

  const discoverSuppliers = useMemo<DemoSupplier[]>(
    () => suppliers.filter((sup) => sup.is_public_published),
    [suppliers]
  );

  const discoverSupplierIds = useMemo(
    () => new Set(discoverSuppliers.map((sup) => sup.id)),
    [discoverSuppliers]
  );

  const allProducts = useMemo<DemoProduct[]>(
    () => [...userProducts, ...SEEDED_DEMO_PRODUCTS],
    [userProducts]
  );

  const discoverProducts = useMemo<DemoProduct[]>(
    () =>
      allProducts.filter(
        (prod) => prod.is_published && discoverSupplierIds.has(prod.supplier_id)
      ),
    [allProducts, discoverSupplierIds]
  );

  const supplierMap = useMemo(
    () => new Map(suppliers.map((sup) => [sup.id, sup] as const)),
    [suppliers]
  );

  const getSupplierById = useCallback(
    (supplierId: string) => supplierMap.get(supplierId) ?? null,
    [supplierMap]
  );

  const getProductsForSupplier = useCallback(
    (supplierId: string) =>
      allProducts.filter((prod) => prod.supplier_id === supplierId),
    [allProducts]
  );

  const retailerRequests = useMemo(() => {
    if (!userId) return [];
    return connectionRequests.filter((req) => req.retailer_user_id === userId);
  }, [connectionRequests, userId]);

  const wholesalerRequests = useMemo(() => {
    if (!userId) return [];
    const ownedWholesalerIds = new Set(wholesalerBusinesses.map((b) => b.id));
    return connectionRequests.filter(
      (req) =>
        req.supplier_owner_id === userId ||
        ownedWholesalerIds.has(req.supplier_id)
    );
  }, [connectionRequests, userId, wholesalerBusinesses]);

  const saveWholesalerProduct = useCallback(
    (params: {
      supplier: BusinessProfile;
      productId?: string;
      input: DemoProductInput;
    }) => {
      if (!userId) {
        return {
          ok: false,
          product: null,
          errorMessage: 'Sign in before managing wholesaler products.',
        };
      }
      const res = saveWholesalerDemoProduct({
        supplier: params.supplier,
        expectedUserId: userId,
        productId: params.productId,
        input: params.input,
      });
      if (res.ok) {
        setUserProducts(loadUserDemoProducts());
      }
      return res;
    },
    [userId]
  );

  const deleteWholesalerProduct = useCallback(
    (params: { supplier: BusinessProfile; productId: string }) => {
      if (!userId) {
        return {
          ok: false,
          errorMessage: 'Sign in before deleting wholesaler products.',
        };
      }
      const res = deleteWholesalerDemoProduct({
        supplier: params.supplier,
        expectedUserId: userId,
        productId: params.productId,
      });
      if (res.ok) {
        setUserProducts(loadUserDemoProducts());
      }
      return res;
    },
    [userId]
  );

  const sendConnectionRequest = useCallback(
    async (params: {
      supplier: DemoSupplier;
      product: DemoProduct | null;
      retailerBusiness: BusinessProfile | null;
      message: string;
    }) => {
      if (!userId) {
        return {
          ok: false,
          request: null,
          errorMessage: 'Sign in before sending a connection request.',
        };
      }

      const supRes = await createConnectionRequestInSupabase({
        retailerUserId: userId,
        retailerBusiness: params.retailerBusiness,
        retailerDisplayName: displayName,
        supplier: params.supplier,
        product: params.product,
        message: params.message,
      });
      if (supRes.ok && supRes.request) {
        setConnectionRequests((prev) => [supRes.request!, ...prev]);
        return supRes;
      }

      const res = createDemoConnectionRequest({
        retailerUserId: userId,
        retailerBusiness: params.retailerBusiness,
        retailerDisplayName: displayName,
        supplier: params.supplier,
        product: params.product,
        message: params.message,
      });
      if (res.ok) {
        setConnectionRequests(loadDemoConnectionRequests());
      }
      return res;
    },
    [displayName, userId]
  );

  const respondToConnectionRequest = useCallback(
    async (params: {
      requestId: string;
      nextStatus: Exclude<DemoConnectionStatus, 'pending'>;
      responseNote?: string;
      allowDemoSupplierSimulation?: boolean;
    }) => {
      if (!userId) {
        return {
          ok: false,
          request: null,
          errorMessage: 'Sign in before responding to connection requests.',
        };
      }

      const supRes = await respondToConnectionRequestInSupabase({
        requestId: params.requestId,
        nextStatus: params.nextStatus,
        responseNote: params.responseNote,
      });
      if (supRes.ok && supRes.request) {
        setConnectionRequests((prev) =>
          prev.map((req) => (req.id === supRes.request!.id ? supRes.request! : req))
        );
        return supRes;
      }

      const res = respondToDemoConnectionRequest({
        requestId: params.requestId,
        actorUserId: userId,
        nextStatus: params.nextStatus,
        responseNote: params.responseNote,
        allowDemoSupplierSimulation: params.allowDemoSupplierSimulation,
      });
      if (res.ok) {
        setConnectionRequests(loadDemoConnectionRequests());
      }
      return res;
    },
    [userId]
  );

  const simulateIncomingRequestForWholesaler = useCallback(
    (params: { supplier: BusinessProfile; product: DemoProduct | null }) => {
      if (!userId) {
        return {
          ok: false,
          request: null,
          errorMessage: 'Sign in before simulating a demo request.',
        };
      }
      const res = createSampleIncomingDemoRequestForWholesaler({
        supplier: params.supplier,
        expectedUserId: userId,
        product: params.product,
      });
      if (res.ok) {
        setConnectionRequests(loadDemoConnectionRequests());
      }
      return res;
    },
    [userId]
  );

  const value = useMemo<DemoMarketplaceContextValue>(
    () => ({
      loading,
      errorMessage,
      suppliers,
      discoverSuppliers,
      allProducts,
      discoverProducts,
      connectionRequests,
      retailerRequests,
      wholesalerRequests,
      refreshMarketplace: loadMarketplace,
      syncRegisteredWholesalerModules,
      getProductsForSupplier,
      getSupplierById,
      saveWholesalerProduct,
      deleteWholesalerProduct,
      sendConnectionRequest,
      respondToConnectionRequest,
      simulateIncomingRequestForWholesaler,
    }),
    [
      allProducts,
      connectionRequests,
      deleteWholesalerProduct,
      discoverProducts,
      discoverSuppliers,
      errorMessage,
      getProductsForSupplier,
      getSupplierById,
      loadMarketplace,
      loading,
      respondToConnectionRequest,
      retailerRequests,
      saveWholesalerProduct,
      sendConnectionRequest,
      simulateIncomingRequestForWholesaler,
      suppliers,
      syncRegisteredWholesalerModules,
      wholesalerRequests,
    ]
  );

  return (
    <DemoMarketplaceContext.Provider value={value}>
      {children}
    </DemoMarketplaceContext.Provider>
  );
}

export function useDemoMarketplace(): DemoMarketplaceContextValue {
  const ctx = useContext(DemoMarketplaceContext);
  if (!ctx) {
    throw new Error(
      'useDemoMarketplace must be used within a DemoMarketplaceProvider.'
    );
  }
  return ctx;
}
