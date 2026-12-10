import { type FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  ExternalLink,
  Globe,
  Loader2,
  Lock,
  Mail,
  MapPin,
  MessageSquare,
  Package,
  Phone,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Store,
  X,
} from 'lucide-react';
import type { PublicGrowProfile } from '../../types/businessProfile';
import { parseGrowviaRole } from '../../types/growvia';
import type { AppSection } from '../../types/growviaApp';
import { useGrowviaApp } from '../app-state/GrowviaAppContext';
import { useAuth } from '../auth/AuthContext';
import { fetchPublicBusinessGrowProfile } from '../business-profile/businessProfileModulesService';
import { PublicGrowProfileView } from '../business-profile/components/PublicGrowProfileView';
import { useBusinesses } from '../businesses/BusinessContext';
import {
  DEMO_PRODUCT_CATEGORIES,
  PRODUCT_AVAILABILITY_STATUSES,
} from '../../types/demoMarketplace';
import { formatWholesaleInr } from '../marketplace/demoMarketplaceService';
import { ProductVisual } from '../marketplace/ProductVisual';
import { GROWVIA_ROLE_LABELS } from '../onboarding/activityDefinitions';
import {
  buildMixedMarketplaceFeed,
  fetchPublicRoleMarketplaceProducts,
  getRoleWebsitePath,
  getRoleWebsiteProductPath,
  ROLE_WEBSITE_DESCRIPTORS,
  type RoleMarketplaceProduct,
  submitRoleWebsiteEnquiry,
  WEBSITE_ELIGIBLE_ROLES,
  type WebsiteEligibleRole,
} from './roleWebsiteService';

type SortOption =
  | 'mixed'
  | 'newest'
  | 'price_asc'
  | 'price_desc'
  | 'moq_asc';

interface RoleMarketplaceCatalogProps {
  role: WebsiteEligibleRole;
  initialProductId?: string | null;
  syncUrlNavigation?: boolean;
  onNavigateInApp?: (section: AppSection) => void;
}

function getTrustBadgeLabel(level: string | null): string | null {
  if (level === 'trusted_wholesale_partner') return 'Trusted Trade Partner';
  if (level === 'wholesale_verified') return 'Verified Wholesale';
  if (level === 'basic_business_verified') return 'Verified Business';
  return null;
}

