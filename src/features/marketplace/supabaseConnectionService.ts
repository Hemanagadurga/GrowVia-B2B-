import { getOptionalSupabaseClient } from '../../lib/supabase';
import type {
  DemoConnectionRequest,
  DemoConnectionStatus,
  DemoProduct,
  DemoSupplier,
} from '../../types/demoMarketplace';
import type { BusinessProfile } from '../../types/growvia';

export async function fetchConnectionRequestsFromSupabase(): Promise<{
  requests: DemoConnectionRequest[];
  errorMessage: string | null;
}> {
  const client = getOptionalSupabaseClient();
  if (!client) {
    return {
      requests: [],
      errorMessage: 'Supabase is not configured or available.',
    };
  }

  try {
    const { data, error } = await client
      .from('connection_requests')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      return {
        requests: [],
        errorMessage: `Failed to load connection requests: ${error.message}`,
      };
    }

    const requests = ((data ?? []) as any[]).map((row) => ({
      id: row.id,
      retailer_user_id: row.retailer_user_id,
      retailer_business_id: row.retailer_business_id ?? null,
      retailer_business_name: row.retailer_business_name,
      retailer_location: row.retailer_location ?? null,
      retailer_is_demo_seeded: Boolean(row.retailer_is_demo_seeded),
      supplier_id: row.supplier_id,
      supplier_name: row.supplier_name,
      supplier_owner_id: row.supplier_owner_id,
      supplier_is_demo_seeded: Boolean(row.supplier_is_demo_seeded),
      product_id: row.product_id ?? null,
      product_name: row.product_name ?? null,
      message: row.message,
      status: row.status as DemoConnectionStatus,
      response_note: row.response_note ?? null,
      created_at: row.created_at,
      updated_at: row.updated_at,
    }));

    return { requests, errorMessage: null };
  } catch (err) {
    return {
      requests: [],
      errorMessage:
        err instanceof Error
          ? err.message
          : 'Unexpected error loading connection requests.',
    };
  }
}

export async function createConnectionRequestInSupabase(params: {
  retailerUserId: string;
  retailerBusiness: BusinessProfile | null;
  retailerDisplayName: string;
  supplier: DemoSupplier;
  product: DemoProduct | null;
  message: string;
}): Promise<{ ok: boolean; request: DemoConnectionRequest | null; errorMessage: string | null }> {
  const client = getOptionalSupabaseClient();
  if (!client) {
    return {
      ok: false,
      request: null,
      errorMessage: 'Supabase is not configured or available.',
    };
  }

  const trimmedMessage = params.message.trim();
  if (trimmedMessage.length < 5) {
    return {
      ok: false,
      request: null,
      errorMessage: 'Enter a brief inquiry message (at least 5 characters) before sending.',
    };
  }

  const payload = {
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
    updated_at: new Date().toISOString(),
  };

  try {
    const { data, error } = await client
      .from('connection_requests')
      .insert([payload])
      .select()
      .single();

    if (error || !data) {
      return {
        ok: false,
        request: null,
        errorMessage: error?.message ?? 'Failed to send connection request to Supabase.',
      };
    }

    const created: DemoConnectionRequest = {
      id: data.id,
      retailer_user_id: data.retailer_user_id,
      retailer_business_id: data.retailer_business_id ?? null,
      retailer_business_name: data.retailer_business_name,
      retailer_location: data.retailer_location ?? null,
      retailer_is_demo_seeded: Boolean(data.retailer_is_demo_seeded),
      supplier_id: data.supplier_id,
      supplier_name: data.supplier_name,
      supplier_owner_id: data.supplier_owner_id,
      supplier_is_demo_seeded: Boolean(data.supplier_is_demo_seeded),
      product_id: data.product_id ?? null,
      product_name: data.product_name ?? null,
      message: data.message,
      status: data.status as DemoConnectionStatus,
      response_note: data.response_note ?? null,
      created_at: data.created_at,
      updated_at: data.updated_at,
    };

    return { ok: true, request: created, errorMessage: null };
  } catch (err: any) {
    return {
      ok: false,
      request: null,
      errorMessage: err?.message ?? 'Unexpected error during connection request creation.',
    };
  }
}

export async function respondToConnectionRequestInSupabase(params: {
  requestId: string;
  nextStatus: Exclude<DemoConnectionStatus, 'pending'>;
  responseNote?: string;
}): Promise<{ ok: boolean; request: DemoConnectionRequest | null; errorMessage: string | null }> {
  const client = getOptionalSupabaseClient();
  if (!client) {
    return {
      ok: false,
      request: null,
      errorMessage: 'Supabase is not configured or available.',
    };
  }

  const updatePayload = {
    status: params.nextStatus,
    response_note: params.responseNote?.trim() || null,
    updated_at: new Date().toISOString(),
  };

  try {
    const { data, error } = await client
      .from('connection_requests')
      .update(updatePayload)
      .eq('id', params.requestId)
      .select()
      .single();

    if (error || !data) {
      return {
        ok: false,
        request: null,
        errorMessage: error?.message ?? 'Failed to update connection request in Supabase.',
      };
    }

    const updated: DemoConnectionRequest = {
      id: data.id,
      retailer_user_id: data.retailer_user_id,
      retailer_business_id: data.retailer_business_id ?? null,
      retailer_business_name: data.retailer_business_name,
      retailer_location: data.retailer_location ?? null,
      retailer_is_demo_seeded: Boolean(data.retailer_is_demo_seeded),
      supplier_id: data.supplier_id,
      supplier_name: data.supplier_name,
      supplier_owner_id: data.supplier_owner_id,
      supplier_is_demo_seeded: Boolean(data.supplier_is_demo_seeded),
      product_id: data.product_id ?? null,
      product_name: data.product_name ?? null,
      message: data.message,
      status: data.status as DemoConnectionStatus,
      response_note: data.response_note ?? null,
      created_at: data.created_at,
      updated_at: data.updated_at,
    };

    return { ok: true, request: updated, errorMessage: null };
  } catch (err: any) {
    return {
      ok: false,
      request: null,
      errorMessage: err?.message ?? 'Unexpected error responding to connection request.',
    };
  }
}
