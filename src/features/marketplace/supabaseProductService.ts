import { getOptionalSupabaseClient } from '../../lib/supabase';
import type { RoleCatalogProduct } from '../../types/growviaApp';
import type { BusinessProfile } from '../../types/growvia';

export async function fetchProductsFromSupabase(businessProfileId?: string): Promise<RoleCatalogProduct[]> {
  const client = getOptionalSupabaseClient();
  if (!client) {
    return [];
  }

  try {
    let query = client
      .from('products')
      .select('*')
      .order('created_at', { ascending: false });

    if (businessProfileId) {
      query = query.eq('business_profile_id', businessProfileId);
    }

    const { data, error } = await query;
    if (error || !data) {
      return [];
    }

    return (data as any[]).map((row) => ({
      id: row.id,
      business_id: row.business_profile_id,
      owner_id: row.owner_id,
      role: row.role as 'seller' | 'manufacturer' | 'wholesaler',
      name: row.name,
      category: row.category,
      subcategory: row.subcategory ?? '',
      description: row.description ?? '',
      image_url: row.image_url ?? null,
      price: Number(row.price ?? row.wholesale_price ?? 0),
      unit_label: row.unit_label ?? 'piece',
      moq: Number(row.moq ?? 1),
      lead_time: row.lead_time ?? '',
      specifications: row.specifications ?? '',
      is_published: row.status === 'published',
      is_promoted: Boolean(row.is_promoted),
      is_demo_seeded: false,
      created_at: row.created_at,
      updated_at: row.updated_at,
    }));
  } catch {
    return [];
  }
}

export async function saveProductToSupabase(params: {
  business: BusinessProfile;
  expectedUserId: string;
  productId?: string;
  input: {
    name: string;
    category: string;
    description: string;
    image_url: string | null;
    price: number;
    unit_label: string;
    moq: number;
    lead_time: string;
    specifications: string;
    is_published: boolean;
    is_promoted: boolean;
  };
}): Promise<{ ok: boolean; product: RoleCatalogProduct | null; errorMessage: string | null }> {
  const client = getOptionalSupabaseClient();
  if (!client) {
    return {
      ok: false,
      product: null,
      errorMessage: 'Supabase is not configured or available.',
    };
  }

  if (params.business.owner_id !== params.expectedUserId) {
    return {
      ok: false,
      product: null,
      errorMessage: 'You can only manage products for your own business profile.',
    };
  }

  const trimmedName = params.input.name.trim();
  if (trimmedName.length < 2) {
    return {
      ok: false,
      product: null,
      errorMessage: 'Product name must be at least 2 characters.',
    };
  }

  const recordPayload = {
    business_profile_id: params.business.id,
    owner_id: params.expectedUserId,
    role: params.business.role,
    name: trimmedName,
    category: params.input.category.trim(),
    description: params.input.description.trim(),
    image_url: params.input.image_url,
    price: params.input.price,
    wholesale_price: params.business.role === 'wholesaler' ? params.input.price : null,
    moq: params.input.moq,
    unit_label: params.input.unit_label.trim(),
    lead_time: params.input.lead_time.trim(),
    specifications: params.input.specifications.trim(),
    status: params.input.is_published ? 'published' : 'draft',
    is_promoted: params.input.is_promoted,
    updated_at: new Date().toISOString(),
  };

  try {
    if (params.productId) {
      const { data, error } = await client
        .from('products')
        .update(recordPayload)
        .eq('id', params.productId)
        .eq('owner_id', params.expectedUserId)
        .select()
        .single();

      if (error || !data) {
        return {
          ok: false,
          product: null,
          errorMessage: error?.message ?? 'Failed to update product in Supabase.',
        };
      }

      const updatedRow: RoleCatalogProduct = {
        id: data.id,
        business_id: data.business_profile_id,
        owner_id: data.owner_id,
        role: data.role,
        name: data.name,
        category: data.category,
        subcategory: data.subcategory ?? '',
        description: data.description ?? '',
        image_url: data.image_url ?? null,
        price: Number(data.price ?? data.wholesale_price ?? 0),
        unit_label: data.unit_label ?? 'piece',
        moq: Number(data.moq ?? 1),
        lead_time: data.lead_time ?? '',
        specifications: data.specifications ?? '',
        is_published: data.status === 'published',
        is_promoted: Boolean(data.is_promoted),
        is_demo_seeded: false,
        created_at: data.created_at,
        updated_at: data.updated_at,
      };

      return { ok: true, product: updatedRow, errorMessage: null };
    } else {
      const { data, error } = await client
        .from('products')
        .insert([recordPayload])
        .select()
        .single();

      if (error || !data) {
        return {
          ok: false,
          product: null,
          errorMessage: error?.message ?? 'Failed to insert product into Supabase.',
        };
      }

      const createdRow: RoleCatalogProduct = {
        id: data.id,
        business_id: data.business_profile_id,
        owner_id: data.owner_id,
        role: data.role,
        name: data.name,
        category: data.category,
        subcategory: data.subcategory ?? '',
        description: data.description ?? '',
        image_url: data.image_url ?? null,
        price: Number(data.price ?? data.wholesale_price ?? 0),
        unit_label: data.unit_label ?? 'piece',
        moq: Number(data.moq ?? 1),
        lead_time: data.lead_time ?? '',
        specifications: data.specifications ?? '',
        is_published: data.status === 'published',
        is_promoted: Boolean(data.is_promoted),
        is_demo_seeded: false,
        created_at: data.created_at,
        updated_at: data.updated_at,
      };

      return { ok: true, product: createdRow, errorMessage: null };
    }
  } catch (err: any) {
    return {
      ok: false,
      product: null,
      errorMessage: err?.message ?? 'Unexpected error during product database operation.',
    };
  }
}

export async function deleteProductFromSupabase(params: {
  productId: string;
  expectedUserId: string;
}): Promise<{ ok: boolean; errorMessage: string | null }> {
  const client = getOptionalSupabaseClient();
  if (!client) {
    return {
      ok: false,
      errorMessage: 'Supabase is not configured or available.',
    };
  }

  try {
    const { error } = await client
      .from('products')
      .delete()
      .eq('id', params.productId)
      .eq('owner_id', params.expectedUserId);

    if (error) {
      return { ok: false, errorMessage: error.message };
    }

    return { ok: true, errorMessage: null };
  } catch (err: any) {
    return { ok: false, errorMessage: err?.message ?? 'Failed to delete product.' };
  }
}
