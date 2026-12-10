import { getOptionalSupabaseClient, validateSupabaseEnv } from '../../lib/supabase';
import type { VerificationTrustLevel } from '../../types/businessProfile';
import type { ProductAudienceVisibility, ProductAvailabilityStatus } from '../../types/demoMarketplace';
import type { BusinessProfile, GrowviaRole } from '../../types/growvia';
import { sanitizeHttpUrl } from '../business-profile/businessProfileModulesService';
import { resolveProductImageSrc } from '../marketplace/demoMarketplaceSeed';
import {
  fetchDiscoverProductsFromSupabase,
  PUBLIC_PRODUCT_IMAGES_BUCKET,
} from '../marketplace/supabaseProductService';

export type WebsiteEligibleRole =
  | 'retailer'
  | 'wholesaler'
  | 'seller'
  | 'manufacturer';

export const WEBSITE_ELIGIBLE_ROLES: readonly WebsiteEligibleRole[] = [
  'retailer',
  'wholesaler',
  'seller',
  'manufacturer',
];

export type RoleWebsiteActivationMap = Record<WebsiteEligibleRole, boolean>;

export const EMPTY_ROLE_WEBSITE_ACTIVATIONS: RoleWebsiteActivationMap = {
  retailer: false,
  wholesaler: false,
  seller: false,
  manufacturer: false,
};

export interface RoleWebsiteDescriptor {
  role: WebsiteEligibleRole;
  title: string;
  shortLabel: string;
  subtitle: string;
  description: string;
  buyerAudience: string;
  primaryActionLabel: string;
  privacySummary: string;
}

export const ROLE_WEBSITE_DESCRIPTORS: Record<
  WebsiteEligibleRole,
  RoleWebsiteDescriptor
> = {
  retailer: {
    role: 'retailer',
    title: 'Growvia Retailer Website',
    shortLabel: 'Retailer Website',
    subtitle: 'Shared Public Retail Marketplace',
    description:
      'Discover everyday retail products published by verified retailers across Growvia—organized by category or explored in one unified retail catalog.',
    buyerAudience: 'Customers & Local Shoppers',
    primaryActionLabel: 'Enquire or Order',
    privacySummary:
      'Only customer-visible retail products and approved public business contact details are displayed.',
  },
  wholesaler: {
    role: 'wholesaler',
    title: 'Growvia Wholesaler Website',
    shortLabel: 'Wholesaler Website',
    subtitle: 'Shared Public Wholesale Supply Marketplace',
    description:
      'Browse bulk-ready wholesale listings from wholesalers across Growvia with minimum order quantities (MOQ), supplier attribution, and sourcing enquiries.',
    buyerAudience: 'Retailers & Trade Buyers',
    primaryActionLabel: 'Send Sourcing Enquiry',
    privacySummary:
      'Restricted wholesale rate slabs, warehouse addresses, and private trade contacts remain protected until supplier approval inside Growvia.',
  },
  seller: {
    role: 'seller',
    title: 'Growvia Seller Website',
    shortLabel: 'Seller Website',
    subtitle: 'Shared Public Direct Seller Marketplace',
    description:
      'Shop direct-to-consumer products from independent Growvia sellers with transparent listed pricing, category browsing, and quick buying or enquiries.',
    buyerAudience: 'Shoppers & Direct Buyers',
    primaryActionLabel: 'Buy or Enquire',
    privacySummary:
      'Only public and customer-visible seller listings and approved public store details are shared.',
  },
  manufacturer: {
    role: 'manufacturer',
    title: 'Growvia Manufacturer Website',
    shortLabel: 'Manufacturer Website',
    subtitle: 'Shared Public Factory & OEM Marketplace',
    description:
      'Explore factory-direct products, OEM capabilities, batch MOQs, and production specifications aggregated from Growvia manufacturers.',
    buyerAudience: 'Retailers, Wholesalers & Trade Buyers',
    primaryActionLabel: 'Request OEM / Factory Quote',
    privacySummary:
      'Private factory stock counts, confidential trade price tiers, and restricted unit locations stay protected.',
  },
};

