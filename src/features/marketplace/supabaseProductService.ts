import { getOptionalSupabaseClient, validateSupabaseEnv } from '../../lib/supabase';
import type { PublicGrowProfile, VerificationTrustLevel } from '../../types/businessProfile';
import {
  PRODUCT_AUDIENCE_VISIBILITIES,
  PRODUCT_AVAILABILITY_STATUSES,
  type DemoProduct,
  type DemoProductInput,
  type DemoSupplier,
  type ProductAudienceVisibility,
  type ProductAvailabilityStatus,
} from '../../types/demoMarketplace';
import type { BusinessProfile, GrowviaRole } from '../../types/growvia';
import type { RoleCatalogProduct } from '../../types/growviaApp';
import { sanitizeHttpUrl } from '../business-profile/businessProfileModulesService';
import { resolveProductImageSrc } from './demoMarketplaceSeed';

export const PUBLIC_PRODUCT_IMAGES_BUCKET = 'product-images';
export const PRIVATE_PRODUCT_IMAGES_BUCKET = 'private-product-images';

const MAX_PRODUCT_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

export type ProductCatalogRole =
  | 'retailer'
  | 'wholesaler'
  | 'seller'
  | 'manufacturer';

export interface MarketplaceProduct {
  id: string;
  owner_id: string;
  business_profile_id: string;
  business_name: string;
  name: string;
  description: string;
  category: string;
  subcategory: string | null;
  product_type: string | null;
  selling_price: number;
  wholesale_price: number | null;
  minimum_order_quantity: number;
  bulk_pricing: string | null;
  stock_quantity: number | null;
  availability_status: ProductAvailabilityStatus;
  audience_visibility: ProductAudienceVisibility;
  image_url: string | null;
  image_storage_path: string | null;
  image_bucket: 'product-images' | 'private-product-images' | null;
  catalog_role: ProductCatalogRole;
  created_at: string;
  updated_at: string;
}

export interface ProductSupplierMetadata {
  business_id: string;
  owner_id: string;
  role: GrowviaRole;
  business_name: string;
  category: string;
  location: string;
  introduction: string;
  is_public_published: boolean;
  verified_trust_level: VerificationTrustLevel | null;
  public_profile: PublicGrowProfile | null;
}

interface RawProductRow {
  id: string;
  owner_id: string;
  business_profile_id: string;
  business_name: string | null;
  name: string;
  description: string | null;
  category: string | null;
  subcategory: string | null;
  product_type: string | null;
  selling_price: number | string | null;
  wholesale_price: number | string | null;
  minimum_order_quantity: number | string | null;
  bulk_pricing: unknown;
  stock_quantity: number | string | null;
  availability_status: string | null;
  audience_visibility: string | null;
  created_at: string;
  updated_at: string;
}

interface RawProductImageRow {
  id?: string;
  product_id: string;
  storage_path: string;
  sort_order: number | null;
}

function normalizeAvailabilityStatus(
  raw: string | null | undefined
): ProductAvailabilityStatus {
  if (
    raw &&
    (PRODUCT_AVAILABILITY_STATUSES as readonly string[]).includes(raw)
  ) {
    return raw as ProductAvailabilityStatus;
  }
  return 'Ready to Ship';
}

function normalizeAudienceVisibility(
  raw: string | null | undefined
): ProductAudienceVisibility {
  if (
    raw &&
    (PRODUCT_AUDIENCE_VISIBILITIES as readonly string[]).includes(raw)
  ) {
    return raw as ProductAudienceVisibility;
  }
  return 'public';
}

function normalizeBulkPricing(raw: unknown): string | null {
  if (raw == null) return null;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  if (typeof raw === 'object') {
    const rec = raw as Record<string, unknown>;
    if (typeof rec.summary === 'string' && rec.summary.trim()) {
      return rec.summary.trim();
    }
    try {
      return JSON.stringify(raw);
    } catch {
      return null;
    }
  }
  return String(raw);
}

function isStorageBucketPath(path: string | null | undefined): boolean {
  if (!path) return false;
  const trimmed = path.trim();
  if (!trimmed) return false;
  return (
    !trimmed.startsWith('http://') &&
    !trimmed.startsWith('https://') &&
    !trimmed.startsWith('preset:') &&
    !trimmed.startsWith('data:') &&
    !trimmed.startsWith('blob:')
  );
}

export function getBucketForVisibility(
  visibility: ProductAudienceVisibility
): 'product-images' | 'private-product-images' {
  return visibility === 'private'
    ? PRIVATE_PRODUCT_IMAGES_BUCKET
    : PUBLIC_PRODUCT_IMAGES_BUCKET;
}