export function RoleMarketplaceCatalog({
  role,
  initialProductId = null,
  syncUrlNavigation = false,
  onNavigateInApp,
}: RoleMarketplaceCatalogProps) {
  const { user, profile } = useAuth();
  const { businessProfiles } = useBusinesses();
  const { addToCart, startOrOpenConversation } = useGrowviaApp();

  const descriptor = ROLE_WEBSITE_DESCRIPTORS[role];
  const isB2BRole = role === 'wholesaler' || role === 'manufacturer';
  const activeRole = parseGrowviaRole(profile?.active_role);

  const [products, setProducts] = useState<RoleMarketplaceProduct[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [sessionSeed] = useState<number>(() =>
    Math.floor(Date.now() % 100000)
  );
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [availabilityFilter, setAvailabilityFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortOption>('mixed');
  const [selectedProductId, setSelectedProductId] = useState<string | null>(
    initialProductId
  );

  // Cart feedback
  const [addedCartId, setAddedCartId] = useState<string | null>(null);

  // Owner Public Profile modal state
  const [profileModalTitle, setProfileModalTitle] = useState<string | null>(null);
  const [profileModalLoading, setProfileModalLoading] = useState<boolean>(false);
  const [profileModalData, setProfileModalData] =
    useState<PublicGrowProfile | null>(null);

  // Enquiry drawer / modal state
  const [enquiryTarget, setEnquiryTarget] =
    useState<RoleMarketplaceProduct | null>(null);
  const [visitorName, setVisitorName] = useState<string>(
    () => profile?.display_name?.trim() || ''
  );
  const [visitorContact, setVisitorContact] = useState<string>(
    () => user?.email || ''
  );
  const [visitorCompany, setVisitorCompany] = useState<string>('');
  const [requestedQuantity, setRequestedQuantity] = useState<string>('1');
  const [enquiryMessage, setEnquiryMessage] = useState<string>('');
  const [submittingEnquiry, setSubmittingEnquiry] = useState<boolean>(false);
  const [enquiryError, setEnquiryError] = useState<string | null>(null);
  const [enquirySuccess, setEnquirySuccess] = useState<string | null>(null);

  useEffect(() => {
    setSelectedProductId(initialProductId ?? null);
  }, [initialProductId, role]);

  useEffect(() => {
    setSelectedCategory('all');
    setAvailabilityFilter('all');
    setSearchQuery('');
    setSortBy('mixed');
    setEnquiryTarget(null);
    setEnquirySuccess(null);
    setEnquiryError(null);
  }, [role]);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    const res = await fetchPublicRoleMarketplaceProducts({
      role,
      ownedBusinesses: businessProfiles,
    });
    setProducts(res.products);
    setErrorMessage(res.errorMessage);
    setLoading(false);
  }, [businessProfiles, role]);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  const categories = useMemo(() => {
    const map = new Map<string, number>();
    for (const cat of DEMO_PRODUCT_CATEGORIES) {
      map.set(cat, 0);
    }
    for (const item of products) {
      map.set(item.category, (map.get(item.category) ?? 0) + 1);
    }
    return Array.from(map.entries())
      .filter(([, count]) => count > 0)
      .sort((a, b) => b[1] - a[1]);
  }, [products]);

  const mixedBase = useMemo(
    () => buildMixedMarketplaceFeed(products, sessionSeed),
    [products, sessionSeed]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const base = mixedBase.filter((item) => {
      if (selectedCategory !== 'all' && item.category !== selectedCategory) {
        return false;
      }
      if (
        availabilityFilter !== 'all' &&
        item.availability_status !== availabilityFilter
      ) {
        return false;
      }
      if (q) {
        const haystack = [
          item.name,
          item.category,
          item.subcategory ?? '',
          item.description,
          item.business_name,
          item.public_location_summary ?? '',
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'mixed') {
      return base;
    }
    const copy = [...base];
    if (sortBy === 'newest') {
      copy.sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    } else if (sortBy === 'price_asc') {
      copy.sort((a, b) => a.selling_price - b.selling_price);
    } else if (sortBy === 'price_desc') {
      copy.sort((a, b) => b.selling_price - a.selling_price);
    } else if (sortBy === 'moq_asc') {
      copy.sort(
        (a, b) => a.minimum_order_quantity - b.minimum_order_quantity
      );
    }
    return copy;
  }, [
    availabilityFilter,
    mixedBase,
    searchQuery,
    selectedCategory,
    sortBy,
  ]);

  const selectedProduct = useMemo(() => {
    if (!selectedProductId) return null;
    return products.find((p) => p.id === selectedProductId) ?? null;
  }, [products, selectedProductId]);

  const relatedProducts = useMemo(() => {
    if (!selectedProduct) return [];
    return mixedBase
      .filter(
        (p) =>
          p.id !== selectedProduct.id &&
          p.category === selectedProduct.category
      )
      .slice(0, 3);
  }, [mixedBase, selectedProduct]);

  function openProductDetail(product: RoleMarketplaceProduct) {
    setSelectedProductId(product.id);
    if (syncUrlNavigation && typeof window !== 'undefined' && window.history) {
      window.history.pushState(
        { growviaRoleWebsiteProduct: product.id },
        '',
        getRoleWebsiteProductPath(role, product.id)
      );
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function closeProductDetail() {
    setSelectedProductId(null);
    if (syncUrlNavigation && typeof window !== 'undefined' && window.history) {
      window.history.pushState(
        { growviaRoleWebsite: role },
        '',
        getRoleWebsitePath(role)
      );
    }
  }

  function openEnquiryModal(product: RoleMarketplaceProduct) {
    setEnquiryTarget(product);
    setEnquiryError(null);
    setEnquirySuccess(null);
    setRequestedQuantity(
      isB2BRole ? String(product.minimum_order_quantity) : '1'
    );
    setEnquiryMessage(
      role === 'wholesaler'
        ? `Interested in wholesale sourcing for "${product.name}" (MOQ ${product.minimum_order_quantity} units). Please share availability and trade terms.`
        : role === 'manufacturer'
          ? `Interested in manufacturing / OEM quote for "${product.name}" (Batch MOQ ${product.minimum_order_quantity} units). Please share production timeline and specifications.`
          : `Hi ${product.business_name}, I would like to enquire about "${product.name}".`
    );
  }

  async function openBusinessPublicProfile(product: RoleMarketplaceProduct) {
    setProfileModalTitle(product.business_name);
    setProfileModalData(null);
    setProfileModalLoading(true);
    const publicProfile = await fetchPublicBusinessGrowProfile(
      product.business_profile_id
    );
    setProfileModalData(publicProfile);
    setProfileModalLoading(false);
  }

  function handleAddToCart(product: RoleMarketplaceProduct) {
    addToCart({
      productId: product.id,
      name: product.name,
      price: product.selling_price,
      imageUrl: product.image_url,
      businessName: product.business_name,
      unitLabel: 'unit',
    });
    setAddedCartId(product.id);
    window.setTimeout(() => {
      setAddedCartId((curr) => (curr === product.id ? null : curr));
    }, 1500);
  }

  function handleMessageOwnerInApp(product: RoleMarketplaceProduct) {
    if (!onNavigateInApp) {
      openEnquiryModal(product);
      return;
    }
    startOrOpenConversation({
      counterparty_id: product.business_profile_id,
      counterparty_name: product.business_name,
      counterparty_role: product.business_role,
      counterparty_location: product.public_location_summary ?? 'India',
      subject: `${GROWVIA_ROLE_LABELS[role]} Enquiry: ${product.name}`,
      initial_message: `Hello ${product.business_name}, I saw "${product.name}" on the Growvia ${descriptor.shortLabel} and would like to connect.`,
      sender_role: activeRole ?? 'customer',
    });
    onNavigateInApp('messages');
  }

  async function handleSubmitEnquiry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!enquiryTarget) return;

    setSubmittingEnquiry(true);
    setEnquiryError(null);
    setEnquirySuccess(null);

    const parsedQty = requestedQuantity.trim()
      ? Number(requestedQuantity)
      : null;

    const res = await submitRoleWebsiteEnquiry({
      websiteRole: role,
      businessProfileId: enquiryTarget.business_profile_id,
      ownerId: enquiryTarget.owner_id,
      productId: enquiryTarget.id,
      productName: enquiryTarget.name,
      visitorName,
      visitorContact,
      visitorCompany,
      requestedQuantity:
        parsedQty && Number.isFinite(parsedQty) && parsedQty >= 1
          ? Math.floor(parsedQty)
          : null,
      message: enquiryMessage,
    });

    setSubmittingEnquiry(false);

    if (!res.ok) {
      setEnquiryError(res.errorMessage ?? 'Unable to send your enquiry.');
      return;
    }

    setEnquirySuccess(
      `Enquiry sent directly to ${enquiryTarget.business_name}.`
    );
  }

  // Dedicated Product Detail View
  if (selectedProduct) {
    const trustLabel = getTrustBadgeLabel(selectedProduct.verified_trust_level);

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={closeProductDetail}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4 text-emerald-700" />
            <span>Back to {descriptor.shortLabel}</span>
          </button>

          <span className="text-xs font-medium text-slate-500">
            {descriptor.shortLabel} · {selectedProduct.category}
          </span>
        </div>

        <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="grid grid-cols-1 lg:grid-cols-12">
            <div className="lg:col-span-6 bg-slate-100 border-b lg:border-b-0 lg:border-r border-slate-200">
              <ProductVisual
                imageUrl={selectedProduct.image_url}
                productName={selectedProduct.name}
                category={selectedProduct.category}
                className="aspect-[4/3] w-full h-full"
              />
            </div>

            <div className="lg:col-span-6 p-6 sm:p-8 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="font-semibold text-emerald-800">
                    {GROWVIA_ROLE_LABELS[selectedProduct.business_role]} Listing
                  </span>
                  <span>·</span>
                  <span>{selectedProduct.category}</span>
                  {selectedProduct.subcategory && (
                    <>
                      <span>·</span>
                      <span>{selectedProduct.subcategory}</span>
                    </>
                  )}
                </div>

                <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                  {selectedProduct.name}
                </h1>

                <p className="text-sm leading-relaxed text-slate-600">
                  {selectedProduct.description ||
                    `Published on the shared Growvia ${descriptor.shortLabel} by ${selectedProduct.business_name}.`}
                </p>

                <dl className="grid grid-cols-2 gap-4 border-y border-slate-200 py-4">
                  <div>
                    <dt className="text-xs font-medium text-slate-500">
                      {role === 'manufacturer'
                        ? 'Factory Base Price'
                        : role === 'wholesaler'
                          ? 'Listed Trade Reference'
                          : 'Listed Price'}
                    </dt>
                    <dd className="mt-0.5 text-xl font-bold text-slate-900 tabular-nums">
                      {formatWholesaleInr(selectedProduct.selling_price)}
                    </dd>
                  </div>

                  {isB2BRole ? (
                    <div>
                      <dt className="text-xs font-medium text-slate-500">
                        Minimum Order Quantity
                      </dt>
                      <dd className="mt-0.5 text-xl font-bold text-slate-900 tabular-nums">
                        {selectedProduct.minimum_order_quantity} units
                      </dd>
                    </div>
                  ) : (
                    <div>
                      <dt className="text-xs font-medium text-slate-500">
                        Availability
                      </dt>
                      <dd className="mt-0.5 text-sm font-semibold text-emerald-800">
                        {selectedProduct.availability_status}
                      </dd>
                    </div>
                  )}

                  {isB2BRole && (
                    <div>
                      <dt className="text-xs font-medium text-slate-500">
                        Supply Readiness
                      </dt>
                      <dd className="mt-0.5 text-sm font-semibold text-slate-900">
                        {selectedProduct.availability_status}
                      </dd>
                    </div>
                  )}

                  {selectedProduct.product_type && (
                    <div>
                      <dt className="text-xs font-medium text-slate-500">
                        Listing Type
                      </dt>
                      <dd className="mt-0.5 text-sm font-medium capitalize text-slate-900">
                        {selectedProduct.product_type}
                      </dd>
                    </div>
                  )}
                </dl>

                {role === 'manufacturer' &&
                  selectedProduct.specifications_summary && (
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                      <p className="text-xs font-semibold text-slate-900">
                        Production &amp; OEM Specifications
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-slate-700">
                        {selectedProduct.specifications_summary}
                      </p>
                    </div>
                  )}

                {role === 'wholesaler' && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 flex items-start gap-2.5">
                    <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-800" />
                    <p className="text-xs leading-relaxed text-amber-950">
                      Confidential bulk rate tiers, warehouse dispatch hubs, and
                      trade WhatsApp lines stay protected until connected inside
                      Growvia. Send a sourcing enquiry below to connect with{' '}
                      {selectedProduct.business_name}.
                    </p>
                  </div>
                )}

                {/* Original Business Attribution Card */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                        Original {GROWVIA_ROLE_LABELS[selectedProduct.business_role]}{' '}
                        Owner
                      </p>
                      <p className="mt-0.5 text-sm font-bold text-slate-900 flex items-center gap-1.5">
                        <Building2 className="h-4 w-4 text-emerald-700 shrink-0" />
                        <span>{selectedProduct.business_name}</span>
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                        {selectedProduct.public_location_summary && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5 text-slate-400" />
                            {selectedProduct.public_location_summary}
                          </span>
                        )}
                        {trustLabel && (
                          <span className="inline-flex items-center gap-1 font-medium text-emerald-800">
                            <ShieldCheck className="h-3.5 w-3.5" />
                            {trustLabel}
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => void openBusinessPublicProfile(selectedProduct)}
                      className="inline-flex min-h-[34px] items-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                    >
                      View Business Profile
                    </button>
                  </div>

                  {(selectedProduct.public_phone ||
                    selectedProduct.public_email ||
                    selectedProduct.public_website_url) && (
                    <div className="flex flex-wrap gap-3 border-t border-slate-200/80 pt-2.5 text-xs text-slate-700">
                      {selectedProduct.public_phone && (
                        <a
                          href={`tel:${selectedProduct.public_phone}`}
                          className="inline-flex items-center gap-1 hover:text-emerald-800"
                        >
                          <Phone className="h-3.5 w-3.5 text-emerald-700" />
                          <span>{selectedProduct.public_phone}</span>
                        </a>
                      )}
                      {selectedProduct.public_email && (
                        <a
                          href={`mailto:${selectedProduct.public_email}`}
                          className="inline-flex items-center gap-1 hover:text-emerald-800"
                        >
                          <Mail className="h-3.5 w-3.5 text-emerald-700" />
                          <span>{selectedProduct.public_email}</span>
                        </a>
                      )}
                      {selectedProduct.public_website_url && (
                        <a
                          href={selectedProduct.public_website_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 hover:text-emerald-800"
                        >
                          <ExternalLink className="h-3.5 w-3.5 text-emerald-700" />
                          <span>Business Site</span>
                        </a>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Role-Appropriate Actions */}
              <div className="flex flex-wrap gap-2.5 pt-2">
                {!isB2BRole && user && (
                  <button
                    type="button"
                    onClick={() => handleAddToCart(selectedProduct)}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
                  >
                    <ShoppingBag className="h-4 w-4" />
                    <span>
                      {addedCartId === selectedProduct.id
                        ? 'Added to Cart'
                        : 'Add to Cart'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => openEnquiryModal(selectedProduct)}
                  className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition-colors ${
                    !isB2BRole && user
                      ? 'border border-slate-300 bg-white text-slate-900 hover:bg-slate-50'
                      : 'bg-emerald-700 text-white hover:bg-emerald-800'
                  }`}
                >
                  <Send className="h-4 w-4" />
                  <span>{descriptor.primaryActionLabel}</span>
                </button>

                {user && onNavigateInApp && (
                  <button
                    type="button"
                    onClick={() => handleMessageOwnerInApp(selectedProduct)}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    <MessageSquare className="h-4 w-4 text-emerald-700" />
                    <span>Message in Growvia</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </article>

        {relatedProducts.length > 0 && (
          <section className="space-y-4">
            <h2 className="text-base font-bold text-slate-900">
              More in {selectedProduct.category}
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {relatedProducts.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => openProductDetail(item)}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-white text-left transition-colors hover:border-emerald-300"
                >
                  <ProductVisual
                    imageUrl={item.image_url}
                    productName={item.name}
                    category={item.category}
                    className="aspect-[4/3] w-full"
                  />
                  <div className="p-4 space-y-1">
                    <p className="text-[11px] font-medium text-emerald-800">
                      {item.business_name}
                    </p>
                    <h3 className="text-sm font-bold text-slate-900 truncate">
                      {item.name}
                    </h3>
                    <p className="text-sm font-bold text-slate-900 tabular-nums">
                      {formatWholesaleInr(item.selling_price)}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {enquiryTarget && (
          <EnquiryModal
            product={enquiryTarget}
            role={role}
            visitorName={visitorName}
            visitorContact={visitorContact}
            visitorCompany={visitorCompany}
            requestedQuantity={requestedQuantity}
            enquiryMessage={enquiryMessage}
            submitting={submittingEnquiry}
            errorMessage={enquiryError}
            successMessage={enquirySuccess}
            onChangeVisitorName={setVisitorName}
            onChangeVisitorContact={setVisitorContact}
            onChangeVisitorCompany={setVisitorCompany}
            onChangeRequestedQuantity={setRequestedQuantity}
            onChangeMessage={setEnquiryMessage}
            onSubmit={handleSubmitEnquiry}
            onClose={() => setEnquiryTarget(null)}
          />
        )}

        {profileModalTitle && (
          <OwnerProfileModal
            title={profileModalTitle}
            loading={profileModalLoading}
            publicProfile={profileModalData}
            onClose={() => setProfileModalTitle(null)}
          />
        )}
      </div>
    );
  }

  // Main Shared Role Marketplace Feed
  return (
    <div className="space-y-6">
      {/* Shared Role Website Hero */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-emerald-700">
              <Globe className="h-3.5 w-3.5" />
              <span>{descriptor.subtitle}</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              {descriptor.title}
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-slate-600">
              {descriptor.description}
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadProducts()}
            disabled={loading}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 self-start rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Feed</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
          <span>
            <strong className="text-slate-900 tabular-nums">
              {products.length}
            </strong>{' '}
            published {GROWVIA_ROLE_LABELS[role].toLowerCase()} listings
          </span>
          <span>Audience: {descriptor.buyerAudience}</span>
          <span className="inline-flex items-center gap-1 text-slate-600">
            <Lock className="h-3.5 w-3.5 text-emerald-700" />
            {descriptor.privacySummary}
          </span>
        </div>
      </section>

      {/* Search, Category Navigation & Sorting */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-6">
            <label htmlFor={`role-web-search-${role}`} className="sr-only">
              Search {descriptor.shortLabel}
            </label>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id={`role-web-search-${role}`}
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Search ${GROWVIA_ROLE_LABELS[role].toLowerCase()} products, categories, or businesses...`}
              className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50/70 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>

          <div className="md:col-span-3">
            <label htmlFor={`role-web-avail-${role}`} className="sr-only">
              Filter by availability
            </label>
            <select
              id={`role-web-avail-${role}`}
              value={availabilityFilter}
              onChange={(e) => setAvailabilityFilter(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 focus:border-emerald-700 focus:outline-none"
            >
              <option value="all">All Availability</option>
              {PRODUCT_AVAILABILITY_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label htmlFor={`role-web-sort-${role}`} className="sr-only">
              Sort products
            </label>
            <div className="relative">
              <SlidersHorizontal className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <select
                id={`role-web-sort-${role}`}
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="h-11 w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 text-xs font-medium text-slate-800 focus:border-emerald-700 focus:outline-none"
              >
                <option value="mixed">Sort: Mixed Marketplace Feed</option>
                <option value="newest">Sort: Newest Listings</option>
                <option value="price_asc">Sort: Price Low to High</option>
                <option value="price_desc">Sort: Price High to Low</option>
                {isB2BRole && (
                  <option value="moq_asc">Sort: Lowest MOQ</option>
                )}
              </select>
            </div>
          </div>
        </div>

        {/* Category Navigation Strip */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`min-h-[36px] rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              selectedCategory === 'all'
                ? 'border-emerald-700 bg-emerald-700 text-white'
                : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
          >
            All Categories · Mixed ({products.length})
          </button>

          {categories.map(([cat, count]) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`min-h-[36px] rounded-lg border px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'border-emerald-700 bg-emerald-50 font-semibold text-emerald-950'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {cat} ({count})
              </button>
            );
          })}
        </div>
      </section>

      {errorMessage && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-900"
        >
          {errorMessage}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
          <Loader2 className="mx-auto h-6 w-6 animate-spin text-emerald-700" />
          <p className="mt-3 text-sm font-medium text-slate-600">
            Loading {descriptor.shortLabel} catalog...
          </p>
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center space-y-3">
          <Package className="mx-auto h-8 w-8 text-slate-400" />
          <div className="space-y-1">
            <h2 className="text-base font-bold text-slate-900">
              {products.length === 0
                ? `No published ${GROWVIA_ROLE_LABELS[role].toLowerCase()} products yet`
                : 'No products match your filters'}
            </h2>
            <p className="mx-auto max-w-md text-xs leading-relaxed text-slate-600">
              {products.length === 0
                ? `Products published by any Growvia ${GROWVIA_ROLE_LABELS[role].toLowerCase()} with public visibility appear here automatically.`
                : 'Try clearing your search query or switching back to All Categories.'}
            </p>
          </div>
          {products.length > 0 ? (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('all');
                setAvailabilityFilter('all');
              }}
              className="inline-flex min-h-[38px] items-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              Reset Filters
            </button>
          ) : (
            onNavigateInApp && (
              <button
                type="button"
                onClick={() => onNavigateInApp('products')}
                className="inline-flex min-h-[38px] items-center rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                Publish Your First Listing
              </button>
            )
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredProducts.map((item) => {
            const trustLabel = getTrustBadgeLabel(item.verified_trust_level);

            return (
              <article
                key={item.id}
                className="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white transition-colors hover:border-emerald-300"
              >
                <div>
                  <button
                    type="button"
                    onClick={() => openProductDetail(item)}
                    className="block w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                  >
                    <ProductVisual
                      imageUrl={item.image_url}
                      productName={item.name}
                      category={item.category}
                      className="aspect-[4/3] w-full"
                    />
                  </button>

                  <div className="p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span className="font-semibold text-emerald-800 truncate">
                        {item.category}
                      </span>
                      <span className="shrink-0">
                        {item.availability_status}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => openProductDetail(item)}
                      className="block text-left"
                    >
                      <h2 className="text-base font-bold text-slate-900 hover:text-emerald-800 line-clamp-1">
                        {item.name}
                      </h2>
                    </button>

                    <p className="text-xs leading-relaxed text-slate-600 line-clamp-2">
                      {item.description ||
                        `Published by ${item.business_name} on Growvia.`}
                    </p>

                    {/* Owner Attribution */}
                    <div className="border-t border-slate-100 pt-2.5 space-y-1">
                      <button
                        type="button"
                        onClick={() => void openBusinessPublicProfile(item)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 hover:text-emerald-800"
                      >
                        <Building2 className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
                        <span className="truncate">{item.business_name}</span>
                      </button>

                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-slate-500">
                        {item.public_location_summary && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3" />
                            {item.public_location_summary}
                          </span>
                        )}
                        {trustLabel && (
                          <span className="inline-flex items-center gap-1 text-emerald-800 font-medium">
                            <ShieldCheck className="h-3 w-3" />
                            {trustLabel}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="border-t border-slate-100 bg-slate-50/50 p-4 space-y-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <div>
                      <span className="text-lg font-bold text-slate-900 tabular-nums">
                        {formatWholesaleInr(item.selling_price)}
                      </span>
                      {isB2BRole && (
                        <span className="ml-2 text-xs font-semibold text-slate-600 tabular-nums">
                          · MOQ {item.minimum_order_quantity}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => openProductDetail(item)}
                      className="text-xs font-semibold text-emerald-800 hover:underline"
                    >
                      Details
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    {!isB2BRole && user && (
                      <button
                        type="button"
                        onClick={() => handleAddToCart(item)}
                        className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                      >
                        <ShoppingBag className="h-3.5 w-3.5" />
                        <span>
                          {addedCartId === item.id ? 'Added' : 'Add to Cart'}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => openEnquiryModal(item)}
                      className={`inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                        !isB2BRole && user
                          ? 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                          : 'bg-emerald-700 text-white hover:bg-emerald-800'
                      }`}
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>
                        {isB2BRole ? 'Enquire' : 'Contact'}
                      </span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {enquiryTarget && (
        <EnquiryModal
          product={enquiryTarget}
          role={role}
          visitorName={visitorName}
          visitorContact={visitorContact}
          visitorCompany={visitorCompany}
          requestedQuantity={requestedQuantity}
          enquiryMessage={enquiryMessage}
          submitting={submittingEnquiry}
          errorMessage={enquiryError}
          successMessage={enquirySuccess}
          onChangeVisitorName={setVisitorName}
          onChangeVisitorContact={setVisitorContact}
          onChangeVisitorCompany={setVisitorCompany}
          onChangeRequestedQuantity={setRequestedQuantity}
          onChangeMessage={setEnquiryMessage}
          onSubmit={handleSubmitEnquiry}
          onClose={() => setEnquiryTarget(null)}
        />
      )}

      {profileModalTitle && (
        <OwnerProfileModal
          title={profileModalTitle}
          loading={profileModalLoading}
          publicProfile={profileModalData}
          onClose={() => setProfileModalTitle(null)}
        />
      )}
    </div>
  );
}

function EnquiryModal({
  product,
  role,
  visitorName,
  visitorContact,
  visitorCompany,
  requestedQuantity,
  enquiryMessage,
  submitting,
  errorMessage,
  successMessage,
  onChangeVisitorName,
  onChangeVisitorContact,
  onChangeVisitorCompany,
  onChangeRequestedQuantity,
  onChangeMessage,
  onSubmit,
  onClose,
}: {
  product: RoleMarketplaceProduct;
  role: WebsiteEligibleRole;
  visitorName: string;
  visitorContact: string;
  visitorCompany: string;
  requestedQuantity: string;
  enquiryMessage: string;
  submitting: boolean;
  errorMessage: string | null;
  successMessage: string | null;
  onChangeVisitorName: (val: string) => void;
  onChangeVisitorContact: (val: string) => void;
  onChangeVisitorCompany: (val: string) => void;
  onChangeRequestedQuantity: (val: string) => void;
  onChangeMessage: (val: string) => void;
  onSubmit: (e: FormEvent<HTMLFormElement>) => Promise<void>;
  onClose: () => void;
}) {
  const isB2B = role === 'wholesaler' || role === 'manufacturer';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Enquire with ${product.business_name}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
              Direct {GROWVIA_ROLE_LABELS[role]} Enquiry
            </p>
            <h2 className="text-base font-bold text-slate-900">
              Contact {product.business_name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close enquiry dialog"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={(e) => void onSubmit(e)} className="p-5 space-y-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
            <p className="font-semibold text-slate-900">{product.name}</p>
            <p className="mt-0.5 text-slate-600">
              {formatWholesaleInr(product.selling_price)}
              {isB2B ? ` · MOQ ${product.minimum_order_quantity} units` : ''} ·{' '}
              {product.business_name}
            </p>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900"
            >
              {errorMessage}
            </div>
          )}

          {successMessage ? (
            <div className="space-y-4">
              <div
                role="status"
                className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs font-medium text-emerald-950 flex items-start gap-2.5"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                <span>{successMessage}</span>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-full rounded-xl bg-emerald-700 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                Done
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="web-enq-name"
                    className="mb-1 block text-xs font-medium text-slate-700"
                  >
                    Your name <span className="text-rose-700">*</span>
                  </label>
                  <input
                    id="web-enq-name"
                    type="text"
                    required
                    value={visitorName}
                    onChange={(e) => onChangeVisitorName(e.target.value)}
                    placeholder="Full name"
                    className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="web-enq-contact"
                    className="mb-1 block text-xs font-medium text-slate-700"
                  >
                    Phone or email <span className="text-rose-700">*</span>
                  </label>
                  <input
                    id="web-enq-contact"
                    type="text"
                    required
                    value={visitorContact}
                    onChange={(e) => onChangeVisitorContact(e.target.value)}
                    placeholder="+91... or email"
                    className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                  />
                </div>

                {isB2B && (
                  <>
                    <div>
                      <label
                        htmlFor="web-enq-company"
                        className="mb-1 block text-xs font-medium text-slate-700"
                      >
                        Business name (optional)
                      </label>
                      <input
                        id="web-enq-company"
                        type="text"
                        value={visitorCompany}
                        onChange={(e) => onChangeVisitorCompany(e.target.value)}
                        placeholder="Store / firm name"
                        className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="web-enq-qty"
                        className="mb-1 block text-xs font-medium text-slate-700"
                      >
                        Estimated quantity
                      </label>
                      <input
                        id="web-enq-qty"
                        type="number"
                        min={1}
                        value={requestedQuantity}
                        onChange={(e) =>
                          onChangeRequestedQuantity(e.target.value)
                        }
                        className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 tabular-nums focus:border-emerald-700 focus:outline-none"
                      />
                    </div>
                  </>
                )}
              </div>

              <div>
                <label
                  htmlFor="web-enq-msg"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Enquiry details <span className="text-rose-700">*</span>
                </label>
                <textarea
                  id="web-enq-msg"
                  rows={3}
                  required
                  value={enquiryMessage}
                  onChange={(e) => onChangeMessage(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-700 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                >
                  {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>{submitting ? 'Sending...' : 'Send Enquiry'}</span>
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
}

function OwnerProfileModal({
  title,
  loading,
  publicProfile,
  onClose,
}: {
  title: string;
  loading: boolean;
  publicProfile: PublicGrowProfile | null;
  onClose: () => void;
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${title} public business profile`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
    >
      <div className="max-h-[85vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4">
          <h2 className="text-base font-bold text-slate-900">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile dialog"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5">
          {loading ? (
            <div className="py-10 text-center text-sm text-slate-600">
              <Loader2 className="mx-auto h-5 w-5 animate-spin text-emerald-700" />
              <p className="mt-2">Loading public business profile...</p>
            </div>
          ) : publicProfile ? (
            <PublicGrowProfileView profile={publicProfile} />
          ) : (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-600">
              This business has not published an expanded Public GrowProfile yet.
              You can still contact them directly using the product enquiry form.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface PublicRoleWebsitePageProps {
  role: WebsiteEligibleRole;
  initialProductId?: string | null;
}

export default function PublicRoleWebsitePage({
  role,
  initialProductId = null,
}: PublicRoleWebsitePageProps) {
  const { user } = useAuth();
  const [activeRole, setActiveRole] = useState<WebsiteEligibleRole>(role);

  useEffect(() => {
    setActiveRole(role);
  }, [role]);

  function handleSwitchRoleMarketplace(nextRole: WebsiteEligibleRole) {
    setActiveRole(nextRole);
    if (typeof window !== 'undefined' && window.history) {
      window.history.pushState(
        { growviaRoleWebsite: nextRole },
        '',
        getRoleWebsitePath(nextRole)
      );
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  return (
    <div className="min-h-screen bg-[#f8faf9] text-slate-900 flex flex-col">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <a
              href="/"
              className="flex items-center gap-2 text-left rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-800 text-white">
                <Store className="h-4 w-4" />
              </span>
              <span className="text-base font-bold tracking-tight text-slate-900">
                Growvia
              </span>
            </a>

            <span className="hidden sm:inline text-slate-300">/</span>

            <span className="text-xs font-semibold text-emerald-800">
              {ROLE_WEBSITE_DESCRIPTORS[activeRole].shortLabel}
            </span>
          </div>

          <nav
            aria-label="Role marketplace websites"
            className="flex items-center gap-1 overflow-x-auto no-scrollbar"
          >
            {WEBSITE_ELIGIBLE_ROLES.map((r) => {
              const selected = r === activeRole;
              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => handleSwitchRoleMarketplace(r)}
                  className={`min-h-[34px] rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                    selected
                      ? 'bg-emerald-700 text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {GROWVIA_ROLE_LABELS[r]}
                </button>
              );
            })}

            <a
              href="/"
              className="ml-2 inline-flex min-h-[34px] items-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
            >
              {user ? 'Open App' : 'Sign in'}
            </a>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        <RoleMarketplaceCatalog
          role={activeRole}
          initialProductId={initialProductId}
          syncUrlNavigation
        />
      </main>
    </div>
  );
}