export interface RoleMarketplaceProduct {
  id: string;
  business_profile_id: string;
  owner_id: string;
  business_name: string;
  business_role: WebsiteEligibleRole;
  business_category: string | null;
  public_location_summary: string | null;
  verified_trust_level: VerificationTrustLevel | null;
  is_public_published: boolean;
  contact_public: boolean;
  public_phone: string | null;
  public_email: string | null;
  public_website_url: string | null;
  name: string;
  description: string;
  category: string;
  subcategory: string | null;
  product_type: string | null;
  selling_price: number;
  minimum_order_quantity: number;
  availability_status: ProductAvailabilityStatus;
  audience_visibility: ProductAudienceVisibility;
  specifications_summary: string | null;
  image_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface RoleWebsiteEnquiryRecord {
  id: string;
  website_role: WebsiteEligibleRole;
  business_profile_id: string;
  owner_id: string;
  product_id: string | null;
  product_name: string | null;
  visitor_name: string;
  visitor_contact: string;
  visitor_company: string | null;
  requested_quantity: number | null;
  message: string;
  status: 'new' | 'reviewed' | 'responded';
  created_at: string;
}

export function isWebsiteEligibleRole(
  role: string | null | undefined
): role is WebsiteEligibleRole {
  return (
    role === 'retailer' ||
    role === 'wholesaler' ||
    role === 'seller' ||
    role === 'manufacturer'
  );
}

export function getRoleWebsitePath(role: WebsiteEligibleRole): string {
  return `/website/${role}`;
}

export function getRoleWebsiteProductPath(
  role: WebsiteEligibleRole,
  productId: string
): string {
  return `/website/${role}/product/${encodeURIComponent(productId)}`;
}

export function parseRoleWebsiteRoute(pathname: string): {
  role: WebsiteEligibleRole;
  productId: string | null;
} | null {
  const productMatch = pathname.match(
    /^\/website\/(retailer|wholesaler|seller|manufacturer)\/product\/([^/]+)\/?$/i
  );
  if (productMatch) {
    const role = productMatch[1].toLowerCase();
    if (!isWebsiteEligibleRole(role)) return null;
    try {
      return { role, productId: decodeURIComponent(productMatch[2]) };
    } catch {
      return { role, productId: productMatch[2] };
    }
  }

  const rootMatch = pathname.match(
    /^\/website\/(retailer|wholesaler|seller|manufacturer)\/?$/i
  );
  if (rootMatch) {
    const role = rootMatch[1].toLowerCase();
    if (!isWebsiteEligibleRole(role)) return null;
    return { role, productId: null };
  }

  return null;
}

function getActivationStorageKey(userId: string): string {
  return `growvia:role-website-activations:${userId}`;
}

function loadLocalActivations(userId: string): RoleWebsiteActivationMap {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ...EMPTY_ROLE_WEBSITE_ACTIVATIONS };
  }
  try {
    const raw = window.localStorage.getItem(getActivationStorageKey(userId));
    if (!raw) return { ...EMPTY_ROLE_WEBSITE_ACTIVATIONS };
    const parsed = JSON.parse(raw) as Partial<Record<WebsiteEligibleRole, unknown>>;
    return {
      retailer: parsed.retailer === true,
      wholesaler: parsed.wholesaler === true,
      seller: parsed.seller === true,
      manufacturer: parsed.manufacturer === true,
    };
  } catch {
    return { ...EMPTY_ROLE_WEBSITE_ACTIVATIONS };
  }
}

function saveLocalActivations(
  userId: string,
  map: RoleWebsiteActivationMap
): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(
      getActivationStorageKey(userId),
      JSON.stringify(map)
    );
  } catch {
    // Ignore quota errors cleanly
  }
}