export function deriveCatalogRole(params: {
  businessRole?: GrowviaRole | null;
  productType?: string | null;
  wholesalePrice?: number | null;
  moq?: number | null;
}): ProductCatalogRole {
  if (
    params.businessRole === 'retailer' ||
    params.businessRole === 'wholesaler' ||
    params.businessRole === 'seller' ||
    params.businessRole === 'manufacturer'
  ) {
    return params.businessRole;
  }

  const pType = (params.productType ?? '').trim().toLowerCase();
  if (
    pType.includes('oem') ||
    pType.includes('manufactur') ||
    pType.includes('factory') ||
    pType.includes('custom')
  ) {
    return 'manufacturer';
  }
  if (
    pType.includes('retail') ||
    pType.includes('storefront') ||
    pType.includes('d2c') ||
    pType.includes('consumer')
  ) {
    return 'seller';
  }
  if (pType.includes('wholesale') || pType.includes('bulk') || pType.includes('b2b')) {
    return 'wholesaler';
  }

  if (
    (params.wholesalePrice != null && params.wholesalePrice > 0) ||
    (params.moq != null && params.moq > 1)
  ) {
    return 'wholesaler';
  }

  return 'seller';
}

export function isProductVisibleToViewer(params: {
  visibility: ProductAudienceVisibility;
  ownerId: string;
  viewerUserId: string | null;
  viewerRole: GrowviaRole | null;
}): boolean {
  if (params.viewerUserId && params.ownerId === params.viewerUserId) {
    return true;
  }
  switch (params.visibility) {
    case 'private':
      return false;
    case 'public':
      return true;
    case 'customers':
      return (
        !params.viewerRole ||
        params.viewerRole === 'customer' ||
        params.viewerRole === 'retailer' ||
        params.viewerRole === 'creator'
      );
    case 'retailers':
      return params.viewerRole === 'retailer' || params.viewerRole === 'wholesaler';
    case 'business':
      return params.viewerRole !== 'customer';
    default:
      return true;
  }
}

export function isValidProductImageReference(
  rawValue: string | null | undefined
): boolean {
  if (!rawValue || !rawValue.trim()) return true;
  const trimmed = rawValue.trim();
  if (trimmed.startsWith('preset:')) {
    return resolveProductImageSrc(trimmed) !== trimmed;
  }
  if (isStorageBucketPath(trimmed)) {
    return true;
  }
  return sanitizeHttpUrl(trimmed) !== null;
}

export function normalizeProductImageReference(
  rawValue: string | null | undefined
): string | null {
  if (!rawValue || !rawValue.trim()) return null;
  const trimmed = rawValue.trim();
  if (trimmed.startsWith('preset:')) {
    return resolveProductImageSrc(trimmed) !== trimmed ? trimmed : null;
  }
  if (isStorageBucketPath(trimmed)) {
    return trimmed;
  }
  return sanitizeHttpUrl(trimmed);
}

function buildSafeStorageFileName(fileName: string): string {
  const base = fileName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || `product-image-${Date.now()}.jpg`;
}

export async function uploadProductImageToSupabase(params: {
  expectedUserId: string;
  businessProfileId: string;
  audienceVisibility: ProductAudienceVisibility;
  file: File;
}): Promise<{
  ok: boolean;
  storagePath: string | null;
  bucket: 'product-images' | 'private-product-images' | null;
  imageUrl: string | null;
  errorMessage: string | null;
}> {
  const client = getOptionalSupabaseClient();
  if (!client) {
    return {
      ok: false,
      storagePath: null,
      bucket: null,
      imageUrl: null,
      errorMessage:
        validateSupabaseEnv().errorMessage ?? 'Supabase is not configured.',
    };
  }

  if (!ALLOWED_IMAGE_TYPES.has(params.file.type)) {
    return {
      ok: false,
      storagePath: null,
      bucket: null,
      imageUrl: null,
      errorMessage: 'Upload a JPG, PNG, WebP, or GIF image file.',
    };
  }

  if (params.file.size > MAX_PRODUCT_IMAGE_BYTES) {
    return {
      ok: false,
      storagePath: null,
      bucket: null,
      imageUrl: null,
      errorMessage: 'Product image file must be 5 MB or smaller.',
    };
  }

  try {
    const { data: userData, error: userError } = await client.auth.getUser();
    if (userError || !userData.user) {
      return {
        ok: false,
        storagePath: null,
        bucket: null,
        imageUrl: null,
        errorMessage:
          userError?.message ?? 'Sign in again before uploading product images.',
      };
    }

    const authUserId = userData.user.id;
    if (authUserId !== params.expectedUserId) {
      return {
        ok: false,
        storagePath: null,
        bucket: null,
        imageUrl: null,
        errorMessage: 'Session mismatch while uploading product image.',
      };
    }

    const bucket = getBucketForVisibility(params.audienceVisibility);
    const safeName = buildSafeStorageFileName(params.file.name);
    const storagePath = `${authUserId}/${params.businessProfileId}/${Date.now()}-${safeName}`;

    const { error: uploadError } = await client.storage
      .from(bucket)
      .upload(storagePath, params.file, {
        contentType: params.file.type,
        upsert: false,
      });

    if (uploadError) {
      return {
        ok: false,
        storagePath: null,
        bucket: null,
        imageUrl: null,
        errorMessage: `Product image upload failed (${bucket}): ${uploadError.message}`,
      };
    }

    const resolvedUrl = await resolveStoragePathToDisplayUrl({
      storagePath,
      audienceVisibility: params.audienceVisibility,
    });

    return {
      ok: true,
      storagePath,
      bucket,
      imageUrl: resolvedUrl,
      errorMessage: null,
    };
  } catch (err) {
    return {
      ok: false,
      storagePath: null,
      bucket: null,
      imageUrl: null,
      errorMessage:
        err instanceof Error
          ? err.message
          : 'Unexpected error uploading product image.',
    };
  }
}

