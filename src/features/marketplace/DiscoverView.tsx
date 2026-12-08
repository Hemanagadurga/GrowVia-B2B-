import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  Check,
  GitCompareArrows,
  Loader2,
  MessageSquare,
  PackageSearch,
  RefreshCw,
  Search,
  Store,
} from 'lucide-react';
import type { DemoProduct, DemoSupplier } from '../../types/demoMarketplace';
import { parseGrowviaRole } from '../../types/growvia';
import { useGrowviaApp } from '../app-state/GrowviaAppContext';
import { useAuth } from '../auth/AuthContext';
import { useBusinesses } from '../businesses/BusinessContext';
import { useDemoMarketplace } from './DemoMarketplaceContext';
import { formatWholesaleInr } from './demoMarketplaceService';
import { ProductCompareModal } from './ProductCompareModal';
import { ProductVisual } from './ProductVisual';
import { SupplierProductModal } from './SupplierProductModal';

interface DiscoverViewProps {
  onOpenConnections: () => void;
  onOpenMessages?: () => void;
}

type SourceFilter = 'all' | 'demo' | 'registered';
type CatalogLens = 'wholesale' | 'storefronts' | 'manufacturers';

export function DiscoverView({
  onOpenConnections,
  onOpenMessages,
}: DiscoverViewProps) {
  const { profile } = useAuth();
  const { activeBusiness, roleBusinessProfiles } = useBusinesses();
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
    compareProductIds,
    toggleCompareProduct,
    clearCompareProducts,
    customerPreferences,
    toggleSavedSupplier,
    startOrOpenConversation,
  } = useGrowviaApp();

  const [catalogLens, setCatalogLens] = useState<CatalogLens>('wholesale');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [locationFilter, setLocationFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all');
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareNotice, setCompareNotice] = useState<string | null>(null);

  const [modalSelection, setModalSelection] = useState<{
    supplier: DemoSupplier;
    product: DemoProduct | null;
    initialTab: 'product' | 'profile';
  } | null>(null);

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

    return discoverProducts.filter((product) => {
      const supplier = getSupplierById(product.supplier_id);
      if (!supplier) return false;

      if (categoryFilter !== 'all' && product.category !== categoryFilter) {
        return false;
      }

      if (locationFilter !== 'all' && supplier.location !== locationFilter) {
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
        product.description.toLowerCase().includes(q) ||
        supplier.business_name.toLowerCase().includes(q) ||
        supplier.location.toLowerCase().includes(q)
      );
    });
  }, [
    categoryFilter,
    discoverProducts,
    getSupplierById,
    locationFilter,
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
        item.description.toLowerCase().includes(q) ||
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
    sourceFilter !== 'all';

  function resetFilters() {
    setSearchQuery('');
    setCategoryFilter('all');
    setLocationFilter('all');
    setSourceFilter('all');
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
      {/* Section Header */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-emerald-700">
              Growvia Marketplace Discovery
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
              Discover Wholesale Supply, Storefronts &amp; Manufacturers
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              Explore sample demo listings alongside any published Growvia
              business profiles created on your account.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void refreshMarketplace()}
            disabled={loading}
            className="flex min-h-[40px] items-center gap-2 self-start rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
            />
            <span>Refresh catalog</span>
          </button>
        </div>

        {/* Catalog Lens Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5">
          <div
            role="tablist"
            aria-label="Marketplace discovery views"
            className="inline-flex flex-wrap gap-2"
          >
            {(
              [
                {
                  id: 'wholesale',
                  label: `Wholesale Supply (${discoverProducts.length})`,
                },
                {
                  id: 'storefronts',
                  label: `Storefronts & Sellers (${sellerPublishedProducts.length})`,
                },
                {
                  id: 'manufacturers',
                  label: `Manufacturers & OEM (${manufacturerPublishedProducts.length})`,
                },
              ] as const
            ).map((lens) => {
              const active = catalogLens === lens.id;
              return (
                <button
                  key={lens.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setCatalogLens(lens.id)}
                  className={`min-h-[38px] rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap tabular-nums ${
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
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap tabular-nums"
              >
                <GitCompareArrows className="h-3.5 w-3.5" />
                <span>Compare selected ({compareItems.length}/3)</span>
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

        {/* Search & Filters */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-5">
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
                className="h-11 w-full rounded-lg border border-slate-300 bg-white pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>
          </div>

          <div className="md:col-span-3">
            <label htmlFor="discover-category" className="sr-only">
              Filter by category
            </label>
            <select
              id="discover-category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            >
              <option value="all">All categories</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="discover-location" className="sr-only">
              Filter by location
            </label>
            <select
              id="discover-location"
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              disabled={catalogLens !== 'wholesale'}
              className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-100"
            >
              <option value="all">All locations</option>
              {locations.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="discover-source" className="sr-only">
              Filter by listing source
            </label>
            <select
              id="discover-source"
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value as SourceFilter)}
              className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            >
              <option value="all">All sources</option>
              <option value="demo">Demo sample data</option>
              <option value="registered">Your published businesses</option>
            </select>
          </div>
        </div>

        {compareNotice && (
          <p className="text-xs font-medium text-amber-800">{compareNotice}</p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 tabular-nums">
          {catalogLens === 'wholesale' ? (
            <span>
              Showing {filteredProducts.length}{' '}
              {filteredProducts.length === 1 ? 'product' : 'products'} across{' '}
              {discoverSuppliers.length}{' '}
              {discoverSuppliers.length === 1 ? 'supplier' : 'suppliers'}
            </span>
          ) : (
            <span>
              Showing {filteredRoleCatalog.length}{' '}
              {catalogLens === 'storefronts'
                ? 'storefront listings'
                : 'OEM manufacturing lines'}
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
                ? 'Publish a Wholesaler business GrowProfile and add products in the Wholesaler Workspace to see your own listings here.'
                : 'Try adjusting your search keywords, category, or location filters.'}
            </p>
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex min-h-[40px] items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              Show all demo products
            </button>
          )}
        </div>
      )}

      {!loading && catalogLens === 'wholesale' && filteredProducts.length > 0 && (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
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
                      <p className="text-xs text-slate-500 truncate">
                        {product.category}
                        {' · '}
                        {product.is_demo_seeded
                          ? 'Demo sample'
                          : 'Registered business'}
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
                    <p className="truncate">{supplier.location}</p>
                  </div>

                  <div className="mt-auto border-t border-slate-200 pt-3 flex items-baseline justify-between gap-2 tabular-nums">
                    <div>
                      <span className="text-base font-bold text-slate-900">
                        {formatWholesaleInr(product.wholesale_price)}
                      </span>
                      <span className="text-xs text-slate-500">
                        {' '}
                        / {product.unit_label}
                      </span>
                    </div>
                    <span className="text-xs font-medium text-slate-700">
                      MOQ: {product.moq} {product.unit_label}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        setModalSelection({
                          supplier,
                          product,
                          initialTab: 'product',
                        })
                      }
                      className="flex min-h-[40px] flex-1 items-center justify-center rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                    >
                      {conn
                        ? `Details (${conn.status})`
                        : 'View & connect'}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggleCompare(product.id)}
                      aria-pressed={isCompared}
                      aria-label={`Compare ${product.name}`}
                      className={`flex min-h-[40px] items-center justify-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 ${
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

                    <button
                      type="button"
                      onClick={() =>
                        setModalSelection({
                          supplier,
                          product,
                          initialTab: 'profile',
                        })
                      }
                      aria-label={`View ${supplier.business_name} GrowProfile`}
                      className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                    >
                      <Store className="h-3.5 w-3.5" />
                      <span>Supplier</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* STOREFRONTS (SELLER) & MANUFACTURERS (OEM) GRID */}
      {!loading && catalogLens !== 'wholesale' && (
        <>
          {filteredRoleCatalog.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-2">
              <PackageSearch className="mx-auto h-8 w-8 text-slate-400" />
              <h2 className="text-base font-semibold text-slate-900">
                No matching listings
              </h2>
              <p className="text-xs text-slate-600">
                Try clearing filters or add items in your Seller or Manufacturer
                Products tab.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filteredRoleCatalog.map((item) => (
                <article
                  key={item.id}
                  className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white"
                >
                  <ProductVisual
                    imageUrl={item.image_url}
                    productName={item.name}
                    category={item.category}
                  />
                  <div className="flex flex-1 flex-col p-5 space-y-3">
                    <div className="space-y-1">
                      <p className="text-xs text-slate-500">
                        {item.category} ·{' '}
                        {item.role === 'manufacturer'
                          ? 'Manufacturer OEM'
                          : 'Seller Storefront'}
                        {item.is_promoted ? ' · Featured' : ''}
                      </p>
                      <h2 className="text-base font-semibold text-slate-900 line-clamp-2">
                        {item.name}
                      </h2>
                    </div>

                    <p className="text-xs leading-relaxed text-slate-600 line-clamp-2">
                      {item.description}
                    </p>

                    {item.specifications && (
                      <p className="text-xs text-slate-500">
                        Specs: {item.specifications}
                      </p>
                    )}

                    <div className="mt-auto border-t border-slate-200 pt-3 flex items-baseline justify-between gap-2 tabular-nums">
                      <div>
                        <span className="text-base font-bold text-slate-900">
                          {formatWholesaleInr(item.price)}
                        </span>
                        <span className="text-xs text-slate-500">
                          {' '}
                          / {item.unit_label}
                        </span>
                      </div>
                      <span className="text-xs font-medium text-slate-700">
                        {item.role === 'manufacturer'
                          ? `MOQ ${item.moq} · ${item.lead_time}`
                          : item.lead_time}
                      </span>
                    </div>

                    {onOpenMessages && (
                      <button
                        type="button"
                        onClick={() => {
                          startOrOpenConversation({
                            counterparty_id: item.business_id,
                            counterparty_name:
                              item.role === 'manufacturer'
                                ? 'Manufacturer Direct Desk'
                                : 'Storefront Desk',
                            counterparty_role: item.role,
                            counterparty_location: 'India',
                            subject: `Inquiry: ${item.name}`,
                            sender_role:
                              parseGrowviaRole(profile?.active_role) ?? 'customer',
                          });
                          onOpenMessages();
                        }}
                        className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                        <span>
                          {item.role === 'manufacturer'
                            ? 'Request OEM quote'
                            : 'Inquire with seller'}
                        </span>
                      </button>
                    )}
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
    </div>
  );
}
