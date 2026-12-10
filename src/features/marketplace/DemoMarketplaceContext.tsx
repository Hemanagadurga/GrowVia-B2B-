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
import { parseGrowviaRole, type BusinessProfile } from '../../types/growvia';
import { useAuth } from '../auth/AuthContext';
import {
  createDefaultContactPreferences,
  createDefaultOperatingConfig,
  createDefaultVerificationRecord,
  fetchBusinessProfileModules,
} from '../business-profile/businessProfileModulesService';
import { useBusinesses } from '../businesses/BusinessContext';
import { SEEDED_DEMO_PRODUCTS, SEEDED_DEMO_SUPPLIERS } from './demoMarketplaceSeed';
import {
  buildSupplierFromRegisteredBusiness,
  createDemoConnectionRequest,
  createSampleIncomingDemoRequestForWholesaler,
  loadDemoConnectionRequests,
  respondToDemoConnectionRequest,
} from './demoMarketplaceService';
import {
  createConnectionRequestInSupabase,
  fetchConnectionRequestsFromSupabase,
  respondToConnectionRequestInSupabase,
} from './supabaseConnectionService';
import {
  buildFallbackSupplierFromProductMeta,
  deleteProductFromSupabase,
  fetchDiscoverProductsFromSupabase,
  fetchMyProductsFromSupabase,
  isProductVisibleToViewer,
  saveProductToSupabase,
  toDemoProduct,
  type MarketplaceProduct,
  type ProductSupplierMetadata,
} from './supabaseProductService';

interface DemoMarketplaceContextValue {
  loading: boolean;
  errorMessage: string | null;
  suppliers: DemoSupplier[];
  discoverSuppliers: DemoSupplier[];
  allProducts: DemoProduct[];
  discoverProducts: DemoProduct[];
  allDatabaseProducts: MarketplaceProduct[];
  myDatabaseProducts: MarketplaceProduct[];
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
  }) => Promise<{ ok: boolean; product: DemoProduct | null; errorMessage: string | null }>;
  deleteWholesalerProduct: (params: {
    supplier: BusinessProfile;
    productId: string;
  }) => Promise<{ ok: boolean; errorMessage: string | null }>;
  sendConnectionRequest: (params: {
    supplier: DemoSupplier;
    product: DemoProduct | null;
    retailerBusiness: BusinessProfile | null;
    message: string;
  }) => Promise<{
    ok: boolean;
    request: DemoConnectionRequest | null;
    errorMessage: string | null;
  }>;
  respondToConnectionRequest: (params: {
    requestId: string;
    nextStatus: Exclude<DemoConnectionStatus, 'pending'>;
    responseNote?: string;
    allowDemoSupplierSimulation?: boolean;
  }) => Promise<{
    ok: boolean;
    request: DemoConnectionRequest | null;
    errorMessage: string | null;
  }>;
  simulateIncomingRequestForWholesaler: (params: {
    supplier: BusinessProfile;
    product: DemoProduct | null;
  }) => { ok: boolean; request: DemoConnectionRequest | null; errorMessage: string | null };
}

const DemoMarketplaceContext = createContext<DemoMarketplaceContextValue | null>(
  null
);

function createFallbackModulesForBusiness(
  business: BusinessProfile
): BusinessProfileModulesBundle {
  return {
    contactPreferences: {
      ...createDefaultContactPreferences(business.id, business.owner_id),
      is_public_published: business.store_front_enabled,
    },
    verification: createDefaultVerificationRecord(business.id, business.owner_id),
    locations: [],
    operating: createDefaultOperatingConfig(business.id, business.owner_id),
    deliveryMethods: [],
    persistenceMode: 'supabase',
    schemaWarning: null,
  };
}