async function resolveStoragePathToDisplayUrl(params: {
  storagePath: string | null;
  audienceVisibility: ProductAudienceVisibility;
}): Promise<string | null> {
  const raw = params.storagePath?.trim() ?? '';
  if (!raw) return null;
  if (
    raw.startsWith('http://') ||
    raw.startsWith('https://') ||
    raw.startsWith('preset:')
  ) {
    return raw;
  }

  const client = getOptionalSupabaseClient();
  if (!client) return null;

  if (params.audienceVisibility === 'private') {
    const { data, error } = await client.storage
      .from(PRIVATE_PRODUCT_IMAGES_BUCKET)
      .createSignedUrl(raw, 3600);
    if (!error && data?.signedUrl) {
      return data.signedUrl;
    }
    return client.storage.from(PUBLIC_PRODUCT_IMAGES_BUCKET).getPublicUrl(raw)
      .data.publicUrl;
  }

  return client.storage.from(PUBLIC_PRODUCT_IMAGES_BUCKET).getPublicUrl(raw)
    .data.publicUrl;
}

async function fetchPublicGrowProfileMeta(
  businessId: string
): Promise<ProductSupplierMetadata | null> {
  const client = getOptionalSupabaseClient();
  if (!client) return null;

  try {
    const { data, error } = await client.rpc('get_public_business_growprofile', {
      p_business_id: businessId,
    });

    if (error || !data) {
      return null;
    }

    const record = Array.isArray(data) ? data[0] : data;
    if (!record || typeof record !== 'object') {
      return null;
    }

    const rec = record as Record<string, unknown>;
    const roleRaw = typeof rec.role === 'string' ? rec.role : 'wholesaler';
    const role: GrowviaRole =
      roleRaw === 'wholesaler' ||
      roleRaw === 'seller' ||
      roleRaw === 'manufacturer' ||
      roleRaw === 'retailer' ||
      roleRaw === 'creator' ||
      roleRaw === 'customer'
        ? roleRaw
        : 'wholesaler';

    const rawPublicProfile =
      rec.business_id && typeof rec.business_id === 'string'
        ? (rec as unknown as PublicGrowProfile)
        : null;

    const businessName =
      (typeof rec.business_name === 'string' && rec.business_name.trim()) ||
      'Registered Business';
    const location =
      (typeof rec.primary_location_summary === 'string' &&
        rec.primary_location_summary.trim()) ||
      (typeof rec.location === 'string' && rec.location.trim()) ||
      'India';
    const category =
      (typeof rec.category === 'string' && rec.category.trim()) ||
      'General Commerce';
    const introduction =
      (typeof rec.introduction === 'string' && rec.introduction.trim()) ||
      'Registered Growvia business profile.';
    const verifiedTrustLevel =
      typeof rec.verified_trust_level === 'string'
        ? (rec.verified_trust_level as VerificationTrustLevel)
        : null;

    return {
      business_id: businessId,
      owner_id: typeof rec.owner_id === 'string' ? rec.owner_id : '',
      role,
      business_name: businessName,
      category,
      location,
      introduction,
      is_public_published: Boolean(rec.is_public_published ?? true),
      verified_trust_level: verifiedTrustLevel,
      public_profile: rawPublicProfile,
    };
  } catch {
    return null;
  }
}