function isMissingSchemaObjectError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  const code = err.code ?? '';
  const msg = (err.message ?? '').toLowerCase();
  return (
    code === '42P01' ||
    code === '42883' ||
    code === 'PGRST202' ||
    code === 'PGRST205' ||
    msg.includes('could not find the table') ||
    msg.includes('could not find the function') ||
    msg.includes('does not exist')
  );
}

export async function fetchRoleWebsiteActivations(
  userId: string
): Promise<{
  activations: RoleWebsiteActivationMap;
  persistenceMode: 'supabase' | 'local_fallback';
}> {
  const localFallback = loadLocalActivations(userId);
  const client = getOptionalSupabaseClient();
  if (!client) {
    return { activations: localFallback, persistenceMode: 'local_fallback' };
  }

  try {
    const { data, error } = await client
      .from('user_role_website_activations')
      .select('role, is_activated')
      .eq('user_id', userId);

    if (error) {
      if (isMissingSchemaObjectError(error)) {
        return { activations: localFallback, persistenceMode: 'local_fallback' };
      }
      return { activations: localFallback, persistenceMode: 'local_fallback' };
    }

    const next: RoleWebsiteActivationMap = { ...EMPTY_ROLE_WEBSITE_ACTIVATIONS };
    for (const row of (data ?? []) as Array<{ role: string; is_activated: boolean }>) {
      if (isWebsiteEligibleRole(row.role)) {
        next[row.role] = row.is_activated === true;
      }
    }
    saveLocalActivations(userId, next);
    return { activations: next, persistenceMode: 'supabase' };
  } catch {
    return { activations: localFallback, persistenceMode: 'local_fallback' };
  }
}

export async function updateRoleWebsiteActivation(params: {
  userId: string;
  role: WebsiteEligibleRole;
  isActivated: boolean;
}): Promise<{
  ok: boolean;
  activations: RoleWebsiteActivationMap;
  persistenceMode: 'supabase' | 'local_fallback';
  errorMessage: string | null;
}> {
  const currentLocal = loadLocalActivations(params.userId);
  const nextLocal: RoleWebsiteActivationMap = {
    ...currentLocal,
    [params.role]: params.isActivated,
  };
  saveLocalActivations(params.userId, nextLocal);

  const client = getOptionalSupabaseClient();
  if (!client) {
    return {
      ok: true,
      activations: nextLocal,
      persistenceMode: 'local_fallback',
      errorMessage: null,
    };
  }

  try {
    const { error } = await client
      .from('user_role_website_activations')
      .upsert(
        {
          user_id: params.userId,
          role: params.role,
          is_activated: params.isActivated,
          activated_at: params.isActivated ? new Date().toISOString() : null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id,role' }
      );

    if (error) {
      if (isMissingSchemaObjectError(error)) {
        return {
          ok: true,
          activations: nextLocal,
          persistenceMode: 'local_fallback',
          errorMessage: null,
        };
      }
      return {
        ok: false,
        activations: currentLocal,
        persistenceMode: 'supabase',
        errorMessage: error.message,
      };
    }

    return {
      ok: true,
      activations: nextLocal,
      persistenceMode: 'supabase',
      errorMessage: null,
    };
  } catch (err) {
    return {
      ok: false,
      activations: currentLocal,
      persistenceMode: 'supabase',
      errorMessage:
        err instanceof Error ? err.message : 'Unable to update website status.',
    };
  }
}

function resolvePublicImageReference(rawPath: string | null | undefined): string | null {
  const trimmed = rawPath?.trim() ?? '';
  if (!trimmed) return null;
  if (trimmed.startsWith('preset:')) {
    return resolveProductImageSrc(trimmed);
  }
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return sanitizeHttpUrl(trimmed);
  }
  const client = getOptionalSupabaseClient();
  if (!client) return null;
  return client.storage
    .from(PUBLIC_PRODUCT_IMAGES_BUCKET)
    .getPublicUrl(trimmed).data.publicUrl;
}