export function DemoMarketplaceProvider({ children }: { children: ReactNode }) {
  const { user, profile, initializing, envStatus } = useAuth();
  const { businessProfiles } = useBusinesses();

  const userId = user?.id ?? null;
  const activeRole = parseGrowviaRole(profile?.active_role);
  const displayName =
    profile?.display_name?.trim() ||
    (typeof user?.user_metadata?.display_name === 'string'
      ? user.user_metadata.display_name.trim()
      : '') ||
    user?.email ||
    'Growvia Buyer';

  const [loading, setLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [dbProducts, setDbProducts] = useState<MarketplaceProduct[]>([]);
  const [supplierMetaByBusinessId, setSupplierMetaByBusinessId] = useState<
    Record<string, ProductSupplierMetadata>
  >({});
  const [connectionRequests, setConnectionRequests] = useState<
    DemoConnectionRequest[]
  >([]);
  const [modulesByBusinessId, setModulesByBusinessId] = useState<
    Record<string, BusinessProfileModulesBundle>
  >({});

  const wholesalerBusinesses = useMemo(
    () => businessProfiles.filter((item) => item.role === 'wholesaler'),
    [businessProfiles]
  );

  const loadMarketplace = useCallback(async () => {
    if (initializing) {
      return;
    }

    if (!envStatus.isValid) {
      setDbProducts([]);
      setSupplierMetaByBusinessId({});
      setModulesByBusinessId({});
      setLoading(false);
      return;
    }

    setLoading(true);
    setErrorMessage(null);

    try {
      const [discoverRes, myRes, connRes] = await Promise.all([
        fetchDiscoverProductsFromSupabase({
          viewerUserId: userId,
          viewerRole: activeRole,
          ownedBusinesses: businessProfiles,
        }),
        userId
          ? fetchMyProductsFromSupabase({
              userId,
              ownedBusinesses: businessProfiles,
            })
          : Promise.resolve({ products: [], errorMessage: null }),
        userId
          ? fetchConnectionRequestsFromSupabase()
          : Promise.resolve({ requests: [], errorMessage: null }),
      ]);

      const errors = [
        discoverRes.errorMessage,
        myRes.errorMessage,
        connRes.errorMessage,
      ].filter((msg): msg is string => Boolean(msg));

      if (errors.length > 0) {
        setErrorMessage(errors[0]);
      }

      const mergedProductMap = new Map<string, MarketplaceProduct>();
      for (const item of discoverRes.products) {
        mergedProductMap.set(item.id, item);
      }
      for (const item of myRes.products) {
        mergedProductMap.set(item.id, item);
      }
      setDbProducts(Array.from(mergedProductMap.values()));
      setSupplierMetaByBusinessId(discoverRes.supplierMetaByBusinessId);

      // Keep local demo requests strictly for seeded demo suppliers / sample retailers
      const localDemoConns = loadDemoConnectionRequests().filter(
        (lc) => lc.supplier_is_demo_seeded || lc.retailer_is_demo_seeded
      );
      const mergedConns = [...connRes.requests];
      for (const lc of localDemoConns) {
        if (!mergedConns.some((sc) => sc.id === lc.id)) {
          mergedConns.push(lc);
        }
      }
      setConnectionRequests(mergedConns);

      if (!userId || wholesalerBusinesses.length === 0) {
        setModulesByBusinessId({});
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
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Unable to refresh marketplace records from Supabase.'
      );
    } finally {
      setLoading(false);
    }
  }, [activeRole, businessProfiles, envStatus.isValid, initializing, userId, wholesalerBusinesses]);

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

  const myDatabaseProducts = useMemo<MarketplaceProduct[]>(() => {
    if (!userId) return [];
    return dbProducts.filter((p) => p.owner_id === userId);
  }, [dbProducts, userId]);

  const dbWholesaleProducts = useMemo<DemoProduct[]>(() => {
    return dbProducts
      .filter((p) => p.catalog_role === 'wholesaler')
      .map(toDemoProduct);
  }, [dbProducts]);

  const registeredSuppliers = useMemo<DemoSupplier[]>(() => {
    const map = new Map<string, DemoSupplier>();

    for (const biz of wholesalerBusinesses) {
      const modules =
        modulesByBusinessId[biz.id] ?? createFallbackModulesForBusiness(biz);
      map.set(
        biz.id,
        buildSupplierFromRegisteredBusiness({
          business: biz,
          modules,
        })
      );
    }

    for (const prod of dbProducts) {
      if (prod.catalog_role !== 'wholesaler') continue;
      if (map.has(prod.business_profile_id)) continue;

      const meta = supplierMetaByBusinessId[prod.business_profile_id] ?? null;
      map.set(
        prod.business_profile_id,
        buildFallbackSupplierFromProductMeta({
          businessId: prod.business_profile_id,
          ownerId: prod.owner_id,
          businessName: prod.business_name,
          category: prod.category,
          meta,
        })
      );
    }

    return Array.from(map.values());
  }, [dbProducts, modulesByBusinessId, supplierMetaByBusinessId, wholesalerBusinesses]);

  const suppliers = useMemo<DemoSupplier[]>(
    () => [...registeredSuppliers, ...SEEDED_DEMO_SUPPLIERS],
    [registeredSuppliers]
  );

  const allProducts = useMemo<DemoProduct[]>(
    () => [...dbWholesaleProducts, ...SEEDED_DEMO_PRODUCTS],
    [dbWholesaleProducts]
  );

  const discoverProducts = useMemo<DemoProduct[]>(() => {
    const visibleDbWholesale = dbProducts
      .filter(
        (prod) =>
          prod.catalog_role === 'wholesaler' &&
          prod.audience_visibility !== 'private' &&
          isProductVisibleToViewer({
            visibility: prod.audience_visibility,
            ownerId: prod.owner_id,
            viewerUserId: userId,
            viewerRole: activeRole,
          })
      )
      .map(toDemoProduct);

    const visibleSeeded = SEEDED_DEMO_PRODUCTS.filter((prod) => prod.is_published);
    return [...visibleDbWholesale, ...visibleSeeded];
  }, [activeRole, dbProducts, userId]);

  const discoverSuppliers = useMemo<DemoSupplier[]>(() => {
    const supplierIdsWithProducts = new Set(
      discoverProducts.map((p) => p.supplier_id)
    );
    return suppliers.filter(
      (sup) => sup.is_public_published || supplierIdsWithProducts.has(sup.id)
    );
  }, [discoverProducts, suppliers]);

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
    async (params: {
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

      if (params.supplier.role !== 'wholesaler') {
        return {
          ok: false,
          product: null,
          errorMessage:
            'Switch to a wholesaler business profile to manage wholesale products.',
        };
      }

      const existing = params.productId
        ? dbProducts.find((item) => item.id === params.productId)
        : undefined;

      const res = await saveProductToSupabase({
        business: params.supplier,
        expectedUserId: userId,
        productId: params.productId,
        existingStoragePath: existing?.image_storage_path ?? null,
        existingBucket: existing?.image_bucket ?? null,
        input: {
          ...params.input,
          product_type: params.input.product_type?.trim() || 'wholesale',
        },
      });

      if (!res.ok || !res.product) {
        return {
          ok: false,
          product: null,
          errorMessage:
            res.errorMessage ?? 'Unable to save product to Supabase.',
        };
      }

      const savedMp = res.product;
      setDbProducts((prev) => {
        const exists = prev.some((item) => item.id === savedMp.id);
        return exists
          ? prev.map((item) => (item.id === savedMp.id ? savedMp : item))
          : [savedMp, ...prev];
      });

      return {
        ok: true,
        product: toDemoProduct(savedMp),
        errorMessage: null,
      };
    },
    [dbProducts, userId]
  );

  const deleteWholesalerProduct = useCallback(
    async (params: { supplier: BusinessProfile; productId: string }) => {
      if (!userId) {
        return {
          ok: false,
          errorMessage: 'Sign in before deleting wholesaler products.',
        };
      }

      const target = dbProducts.find((item) => item.id === params.productId);
      if (target && target.business_profile_id !== params.supplier.id) {
        return {
          ok: false,
          errorMessage:
            'You can only delete products belonging to the active business.',
        };
      }

      const res = await deleteProductFromSupabase({
        productId: params.productId,
        expectedUserId: userId,
        storagePath: target?.image_storage_path ?? null,
        bucket: target?.image_bucket ?? null,
      });

      if (!res.ok) {
        return {
          ok: false,
          errorMessage:
            res.errorMessage ?? 'Failed to delete product from Supabase.',
        };
      }

      setDbProducts((prev) =>
        prev.filter((item) => item.id !== params.productId)
      );

      return { ok: true, errorMessage: null };
    },
    [dbProducts, userId]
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

      if (params.supplier.is_demo_seeded) {
        const res = createDemoConnectionRequest({
          retailerUserId: userId,
          retailerBusiness: params.retailerBusiness,
          retailerDisplayName: displayName,
          supplier: params.supplier,
          product: params.product,
          message: params.message,
        });
        if (res.ok && res.request) {
          setConnectionRequests((prev) => [
            res.request!,
            ...prev.filter((r) => r.id !== res.request!.id),
          ]);
        }
        return res;
      }

      const existingActive = connectionRequests.find(
        (req) =>
          req.retailer_user_id === userId &&
          req.supplier_id === params.supplier.id &&
          (req.retailer_business_id ?? null) ===
            (params.retailerBusiness?.id ?? null) &&
          (req.status === 'pending' || req.status === 'accepted')
      );

      if (existingActive) {
        return {
          ok: false,
          request: null,
          errorMessage:
            existingActive.status === 'accepted'
              ? `You already have an accepted connection with ${params.supplier.business_name}.`
              : `You already have a pending connection request with ${params.supplier.business_name}.`,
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
      }

      return supRes;
    },
    [connectionRequests, displayName, userId]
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

      const target = connectionRequests.find(
        (req) => req.id === params.requestId
      );
      const isLocalDemoRecord =
        Boolean(target?.supplier_is_demo_seeded) ||
        Boolean(target?.retailer_is_demo_seeded) ||
        Boolean(params.allowDemoSupplierSimulation);

      if (isLocalDemoRecord) {
        const res = respondToDemoConnectionRequest({
          requestId: params.requestId,
          actorUserId: userId,
          nextStatus: params.nextStatus,
          responseNote: params.responseNote,
          allowDemoSupplierSimulation: params.allowDemoSupplierSimulation,
        });
        if (res.ok && res.request) {
          setConnectionRequests((prev) =>
            prev.map((req) =>
              req.id === res.request!.id ? res.request! : req
            )
          );
        }
        return res;
      }

      const supRes = await respondToConnectionRequestInSupabase({
        requestId: params.requestId,
        nextStatus: params.nextStatus,
        responseNote: params.responseNote,
      });

      if (supRes.ok && supRes.request) {
        setConnectionRequests((prev) =>
          prev.map((req) =>
            req.id === supRes.request!.id ? supRes.request! : req
          )
        );
      }

      return supRes;
    },
    [connectionRequests, userId]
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
      if (res.ok && res.request) {
        setConnectionRequests((prev) => [res.request!, ...prev]);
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
      allDatabaseProducts: dbProducts,
      myDatabaseProducts,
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
      dbProducts,
      deleteWholesalerProduct,
      discoverProducts,
      discoverSuppliers,
      errorMessage,
      getProductsForSupplier,
      getSupplierById,
      loadMarketplace,
      loading,
      myDatabaseProducts,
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
