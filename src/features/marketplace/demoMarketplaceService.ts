import type {
  DemoConnectionRequest,
  DemoConnectionStatus,
  DemoProduct,
  DemoProductInput,
  DemoSupplier,
} from '../../types/demoMarketplace';
import type { BusinessProfileModulesBundle } from '../../types/businessProfile';
import type { BusinessProfile } from '../../types/growvia';
import {
  buildPublicGrowProfile,
  sanitizeHttpUrl,
} from '../business-profile/businessProfileModulesService';
import {
  resolveProductImageSrc,
  SEEDED_DEMO_PRODUCTS,
  SEEDED_DEMO_SUPPLIERS,
} from './demoMarketplaceSeed';

const DEMO_PRODUCTS_STORAGE_KEY = 'growvia:demo-marketplace:products:v1';
const DEMO_CONNECTIONS_STORAGE_KEY = 'growvia:demo-marketplace:connections:v1';

function createClientId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function readStorageArray<T>(key: string): T[] {
  if (typeof window === 'undefined' || !window.localStorage) {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function writeStorageArray<T>(key: string, items: readonly T[]): { ok: boolean; errorMessage: string | null } {
  if (typeof window === 'undefined' || !window.localStorage) {
    return {
      ok: false,
      errorMessage: 'Browser localStorage is unavailable in this environment.',
    };
  }
  try {
    window.localStorage.setItem(key, JSON.stringify(items));
    return { ok: true, errorMessage: null };
  } catch {
    return {
      ok: false,
      errorMessage: 'Unable to save demo marketplace data to localStorage.',
    };
  }
}

export function isValidProductImageInput(rawValue: string | null | undefined): boolean {
  if (!rawValue || !rawValue.trim()) return true;
  const trimmed = rawValue.trim();
  if (trimmed.startsWith('preset:')) {
    return resolveProductImageSrc(trimmed) !== trimmed;
  }
  return sanitizeHttpUrl(trimmed) !== null;
}

export function normalizeProductImageForStorage(rawValue: string | null | undefined): string | null {
  if (!rawValue || !rawValue.trim()) return null;
  const trimmed = rawValue.trim();
  if (trimmed.startsWith('preset:')) {
    return resolveProductImageSrc(trimmed) !== trimmed ? trimmed : null;
  }
  return sanitizeHttpUrl(trimmed);
}

export function loadUserDemoProducts(): DemoProduct[] {
  const stored = readStorageArray<DemoProduct>(DEMO_PRODUCTS_STORAGE_KEY);
  return stored.filter(
    (item) =>
      item &&
      typeof item.id === 'string' &&
      typeof item.supplier_id === 'string' &&
      typeof item.owner_id === 'string' &&
      !item.is_demo_seeded
  );
}

export function saveWholesalerDemoProduct(params: {
  supplier: BusinessProfile;
  expectedUserId: string;
  productId?: string;
  input: DemoProductInput;
}): { ok: boolean; product: DemoProduct | null; errorMessage: string | null } {
  if (params.supplier.owner_id !== params.expectedUserId) {
    return {
      ok: false,
      product: null,
      errorMessage: 'You can only manage products for your own wholesaler business.',
    };
  }

  if (params.supplier.role !== 'wholesaler') {
    return {
      ok: false,
      product: null,
      errorMessage: 'Switch to a wholesaler business profile to manage wholesale products.',
    };
  }

  const trimmedName = params.input.name.trim();
  const trimmedCategory = params.input.category.trim();
  const trimmedUnit = params.input.unit_label.trim();

  if (trimmedName.length < 2) {
    return {
      ok: false,
      product: null,
      errorMessage: 'Product name must be at least 2 characters.',
    };
  }
  if (!trimmedCategory) {
    return {
      ok: false,
      product: null,
      errorMessage: 'Select or enter a product category.',
    };
  }
  if (!Number.isFinite(params.input.wholesale_price) || params.input.wholesale_price <= 0) {
    return {
      ok: false,
      product: null,
      errorMessage: 'Wholesale price must be greater than 0.',
    };
  }
  if (!trimmedUnit) {
    return {
      ok: false,
      product: null,
      errorMessage: 'Unit label (for example: kg, piece, carton) is required.',
    };
  }
  if (!Number.isInteger(params.input.moq) || params.input.moq < 1) {
    return {
      ok: false,
      product: null,
      errorMessage: 'Minimum order quantity (MOQ) must be a whole number of at least 1.',
    };
  }
  if (!isValidProductImageInput(params.input.image_url)) {
    return {
      ok: false,
      product: null,
      errorMessage: 'Product image URL must start with http:// or https://, or use a studio preset.',
    };
  }

  const current = loadUserDemoProducts();
  const now = new Date().toISOString();

  if (params.productId) {
    const existing = current.find((item) => item.id === params.productId);
    if (!existing) {
      return {
        ok: false,
        product: null,
        errorMessage: 'Product record was not found or belongs to another supplier.',
      };
    }
    if (
      existing.owner_id !== params.expectedUserId ||
      existing.supplier_id !== params.supplier.id ||
      existing.is_demo_seeded
    ) {
      return {
        ok: false,
        product: null,
        errorMessage: 'You cannot edit products belonging to another supplier.',
      };
    }

    const updated: DemoProduct = {
      ...existing,
      name: trimmedName,
      category: trimmedCategory,
      description: params.input.description.trim(),
      image_url: normalizeProductImageForStorage(params.input.image_url),
      wholesale_price: Math.round(params.input.wholesale_price * 100) / 100,
      unit_label: trimmedUnit,
      moq: params.input.moq,
      is_published: params.input.is_published,
      updated_at: now,
    };

    const nextList = current.map((item) => (item.id === updated.id ? updated : item));
    const saved = writeStorageArray(DEMO_PRODUCTS_STORAGE_KEY, nextList);
    if (!saved.ok) {
      return { ok: false, product: null, errorMessage: saved.errorMessage };
    }
    return { ok: true, product: updated, errorMessage: null };
  }

  const created: DemoProduct = {
    id: createClientId('prod'),
    supplier_id: params.supplier.id,
    owner_id: params.expectedUserId,
    name: trimmedName,
    category: trimmedCategory,
    description: params.input.description.trim(),
    image_url: normalizeProductImageForStorage(params.input.image_url),
    wholesale_price: Math.round(params.input.wholesale_price * 100) / 100,
    unit_label: trimmedUnit,
    moq: params.input.moq,
    is_published: params.input.is_published,
    is_demo_seeded: false,
    created_at: now,
    updated_at: now,
  };

  const saved = writeStorageArray(DEMO_PRODUCTS_STORAGE_KEY, [created, ...current]);
  if (!saved.ok) {
    return { ok: false, product: null, errorMessage: saved.errorMessage };
  }
  return { ok: true, product: created, errorMessage: null };
}

export function deleteWholesalerDemoProduct(params: {
  supplier: BusinessProfile;
  expectedUserId: string;
  productId: string;
}): { ok: boolean; errorMessage: string | null } {
  if (params.supplier.owner_id !== params.expectedUserId) {
    return {
      ok: false,
      errorMessage: 'You can only delete products for your own wholesaler business.',
    };
  }

  const current = loadUserDemoProducts();
  const existing = current.find((item) => item.id === params.productId);
  if (!existing) {
    return {
      ok: false,
      errorMessage: 'Product not found or cannot be deleted.',
    };
  }

  if (
    existing.owner_id !== params.expectedUserId ||
    existing.supplier_id !== params.supplier.id ||
    existing.is_demo_seeded
  ) {
    return {
      ok: false,
      errorMessage: 'You cannot delete products belonging to another supplier.',
    };
  }

  const nextList = current.filter((item) => item.id !== params.productId);
  return writeStorageArray(DEMO_PRODUCTS_STORAGE_KEY, nextList);
}

export function loadDemoConnectionRequests(): DemoConnectionRequest[] {
  const stored = readStorageArray<DemoConnectionRequest>(DEMO_CONNECTIONS_STORAGE_KEY);
  return stored.filter(
    (item) =>
      item &&
      typeof item.id === 'string' &&
      typeof item.supplier_id === 'string' &&
      typeof item.retailer_user_id === 'string'
  );
}

export function createDemoConnectionRequest(params: {
  retailerUserId: string;
  retailerBusiness: BusinessProfile | null;
  retailerDisplayName: string;
  supplier: DemoSupplier;
  product: DemoProduct | null;
  message: string;
}): { ok: boolean; request: DemoConnectionRequest | null; errorMessage: string | null } {
  const trimmedMessage = params.message.trim();
  if (trimmedMessage.length < 5) {
    return {
      ok: false,
      request: null,
      errorMessage: 'Enter a brief inquiry message (at least 5 characters) before sending.',
    };
  }

  const current = loadDemoConnectionRequests();
  const existingActive = current.find(
    (req) =>
      req.retailer_user_id === params.retailerUserId &&
      req.supplier_id === params.supplier.id &&
      (req.retailer_business_id ?? null) === (params.retailerBusiness?.id ?? null) &&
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

  const now = new Date().toISOString();
  const created: DemoConnectionRequest = {
    id: createClientId('conn'),
    retailer_user_id: params.retailerUserId,
    retailer_business_id: params.retailerBusiness?.id ?? null,
    retailer_business_name:
      params.retailerBusiness?.business_name ?? `${params.retailerDisplayName} (Retailer Account)`,
    retailer_location: params.retailerBusiness?.location ?? null,
    retailer_is_demo_seeded: false,
    supplier_id: params.supplier.id,
    supplier_name: params.supplier.business_name,
    supplier_owner_id: params.supplier.owner_id,
    supplier_is_demo_seeded: params.supplier.is_demo_seeded,
    product_id: params.product?.id ?? null,
    product_name: params.product?.name ?? null,
    message: trimmedMessage,
    status: 'pending',
    response_note: null,
    created_at: now,
    updated_at: now,
  };

  const saved = writeStorageArray(DEMO_CONNECTIONS_STORAGE_KEY, [created, ...current]);
  if (!saved.ok) {
    return { ok: false, request: null, errorMessage: saved.errorMessage };
  }

  return { ok: true, request: created, errorMessage: null };
}

export function createSampleIncomingDemoRequestForWholesaler(params: {
  supplier: BusinessProfile;
  expectedUserId: string;
  product: DemoProduct | null;
}): { ok: boolean; request: DemoConnectionRequest | null; errorMessage: string | null } {
  if (params.supplier.owner_id !== params.expectedUserId) {
    return {
      ok: false,
      request: null,
      errorMessage: 'Selected wholesaler business is not owned by your account.',
    };
  }

  const current = loadDemoConnectionRequests();
  const sampleNames = [
    { name: 'Kaveri Fresh Mart (Demo Retailer)', city: 'Mysuru, Karnataka' },
    { name: 'Metro Corner Provisions (Demo Retailer)', city: 'Nagpur, Maharashtra' },
    { name: 'Sahyadri Retail Hub (Demo Retailer)', city: 'Nashik, Maharashtra' },
  ];
  const pick = sampleNames[current.length % sampleNames.length];
  const now = new Date().toISOString();

  const created: DemoConnectionRequest = {
    id: createClientId('conn-demo'),
    retailer_user_id: 'demo-sample-retailer',
    retailer_business_id: `demo-retailer-${(current.length % 3) + 1}`,
    retailer_business_name: pick.name,
    retailer_location: pick.city,
    retailer_is_demo_seeded: true,
    supplier_id: params.supplier.id,
    supplier_name: params.supplier.business_name,
    supplier_owner_id: params.supplier.owner_id,
    supplier_is_demo_seeded: false,
    product_id: params.product?.id ?? null,
    product_name: params.product?.name ?? null,
    message: params.product
      ? `Demo inquiry: Interested in regular monthly wholesale supply of "${params.product.name}" at MOQ ${params.product.moq} ${params.product.unit_label}. Please share trade terms.`
      : `Demo inquiry: Looking to connect with ${params.supplier.business_name} for bulk wholesale sourcing in ${pick.city}.`,
    status: 'pending',
    response_note: null,
    created_at: now,
    updated_at: now,
  };

  const saved = writeStorageArray(DEMO_CONNECTIONS_STORAGE_KEY, [created, ...current]);
  if (!saved.ok) {
    return { ok: false, request: null, errorMessage: saved.errorMessage };
  }

  return { ok: true, request: created, errorMessage: null };
}

export function respondToDemoConnectionRequest(params: {
  requestId: string;
  actorUserId: string;
  nextStatus: Exclude<DemoConnectionStatus, 'pending'>;
  responseNote?: string;
  allowDemoSupplierSimulation?: boolean;
}): { ok: boolean; request: DemoConnectionRequest | null; errorMessage: string | null } {
  const current = loadDemoConnectionRequests();
  const target = current.find((item) => item.id === params.requestId);
  if (!target) {
    return {
      ok: false,
      request: null,
      errorMessage: 'Connection request could not be found.',
    };
  }

  const isSupplierOwner = target.supplier_owner_id === params.actorUserId;
  const canSimulateSeeded =
    Boolean(params.allowDemoSupplierSimulation) &&
    target.supplier_is_demo_seeded &&
    target.retailer_user_id === params.actorUserId;

  if (!isSupplierOwner && !canSimulateSeeded) {
    return {
      ok: false,
      request: null,
      errorMessage: 'You do not have permission to respond to this connection request.',
    };
  }

  const updated: DemoConnectionRequest = {
    ...target,
    status: params.nextStatus,
    response_note: params.responseNote?.trim() || null,
    updated_at: new Date().toISOString(),
  };

  const nextList = current.map((item) => (item.id === updated.id ? updated : item));
  const saved = writeStorageArray(DEMO_CONNECTIONS_STORAGE_KEY, nextList);
  if (!saved.ok) {
    return { ok: false, request: null, errorMessage: saved.errorMessage };
  }
  return { ok: true, request: updated, errorMessage: null };
}

export function buildSupplierFromRegisteredBusiness(params: {
  business: BusinessProfile;
  modules: BusinessProfileModulesBundle;
}): DemoSupplier {
  const { business, modules } = params;
  const publicProfile = buildPublicGrowProfile({ business, modules });

  const wholesaleOnlyLocation = modules.locations.find(
    (loc) => loc.visibility === 'wholesale_only'
  );
  const wholesaleDelivery = modules.deliveryMethods.find(
    (method) => method.is_active && method.visibility === 'wholesale_only'
  );

  const fallbackPublicProfile = publicProfile ?? {
    business_id: business.id,
    role: business.role,
    business_name: business.business_name,
    logo: sanitizeHttpUrl(business.logo),
    cover_image: sanitizeHttpUrl(business.cover_image),
    introduction: business.introduction,
    category: business.category,
    primary_location_summary:
      modules.contactPreferences.public_location_summary ?? business.location ?? null,
    is_public_published: false,
    contact_public: business.contact_public,
    public_contact: {
      phone: null,
      email: null,
      website_url: null,
    },
    verified_trust_level:
      modules.verification.status === 'approved'
        ? modules.verification.approved_level
        : null,
    public_locations: [],
    operating_summary: {
      daily_hours: modules.operating.daily_hours,
      weekly_holidays: modules.operating.weekly_holidays,
      special_holidays: modules.operating.special_holidays,
      temporary_closure_active: modules.operating.temporary_closure_active,
      temporary_closure_reason: modules.operating.temporary_closure_reason,
      temporary_closure_until: modules.operating.temporary_closure_until,
      availability_status: modules.operating.availability_status,
      vacation_mode_enabled: modules.operating.vacation_mode_enabled,
      vacation_start_date: modules.operating.vacation_start_date,
      vacation_end_date: modules.operating.vacation_end_date,
      vacation_message: modules.operating.vacation_message,
    },
    public_delivery_methods: [],
  };

  return {
    id: business.id,
    owner_id: business.owner_id,
    business_name: business.business_name,
    category: business.category ?? 'Wholesale Supply',
    location:
      fallbackPublicProfile.primary_location_summary ??
      business.location ??
      'Location not set',
    introduction:
      business.introduction ??
      'Registered Growvia wholesaler business profile.',
    is_demo_seeded: false,
    is_public_published: Boolean(publicProfile?.is_public_published),
    verified_trust_level: fallbackPublicProfile.verified_trust_level,
    public_contact: fallbackPublicProfile.public_contact,
    wholesale_details: {
      whatsapp_number: modules.contactPreferences.whatsapp_number,
      inquiry_note: modules.contactPreferences.wholesale_inquiry_note,
      warehouse_location: wholesaleOnlyLocation
        ? `${wholesaleOnlyLocation.label} — ${wholesaleOnlyLocation.address_line1}, ${wholesaleOnlyLocation.city}, ${wholesaleOnlyLocation.state}`
        : null,
      bulk_delivery_terms: wholesaleDelivery
        ? `${wholesaleDelivery.title}${wholesaleDelivery.coverage_area ? ` (${wholesaleDelivery.coverage_area})` : ''}`
        : null,
      lead_time: wholesaleDelivery?.estimated_timeline ?? null,
    },
    public_profile: fallbackPublicProfile,
  };
}

export function getSeededCatalogSnapshot(): {
  suppliers: readonly DemoSupplier[];
  products: readonly DemoProduct[];
} {
  return {
    suppliers: SEEDED_DEMO_SUPPLIERS,
    products: SEEDED_DEMO_PRODUCTS,
  };
}

export function formatWholesaleInr(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`;
}