export async function fetchPublicRoleMarketplaceProducts(params: {
  role: WebsiteEligibleRole;
  ownedBusinesses?: readonly BusinessProfile[];
}): Promise<{
  products: RoleMarketplaceProduct[];
  errorMessage: string | null;
}> {
  const client = getOptionalSupabaseClient();
  if (!client) {
    return {
      products: [],
      errorMessage:
        validateSupabaseEnv().errorMessage ?? 'Supabase is not configured.',
    };
  }

  try {
    const { data, error } = await client.rpc('get_role_marketplace_products', {
      p_role: params.role,
    });

    if (!error && Array.isArray(data)) {
      const mapped: RoleMarketplaceProduct[] = (
        data as Array<Record<string, unknown>>
      ).map((row) => ({
        id: String(row.id),
        business_profile_id: String(row.business_profile_id),
        owner_id: String(row.owner_id),
        business_name:
          (typeof row.business_name === 'string' && row.business_name.trim()) ||
          'Registered Business',
        business_role: params.role,
        business_category:
          typeof row.business_category === 'string' ? row.business_category : null,
        public_location_summary:
          typeof row.public_location_summary === 'string'
            ? row.public_location_summary
            : null,
        verified_trust_level:
          typeof row.verified_trust_level === 'string'
            ? (row.verified_trust_level as VerificationTrustLevel)
            : null,
        is_public_published: row.is_public_published === true,
        contact_public: row.contact_public === true,
        public_phone:
          typeof row.public_phone === 'string' ? row.public_phone : null,
        public_email:
          typeof row.public_email === 'string' ? row.public_email : null,
        public_website_url:
          typeof row.public_website_url === 'string'
            ? sanitizeHttpUrl(row.public_website_url)
            : null,
        name: String(row.name ?? 'Product'),
        description: String(row.description ?? ''),
        category: String(row.category ?? 'General'),
        subcategory:
          typeof row.subcategory === 'string' ? row.subcategory : null,
        product_type:
          typeof row.product_type === 'string' ? row.product_type : null,
        selling_price: Number(row.selling_price ?? 0) || 0,
        minimum_order_quantity:
          params.role === 'wholesaler' || params.role === 'manufacturer'
            ? Math.max(1, Number(row.minimum_order_quantity ?? 1) || 1)
            : 1,
        availability_status:
          (typeof row.availability_status === 'string'
            ? row.availability_status
            : 'Ready to Ship') as ProductAvailabilityStatus,
        audience_visibility:
          (typeof row.audience_visibility === 'string'
            ? row.audience_visibility
            : 'public') as ProductAudienceVisibility,
        specifications_summary:
          params.role === 'manufacturer' &&
          typeof row.specifications_summary === 'string'
            ? row.specifications_summary
            : null,
        image_url: resolvePublicImageReference(
          typeof row.image_storage_path === 'string'
            ? row.image_storage_path
            : null
        ),
        created_at: String(row.created_at ?? new Date().toISOString()),
        updated_at: String(row.updated_at ?? new Date().toISOString()),
      }));

      return { products: mapped, errorMessage: null };
    }

    if (error && !isMissingSchemaObjectError(error)) {
      return { products: [], errorMessage: error.message };
    }
  } catch {
    // Fall through to client-side public projection fallback
  }

  // Fallback path if Phase 4 SQL RPC has not been executed yet in Supabase
  const fallbackViewerRole: GrowviaRole =
    params.role === 'retailer' || params.role === 'seller'
      ? 'customer'
      : 'retailer';

  const discoverRes = await fetchDiscoverProductsFromSupabase({
    viewerUserId: null,
    viewerRole: fallbackViewerRole,
    ownedBusinesses: params.ownedBusinesses,
  });

  if (discoverRes.errorMessage) {
    return { products: [], errorMessage: discoverRes.errorMessage };
  }

  const ownedMap = new Map<string, BusinessProfile>(
    (params.ownedBusinesses ?? []).map((b) => [b.id, b] as const)
  );

  const filtered: RoleMarketplaceProduct[] = [];
  for (const prod of discoverRes.products) {
    if (prod.audience_visibility === 'private') continue;
    if (
      (params.role === 'retailer' || params.role === 'seller') &&
      prod.audience_visibility !== 'public' &&
      prod.audience_visibility !== 'customers'
    ) {
      continue;
    }
    if (
      (params.role === 'wholesaler' || params.role === 'manufacturer') &&
      prod.audience_visibility !== 'public' &&
      prod.audience_visibility !== 'business' &&
      prod.audience_visibility !== 'retailers'
    ) {
      continue;
    }

    const meta = discoverRes.supplierMetaByBusinessId[prod.business_profile_id];
    const owned = ownedMap.get(prod.business_profile_id);
    const resolvedRole: GrowviaRole =
      owned?.role ?? meta?.role ?? prod.catalog_role;

    if (resolvedRole !== params.role) {
      continue;
    }

    const publicProfile = meta?.public_profile;
    filtered.push({
      id: prod.id,
      business_profile_id: prod.business_profile_id,
      owner_id: prod.owner_id,
      business_name: owned?.business_name ?? meta?.business_name ?? prod.business_name,
      business_role: params.role,
      business_category: owned?.category ?? meta?.category ?? null,
      public_location_summary:
        publicProfile?.primary_location_summary ?? null,
      verified_trust_level: meta?.verified_trust_level ?? null,
      is_public_published: Boolean(publicProfile?.is_public_published),
      contact_public: Boolean(publicProfile?.contact_public),
      public_phone: publicProfile?.public_contact.phone ?? null,
      public_email: publicProfile?.public_contact.email ?? null,
      public_website_url: publicProfile?.public_contact.website_url ?? null,
      name: prod.name,
      description: prod.description,
      category: prod.category,
      subcategory: prod.subcategory,
      product_type: prod.product_type,
      selling_price: prod.selling_price,
      minimum_order_quantity:
        params.role === 'wholesaler' || params.role === 'manufacturer'
          ? prod.minimum_order_quantity
          : 1,
      availability_status: prod.availability_status,
      audience_visibility: prod.audience_visibility,
      specifications_summary:
        params.role === 'manufacturer' ? prod.bulk_pricing : null,
      image_url:
        prod.image_bucket === 'private-product-images' ? null : prod.image_url,
      created_at: prod.created_at,
      updated_at: prod.updated_at,
    });
  }

  return { products: filtered, errorMessage: null };
}

