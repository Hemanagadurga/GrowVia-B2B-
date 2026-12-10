import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  Building2,
  Check,
  GitCompareArrows,
  Handshake,
  Heart,
  Loader2,
  MapPin,
  MessageSquare,
  PackageSearch,
  RefreshCw,
  Search,
  ShoppingBag,
  Sparkles,
  Store,
  X,
} from 'lucide-react';
import type { DemoProduct, DemoSupplier } from '../../types/demoMarketplace';
import { parseGrowviaRole } from '../../types/growvia';
import type {
  AppSection,
  DiscoverCatalogLens,
  DiscoverFilterState,
} from '../../types/growviaApp';
import { useGrowviaApp } from '../app-state/GrowviaAppContext';
import { useAuth } from '../auth/AuthContext';
import { useBusinesses } from '../businesses/BusinessContext';
import { GROWVIA_ROLE_LABELS } from '../onboarding/activityDefinitions';
import type { BusinessNavigationTarget } from '../workspace/CustomerWorkspaceView';
import { useDemoMarketplace } from './DemoMarketplaceContext';
import { formatWholesaleInr } from './demoMarketplaceService';
import { ProductCompareModal } from './ProductCompareModal';
import { ProductVisual } from './ProductVisual';
import { SupplierProductModal } from './SupplierProductModal';

interface DiscoverViewProps {
  onOpenConnections: () => void;
  onOpenMessages?: () => void;
  onOpenBusinessProfile?: (business: BusinessNavigationTarget) => void;
  onNavigate?: (section: AppSection) => void;
  filterState?: DiscoverFilterState;
  onFilterStateChange?: (next: DiscoverFilterState) => void;
}

type SourceFilter = DiscoverFilterState['sourceFilter'];
type CatalogLens = DiscoverCatalogLens;
type BusinessRoleFilter = DiscoverFilterState['businessRoleFilter'];

interface DiscoverableBusiness {
  id: string;
  name: string;
  role: 'wholesaler' | 'seller' | 'manufacturer' | 'retailer';
  category: string;
  location: string;
  summary: string;
  isDemoSeeded: boolean;
  supplierRef?: DemoSupplier;
}

const SEEDED_ROLE_BUSINESS_DIRECTORY: Record<string, DiscoverableBusiness> = {
  'demo-seller-crafthome': {
    id: 'demo-seller-crafthome',
    name: 'CraftHome Direct Storefront',
    role: 'seller',
    category: 'Home & Kitchenware',
    location: 'Jaipur, Rajasthan',
    summary:
      'Direct-to-shopper brass and stainless kitchenware storefront offering same-week dispatch.',
    isDemoSeeded: true,
  },
  'demo-seller-urbanloom': {
    id: 'demo-seller-urbanloom',
    name: 'UrbanLoom Retail Studio',
    role: 'seller',
    category: 'Apparel & Textiles',
    location: 'Bengaluru, Karnataka',
    summary:
      'Small-batch 220 GSM combed organic cotton essentials in mineral-dyed colors.',
    isDemoSeeded: true,
  },
  'demo-mfg-apex': {
    id: 'demo-mfg-apex',
    name: 'Apex Precision Packaging & Moulds',
    role: 'manufacturer',
    category: 'Packaging & Supplies',
    location: 'Ahmedabad, Gujarat',
    summary:
      'OEM corrugated mailer and flexo packaging manufacturer with 7-day custom turnarounds.',
    isDemoSeeded: true,
  },
  'demo-mfg-solaris': {
    id: 'demo-mfg-solaris',
    name: 'Solaris Architectural Luminaires',
    role: 'manufacturer',
    category: 'Electrical & Lighting',
    location: 'Pune, Maharashtra',
    summary:
      'BIS-certified commercial LED luminaire and surge-protected driver OEM factory.',
    isDemoSeeded: true,
  },
  'demo-retailer-sahyadri': {
    id: 'demo-retailer-sahyadri',
    name: 'Sahyadri Retail Hub',
    role: 'retailer',
    category: 'Grocery & Spices',
    location: 'Nashik, Maharashtra',
    summary:
      'Multi-outlet neighbourhood provision and organic pantry retailer sourcing regional staples.',
    isDemoSeeded: true,
  },
  'demo-retailer-aarav': {
    id: 'demo-retailer-aarav',
    name: 'Aarav Provision Mart',
    role: 'retailer',
    category: 'Grocery & Spices',
    location: 'Pune, Maharashtra',
    summary:
      'Independent retail grocer and specialty food stockist partnering with direct suppliers.',
    isDemoSeeded: true,
  },
};

