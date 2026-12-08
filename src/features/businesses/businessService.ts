import {
  getOptionalSupabaseClient,
  SupabaseConfigurationError,
  validateSupabaseEnv,
} from '../../lib/supabase';
import {
  type BusinessProfile,
  type GrowviaRole,
  type UserRoleAssignment,
  isGrowviaRole,
} from '../../types/growvia';

export const BUSINESS_PROFILE_ELIGIBLE_ROLES = [
  'retailer',
  'wholesaler',
  'seller',
  'manufacturer',
] as const;

export type BusinessProfileRole =
  (typeof BUSINESS_PROFILE_ELIGIBLE_ROLES)[number];

const ELIGIBLE_ROLE_SET: ReadonlySet<string> = new Set(
  BUSINESS_PROFILE_ELIGIBLE_ROLES
);

export const BUSINESS_PROFILE_SELECT_COLUMNS =
  'id, owner_id, role, business_name, logo, cover_image, introduction, category, location, contact_public, store_front_enabled, created_at, updated_at' as const;

export const BUSINESS_PROFILE_UPDATABLE_COLUMNS = [
  'business_name',
  'logo',
  'cover_image',
  'introduction',
  'category',
  'location',
  'contact_public',
  'store_front_enabled',
] as const;

export interface BusinessProfilesFetchResult {
  profiles: BusinessProfile[];
  errorMessage: string | null;
}

export interface CreateBusinessProfileInput {
  role: unknown;
  assignedRoles: readonly UserRoleAssignment[];
  onboardingComplete?: boolean | null;
  business_name: string;
  logo?: string | null;
  cover_image?: string | null;
  introduction?: string | null;
  category?: string | null;
  location?: string | null;
  contact_public?: boolean;
  store_front_enabled?: boolean;
  expectedUserId?: string;
}

export interface PreparedBusinessCreate {
  ok: boolean;
  role: BusinessProfileRole | null;
  fields: {
    business_name: string;
    logo: string | null;
    cover_image: string | null;
    introduction: string | null;
    category: string | null;
    location: string | null;
    contact_public: boolean;
    store_front_enabled: boolean;
  } | null;
  errorMessage: string | null;
}

export interface BusinessProfileUpdateFields {
  business_name: string;
  logo: string | null;
  cover_image: string | null;
  introduction: string | null;
  category: string | null;
  location: string | null;
  contact_public: boolean;
  store_front_enabled: boolean;
}

export interface UpdateBusinessProfileInput {
  businessId: string;
  fields: {
    business_name: string;
    logo?: string | null;
    cover_image?: string | null;
    introduction?: string | null;
    category?: string | null;
    location?: string | null;
    contact_public?: boolean;
    store_front_enabled?: boolean;
  };
  expectedUserId?: string;
}

export interface PreparedBusinessUpdate {
  ok: boolean;
  businessId: string | null;
  payload: BusinessProfileUpdateFields | null;
  errorMessage: string | null;
}

export interface BusinessMutationResult {
  ok: boolean;
  profile: BusinessProfile | null;
  errorMessage: string | null;
}

export function isBusinessProfileEligibleRole(
  role: unknown
): role is BusinessProfileRole {
  return isGrowviaRole(role) && ELIGIBLE_ROLE_SET.has(role);
}