const LOCAL_ENQUIRIES_KEY = 'growvia:role-website-enquiries';

function loadLocalEnquiries(): RoleWebsiteEnquiryRecord[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_ENQUIRIES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as RoleWebsiteEnquiryRecord[]) : [];
  } catch {
    return [];
  }
}

function saveLocalEnquiries(items: RoleWebsiteEnquiryRecord[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(LOCAL_ENQUIRIES_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

export async function submitRoleWebsiteEnquiry(params: {
  websiteRole: WebsiteEligibleRole;
  businessProfileId: string;
  ownerId: string;
  productId: string | null;
  productName: string | null;
  visitorName: string;
  visitorContact: string;
  visitorCompany?: string;
  requestedQuantity?: number | null;
  message: string;
}): Promise<{ ok: boolean; errorMessage: string | null }> {
  const visitorName = params.visitorName.trim();
  const visitorContact = params.visitorContact.trim();
  const message = params.message.trim();

  if (visitorName.length < 2) {
    return {
      ok: false,
      errorMessage: 'Please enter your name (at least 2 characters).',
    };
  }
  if (visitorContact.length < 3) {
    return {
      ok: false,
      errorMessage: 'Please enter an email address or phone number.',
    };
  }
  if (message.length < 5) {
    return {
      ok: false,
      errorMessage: 'Please enter an enquiry message (at least 5 characters).',
    };
  }

  const client = getOptionalSupabaseClient();
  if (client) {
    try {
      const { error } = await client.rpc('submit_role_website_enquiry', {
        p_website_role: params.websiteRole,
        p_business_profile_id: params.businessProfileId,
        p_product_id: params.productId,
        p_visitor_name: visitorName,
        p_visitor_contact: visitorContact,
        p_visitor_company: params.visitorCompany?.trim() || null,
        p_requested_quantity:
          params.requestedQuantity && params.requestedQuantity >= 1
            ? params.requestedQuantity
            : null,
        p_message: message,
      });

      if (!error) {
        return { ok: true, errorMessage: null };
      }

      if (!isMissingSchemaObjectError(error)) {
        return { ok: false, errorMessage: error.message };
      }
    } catch (err) {
      return {
        ok: false,
        errorMessage:
          err instanceof Error ? err.message : 'Unable to send enquiry.',
      };
    }
  }

  // Fallback local persistence if Phase 4 SQL has not been deployed yet
  const localRecord: RoleWebsiteEnquiryRecord = {
    id: `enq-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    website_role: params.websiteRole,
    business_profile_id: params.businessProfileId,
    owner_id: params.ownerId,
    product_id: params.productId,
    product_name: params.productName,
    visitor_name: visitorName,
    visitor_contact: visitorContact,
    visitor_company: params.visitorCompany?.trim() || null,
    requested_quantity:
      params.requestedQuantity && params.requestedQuantity >= 1
        ? params.requestedQuantity
        : null,
    message,
    status: 'new',
    created_at: new Date().toISOString(),
  };

  saveLocalEnquiries([localRecord, ...loadLocalEnquiries()].slice(0, 100));
  return { ok: true, errorMessage: null };
}

export async function fetchOwnerRoleWebsiteEnquiries(params: {
  ownerId: string;
  role: WebsiteEligibleRole;
}): Promise<RoleWebsiteEnquiryRecord[]> {
  const localMatches = loadLocalEnquiries().filter(
    (item) => item.owner_id === params.ownerId && item.website_role === params.role
  );

  const client = getOptionalSupabaseClient();
  if (!client) return localMatches;

  try {
    const { data, error } = await client
      .from('role_website_enquiries')
      .select(
        'id, website_role, business_profile_id, owner_id, product_id, product_name, visitor_name, visitor_contact, visitor_company, requested_quantity, message, status, created_at'
      )
      .eq('owner_id', params.ownerId)
      .eq('website_role', params.role)
      .order('created_at', { ascending: false });

    if (error || !Array.isArray(data)) {
      return localMatches;
    }

    const remote = data as RoleWebsiteEnquiryRecord[];
    const merged = [...remote];
    for (const loc of localMatches) {
      if (!merged.some((r) => r.id === loc.id)) {
        merged.push(loc);
      }
    }
    return merged;
  } catch {
    return localMatches;
  }
}

/**
 * Deterministic-per-seed mixed ordering across owners & categories so the
 * default marketplace feed feels varied rather than grouped by business.
 */
export function buildMixedMarketplaceFeed<
  T extends {
    id: string;
    business_profile_id: string;
    category: string;
    created_at: string;
  },
>(items: readonly T[], sessionSeed: number): T[] {
  if (items.length <= 1) return [...items];

  const scored = items.map((item) => {
    let hash = sessionSeed ^ item.id.length;
    const key = `${item.id}:${item.business_profile_id}:${item.category}`;
    for (let i = 0; i < key.length; i += 1) {
      hash = Math.imul(hash ^ key.charCodeAt(i), 2654435761);
    }
    return { item, keyHash: hash >>> 0 };
  });

  scored.sort((a, b) => a.keyHash - b.keyHash);

  // De-cluster consecutive items from the same business when multiple owners exist
  const pool = scored.map((s) => s.item);
  const result: T[] = [];
  while (pool.length > 0) {
    const lastBiz = result[result.length - 1]?.business_profile_id;
    const diffIdx = lastBiz
      ? pool.findIndex((candidate) => candidate.business_profile_id !== lastBiz)
      : 0;
    const pickIdx = diffIdx >= 0 ? diffIdx : 0;
    result.push(pool.splice(pickIdx, 1)[0]);
  }
  return result;
}