export function DiscoverView({
  onOpenConnections,
  onOpenMessages,
  onOpenBusinessProfile,
  onNavigate,
  filterState,
  onFilterStateChange,
}: DiscoverViewProps) {
  const { user, profile } = useAuth();
  const { activeBusiness, businessProfiles, roleBusinessProfiles } = useBusinesses();
  const activeRole = parseGrowviaRole(profile?.active_role) ?? 'retailer';
  const isCustomer = activeRole === 'customer';
  const userId = user?.id ?? null;
  const {
    loading,
    errorMessage,
    discoverProducts,
    discoverSuppliers,
    getSupplierById,
    retailerRequests,
    refreshMarketplace,
  } = useDemoMarketplace();
  const {
    roleCatalogProducts,
    collaborationOpportunities,
    compareProductIds,
    toggleCompareProduct,
    clearCompareProducts,
    customerPreferences,
    toggleSavedSupplier,
    startOrOpenConversation,
    likedProductIds,
    toggleLikeProduct,
    addToCart,
  } = useGrowviaApp();

  const [localFilters, setLocalFilters] = useState<DiscoverFilterState>(() => ({
    catalogLens: activeRole === 'customer' ? 'storefronts' : 'wholesale',
    businessRoleFilter: 'all',
    searchQuery: '',
    categoryFilter: 'all',
    locationFilter: 'all',
    localFirstOnly: false,
    sourceFilter: 'all',
  }));

  const currentFilters = filterState ?? localFilters;
  const {
    catalogLens,
    businessRoleFilter,
    searchQuery,
    categoryFilter,
    locationFilter,
    localFirstOnly,
    sourceFilter,
  } = currentFilters;

  function patchFilters(patch: Partial<DiscoverFilterState>) {
    const next = { ...currentFilters, ...patch };
    if (onFilterStateChange) {
      onFilterStateChange(next);
    } else {
      setLocalFilters(next);
    }
  }

  const setCatalogLens = (value: CatalogLens) =>
    patchFilters({ catalogLens: value });
  const setBusinessRoleFilter = (value: BusinessRoleFilter) =>
    patchFilters({ businessRoleFilter: value });
  const setSearchQuery = (value: string) =>
    patchFilters({ searchQuery: value });
  const setCategoryFilter = (value: string) =>
    patchFilters({ categoryFilter: value });
  const setLocationFilter = (value: string) =>
    patchFilters({ locationFilter: value });
  const setLocalFirstOnly = (
    updater: boolean | ((prev: boolean) => boolean)
  ) => {
    const nextVal =
      typeof updater === 'function' ? updater(localFirstOnly) : updater;
    patchFilters({ localFirstOnly: nextVal });
  };
  const setSourceFilter = (value: SourceFilter) =>
    patchFilters({ sourceFilter: value });

  const [compareOpen, setCompareOpen] = useState(false);
  const [compareNotice, setCompareNotice] = useState<string | null>(null);
  const [addedCartId, setAddedCartId] = useState<string | null>(null);
  const [selectedBusinessPreview, setSelectedBusinessPreview] =
    useState<DiscoverableBusiness | null>(null);

  const [modalSelection, setModalSelection] = useState<{
    supplier: DemoSupplier;
    product: DemoProduct | null;
    initialTab: 'product' | 'profile';
  } | null>(null);

  function handleQuickAddToCart(item: {
    productId: string;
    name: string;
    price: number;
    imageUrl: string | null;
    businessName: string;
    unitLabel: string;
  }) {
    addToCart({
      productId: item.productId,
      name: item.name,
      price: item.price,
      imageUrl: item.imageUrl,
      businessName: item.businessName,
      unitLabel: item.unitLabel,
    });
    setAddedCartId(item.productId);
    window.setTimeout(() => {
      setAddedCartId((curr) => (curr === item.productId ? null : curr));
    }, 1400);
  }

  const preferredLocationText =
    activeBusiness?.location?.trim() ||
    customerPreferences.preferred_city?.trim() ||
    '';

  const preferredCityToken = useMemo(() => {
    if (!preferredLocationText) return '';
    return preferredLocationText.split(',')[0].trim().toLowerCase();
  }, [preferredLocationText]);

  const sellerPublishedProducts = useMemo(
    () =>
      roleCatalogProducts.filter(
        (item) => item.role === 'seller' && item.is_published
      ),
    [roleCatalogProducts]
  );

  const manufacturerPublishedProducts = useMemo(
    () =>
      roleCatalogProducts.filter(
        (item) => item.role === 'manufacturer' && item.is_published
      ),
    [roleCatalogProducts]
  );

  const categories = useMemo(() => {
    const unique = new Set([
      ...discoverProducts.map((p) => p.category),
      ...roleCatalogProducts.map((p) => p.category),
    ]);
    return Array.from(unique).sort((a, b) => a.localeCompare(b));
  }, [discoverProducts, roleCatalogProducts]);

  const locations = useMemo(() => {
    const unique = new Set(
      discoverSuppliers
        .map((s) => s.location)
        .filter((loc) => loc && loc !== 'Location not set')
    );
    return Array.from(unique).sort((a, b) => a.localeCompare(b));
  }, [discoverSuppliers]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = discoverProducts.filter((product) => {
      const supplier = getSupplierById(product.supplier_id);
      if (!supplier) return false;

      if (categoryFilter !== 'all' && product.category !== categoryFilter) {
        return false;
      }

      if (locationFilter !== 'all' && supplier.location !== locationFilter) {
        return false;
      }

      if (
        localFirstOnly &&
        preferredCityToken &&
        !supplier.location.toLowerCase().includes(preferredCityToken)
      ) {
        return false;
      }

      if (sourceFilter === 'demo' && !product.is_demo_seeded) {
        return false;
      }
      if (sourceFilter === 'registered' && product.is_demo_seeded) {
        return false;
      }

      if (!q) return true;

      return (
        product.name.toLowerCase().includes(q) ||
        product.category.toLowerCase().includes(q) ||
        (product.subcategory ?? '').toLowerCase().includes(q) ||
        product.description.toLowerCase().includes(q) ||
        (product.bulk_pricing ?? '').toLowerCase().includes(q) ||
        (product.availability_status ?? '').toLowerCase().includes(q) ||
        supplier.business_name.toLowerCase().includes(q) ||
        supplier.location.toLowerCase().includes(q)
      );
    });

    if (preferredCityToken) {
      return [...list].sort((a, b) => {
        const supA = getSupplierById(a.supplier_id);
        const supB = getSupplierById(b.supplier_id);
        const aLocal = supA?.location.toLowerCase().includes(preferredCityToken)
          ? 1
          : 0;
        const bLocal = supB?.location.toLowerCase().includes(preferredCityToken)
          ? 1
          : 0;
        return bLocal - aLocal;
      });
    }

    return list;
  }, [
    categoryFilter,
    discoverProducts,
    getSupplierById,
    localFirstOnly,
    locationFilter,
    preferredCityToken,
    searchQuery,
    sourceFilter,
  ]);

  const filteredRoleCatalog = useMemo(() => {
    const source =
      catalogLens === 'storefronts'
        ? sellerPublishedProducts
        : manufacturerPublishedProducts;
    const q = searchQuery.trim().toLowerCase();
    return source.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) {
        return false;
      }
      if (sourceFilter === 'demo' && !item.is_demo_seeded) return false;
      if (sourceFilter === 'registered' && item.is_demo_seeded) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        (item.subcategory ?? '').toLowerCase().includes(q) ||
        (item.business_name ?? '').toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        (item.bulk_pricing ?? '').toLowerCase().includes(q) ||
        item.specifications.toLowerCase().includes(q)
      );
    });
  }, [
    catalogLens,
    categoryFilter,
    manufacturerPublishedProducts,
    searchQuery,
    sellerPublishedProducts,
    sourceFilter,
  ]);

  const discoverableBusinesses = useMemo<DiscoverableBusiness[]>(() => {
    const map = new Map<string, DiscoverableBusiness>();

    for (const sup of discoverSuppliers) {
      map.set(sup.id, {
        id: sup.id,
        name: sup.business_name,
        role: 'wholesaler',
        category: sup.category,
        location: sup.location,
        summary:
          sup.public_profile.introduction ||
          'Verified wholesale supplier on Growvia.',
        isDemoSeeded: sup.is_demo_seeded,
        supplierRef: sup,
      });
    }

    for (const biz of businessProfiles) {
      if (map.has(biz.id)) continue;
      if (
        biz.role !== 'wholesaler' &&
        biz.role !== 'seller' &&
        biz.role !== 'manufacturer' &&
        biz.role !== 'retailer'
      ) {
        continue;
      }
      map.set(biz.id, {
        id: biz.id,
        name: biz.business_name,
        role: biz.role,
        category: biz.category || 'General Commerce',
        location: biz.location || 'India',
        summary:
          biz.introduction ||
          `Registered ${GROWVIA_ROLE_LABELS[biz.role]} business on Growvia.`,
        isDemoSeeded: false,
      });
    }

    for (const item of roleCatalogProducts) {
      if (!item.is_published || map.has(item.business_id)) continue;
      const seeded = SEEDED_ROLE_BUSINESS_DIRECTORY[item.business_id];
      if (seeded) {
        map.set(item.business_id, seeded);
      } else {
        map.set(item.business_id, {
          id: item.business_id,
          name:
            item.business_name?.trim() ||
            `${GROWVIA_ROLE_LABELS[item.role]} Partner`,
          role: item.role,
          category: item.category,
          location: 'India',
          summary: `Active ${GROWVIA_ROLE_LABELS[item.role]} catalog on Growvia.`,
          isDemoSeeded: item.is_demo_seeded,
        });
      }
    }

    for (const seeded of Object.values(SEEDED_ROLE_BUSINESS_DIRECTORY)) {
      if (!map.has(seeded.id)) {
        map.set(seeded.id, seeded);
      }
    }

    return Array.from(map.values());
  }, [businessProfiles, discoverSuppliers, roleCatalogProducts]);

  const filteredBusinesses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return discoverableBusinesses.filter((biz) => {
      if (businessRoleFilter !== 'all' && biz.role !== businessRoleFilter) {
        return false;
      }
      if (categoryFilter !== 'all' && biz.category !== categoryFilter) {
        return false;
      }
      if (
        localFirstOnly &&
        preferredCityToken &&
        !biz.location.toLowerCase().includes(preferredCityToken)
      ) {
        return false;
      }
      if (sourceFilter === 'demo' && !biz.isDemoSeeded) return false;
      if (sourceFilter === 'registered' && biz.isDemoSeeded) return false;
      if (!q) return true;
      return (
        biz.name.toLowerCase().includes(q) ||
        biz.category.toLowerCase().includes(q) ||
        biz.location.toLowerCase().includes(q) ||
        biz.summary.toLowerCase().includes(q) ||
        GROWVIA_ROLE_LABELS[biz.role].toLowerCase().includes(q)
      );
    });
  }, [
    businessRoleFilter,
    categoryFilter,
    discoverableBusinesses,
    localFirstOnly,
    preferredCityToken,
    searchQuery,
    sourceFilter,
  ]);

  const filteredCollaborations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return collaborationOpportunities.filter((opp) => {
      if (categoryFilter !== 'all' && opp.category !== categoryFilter) {
        return false;
      }
      if (
        localFirstOnly &&
        preferredCityToken &&
        !opp.location.toLowerCase().includes(preferredCityToken)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        opp.title.toLowerCase().includes(q) ||
        opp.brand_name.toLowerCase().includes(q) ||
        opp.category.toLowerCase().includes(q) ||
        opp.location.toLowerCase().includes(q) ||
        opp.deliverables.toLowerCase().includes(q)
      );
    });
  }, [
    categoryFilter,
    collaborationOpportunities,
    localFirstOnly,
    preferredCityToken,
    searchQuery,
  ]);

  const compareItems = useMemo(() => {
    return compareProductIds
      .map((id) => {
        const product = discoverProducts.find((p) => p.id === id);
        if (!product) return null;
        const supplier = getSupplierById(product.supplier_id);
        if (!supplier) return null;
        return { product, supplier };
      })
      .filter(
        (entry): entry is { product: DemoProduct; supplier: DemoSupplier } =>
          entry !== null
      );
  }, [compareProductIds, discoverProducts, getSupplierById]);

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    categoryFilter !== 'all' ||
    locationFilter !== 'all' ||
    businessRoleFilter !== 'all' ||
    localFirstOnly ||
    sourceFilter !== 'all';

  function resetFilters() {
    patchFilters({
      searchQuery: '',
      categoryFilter: 'all',
      locationFilter: 'all',
      businessRoleFilter: 'all',
      localFirstOnly: false,
      sourceFilter: 'all',
    });
  }

  function handleToggleCompare(productId: string) {
    setCompareNotice(null);
    const res = toggleCompareProduct(productId);
    if (res.limitReached) {
      setCompareNotice(
        'You can compare up to 3 wholesale products side-by-side at a time.'
      );
    }
  }

  return (
    <div className="space-y-6">
      {/* Search-First Explore Header */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7 space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
              Explore Products &amp; Business Directory
            </p>
            <h1 className="mt-1 text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
              Discover Businesses, Suppliers &amp; Opportunities
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Search products, browse categories, and discover verified
              wholesalers, retailers, sellers, manufacturers, and brand briefs.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void refreshMarketplace()}
            disabled={loading}
            className="inline-flex min-h-[42px] sm:min-h-[38px] items-center gap-1.5 self-start rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
            />
            <span>Refresh catalog</span>
          </button>
        </div>

        {/* Prominent Search + Local-First Toggle + Location/Source Selectors */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className={preferredCityToken ? 'md:col-span-5' : 'md:col-span-6'}>
            <label htmlFor="discover-search" className="sr-only">
              Search products, categories, suppliers, or cities
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="discover-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search products, suppliers, or cities..."
                className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50/70 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/15"
              />
            </div>
          </div>

          {preferredCityToken && (
            <div className="md:col-span-2">
              <button
                type="button"
                onClick={() => setLocalFirstOnly((prev) => !prev)}
                aria-pressed={localFirstOnly}
                className={`flex h-11 w-full items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold whitespace-nowrap transition-colors ${
                  localFirstOnly
                    ? 'border-emerald-700 bg-emerald-700 text-white'
                    : 'border-emerald-200 bg-emerald-50/80 text-emerald-900 hover:bg-emerald-100/70'
                }`}
              >
                <MapPin className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  Near {preferredLocationText.split(',')[0]}
                </span>
              </button>
            </div>
          )}

          <div className={preferredCityToken ? 'md:col-span-2' : 'md:col-span-3'}>
            <label htmlFor="discover-location" className="sr-only">
              Filter by location
            </label>
            <select
              id="discover-location"
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              disabled={catalogLens !== 'wholesale'}
              className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-medium text-slate-900 focus:border-emerald-700 focus:outline-none disabled:bg-slate-100"
            >
              <option value="all">All locations</option>
              {locations.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label htmlFor="discover-source" className="sr-only">
              Filter by listing source
            </label>
            <select
              id="discover-source"
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value as SourceFilter)}
              className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-medium text-slate-900 focus:border-emerald-700 focus:outline-none"
            >
              <option value="all">All business listings</option>
              <option value="registered">Your published businesses</option>
              <option value="demo">Sample marketplace</option>
            </select>
          </div>
        </div>

        {/* Category Filter Chips */}
        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            aria-pressed={categoryFilter === 'all'}
            className={`min-h-[40px] sm:min-h-[34px] shrink-0 rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              categoryFilter === 'all'
                ? 'border-emerald-700 bg-emerald-700 text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            All Categories
          </button>

          {categories.map((cat) => {
            const active = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(active ? 'all' : cat)}
                aria-pressed={active}
                className={`min-h-[40px] sm:min-h-[34px] shrink-0 rounded-xl border px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'border-emerald-700 bg-emerald-50 font-semibold text-emerald-950'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* Lens Tabs & Compare Action */}
        <div className="flex flex-col gap-3 border-t border-slate-200 pt-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div
            role="tablist"
            aria-label="Marketplace discovery views"
            className="no-scrollbar flex gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0"
          >
            {(isCustomer
              ? ([
                  {
                    id: 'storefronts',
                    label: `Sellers & Shops (${sellerPublishedProducts.length})`,
                  },
                  {
                    id: 'wholesale',
                    label: `Direct & Wholesale (${discoverProducts.length})`,
                  },
                  {
                    id: 'businesses',
                    label: `Businesses (${discoverableBusinesses.length})`,
                  },
                  {
                    id: 'manufacturers',
                    label: `Manufacturers (${manufacturerPublishedProducts.length})`,
                  },
                ] as const)
              : ([
                  {
                    id: 'wholesale',
                    label: `Wholesale Supply (${discoverProducts.length})`,
                  },
                  {
                    id: 'businesses',
                    label: `Businesses (${discoverableBusinesses.length})`,
                  },
                  {
                    id: 'storefronts',
                    label: `Sellers & Shops (${sellerPublishedProducts.length})`,
                  },
                  {
                    id: 'manufacturers',
                    label: `Manufacturers (${manufacturerPublishedProducts.length})`,
                  },
                  {
                    id: 'collaborations',
                    label: `Opportunities (${collaborationOpportunities.length})`,
                  },
                ] as const)
            ).map((lens) => {
              const active = catalogLens === lens.id;
              return (
                <button
                  key={lens.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setCatalogLens(lens.id)}
                  className={`min-h-[40px] sm:min-h-[36px] shrink-0 rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap tabular-nums ${
                    active
                      ? 'border-emerald-700 bg-emerald-50 text-emerald-950'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {lens.label}
                </button>
              );
            })}
          </div>

          {catalogLens === 'wholesale' && compareItems.length > 0 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCompareOpen(true)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap tabular-nums"
              >
                <GitCompareArrows className="h-3.5 w-3.5" />
                <span>Compare ({compareItems.length}/3)</span>
              </button>
              <button
                type="button"
                onClick={clearCompareProducts}
                className="text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap"
              >
                Clear
              </button>
            </div>
          )}
        </div>

        {compareNotice && (
          <p className="text-xs font-medium text-amber-800">{compareNotice}</p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 tabular-nums">
          {catalogLens === 'wholesale' ? (
            <span>
              {filteredProducts.length}{' '}
              {filteredProducts.length === 1 ? 'product' : 'products'} across{' '}
              {discoverSuppliers.length}{' '}
              {discoverSuppliers.length === 1 ? 'supplier' : 'suppliers'}
              {preferredCityToken ? ` · Prioritizing ${preferredLocationText.split(',')[0]}` : ''}
            </span>
          ) : catalogLens === 'businesses' ? (
            <span>
              {filteredBusinesses.length}{' '}
              {filteredBusinesses.length === 1 ? 'business' : 'businesses'} on
              Growvia
            </span>
          ) : catalogLens === 'collaborations' ? (
            <span>
              {filteredCollaborations.length} open business &amp; creator
              opportunities
            </span>
          ) : (
            <span>
              {filteredRoleCatalog.length}{' '}
              {catalogLens === 'storefronts'
                ? 'seller & shop listings'
                : 'manufacturer & OEM lines'}
            </span>
          )}

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="font-semibold text-emerald-800 hover:underline whitespace-nowrap"
            >
              Reset filters
            </button>
          )}
        </div>
      </section>

      {errorMessage && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900 flex items-start gap-2.5"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
          <p>{errorMessage}</p>
        </div>
      )}

      {loading && (
        <div
          role="status"
          className="rounded-2xl border border-slate-200 bg-white p-8 flex items-center justify-center gap-2.5 text-sm text-slate-600"
        >
          <Loader2 className="h-4 w-4 animate-spin text-emerald-700" />
          <span>Loading marketplace catalog...</span>
        </div>
      )}

      {/* WHOLESALE SUPPLY GRID */}
      {!loading && catalogLens === 'wholesale' && filteredProducts.length === 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-3">
          <PackageSearch className="mx-auto h-8 w-8 text-slate-400" />
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-slate-900">
              No matching wholesale products
            </h2>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              {sourceFilter === 'registered'
                ? 'Publish a Wholesaler business profile and add products to see your own listings here.'
                : 'Try adjusting your search keywords, category, or location filters.'}
            </p>
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex min-h-[40px] items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              Show all products
            </button>
          )}
        </div>
      )}

      {!loading && catalogLens === 'wholesale' && filteredProducts.length > 0 && (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredProducts.map((product) => {
            const supplier = getSupplierById(product.supplier_id);
            if (!supplier) return null;

            const isRetailerRole = profile?.active_role === 'retailer';
            const activeRetailerBizId =
              isRetailerRole && activeBusiness?.role === 'retailer'
                ? activeBusiness.id
                : null;
            const awaitingActiveRetailerBiz =
              isRetailerRole &&
              roleBusinessProfiles.length > 0 &&
              !activeBusiness;

            const matchingForSupplier =
              isRetailerRole && !awaitingActiveRetailerBiz
                ? retailerRequests.filter(
                    (req) =>
                      req.supplier_id === supplier.id &&
                      (req.retailer_business_id ?? null) ===
                        activeRetailerBizId
                  )
                : [];
            const conn =
              matchingForSupplier.find(
                (req) => req.status === 'pending' || req.status === 'accepted'
              ) ?? matchingForSupplier[0];

            const isCompared = compareProductIds.includes(product.id);
            const isSaved = customerPreferences.saved_supplier_ids.includes(
              supplier.id
            );
            const isLocal =
              Boolean(preferredCityToken) &&
              supplier.location.toLowerCase().includes(preferredCityToken);

            return (
              <article
                key={product.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition-transform duration-150 hover:-translate-y-0.5"
              >
                <button
                  type="button"
                  onClick={() =>
                    setModalSelection({
                      supplier,
                      product,
                      initialTab: 'product',
                    })
                  }
                  className="text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-600"
                >
                  <ProductVisual
                    imageUrl={product.image_url}
                    productName={product.name}
                    category={product.category}
                  />
                </button>

                <div className="flex flex-1 flex-col p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <p className="text-[11px] font-medium text-slate-500 truncate">
                        {product.category}
                        {product.subcategory ? ` · ${product.subcategory}` : ''}
                        {isLocal ? ' · Local match' : ''}
                      </p>
                      <h2 className="text-base font-semibold leading-snug text-slate-900 line-clamp-2">
                        {product.name}
                      </h2>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleSavedSupplier(supplier.id)}
                      aria-label={
                        isSaved
                          ? `Remove ${supplier.business_name} from saved`
                          : `Save ${supplier.business_name}`
                      }
                      aria-pressed={isSaved}
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                        isSaved
                          ? 'border-emerald-700 bg-emerald-50 text-emerald-700'
                          : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'
                      }`}
                    >
                      <Bookmark className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="text-xs text-slate-600 space-y-0.5">
                    <p className="font-medium text-slate-800 truncate">
                      {supplier.business_name}
                    </p>
                    <p className="truncate text-slate-500">
                      {supplier.location}
                      {product.availability_status
                        ? ` · ${product.availability_status}`
                        : ''}
                    </p>
                  </div>

                  <div className="mt-auto border-t border-slate-200 pt-3 flex items-baseline justify-between gap-2 tabular-nums">
                    <div>
                      <span className="text-base font-bold text-slate-900">
                        {formatWholesaleInr(
                          product.selling_price != null && product.selling_price > 0
                            ? product.selling_price
                            : product.wholesale_price
                        )}
                      </span>
                      <span className="text-xs text-slate-500">
                        {' '}
                        / {product.unit_label}
                      </span>
                      {product.trade_wholesale_price != null &&
                        (product.owner_id === userId ||
                          conn?.status === 'accepted') && (
                          <p className="text-[11px] font-medium text-emerald-800">
                            Wholesale:{' '}
                            {formatWholesaleInr(product.trade_wholesale_price)}
                          </p>
                        )}
                    </div>
                    {activeRole !== 'customer' && (
                      <span className="text-xs font-semibold text-slate-700">
                        MOQ {product.moq} {product.unit_label}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {isCustomer ? (
                      <>
                        <button
                          type="button"
                          onClick={() => toggleLikeProduct(product.id)}
                          aria-label={`Like ${product.name}`}
                          aria-pressed={likedProductIds.includes(product.id)}
                          className={`flex min-h-[44px] sm:min-h-[38px] items-center justify-center gap-1 rounded-xl sm:rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap ${
                            likedProductIds.includes(product.id)
                              ? 'border-rose-200 bg-rose-50 text-rose-700'
                              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <Heart
                            className={`h-3.5 w-3.5 ${
                              likedProductIds.includes(product.id)
                                ? 'fill-rose-600 text-rose-600'
                                : ''
                            }`}
                          />
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            handleQuickAddToCart({
                              productId: product.id,
                              name: product.name,
                              price:
                                product.selling_price != null &&
                                product.selling_price > 0
                                  ? product.selling_price
                                  : product.wholesale_price,
                              imageUrl: product.image_url,
                              businessName: supplier.business_name,
                              unitLabel: product.unit_label,
                            })
                          }
                          className="flex min-h-[44px] sm:min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl sm:rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
                        >
                          {addedCartId === product.id ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              <span>Added</span>
                            </>
                          ) : (
                            <>
                              <ShoppingBag className="h-3.5 w-3.5" />
                              <span>Add to Cart</span>
                            </>
                          )}
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setModalSelection({
                              supplier,
                              product,
                              initialTab: 'product',
                            })
                          }
                          className="flex min-h-[44px] sm:min-h-[38px] flex-1 items-center justify-center rounded-xl sm:rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
                        >
                          {conn ? `Details (${conn.status})` : 'View & connect'}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleToggleCompare(product.id)}
                          aria-pressed={isCompared}
                          aria-label={`Compare ${product.name}`}
                          className={`flex min-h-[44px] sm:min-h-[38px] items-center justify-center gap-1 rounded-xl sm:rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
                            isCompared
                              ? 'border-slate-900 bg-slate-900 text-white'
                              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {isCompared ? (
                            <Check className="h-3.5 w-3.5" />
                          ) : (
                            <GitCompareArrows className="h-3.5 w-3.5" />
                          )}
                          <span>{isCompared ? 'Added' : 'Compare'}</span>
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        if (onOpenBusinessProfile) {
                          onOpenBusinessProfile({
                            id: supplier.id,
                            name: supplier.business_name,
                            role: 'wholesaler',
                            location: supplier.location,
                            category: supplier.category,
                            summary:
                              supplier.public_profile.introduction ||
                              'Verified wholesale supplier on Growvia.',
                            ownerId: supplier.owner_id,
                          });
                        } else {
                          setModalSelection({
                            supplier,
                            product,
                            initialTab: 'profile',
                          });
                        }
                      }}
                      aria-label={`View ${supplier.business_name} profile`}
                      className="flex min-h-[44px] sm:min-h-[38px] items-center justify-center gap-1 rounded-xl sm:rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
                    >
                      <Store className="h-3.5 w-3.5" />
                      <span>Profile</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* BUSINESS DIRECTORY LENS */}
      {!loading && catalogLens === 'businesses' && (
        <div className="space-y-4">
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
            {(
              [
                { id: 'all', label: 'All Businesses' },
                { id: 'wholesaler', label: 'Wholesalers' },
                { id: 'seller', label: 'Sellers' },
                { id: 'manufacturer', label: 'Manufacturers' },
                { id: 'retailer', label: 'Retailers' },
              ] as const
            ).map((roleOption) => {
              const active = businessRoleFilter === roleOption.id;
              return (
                <button
                  key={roleOption.id}
                  type="button"
                  onClick={() => setBusinessRoleFilter(roleOption.id)}
                  className={`min-h-[38px] shrink-0 rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'border-emerald-700 bg-emerald-700 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {roleOption.label}
                </button>
              );
            })}
          </div>

          {filteredBusinesses.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-2">
              <Building2 className="mx-auto h-8 w-8 text-slate-400" />
              <h2 className="text-base font-semibold text-slate-900">
                No matching businesses found
              </h2>
              <p className="text-xs text-slate-600">
                Try switching business role or clearing search filters.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredBusinesses.map((biz) => {
                const isSaved = customerPreferences.saved_supplier_ids.includes(
                  biz.id
                );
                return (
                  <article
                    key={biz.id}
                    className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[11px] font-semibold text-emerald-800">
                            {GROWVIA_ROLE_LABELS[biz.role]} · {biz.category}
                          </p>
                          <h2 className="mt-0.5 text-base font-bold text-slate-900 truncate">
                            {biz.name}
                          </h2>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleSavedSupplier(biz.id)}
                          aria-label={
                            isSaved
                              ? `Remove ${biz.name} from saved`
                              : `Save ${biz.name}`
                          }
                          aria-pressed={isSaved}
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                            isSaved
                              ? 'border-emerald-700 bg-emerald-50 text-emerald-700'
                              : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'
                          }`}
                        >
                          <Bookmark className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <p className="flex items-center gap-1 text-xs text-slate-500">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span className="truncate">{biz.location}</span>
                      </p>

                      <p className="text-xs leading-relaxed text-slate-600 line-clamp-3">
                        {biz.summary}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        onClick={() => {
                          if (onOpenBusinessProfile) {
                            onOpenBusinessProfile({
                              id: biz.id,
                              name: biz.name,
                              role: biz.role,
                              location: biz.location,
                              category: biz.category,
                              summary: biz.summary,
                              ownerId: biz.supplierRef?.owner_id,
                            });
                          } else if (biz.supplierRef) {
                            setModalSelection({
                              supplier: biz.supplierRef,
                              product: null,
                              initialTab: 'profile',
                            });
                          } else {
                            setSelectedBusinessPreview(biz);
                          }
                        }}
                        className="inline-flex min-h-[40px] sm:min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
                      >
                        <Store className="h-3.5 w-3.5" />
                        <span>Business Profile</span>
                      </button>

                      {onOpenMessages && (
                        <button
                          type="button"
                          onClick={() => {
                            startOrOpenConversation({
                              counterparty_id: biz.id,
                              counterparty_name: biz.name,
                              counterparty_role: biz.role,
                              counterparty_location: biz.location,
                              subject: `Business enquiry for ${biz.name}`,
                              sender_role: activeRole,
                            });
                            onOpenMessages();
                          }}
                          className="inline-flex min-h-[40px] sm:min-h-[36px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                          <span>Send Enquiry</span>
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* STOREFRONTS (SELLER) & MANUFACTURERS (OEM) GRID */}
      {!loading &&
        (catalogLens === 'storefronts' || catalogLens === 'manufacturers') && (
          <>
            {filteredRoleCatalog.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-2">
                <PackageSearch className="mx-auto h-8 w-8 text-slate-400" />
                <h2 className="text-base font-semibold text-slate-900">
                  No matching listings
                </h2>
                <p className="text-xs text-slate-600">
                  Try clearing filters or add items in your Seller or
                  Manufacturer Products tab.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {filteredRoleCatalog.map((item) => (
                  <article
                    key={item.id}
                    className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white"
                  >
                    <ProductVisual
                      imageUrl={item.image_url}
                      productName={item.name}
                      category={item.category}
                    />
                    <div className="flex flex-1 flex-col p-5 space-y-3">
                      <div className="space-y-1">
                        <p className="text-[11px] font-medium text-slate-500">
                          {item.category}
                          {item.subcategory ? ` · ${item.subcategory}` : ''} ·{' '}
                          {item.role === 'manufacturer'
                            ? 'Manufacturer OEM'
                            : 'Seller Storefront'}
                        </p>
                        <h2 className="text-base font-semibold text-slate-900 line-clamp-2">
                          {item.name}
                        </h2>
                        {item.business_name && (
                          <p className="text-xs font-medium text-slate-700 truncate">
                            {item.business_name}
                          </p>
                        )}
                      </div>

                      <p className="text-xs leading-relaxed text-slate-600 line-clamp-2">
                        {item.description}
                      </p>

                      {item.specifications && (
                        <p className="text-xs text-slate-500 line-clamp-1">
                          Specs: {item.specifications}
                        </p>
                      )}

                      <div className="mt-auto border-t border-slate-200 pt-3 flex items-baseline justify-between gap-2 tabular-nums">
                        <div>
                          <span className="text-base font-bold text-slate-900">
                            {formatWholesaleInr(
                              item.selling_price != null && item.selling_price > 0
                                ? item.selling_price
                                : item.price
                            )}
                          </span>
                          <span className="text-xs text-slate-500">
                            {' '}
                            / {item.unit_label}
                          </span>
                          {item.wholesale_price != null &&
                            (item.owner_id === userId ||
                              activeRole !== 'customer') && (
                              <p className="text-[11px] font-medium text-emerald-800">
                                Wholesale: {formatWholesaleInr(item.wholesale_price)}
                              </p>
                            )}
                        </div>
                        <span className="text-xs font-medium text-slate-700">
                          {item.availability_status
                            ? item.availability_status
                            : item.role === 'manufacturer'
                              ? `MOQ ${item.moq} · ${item.lead_time}`
                              : item.lead_time}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {isCustomer && (
                          <>
                            <button
                              type="button"
                              onClick={() => toggleLikeProduct(item.id)}
                              aria-label={`Like ${item.name}`}
                              aria-pressed={likedProductIds.includes(item.id)}
                              className={`inline-flex min-h-[38px] items-center justify-center rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                                likedProductIds.includes(item.id)
                                  ? 'border-rose-200 bg-rose-50 text-rose-700'
                                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              <Heart
                                className={`h-3.5 w-3.5 ${
                                  likedProductIds.includes(item.id)
                                    ? 'fill-rose-600 text-rose-600'
                                    : ''
                                }`}
                              />
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                handleQuickAddToCart({
                                  productId: item.id,
                                  name: item.name,
                                  price:
                                    item.selling_price != null &&
                                    item.selling_price > 0
                                      ? item.selling_price
                                      : item.price,
                                  imageUrl: item.image_url,
                                  businessName:
                                    item.business_name ||
                                    SEEDED_ROLE_BUSINESS_DIRECTORY[
                                      item.business_id
                                    ]?.name ||
                                    'Storefront Shop',
                                  unitLabel: item.unit_label,
                                })
                              }
                              className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
                            >
                              {addedCartId === item.id ? (
                                <>
                                  <Check className="h-3.5 w-3.5" />
                                  <span>Added to Cart</span>
                                </>
                              ) : (
                                <>
                                  <ShoppingBag className="h-3.5 w-3.5" />
                                  <span>Add to Cart</span>
                                </>
                              )}
                            </button>
                          </>
                        )}

                        {onOpenBusinessProfile && (
                          <button
                            type="button"
                            onClick={() =>
                              onOpenBusinessProfile({
                                id: item.business_id,
                                name:
                                  item.business_name ||
                                  SEEDED_ROLE_BUSINESS_DIRECTORY[item.business_id]
                                    ?.name ||
                                  (item.role === 'manufacturer'
                                    ? 'Manufacturer Direct Desk'
                                    : 'Storefront Desk'),
                                role: item.role,
                                location:
                                  SEEDED_ROLE_BUSINESS_DIRECTORY[item.business_id]
                                    ?.location || 'India',
                                category: item.category,
                                summary: item.description,
                                ownerId: item.owner_id,
                              })
                            }
                            className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                          >
                            <Store className="h-3.5 w-3.5" />
                            <span>Shop Profile</span>
                          </button>
                        )}

                        {onOpenMessages && (
                          <button
                            type="button"
                            onClick={() => {
                              startOrOpenConversation({
                                counterparty_id: item.business_id,
                                counterparty_name:
                                  item.business_name ||
                                  SEEDED_ROLE_BUSINESS_DIRECTORY[
                                    item.business_id
                                  ]?.name ||
                                  (item.role === 'manufacturer'
                                    ? 'Manufacturer Direct Desk'
                                    : 'Storefront Desk'),
                                counterparty_role: item.role,
                                counterparty_location: 'India',
                                subject: `Enquiry: ${item.name}`,
                                sender_role: activeRole,
                              });
                              onOpenMessages();
                            }}
                            className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap ${
                              isCustomer
                                ? 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                                : 'flex-1 bg-emerald-700 text-white hover:bg-emerald-800'
                            }`}
                          >
                            <MessageSquare className="h-3.5 w-3.5" />
                            <span>
                              {item.role === 'manufacturer'
                                ? 'Request OEM quote'
                                : 'Send Enquiry'}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        )}

      {/* COLLABORATION BRIEFS GRID */}
      {!loading && catalogLens === 'collaborations' && (
        <>
          {filteredCollaborations.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-2">
              <Sparkles className="mx-auto h-8 w-8 text-slate-400" />
              <h2 className="text-base font-semibold text-slate-900">
                No matching collaboration briefs
              </h2>
              <p className="text-xs text-slate-600">
                Adjust your search or category filter to view open campaigns.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              {filteredCollaborations.map((opp) => (
                <article
                  key={opp.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <p className="text-xs text-slate-500">
                      {opp.brand_name} · {GROWVIA_ROLE_LABELS[opp.brand_role]} ·{' '}
                      {opp.location}
                    </p>
                    <h2 className="text-base font-semibold text-slate-900">
                      {opp.title}
                    </h2>
                    <dl className="space-y-1 text-xs text-slate-600 pt-1">
                      <div>
                        <dt className="inline font-medium text-slate-800">
                          Deliverables:{' '}
                        </dt>
                        <dd className="inline">{opp.deliverables}</dd>
                      </div>
                      <div>
                        <dt className="inline font-medium text-slate-800">
                          Compensation:{' '}
                        </dt>
                        <dd className="inline font-semibold text-emerald-800">
                          {opp.compensation}
                        </dd>
                      </div>
                      <div>
                        <dt className="inline font-medium text-slate-800">
                          Creator Niche:{' '}
                        </dt>
                        <dd className="inline">{opp.preferred_creator_niche}</dd>
                      </div>
                    </dl>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                    {onOpenMessages && (
                      <button
                        type="button"
                        onClick={() => {
                          startOrOpenConversation({
                            counterparty_id: opp.owner_id,
                            counterparty_name: opp.brand_name,
                            counterparty_role: opp.brand_role,
                            counterparty_location: opp.location,
                            subject: `Collaboration inquiry: ${opp.title}`,
                            sender_role:
                              parseGrowviaRole(profile?.active_role) ?? 'creator',
                          });
                          onOpenMessages();
                        }}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
                      >
                        <Handshake className="h-3.5 w-3.5" />
                        <span>Connect &amp; message</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onOpenConnections}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                    >
                      <span>View Partners</span>
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {modalSelection && (
        <SupplierProductModal
          supplier={modalSelection.supplier}
          initialProduct={modalSelection.product}
          initialTab={modalSelection.initialTab}
          onClose={() => setModalSelection(null)}
          onOpenConnections={onOpenConnections}
          onOpenMessages={onOpenMessages}
        />
      )}

      {compareOpen && (
        <ProductCompareModal
          items={compareItems}
          onRemove={(id) => toggleCompareProduct(id)}
          onSelectProduct={(supplier, product) => {
            setCompareOpen(false);
            setModalSelection({ supplier, product, initialTab: 'product' });
          }}
          onClose={() => setCompareOpen(false)}
        />
      )}

      {selectedBusinessPreview && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={selectedBusinessPreview.name}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 overflow-y-auto"
          onClick={() => setSelectedBusinessPreview(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-emerald-800">
                  {GROWVIA_ROLE_LABELS[selectedBusinessPreview.role]} ·{' '}
                  {selectedBusinessPreview.location}
                </p>
                <h2 className="mt-1 text-lg font-bold text-slate-900">
                  {selectedBusinessPreview.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBusinessPreview(null)}
                aria-label="Close business profile"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-1.5 text-xs text-slate-700">
              <p className="font-semibold text-slate-900">
                Category: {selectedBusinessPreview.category}
              </p>
              <p className="leading-relaxed">{selectedBusinessPreview.summary}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-4">
              {onOpenMessages && (
                <button
                  type="button"
                  onClick={() => {
                    startOrOpenConversation({
                      counterparty_id: selectedBusinessPreview.id,
                      counterparty_name: selectedBusinessPreview.name,
                      counterparty_role: selectedBusinessPreview.role,
                      counterparty_location: selectedBusinessPreview.location,
                      subject: `Business enquiry for ${selectedBusinessPreview.name}`,
                      sender_role: activeRole,
                    });
                    setSelectedBusinessPreview(null);
                    onOpenMessages();
                  }}
                  className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  <span>Send Enquiry</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setSelectedBusinessPreview(null);
                  onOpenConnections();
                }}
                className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                Partners &amp; Requests
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