async function hydrateProductRows(params: {
  rows: RawProductRow[];
  ownedBusinesses?: readonly BusinessProfile[];
  fetchExternalSupplierMeta?: boolean;
}): Promise<{
  products: MarketplaceProduct[];
  supplierMetaByBusinessId: Record<string, ProductSupplierMetadata>;
  errorMessage: string | null;
}> {
  const client = getOptionalSupabaseClient();
  if (!client) {
    return {
      products: [],
      supplierMetaByBusinessId: {},
      errorMessage:
        validateSupabaseEnv().errorMessage ?? 'Supabase is not configured.',
    };
  }

  if (params.rows.length === 0) {
    return {
      products: [],
      supplierMetaByBusinessId: {},
      errorMessage: null,
    };
  }

  const productIds = params.rows.map((r) => r.id);
  const { data: imageData, error: imageError } = await client
    .from('product_images')
    .select('id, product_id, storage_path, sort_order')
    .in('product_id', productIds)
    .order('sort_order', { ascending: true });

  if (imageError) {
    return {
      products: [],
      supplierMetaByBusinessId: {},
      errorMessage: `Could not load product images: ${imageError.message}`,
    };
  }

  const primaryPathByProductId = new Map<string, string>();
  for (const row of (imageData ?? []) as RawProductImageRow[]) {
    if (!primaryPathByProductId.has(row.product_id) && row.storage_path) {
      primaryPathByProductId.set(row.product_id, row.storage_path);
    }
  }

  const ownedMap = new Map<string, BusinessProfile>(
    (params.ownedBusinesses ?? []).map((b) => [b.id, b] as const)
  );

  const supplierMetaByBusinessId: Record<string, ProductSupplierMetadata> = {};
  if (params.fetchExternalSupplierMeta) {
    const uniqueBizIds = Array.from(
      new Set(params.rows.map((r) => r.business_profile_id).filter(Boolean))
    );
    const externalBizIds = uniqueBizIds.filter((id) => !ownedMap.has(id));
    const metaResults = await Promise.all(
      externalBizIds.map(async (bizId) => {
        const meta = await fetchPublicGrowProfileMeta(bizId);
        return [bizId, meta] as const;
      })
    );
    for (const [bizId, meta] of metaResults) {
      if (meta) {
        supplierMetaByBusinessId[bizId] = meta;
      }
    }
  }

  const resolvedUrls = await Promise.all(
    params.rows.map(async (row) => {
      const storagePath = primaryPathByProductId.get(row.id) ?? null;
      const visibility = normalizeAudienceVisibility(row.audience_visibility);
      const imageUrl = await resolveStoragePathToDisplayUrl({
        storagePath,
        audienceVisibility: visibility,
      });
      return { storagePath, imageUrl };
    })
  );

  const products: MarketplaceProduct[] = params.rows.map((row, index) => {
    const { storagePath, imageUrl } = resolvedUrls[index];
    const visibility = normalizeAudienceVisibility(row.audience_visibility);
    const availability = normalizeAvailabilityStatus(row.availability_status);
    const sellingPrice = Number(row.selling_price ?? 0);
    const wholesalePrice =
      row.wholesale_price != null && row.wholesale_price !== ''
        ? Number(row.wholesale_price)
        : null;
    const moq = Math.max(1, Number(row.minimum_order_quantity ?? 1) || 1);
    const ownedBiz = ownedMap.get(row.business_profile_id);
    const externalMeta = supplierMetaByBusinessId[row.business_profile_id];

    const catalogRole = deriveCatalogRole({
      businessRole: ownedBiz?.role ?? externalMeta?.role ?? null,
      productType: row.product_type,
      wholesalePrice,
      moq,
    });

    return {
      id: row.id,
      owner_id: row.owner_id,
      business_profile_id: row.business_profile_id,
      business_name:
        row.business_name?.trim() ||
        ownedBiz?.business_name ||
        externalMeta?.business_name ||
        'Growvia Business',
      name: row.name,
      description: row.description ?? '',
      category: row.category?.trim() || 'General',
      subcategory: row.subcategory?.trim() || null,
      product_type: row.product_type?.trim() || null,
      selling_price: Number.isFinite(sellingPrice) ? sellingPrice : 0,
      wholesale_price:
        wholesalePrice != null && Number.isFinite(wholesalePrice)
          ? wholesalePrice
          : null,
      minimum_order_quantity: moq,
      bulk_pricing: normalizeBulkPricing(row.bulk_pricing),
      stock_quantity:
        row.stock_quantity != null && row.stock_quantity !== ''
          ? Number(row.stock_quantity)
          : null,
      availability_status: availability,
      audience_visibility: visibility,
      image_url: imageUrl,
      image_storage_path: storagePath,
      image_bucket: isStorageBucketPath(storagePath)
        ? getBucketForVisibility(visibility)
        : null,
      catalog_role: catalogRole,
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
  });

  return {
    products,
    supplierMetaByBusinessId,
    errorMessage: null,
  };
}

export async function fetchMyProductsFromSupabase(params: {
  userId: string;
  businessProfileId?: string;
  ownedBusinesses?: readonly BusinessProfile[];
}): Promise<{ products: MarketplaceProduct[]; errorMessage: string | null }> {
  const client = getOptionalSupabaseClient();
  if (!client) {
    return {
      products: [],
      errorMessage:
        validateSupabaseEnv().errorMessage ?? 'Supabase is not configured.',
    };
  }

  try {
    let query = client
      .from('products')
      .select('*')
      .eq('owner_id', params.userId)
      .order('created_at', { ascending: false });

    if (params.businessProfileId) {
      query = query.eq('business_profile_id', params.businessProfileId);
    }

    const { data, error } = await query;
    if (error) {
      return {
        products: [],
        errorMessage: `Failed to load your products from Supabase: ${error.message}`,
      };
    }

    const hydrated = await hydrateProductRows({
      rows: (data ?? []) as RawProductRow[],
      ownedBusinesses: params.ownedBusinesses,
      fetchExternalSupplierMeta: false,
    });

    return {
      products: hydrated.products,
      errorMessage: hydrated.errorMessage,
    };
  } catch (err) {
    return {
      products: [],
      errorMessage:
        err instanceof Error
          ? err.message
          : 'Unexpected error loading products from Supabase.',
    };
  }
}

export async function fetchDiscoverProductsFromSupabase(params?: {
  viewerUserId?: string | null;
  viewerRole?: GrowviaRole | null;
  ownedBusinesses?: readonly BusinessProfile[];
}): Promise<{
  products: MarketplaceProduct[];
  supplierMetaByBusinessId: Record<string, ProductSupplierMetadata>;
  errorMessage: string | null;
}> {
  const client = getOptionalSupabaseClient();
  if (!client) {
    return {
      products: [],
      supplierMetaByBusinessId: {},
      errorMessage:
        validateSupabaseEnv().errorMessage ?? 'Supabase is not configured.',
    };
  }

  try {
    const { data, error } = await client
      .from('products')
      .select('*')
      .neq('audience_visibility', 'private')
      .order('created_at', { ascending: false });

    if (error) {
      return {
        products: [],
        supplierMetaByBusinessId: {},
        errorMessage: `Failed to load marketplace products: ${error.message}`,
      };
    }

    const hydrated = await hydrateProductRows({
      rows: (data ?? []) as RawProductRow[],
      ownedBusinesses: params?.ownedBusinesses,
      fetchExternalSupplierMeta: true,
    });

    if (hydrated.errorMessage) {
      return hydrated;
    }

    const visibleProducts = hydrated.products.filter((prod) =>
      isProductVisibleToViewer({
        visibility: prod.audience_visibility,
        ownerId: prod.owner_id,
        viewerUserId: params?.viewerUserId ?? null,
        viewerRole: params?.viewerRole ?? null,
      })
    );

    return {
      products: visibleProducts,
      supplierMetaByBusinessId: hydrated.supplierMetaByBusinessId,
      errorMessage: null,
    };
  } catch (err) {
    return {
      products: [],
      supplierMetaByBusinessId: {},
      errorMessage:
        err instanceof Error
          ? err.message
          : 'Unexpected error loading marketplace products.',
    };
  }
}

async function moveStorageObjectBetweenBuckets(params: {
  storagePath: string;
  fromBucket: 'product-images' | 'private-product-images';
  toBucket: 'product-images' | 'private-product-images';
}): Promise<{ ok: boolean; errorMessage: string | null }> {
  if (params.fromBucket === params.toBucket) {
    return { ok: true, errorMessage: null };
  }
  const client = getOptionalSupabaseClient();
  if (!client) {
    return { ok: false, errorMessage: 'Supabase is not configured.' };
  }

  const { data: blob, error: downloadError } = await client.storage
    .from(params.fromBucket)
    .download(params.storagePath);

  if (downloadError || !blob) {
    return {
      ok: false,
      errorMessage: `Failed to migrate product image to ${params.toBucket}: ${
        downloadError?.message ?? 'file missing'
      }`,
    };
  }

  const { error: uploadError } = await client.storage
    .from(params.toBucket)
    .upload(params.storagePath, blob, { upsert: true });

  if (uploadError) {
    return {
      ok: false,
      errorMessage: `Failed to upload migrated image to ${params.toBucket}: ${uploadError.message}`,
    };
  }

  await client.storage.from(params.fromBucket).remove([params.storagePath]);
  return { ok: true, errorMessage: null };
}

async function syncPrimaryProductImageRecord(params: {
  productId: string;
  authUserId: string;
  storagePath: string | null;
}): Promise<{ ok: boolean; errorMessage: string | null }> {
  const client = getOptionalSupabaseClient();
  if (!client) {
    return { ok: false, errorMessage: 'Supabase is not configured.' };
  }

  const { data: existingRows, error: selectErr } = await client
    .from('product_images')
    .select('id, storage_path')
    .eq('product_id', params.productId)
    .order('sort_order', { ascending: true });

  if (selectErr) {
    return {
      ok: false,
      errorMessage: `Could not read product_images record: ${selectErr.message}`,
    };
  }

  const firstRow = existingRows?.[0] as { id: string; storage_path: string } | undefined;

  if (!params.storagePath) {
    if (existingRows && existingRows.length > 0) {
      const { error: delErr } = await client
        .from('product_images')
        .delete()
        .eq('product_id', params.productId);
      if (delErr) {
        return {
          ok: false,
          errorMessage: `Could not remove product image record: ${delErr.message}`,
        };
      }
    }
    return { ok: true, errorMessage: null };
  }

  if (firstRow) {
    const { error: updErr } = await client
      .from('product_images')
      .update({ storage_path: params.storagePath })
      .eq('id', firstRow.id);
    if (updErr) {
      return {
        ok: false,
        errorMessage: `Could not update product_images record: ${updErr.message}`,
      };
    }
    return { ok: true, errorMessage: null };
  }

  const { error: insWithOwnerErr } = await client.from('product_images').insert([
    {
      product_id: params.productId,
      owner_id: params.authUserId,
      storage_path: params.storagePath,
      sort_order: 0,
    },
  ]);

  if (!insWithOwnerErr) {
    return { ok: true, errorMessage: null };
  }

  const errCode = (insWithOwnerErr as { code?: string }).code ?? '';
  const errMsgLower = insWithOwnerErr.message.toLowerCase();
  const missingOwnerCol =
    errCode === 'PGRST204' ||
    errCode === '42703' ||
    errMsgLower.includes('owner_id');

  if (!missingOwnerCol) {
    return {
      ok: false,
      errorMessage: `Could not save product_images record: ${insWithOwnerErr.message}`,
    };
  }

  const { error: insFallbackErr } = await client.from('product_images').insert([
    {
      product_id: params.productId,
      storage_path: params.storagePath,
      sort_order: 0,
    },
  ]);

  if (insFallbackErr) {
    return {
      ok: false,
      errorMessage: `Could not save product_images record: ${insFallbackErr.message}`,
    };
  }

  return { ok: true, errorMessage: null };
}

export async function saveProductToSupabase(params: {
  business: BusinessProfile;
  expectedUserId: string;
  productId?: string;
  existingStoragePath?: string | null;
  existingBucket?: 'product-images' | 'private-product-images' | null;
  input: DemoProductInput;
}): Promise<{
  ok: boolean;
  product: MarketplaceProduct | null;
  errorMessage: string | null;
}> {
  const client = getOptionalSupabaseClient();
  if (!client) {
    return {
      ok: false,
      product: null,
      errorMessage:
        validateSupabaseEnv().errorMessage ??
        'Supabase is not configured or available.',
    };
  }

  if (params.business.owner_id !== params.expectedUserId) {
    return {
      ok: false,
      product: null,
      errorMessage:
        'You can only manage products for your own business profile.',
    };
  }

  const trimmedName = params.input.name.trim();
  const trimmedCategory = params.input.category.trim();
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
  if (
    !Number.isFinite(params.input.selling_price) ||
    params.input.selling_price <= 0
  ) {
    return {
      ok: false,
      product: null,
      errorMessage: 'Main listed price (selling price) must be greater than 0.',
    };
  }
  if (
    params.input.wholesale_price !== null &&
    (!Number.isFinite(params.input.wholesale_price) ||
      params.input.wholesale_price <= 0)
  ) {
    return {
      ok: false,
      product: null,
      errorMessage:
        'Optional wholesale price must be greater than 0 when provided.',
    };
  }
  if (!Number.isInteger(params.input.moq) || params.input.moq < 1) {
    return {
      ok: false,
      product: null,
      errorMessage:
        'Minimum order quantity (MOQ) must be a whole number of at least 1.',
    };
  }
  if (
    params.input.stock_quantity != null &&
    (!Number.isInteger(params.input.stock_quantity) ||
      params.input.stock_quantity < 0)
  ) {
    return {
      ok: false,
      product: null,
      errorMessage: 'Stock quantity must be a whole number of 0 or more.',
    };
  }
  if (
    !params.input.image_file &&
    !isValidProductImageReference(params.input.image_url)
  ) {
    return {
      ok: false,
      product: null,
      errorMessage:
        'Product image URL must start with http:// or https://, or use a studio preset or file upload.',
    };
  }

  try {
    const { data: userData, error: userError } = await client.auth.getUser();
    if (userError || !userData.user) {
      return {
        ok: false,
        product: null,
        errorMessage:
          userError?.message ??
          'Authentication session expired. Please sign in again.',
      };
    }

    const authUserId = userData.user.id;
    if (authUserId !== params.expectedUserId) {
      return {
        ok: false,
        product: null,
        errorMessage: 'Session mismatch while saving product.',
      };
    }

    const visibility = normalizeAudienceVisibility(
      params.input.audience_visibility
    );
    const availability = normalizeAvailabilityStatus(
      params.input.availability_status
    );
    const targetBucket = getBucketForVisibility(visibility);

    let nextStoragePath: string | null = null;
    let uploadedBucketForRollback:
      | 'product-images'
      | 'private-product-images'
      | null = null;

    if (params.input.image_file) {
      const uploadRes = await uploadProductImageToSupabase({
        expectedUserId: authUserId,
        businessProfileId: params.business.id,
        audienceVisibility: visibility,
        file: params.input.image_file,
      });
      if (!uploadRes.ok || !uploadRes.storagePath) {
        return {
          ok: false,
          product: null,
          errorMessage:
            uploadRes.errorMessage ?? 'Failed to upload product image.',
        };
      }
      nextStoragePath = uploadRes.storagePath;
      uploadedBucketForRollback = uploadRes.bucket;
    } else if (
      params.existingStoragePath &&
      isStorageBucketPath(params.existingStoragePath) &&
      (!params.input.image_url ||
        params.input.image_url.includes(params.existingStoragePath))
    ) {
      nextStoragePath = params.existingStoragePath;
      if (
        params.existingBucket &&
        params.existingBucket !== targetBucket
      ) {
        const moveRes = await moveStorageObjectBetweenBuckets({
          storagePath: params.existingStoragePath,
          fromBucket: params.existingBucket,
          toBucket: targetBucket,
        });
        if (!moveRes.ok) {
          return {
            ok: false,
            product: null,
            errorMessage: moveRes.errorMessage,
          };
        }
      }
    } else {
      nextStoragePath = normalizeProductImageReference(params.input.image_url);
    }

    const defaultProductType =
      params.business.role === 'wholesaler'
        ? 'wholesale'
        : params.business.role === 'manufacturer'
          ? 'oem'
          : 'retail';

    const trimmedBulkPricing = params.input.bulk_pricing?.trim() || null;

    const basePayload = {
      owner_id: authUserId,
      business_profile_id: params.business.id,
      business_name: params.business.business_name,
      name: trimmedName,
      description: params.input.description.trim() || null,
      category: trimmedCategory,
      subcategory: params.input.subcategory?.trim() || null,
      product_type: params.input.product_type?.trim() || defaultProductType,
      selling_price: Math.round(params.input.selling_price * 100) / 100,
      wholesale_price:
        params.input.wholesale_price != null
          ? Math.round(params.input.wholesale_price * 100) / 100
          : null,
      minimum_order_quantity: params.input.moq,
      bulk_pricing: trimmedBulkPricing,
      stock_quantity:
        params.input.stock_quantity != null
          ? params.input.stock_quantity
          : null,
      availability_status: availability,
      audience_visibility: visibility,
      updated_at: new Date().toISOString(),
    };

    const writeProductRow = async (payloadToWrite: Record<string, unknown>) => {
      if (params.productId) {
        return client
          .from('products')
          .update(payloadToWrite)
          .eq('id', params.productId)
          .eq('owner_id', authUserId)
          .select('*')
          .single();
      }
      return client
        .from('products')
        .insert([payloadToWrite])
        .select('*')
        .single();
    };

    let writeResult = await writeProductRow(basePayload);
    if (
      writeResult.error &&
      (writeResult.error as { code?: string }).code === '22P02' &&
      trimmedBulkPricing
    ) {
      let parsedBulk: unknown = { summary: trimmedBulkPricing };
      try {
        parsedBulk = JSON.parse(trimmedBulkPricing);
      } catch {
        parsedBulk = { summary: trimmedBulkPricing };
      }
      writeResult = await writeProductRow({
        ...basePayload,
        bulk_pricing: parsedBulk,
      });
    }

    if (writeResult.error || !writeResult.data) {
      if (uploadedBucketForRollback && nextStoragePath) {
        await client.storage
          .from(uploadedBucketForRollback)
          .remove([nextStoragePath]);
      }
      return {
        ok: false,
        product: null,
        errorMessage:
          writeResult.error?.message ?? 'Failed to save product in Supabase.',
      };
    }

    const savedRow = writeResult.data as RawProductRow;

    const imgSync = await syncPrimaryProductImageRecord({
      productId: savedRow.id,
      authUserId,
      storagePath: nextStoragePath,
    });
    if (!imgSync.ok) {
      return {
        ok: false,
        product: null,
        errorMessage: imgSync.errorMessage,
      };
    }

    if (
      params.input.image_file &&
      params.existingStoragePath &&
      isStorageBucketPath(params.existingStoragePath) &&
      params.existingStoragePath !== nextStoragePath
    ) {
      const oldBucket = params.existingBucket ?? targetBucket;
      await client.storage.from(oldBucket).remove([params.existingStoragePath]);
    }

    const hydrated = await hydrateProductRows({
      rows: [savedRow],
      ownedBusinesses: [params.business],
      fetchExternalSupplierMeta: false,
    });

    if (hydrated.errorMessage || hydrated.products.length === 0) {
      return {
        ok: false,
        product: null,
        errorMessage:
          hydrated.errorMessage ?? 'Saved product could not be hydrated.',
      };
    }

    return {
      ok: true,
      product: hydrated.products[0],
      errorMessage: null,
    };
  } catch (err) {
    return {
      ok: false,
      product: null,
      errorMessage:
        err instanceof Error
          ? err.message
          : 'Unexpected error saving product to Supabase.',
    };
  }
}

export async function deleteProductFromSupabase(params: {
  productId: string;
  expectedUserId: string;
  storagePath?: string | null;
  bucket?: 'product-images' | 'private-product-images' | null;
}): Promise<{ ok: boolean; errorMessage: string | null }> {
  const client = getOptionalSupabaseClient();
  if (!client) {
    return {
      ok: false,
      errorMessage:
        validateSupabaseEnv().errorMessage ??
        'Supabase is not configured or available.',
    };
  }

  try {
    const { data: userData, error: userError } = await client.auth.getUser();
    if (userError || !userData.user) {
      return {
        ok: false,
        errorMessage:
          userError?.message ??
          'Authentication session expired. Please sign in again.',
      };
    }
    const authUserId = userData.user.id;
    if (authUserId !== params.expectedUserId) {
      return {
        ok: false,
        errorMessage: 'You can only delete your own products.',
      };
    }

    const { error: delImgErr } = await client
      .from('product_images')
      .delete()
      .eq('product_id', params.productId);

    if (delImgErr) {
      return {
        ok: false,
        errorMessage: `Failed to delete product images: ${delImgErr.message}`,
      };
    }

    const { error } = await client
      .from('products')
      .delete()
      .eq('id', params.productId)
      .eq('owner_id', authUserId);

    if (error) {
      return { ok: false, errorMessage: error.message };
    }

    if (params.storagePath && isStorageBucketPath(params.storagePath)) {
      const targetBucket = params.bucket ?? PUBLIC_PRODUCT_IMAGES_BUCKET;
      await client.storage.from(targetBucket).remove([params.storagePath]);
    }

    return { ok: true, errorMessage: null };
  } catch (err) {
    return {
      ok: false,
      errorMessage:
        err instanceof Error ? err.message : 'Failed to delete product.',
    };
  }
}

export function toDemoProduct(item: MarketplaceProduct): DemoProduct {
  const effectiveWholesale =
    item.wholesale_price != null && item.wholesale_price > 0
      ? item.wholesale_price
      : item.selling_price;

  return {
    id: item.id,
    supplier_id: item.business_profile_id,
    owner_id: item.owner_id,
    business_name: item.business_name,
    name: item.name,
    category: item.category,
    subcategory: item.subcategory,
    product_type: item.product_type,
    description: item.description,
    image_url: item.image_url,
    image_storage_path: item.image_storage_path,
    image_bucket: item.image_bucket,
    selling_price: item.selling_price,
    wholesale_price: effectiveWholesale,
    trade_wholesale_price: item.wholesale_price,
    unit_label: 'unit',
    moq: item.minimum_order_quantity,
    bulk_pricing: item.bulk_pricing,
    stock_quantity: item.stock_quantity,
    availability_status: item.availability_status,
    audience_visibility: item.audience_visibility,
    is_published: item.audience_visibility !== 'private',
    is_demo_seeded: false,
    created_at: item.created_at,
    updated_at: item.updated_at,
  };
}

export function toRoleCatalogProduct(
  item: MarketplaceProduct
): RoleCatalogProduct {
  return {
    id: item.id,
    business_id: item.business_profile_id,
    business_name: item.business_name,
    owner_id: item.owner_id,
    role: item.catalog_role,
    name: item.name,
    category: item.category,
    subcategory: item.subcategory ?? '',
    product_type: item.product_type ?? '',
    description: item.description,
    image_url: item.image_url,
    image_storage_path: item.image_storage_path,
    image_bucket: item.image_bucket,
    price: item.selling_price,
    selling_price: item.selling_price,
    wholesale_price: item.wholesale_price,
    unit_label: 'unit',
    moq: item.minimum_order_quantity,
    bulk_pricing: item.bulk_pricing,
    stock_quantity: item.stock_quantity,
    availability_status: item.availability_status,
    audience_visibility: item.audience_visibility,
    lead_time: item.availability_status,
    specifications: item.bulk_pricing ?? '',
    is_published: item.audience_visibility !== 'private',
    is_promoted: false,
    is_demo_seeded: false,
    created_at: item.created_at,
    updated_at: item.updated_at,
  };
}

export function buildFallbackSupplierFromProductMeta(params: {
  businessId: string;
  ownerId: string;
  businessName: string;
  category: string;
  meta?: ProductSupplierMetadata | null;
}): DemoSupplier {
  const meta = params.meta;
  const businessName = meta?.business_name || params.businessName || 'Registered Supplier';
  const category = meta?.category || params.category || 'Wholesale Supply';
  const location = meta?.location || 'India';
  const introduction =
    meta?.introduction || 'Registered Growvia wholesaler business profile.';
  const isPublished = Boolean(meta?.is_public_published);

  const fallbackPublicProfile: PublicGrowProfile = meta?.public_profile ?? {
    business_id: params.businessId,
    role: meta?.role ?? 'wholesaler',
    business_name: businessName,
    logo: null,
    cover_image: null,
    introduction,
    category,
    primary_location_summary: location,
    is_public_published: isPublished,
    contact_public: false,
    public_contact: {
      phone: null,
      email: null,
      website_url: null,
    },
    verified_trust_level: meta?.verified_trust_level ?? null,
    public_locations: [],
    operating_summary: {
      daily_hours: [],
      weekly_holidays: [],
      special_holidays: [],
      temporary_closure_active: false,
      temporary_closure_reason: null,
      temporary_closure_until: null,
      availability_status: 'accepting_orders',
      vacation_mode_enabled: false,
      vacation_start_date: null,
      vacation_end_date: null,
      vacation_message: null,
    },
    public_delivery_methods: [],
  };

  return {
    id: params.businessId,
    owner_id: meta?.owner_id || params.ownerId,
    business_name: businessName,
    category,
    location,
    introduction,
    is_demo_seeded: false,
    is_public_published: isPublished,
    verified_trust_level: fallbackPublicProfile.verified_trust_level,
    public_contact: fallbackPublicProfile.public_contact,
    wholesale_details: {
      whatsapp_number: null,
      inquiry_note: null,
      warehouse_location: null,
      bulk_delivery_terms: null,
      lead_time: null,
    },
    public_profile: fallbackPublicProfile,
  };
}