function normalizeOptionalText(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function formatBusinessError(error: unknown, fallbackMessage: string): string {
  if (error instanceof SupabaseConfigurationError) {
    return error.message;
  }

  if (error && typeof error === 'object' && 'message' in error) {
    const raw = String((error as { message: unknown }).message || '').trim();
    const normalized = raw.toLowerCase();

    if (
      normalized.includes('row-level security') ||
      normalized.includes('permission denied')
    ) {
      return 'You do not have permission to access or modify this business profile.';
    }

    if (
      normalized.includes('not authenticated') ||
      normalized.includes('jwt') ||
      normalized.includes('auth.uid')
    ) {
      return 'Your authentication session is no longer active. Please sign in again.';
    }

    if (normalized.includes('failed to fetch') || normalized.includes('network')) {
      return 'Unable to reach Growvia business services. Check your connection and try again.';
    }

    if (raw) {
      return raw;
    }
  }

  return fallbackMessage;
}

/**
 * Pure row normalizer ensuring every returned business profile belongs to
 * the authenticated user and carries a valid GrowviaRole.
 */
export function normalizeBusinessProfileRows(
  rows: readonly unknown[],
  authenticatedUserId: string
): BusinessProfile[] {
  const normalized: BusinessProfile[] = [];
  const seenIds = new Set<string>();

  for (const row of rows) {
    if (!row || typeof row !== 'object') {
      continue;
    }

    const record = row as Partial<Record<keyof BusinessProfile, unknown>>;
    if (
      typeof record.id !== 'string' ||
      !record.id ||
      seenIds.has(record.id) ||
      record.owner_id !== authenticatedUserId ||
      !isGrowviaRole(record.role) ||
      typeof record.business_name !== 'string'
    ) {
      continue;
    }

    seenIds.add(record.id);
    normalized.push({
      id: record.id,
      owner_id: record.owner_id,
      role: record.role,
      business_name: record.business_name,
      logo: typeof record.logo === 'string' ? record.logo : null,
      cover_image:
        typeof record.cover_image === 'string' ? record.cover_image : null,
      introduction:
        typeof record.introduction === 'string' ? record.introduction : null,
      category: typeof record.category === 'string' ? record.category : null,
      location: typeof record.location === 'string' ? record.location : null,
      contact_public:
        typeof record.contact_public === 'boolean' ? record.contact_public : true,
      store_front_enabled:
        typeof record.store_front_enabled === 'boolean'
          ? record.store_front_enabled
          : true,
      created_at:
        typeof record.created_at === 'string' ? record.created_at : '',
      updated_at:
        typeof record.updated_at === 'string' ? record.updated_at : '',
    });
  }

  return normalized;
}

export function prepareCreateBusinessProfile(
  input: CreateBusinessProfileInput
): PreparedBusinessCreate {
  if (!isGrowviaRole(input.role)) {
    return {
      ok: false,
      role: null,
      fields: null,
      errorMessage: 'Selected role is not a valid Growvia role.',
    };
  }

  if (!isBusinessProfileEligibleRole(input.role)) {
    return {
      ok: false,
      role: null,
      fields: null,
      errorMessage:
        'Creator and Customer roles cannot independently create business profiles.',
    };
  }

  if (input.onboardingComplete !== true) {
    return {
      ok: false,
      role: null,
      fields: null,
      errorMessage:
        'Complete initial onboarding before creating a business profile.',
    };
  }

  const isAssigned = input.assignedRoles.some(
    (assignment) => assignment.role === input.role
  );
  if (!isAssigned) {
    return {
      ok: false,
      role: null,
      fields: null,
      errorMessage:
        'You can only create a business profile under a role assigned to your account.',
    };
  }

  const trimmedName =
    typeof input.business_name === 'string' ? input.business_name.trim() : '';
  if (trimmedName.length < 2) {
    return {
      ok: false,
      role: null,
      fields: null,
      errorMessage: 'Business name must be at least 2 characters.',
    };
  }
  if (trimmedName.length > 120) {
    return {
      ok: false,
      role: null,
      fields: null,
      errorMessage: 'Business name must be 120 characters or fewer.',
    };
  }

  return {
    ok: true,
    role: input.role,
    fields: {
      business_name: trimmedName,
      logo: normalizeOptionalText(input.logo),
      cover_image: normalizeOptionalText(input.cover_image),
      introduction: normalizeOptionalText(input.introduction),
      category: normalizeOptionalText(input.category),
      location: normalizeOptionalText(input.location),
      contact_public: input.contact_public ?? true,
      store_front_enabled: input.store_front_enabled ?? true,
    },
    errorMessage: null,
  };
}

/**
 * Pure validation helper for business profile updates.
 * Guarantees the resulting UPDATE payload contains ONLY the eight permitted
 * editable columns and never id, owner_id, role, created_at, or updated_at.
 */
export function prepareUpdateBusinessProfile(
  input: UpdateBusinessProfileInput
): PreparedBusinessUpdate {
  const businessId =
    typeof input.businessId === 'string' ? input.businessId.trim() : '';
  if (!businessId) {
    return {
      ok: false,
      businessId: null,
      payload: null,
      errorMessage: 'Select a valid business profile to update.',
    };
  }

  const trimmedName =
    typeof input.fields?.business_name === 'string'
      ? input.fields.business_name.trim()
      : '';
  if (trimmedName.length < 2) {
    return {
      ok: false,
      businessId: null,
      payload: null,
      errorMessage: 'Business name must be at least 2 characters.',
    };
  }
  if (trimmedName.length > 120) {
    return {
      ok: false,
      businessId: null,
      payload: null,
      errorMessage: 'Business name must be 120 characters or fewer.',
    };
  }

  return {
    ok: true,
    businessId,
    payload: {
      business_name: trimmedName,
      logo: normalizeOptionalText(input.fields.logo),
      cover_image: normalizeOptionalText(input.fields.cover_image),
      introduction: normalizeOptionalText(input.fields.introduction),
      category: normalizeOptionalText(input.fields.category),
      location: normalizeOptionalText(input.fields.location),
      contact_public: Boolean(input.fields.contact_public ?? true),
      store_front_enabled: Boolean(input.fields.store_front_enabled ?? true),
    },
    errorMessage: null,
  };
}

/**
 * Fetches all business_profiles owned by the currently authenticated user.
 * Always uses multi-row SELECT results and never .single() or .maybeSingle().
 */
export async function fetchMyBusinessProfiles(
  expectedUserId?: string
): Promise<BusinessProfilesFetchResult> {
  const client = getOptionalSupabaseClient();
  if (!client) {
    return {
      profiles: [],
      errorMessage:
        validateSupabaseEnv().errorMessage ?? 'Supabase is not configured.',
    };
  }

  try {
    const { data: userData, error: userError } = await client.auth.getUser();
    if (userError) {
      return {
        profiles: [],
        errorMessage: formatBusinessError(
          userError,
          'Could not verify your authenticated session.'
        ),
      };
    }

    const authUserId = userData.user?.id;
    if (!authUserId) {
      return {
        profiles: [],
        errorMessage: null,
      };
    }

    if (expectedUserId && authUserId !== expectedUserId) {
      return {
        profiles: [],
        errorMessage: null,
      };
    }

    const { data, error } = await client
      .from('business_profiles')
      .select(BUSINESS_PROFILE_SELECT_COLUMNS)
      .eq('owner_id', authUserId)
      .order('created_at', { ascending: true });

    if (error) {
      return {
        profiles: [],
        errorMessage: formatBusinessError(
          error,
          'Could not load your Growvia business profiles.'
        ),
      };
    }

    return {
      profiles: normalizeBusinessProfileRows(data ?? [], authUserId),
      errorMessage: null,
    };
  } catch (err) {
    return {
      profiles: [],
      errorMessage: formatBusinessError(
        err,
        'Could not reach Growvia business services.'
      ),
    };
  }
}

/**
 * Creates a new business profile under an eligible assigned role for the
 * authenticated user. Supports multiple business profiles per (owner_id, role).
 */
export async function createBusinessProfile(
  input: CreateBusinessProfileInput
): Promise<BusinessMutationResult> {
  const prepared = prepareCreateBusinessProfile(input);
  if (!prepared.ok || !prepared.role || !prepared.fields) {
    return {
      ok: false,
      profile: null,
      errorMessage: prepared.errorMessage,
    };
  }

  const client = getOptionalSupabaseClient();
  if (!client) {
    return {
      ok: false,
      profile: null,
      errorMessage:
        validateSupabaseEnv().errorMessage ?? 'Supabase is not configured.',
    };
  }

  try {
    const { data: userData, error: userError } = await client.auth.getUser();
    if (userError) {
      return {
        ok: false,
        profile: null,
        errorMessage: formatBusinessError(
          userError,
          'Could not verify your authenticated session.'
        ),
      };
    }

    const authUserId = userData.user?.id;
    if (!authUserId) {
      return {
        ok: false,
        profile: null,
        errorMessage: 'You must be signed in to create a business profile.',
      };
    }

    if (input.expectedUserId && authUserId !== input.expectedUserId) {
      return {
        ok: false,
        profile: null,
        errorMessage: 'Your active account changed. Please try again.',
      };
    }

    const { data, error } = await client
      .from('business_profiles')
      .insert({
        owner_id: authUserId,
        role: prepared.role satisfies GrowviaRole,
        ...prepared.fields,
      })
      .select(BUSINESS_PROFILE_SELECT_COLUMNS);

    if (error) {
      return {
        ok: false,
        profile: null,
        errorMessage: formatBusinessError(
          error,
          'Unable to create your business profile right now.'
        ),
      };
    }

    const createdRows = normalizeBusinessProfileRows(data ?? [], authUserId);
    if (createdRows.length === 0) {
      return {
        ok: false,
        profile: null,
        errorMessage:
          'Business profile was created, but its record could not be read back.',
      };
    }

    return {
      ok: true,
      profile: createdRows[0],
      errorMessage: null,
    };
  } catch (err) {
    return {
      ok: false,
      profile: null,
      errorMessage: formatBusinessError(
        err,
        'Unable to reach Growvia business services.'
      ),
    };
  }
}

/**
 * Updates only the eight permitted columns on an existing business_profiles row
 * owned by the authenticated user.
 */
export async function updateBusinessProfile(
  input: UpdateBusinessProfileInput
): Promise<BusinessMutationResult> {
  const prepared = prepareUpdateBusinessProfile(input);
  if (!prepared.ok || !prepared.businessId || !prepared.payload) {
    return {
      ok: false,
      profile: null,
      errorMessage: prepared.errorMessage,
    };
  }

  const client = getOptionalSupabaseClient();
  if (!client) {
    return {
      ok: false,
      profile: null,
      errorMessage:
        validateSupabaseEnv().errorMessage ?? 'Supabase is not configured.',
    };
  }

  try {
    const { data: userData, error: userError } = await client.auth.getUser();
    if (userError) {
      return {
        ok: false,
        profile: null,
        errorMessage: formatBusinessError(
          userError,
          'Could not verify your authenticated session.'
        ),
      };
    }

    const authUserId = userData.user?.id;
    if (!authUserId) {
      return {
        ok: false,
        profile: null,
        errorMessage: 'You must be signed in to update a business profile.',
      };
    }

    if (input.expectedUserId && authUserId !== input.expectedUserId) {
      return {
        ok: false,
        profile: null,
        errorMessage: 'Your active account changed. Please try again.',
      };
    }

    const { data, error } = await client
      .from('business_profiles')
      .update(prepared.payload)
      .eq('id', prepared.businessId)
      .eq('owner_id', authUserId)
      .select(BUSINESS_PROFILE_SELECT_COLUMNS);

    if (error) {
      return {
        ok: false,
        profile: null,
        errorMessage: formatBusinessError(
          error,
          'Unable to update your business profile right now.'
        ),
      };
    }

    const updatedRows = normalizeBusinessProfileRows(data ?? [], authUserId);
    if (updatedRows.length === 0) {
      return {
        ok: false,
        profile: null,
        errorMessage:
          'Business profile could not be found or you do not have access to update it.',
      };
    }

    return {
      ok: true,
      profile: updatedRows[0],
      errorMessage: null,
    };
  } catch (err) {
    return {
      ok: false,
      profile: null,
      errorMessage: formatBusinessError(
        err,
        'Unable to reach Growvia business services.'
      ),
    };
  }
}
