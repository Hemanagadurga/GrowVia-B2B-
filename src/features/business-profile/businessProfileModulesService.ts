import {
  getOptionalSupabaseClient,
  SupabaseConfigurationError,
  validateSupabaseEnv,
} from '../../lib/supabase';
import {
  PUBLIC_LOCATION_SUMMARY_MAX_LENGTH,
  type BusinessAvailabilityStatus,
  type BusinessContactPreferences,
  type BusinessDeliveryMethod,
  type BusinessLocation,
  type BusinessLocationType,
  type BusinessOperatingConfig,
  type BusinessProfileModulesBundle,
  type BusinessVerificationEvidenceItem,
  type BusinessVerificationRecord,
  type DailyOperatingHours,
  type DayOfWeekKey,
  type DeliveryMethodType,
  type DeliveryVisibility,
  type LocationVisibility,
  type PublicGrowProfile,
  type SpecialHolidayDate,
  type VerificationEvidenceType,
  type VerificationStatus,
  type VerificationTrustLevel,
} from '../../types/businessProfile';
import type { BusinessProfile } from '../../types/growvia';

export { PUBLIC_LOCATION_SUMMARY_MAX_LENGTH };

const PHASE_1C_PREVIEW_PREFIX = 'growvia:phase1c-modules:';

export const VERIFICATION_TRUST_LEVELS: ReadonlyArray<{
  id: VerificationTrustLevel;
  label: string;
  summary: string;
}> = [
  {
    id: 'basic_business_verified',
    label: 'Basic Business Verified',
    summary:
      'Growvia account identity and core business registration or address evidence reviewed.',
  },
  {
    id: 'wholesale_verified',
    label: 'Wholesale Verified',
    summary:
      'Growvia trade verification confirming active bulk supply, warehouse, or wholesale operations.',
  },
  {
    id: 'trusted_wholesale_partner',
    label: 'Trusted Wholesale Partner',
    summary:
      'Highest Growvia wholesale trust tier based on verified documentation and partner review.',
  },
] as const;

export const VERIFICATION_TRUST_LABELS: Readonly<
  Record<VerificationTrustLevel, string>
> = {
  basic_business_verified: 'Basic Business Verified',
  wholesale_verified: 'Wholesale Verified',
  trusted_wholesale_partner: 'Trusted Wholesale Partner',
};

export const VERIFICATION_STATUS_LABELS: Readonly<
  Record<VerificationStatus, string>
> = {
  not_submitted: 'Not submitted',
  pending: 'Pending review',
  approved: 'Approved',
  rejected: 'Rejected',
  resubmission_required: 'Resubmission required',
};

export const VERIFICATION_EVIDENCE_LABELS: Readonly<
  Record<VerificationEvidenceType, string>
> = {
  gstin: 'GSTIN (optional)',
  registration_evidence: 'Business registration evidence',
  address_proof: 'Business address proof',
  authorized_representative: 'Authorized representative ID / letter',
  wholesale_activity_evidence: 'Wholesale trade / warehouse evidence',
  alternative_document: 'Alternative business document',
};

export const BUSINESS_LOCATION_TYPE_LABELS: Readonly<
  Record<BusinessLocationType, string>
> = {
  head_office: 'Head office',
  branch: 'Branch',
  warehouse: 'Warehouse',
  manufacturing_unit: 'Manufacturing unit',
  pickup_point: 'Pickup point',
};

export const LOCATION_VISIBILITY_LABELS: Readonly<
  Record<LocationVisibility, string>
> = {
  public: 'Public GrowProfile',
  wholesale_only: 'Wholesale buyers only',
  owner_private: 'Owner private only',
};

export const DAY_OF_WEEK_ORDER: readonly DayOfWeekKey[] = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
];

export const DAY_OF_WEEK_LABELS: Readonly<Record<DayOfWeekKey, string>> = {
  monday: 'Monday',
  tuesday: 'Tuesday',
  wednesday: 'Wednesday',
  thursday: 'Thursday',
  friday: 'Friday',
  saturday: 'Saturday',
  sunday: 'Sunday',
};

export const AVAILABILITY_STATUS_LABELS: Readonly<
  Record<BusinessAvailabilityStatus, string>
> = {
  accepting_orders: 'Accepting wholesale inquiries & orders',
  temporarily_unavailable: 'Temporarily unavailable',
  seasonal: 'Seasonal operations',
  closed: 'Closed',
};

export const DELIVERY_METHOD_TYPE_LABELS: Readonly<
  Record<DeliveryMethodType, string>
> = {
  local_delivery: 'Local delivery',
  courier_transport: 'Courier / transport',
  pickup: 'Self pickup',
  pan_india: 'Pan-India dispatch',
  custom: 'Custom delivery',
};

export const DELIVERY_VISIBILITY_LABELS: Readonly<
  Record<DeliveryVisibility, string>
> = {
  public: 'Public GrowProfile',
  wholesale_only: 'Wholesale buyers only',
};

export function sanitizeHttpUrl(rawUrl: unknown): string | null {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function normalizeOptionalText(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function createClientRecordId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `gw-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createDefaultDailyHours(): DailyOperatingHours[] {
  return DAY_OF_WEEK_ORDER.map((day) => ({
    day,
    is_open: day !== 'sunday',
    open_time: '09:30',
    close_time: '18:30',
  }));
}

export function createDefaultContactPreferences(
  businessId: string,
  ownerId: string
): BusinessContactPreferences {
  return {
    business_profile_id: businessId,
    owner_id: ownerId,
    business_phone: null,
    business_email: null,
    website_url: null,
    whatsapp_number: null,
    show_phone_publicly: true,
    show_email_publicly: true,
    show_website_publicly: true,
    wholesale_inquiry_note: null,
    public_location_summary: null,
    is_public_published: false,
    published_at: null,
    updated_at: '',
  };
}

export function createDefaultVerificationRecord(
  businessId: string,
  ownerId: string
): BusinessVerificationRecord {
  return {
    id: `verification-${businessId}`,
    business_profile_id: businessId,
    owner_id: ownerId,
    requested_level: 'basic_business_verified',
    approved_level: null,
    status: 'not_submitted',
    gstin_number: null,
    uses_alternative_evidence: false,
    evidence_items: [],
    submission_notes: null,
    reviewer_notes: null,
    reviewed_by: null,
    submitted_at: null,
    reviewed_at: null,
    updated_at: '',
  };
}

export function createDefaultOperatingConfig(
  businessId: string,
  ownerId: string
): BusinessOperatingConfig {
  return {
    business_profile_id: businessId,
    owner_id: ownerId,
    daily_hours: createDefaultDailyHours(),
    weekly_holidays: ['sunday'],
    special_holidays: [],
    temporary_closure_active: false,
    temporary_closure_reason: null,
    temporary_closure_until: null,
    availability_status: 'accepting_orders',
    vacation_mode_enabled: false,
    vacation_start_date: null,
    vacation_end_date: null,
    vacation_message: null,
    updated_at: '',
  };
}

function isMissingSchemaError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const record = error as { code?: unknown; message?: unknown };
  const code = typeof record.code === 'string' ? record.code : '';
  const msg = typeof record.message === 'string' ? record.message.toLowerCase() : '';
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    msg.includes('does not exist') ||
    msg.includes('could not find the table')
  );
}

function formatModuleError(error: unknown, fallback: string): string {
  if (error instanceof SupabaseConfigurationError) {
    return error.message;
  }
  if (error && typeof error === 'object' && 'message' in error) {
    const raw = String((error as { message: unknown }).message || '').trim();
    const lower = raw.toLowerCase();
    if (lower.includes('row-level security') || lower.includes('permission denied')) {
      return 'You do not have permission to access or modify this business record.';
    }
    if (lower.includes('not authenticated') || lower.includes('jwt')) {
      return 'Your authentication session is no longer active. Please sign in again.';
    }
    if (lower.includes('failed to fetch') || lower.includes('network')) {
      return 'Unable to reach Growvia business services. Check your connection and try again.';
    }
    if (raw) return raw;
  }
  return fallback;
}

function getPreviewStorageKey(userId: string, businessId: string): string {
  return `${PHASE_1C_PREVIEW_PREFIX}${userId}:${businessId}`;
}

function readLocalModulesBundle(
  userId: string,
  businessId: string
): BusinessProfileModulesBundle {
  const defaults: BusinessProfileModulesBundle = {
    contactPreferences: createDefaultContactPreferences(businessId, userId),
    verification: createDefaultVerificationRecord(businessId, userId),
    locations: [],
    operating: createDefaultOperatingConfig(businessId, userId),
    deliveryMethods: [],
    persistenceMode: 'local_preview',
    schemaWarning:
      'Phase 1C extended Supabase tables are not provisioned yet; changes are saved in local browser preview until the Phase 1C SQL migration is applied.',
  };

  if (typeof window === 'undefined' || !window.localStorage) {
    return defaults;
  }

  try {
    const raw = window.localStorage.getItem(getPreviewStorageKey(userId, businessId));
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<BusinessProfileModulesBundle>;
    return {
      contactPreferences:
        parsed.contactPreferences &&
        parsed.contactPreferences.owner_id === userId &&
        parsed.contactPreferences.business_profile_id === businessId
          ? {
              ...defaults.contactPreferences,
              ...parsed.contactPreferences,
              public_location_summary:
                parsed.contactPreferences.public_location_summary ?? null,
              is_public_published: Boolean(
                parsed.contactPreferences.is_public_published
              ),
              published_at: parsed.contactPreferences.published_at ?? null,
            }
          : defaults.contactPreferences,
      verification:
        parsed.verification &&
        parsed.verification.owner_id === userId &&
        parsed.verification.business_profile_id === businessId
          ? {
              ...defaults.verification,
              ...parsed.verification,
              reviewed_by: parsed.verification.reviewed_by ?? null,
            }
          : defaults.verification,
      locations: Array.isArray(parsed.locations)
        ? parsed.locations.filter(
            (loc) =>
              loc &&
              loc.owner_id === userId &&
              loc.business_profile_id === businessId
          )
        : [],
      operating:
        parsed.operating &&
        parsed.operating.owner_id === userId &&
        parsed.operating.business_profile_id === businessId
          ? parsed.operating
          : defaults.operating,
      deliveryMethods: Array.isArray(parsed.deliveryMethods)
        ? parsed.deliveryMethods.filter(
            (method) =>
              method &&
              method.owner_id === userId &&
              method.business_profile_id === businessId
          )
        : [],
      persistenceMode: 'local_preview',
      schemaWarning: defaults.schemaWarning,
    };
  } catch {
    return defaults;
  }
}

function writeLocalModulesBundle(
  userId: string,
  businessId: string,
  bundle: BusinessProfileModulesBundle
): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }

  try {
    window.localStorage.setItem(
      getPreviewStorageKey(userId, businessId),
      JSON.stringify({
        contactPreferences: bundle.contactPreferences,
        verification: bundle.verification,
        locations: bundle.locations,
        operating: bundle.operating,
        deliveryMethods: bundle.deliveryMethods,
      })
    );
  } catch {
    // Ignore storage quota errors in restricted browsers.
  }
}

export function clearLocalBusinessModulesForUser(userId: string): void {
  if (typeof window === 'undefined' || !window.localStorage || !userId) {
    return;
  }

  try {
    const prefix = `${PHASE_1C_PREVIEW_PREFIX}${userId}:`;
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith(prefix)) {
        keysToRemove.push(k);
      }
    }
    for (const key of keysToRemove) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage access errors.
  }
}

/**
 * Pure visitor-facing GrowProfile projection builder.
 * Uses the same BusinessProfile identity and excludes:
 * - wholesale pricing, MOQ, bulk discounts, restricted stock (never part of PublicGrowProfile)
 * - unapproved verification claims, raw GSTIN numbers, or evidence documents
 * - wholesale_only and owner_private locations
 * - wholesale_only or inactive delivery methods
 * - contact channels when contact_public is false or individual channel visibility is off
 */
export function buildPublicGrowProfile(params: {
  business: BusinessProfile;
  modules: BusinessProfileModulesBundle;
}): PublicGrowProfile | null {
  const { business, modules } = params;
  const prefs = modules.contactPreferences;

  if (!prefs.is_public_published || prefs.business_profile_id !== business.id) {
    return null;
  }

  const contactPublic = Boolean(business.contact_public);

  const publicLocations = modules.locations
    .filter((loc) => loc.visibility === 'public')
    .sort((a, b) => Number(b.is_primary) - Number(a.is_primary))
    .map((loc) => ({
      id: loc.id,
      location_type: loc.location_type,
      label: loc.label,
      address_line1: loc.address_line1,
      address_line2: loc.address_line2,
      city: loc.city,
      state: loc.state,
      postal_code: loc.postal_code,
      country: loc.country,
      phone:
        contactPublic && prefs.show_phone_publicly ? loc.phone : null,
      is_primary: loc.is_primary,
    }));

  const publicDeliveryMethods = modules.deliveryMethods
    .filter((method) => method.is_active && method.visibility === 'public')
    .map((method) => ({
      id: method.id,
      method_type: method.method_type,
      title: method.title,
      description: method.description,
      coverage_area: method.coverage_area,
      estimated_timeline: method.estimated_timeline,
    }));

  const verifiedTrustLevel =
    modules.verification.status === 'approved' &&
    modules.verification.approved_level
      ? modules.verification.approved_level
      : null;

  const rawLocationSummary = normalizeOptionalText(
    prefs.public_location_summary
  );
  const explicitLocationSummary = rawLocationSummary
    ? rawLocationSummary.slice(0, PUBLIC_LOCATION_SUMMARY_MAX_LENGTH)
    : null;
  const publicCityStateFallback =
    publicLocations.length > 0
      ? [publicLocations[0].city, publicLocations[0].state]
          .map((part) => part.trim())
          .filter(Boolean)
          .join(', ') || null
      : null;

  return {
    business_id: business.id,
    role: business.role,
    business_name: business.business_name,
    logo: sanitizeHttpUrl(business.logo),
    cover_image: sanitizeHttpUrl(business.cover_image),
    introduction: business.introduction,
    category: business.category,
    primary_location_summary: explicitLocationSummary ?? publicCityStateFallback,
    is_public_published: true,
    contact_public: contactPublic,
    public_contact: {
      phone:
        contactPublic && prefs.show_phone_publicly ? prefs.business_phone : null,
      email:
        contactPublic && prefs.show_email_publicly ? prefs.business_email : null,
      website_url:
        contactPublic && prefs.show_website_publicly
          ? sanitizeHttpUrl(prefs.website_url)
          : null,
    },
    verified_trust_level: verifiedTrustLevel,
    public_locations: publicLocations,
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
    public_delivery_methods: publicDeliveryMethods,
  };
}

export async function fetchBusinessProfileModules(params: {
  businessId: string;
  expectedUserId?: string;
}): Promise<{ bundle: BusinessProfileModulesBundle | null; errorMessage: string | null }> {
  const client = getOptionalSupabaseClient();
  if (!client) {
    return {
      bundle: null,
      errorMessage: validateSupabaseEnv().errorMessage ?? 'Supabase is not configured.',
    };
  }

  try {
    const { data: userData, error: userError } = await client.auth.getUser();
    if (userError) {
      return {
        bundle: null,
        errorMessage: formatModuleError(
          userError,
          'Could not verify your authenticated session.'
        ),
      };
    }

    const authUserId = userData.user?.id;
    if (!authUserId || (params.expectedUserId && authUserId !== params.expectedUserId)) {
      return {
        bundle: null,
        errorMessage: 'You must be signed in as the business owner to load these details.',
      };
    }

    const [contactRes, verificationRes, locationsRes, operatingRes, deliveryRes] =
      await Promise.all([
        client
          .from('business_contact_preferences')
          .select('*')
          .eq('business_profile_id', params.businessId)
          .eq('owner_id', authUserId),
        client
          .from('business_verifications')
          .select('*')
          .eq('business_profile_id', params.businessId)
          .eq('owner_id', authUserId),
        client
          .from('business_locations')
          .select('*')
          .eq('business_profile_id', params.businessId)
          .eq('owner_id', authUserId)
          .order('is_primary', { ascending: false })
          .order('created_at', { ascending: true }),
        client
          .from('business_operating_settings')
          .select('*')
          .eq('business_profile_id', params.businessId)
          .eq('owner_id', authUserId),
        client
          .from('business_delivery_methods')
          .select('*')
          .eq('business_profile_id', params.businessId)
          .eq('owner_id', authUserId)
          .order('created_at', { ascending: true }),
      ]);

    const errors = [
      contactRes.error,
      verificationRes.error,
      locationsRes.error,
      operatingRes.error,
      deliveryRes.error,
    ].filter(Boolean);

    if (errors.some((err) => isMissingSchemaError(err))) {
      return {
        bundle: readLocalModulesBundle(authUserId, params.businessId),
        errorMessage: null,
      };
    }

    if (errors.length > 0) {
      return {
        bundle: null,
        errorMessage: formatModuleError(
          errors[0],
          'Could not load business profile modules.'
        ),
      };
    }

    const contactRow = (contactRes.data?.[0] ?? null) as BusinessContactPreferences | null;
    const verificationRow = (verificationRes.data?.[0] ??
      null) as BusinessVerificationRecord | null;
    const operatingRow = (operatingRes.data?.[0] ??
      null) as BusinessOperatingConfig | null;

    return {
      bundle: {
        contactPreferences:
          contactRow ?? createDefaultContactPreferences(params.businessId, authUserId),
        verification:
          verificationRow ??
          createDefaultVerificationRecord(params.businessId, authUserId),
        locations: (locationsRes.data ?? []) as BusinessLocation[],
        operating:
          operatingRow ?? createDefaultOperatingConfig(params.businessId, authUserId),
        deliveryMethods: (deliveryRes.data ?? []) as BusinessDeliveryMethod[],
        persistenceMode: 'supabase',
        schemaWarning: null,
      },
      errorMessage: null,
    };
  } catch (err) {
    return {
      bundle: null,
      errorMessage: formatModuleError(
        err,
        'Unable to reach Growvia business profile services.'
      ),
    };
  }
}

async function resolveOwnerAuthId(expectedUserId?: string): Promise<{
  userId: string | null;
  errorMessage: string | null;
}> {
  const client = getOptionalSupabaseClient();
  if (!client) {
    return {
      userId: null,
      errorMessage: validateSupabaseEnv().errorMessage ?? 'Supabase is not configured.',
    };
  }

  try {
    const { data, error } = await client.auth.getUser();
    if (error) {
      return {
        userId: null,
        errorMessage: formatModuleError(error, 'Could not verify your session.'),
      };
    }
    const uid = data.user?.id ?? null;
    if (!uid || (expectedUserId && uid !== expectedUserId)) {
      return {
        userId: null,
        errorMessage: 'Session mismatch or user not signed in.',
      };
    }
    return { userId: uid, errorMessage: null };
  } catch (err) {
    return {
      userId: null,
      errorMessage: formatModuleError(err, 'Could not verify your session.'),
    };
  }
}

export async function saveBusinessContactPreferences(params: {
  businessId: string;
  expectedUserId?: string;
  input: Omit<BusinessContactPreferences, 'business_profile_id' | 'owner_id' | 'updated_at'>;
}): Promise<{ data: BusinessContactPreferences | null; errorMessage: string | null }> {
  const auth = await resolveOwnerAuthId(params.expectedUserId);
  if (!auth.userId) {
    return { data: null, errorMessage: auth.errorMessage };
  }

  const websiteClean = normalizeOptionalText(params.input.website_url);
  if (websiteClean && !sanitizeHttpUrl(websiteClean)) {
    return {
      data: null,
      errorMessage: 'Website URL must start with http:// or https://.',
    };
  }

  const publicLocationSummaryClean = normalizeOptionalText(
    params.input.public_location_summary
  );
  if (
    publicLocationSummaryClean &&
    publicLocationSummaryClean.length > PUBLIC_LOCATION_SUMMARY_MAX_LENGTH
  ) {
    return {
      data: null,
      errorMessage: `Public city / region summary must be ${PUBLIC_LOCATION_SUMMARY_MAX_LENGTH} characters or fewer.`,
    };
  }

  const nowIso = new Date().toISOString();
  const isPublished = Boolean(params.input.is_public_published);
  const payload: BusinessContactPreferences = {
    business_profile_id: params.businessId,
    owner_id: auth.userId,
    business_phone: normalizeOptionalText(params.input.business_phone),
    business_email: normalizeOptionalText(params.input.business_email),
    website_url: websiteClean,
    whatsapp_number: normalizeOptionalText(params.input.whatsapp_number),
    show_phone_publicly: Boolean(params.input.show_phone_publicly),
    show_email_publicly: Boolean(params.input.show_email_publicly),
    show_website_publicly: Boolean(params.input.show_website_publicly),
    wholesale_inquiry_note: normalizeOptionalText(params.input.wholesale_inquiry_note),
    public_location_summary: publicLocationSummaryClean,
    is_public_published: isPublished,
    published_at: isPublished
      ? normalizeOptionalText(params.input.published_at) ?? nowIso
      : null,
    updated_at: nowIso,
  };

  const client = getOptionalSupabaseClient()!;
  const { data, error } = await client
    .from('business_contact_preferences')
    .upsert(payload, { onConflict: 'business_profile_id' })
    .select('*');

  if (error) {
    if (isMissingSchemaError(error)) {
      const bundle = readLocalModulesBundle(auth.userId, params.businessId);
      bundle.contactPreferences = payload;
      writeLocalModulesBundle(auth.userId, params.businessId, bundle);
      return { data: payload, errorMessage: null };
    }
    return {
      data: null,
      errorMessage: formatModuleError(error, 'Could not save contact preferences.'),
    };
  }

  return {
    data: ((data?.[0] as BusinessContactPreferences | undefined) ?? payload),
    errorMessage: null,
  };
}

const UPDATABLE_VERIFICATION_STATUSES: ReadonlySet<VerificationStatus> = new Set([
  'not_submitted',
  'pending',
  'rejected',
  'resubmission_required',
]);

export async function submitBusinessVerification(params: {
  businessId: string;
  expectedUserId?: string;
  requested_level: VerificationTrustLevel;
  gstin_number?: string | null;
  uses_alternative_evidence: boolean;
  evidence_items: BusinessVerificationEvidenceItem[];
  submission_notes?: string | null;
}): Promise<{ data: BusinessVerificationRecord | null; errorMessage: string | null }> {
  const auth = await resolveOwnerAuthId(params.expectedUserId);
  if (!auth.userId) {
    return { data: null, errorMessage: auth.errorMessage };
  }

  if (!Array.isArray(params.evidence_items) || params.evidence_items.length === 0) {
    return {
      data: null,
      errorMessage:
        'Provide at least one supporting business or alternative evidence item before submitting.',
    };
  }

  const nowIso = new Date().toISOString();
  // Send ONLY owner-permitted columns (never approved_level, reviewer_notes,
  // reviewed_at, or reviewed_by, which are revoked from authenticated role grants).
  const editableFields = {
    requested_level: params.requested_level,
    status: 'pending' as VerificationStatus,
    gstin_number: normalizeOptionalText(params.gstin_number),
    uses_alternative_evidence: Boolean(params.uses_alternative_evidence),
    evidence_items: params.evidence_items,
    submission_notes: normalizeOptionalText(params.submission_notes),
    submitted_at: nowIso,
    updated_at: nowIso,
  };

  const client = getOptionalSupabaseClient()!;

  const { data: existingRows, error: existingError } = await client
    .from('business_verifications')
    .select('id, business_profile_id, owner_id, status')
    .eq('business_profile_id', params.businessId)
    .eq('owner_id', auth.userId);

  if (existingError) {
    if (isMissingSchemaError(existingError)) {
      const bundle = readLocalModulesBundle(auth.userId, params.businessId);
      if (bundle.verification.status === 'approved') {
        return {
          data: null,
          errorMessage:
            'Approved verification records are locked and cannot be modified by business owners.',
        };
      }
      const localRecord: BusinessVerificationRecord = {
        ...bundle.verification,
        ...editableFields,
        business_profile_id: params.businessId,
        owner_id: auth.userId,
        approved_level: null,
        reviewer_notes: bundle.verification.reviewer_notes,
        reviewed_by: bundle.verification.reviewed_by,
        reviewed_at: bundle.verification.reviewed_at,
      };
      bundle.verification = localRecord;
      writeLocalModulesBundle(auth.userId, params.businessId, bundle);
      return { data: localRecord, errorMessage: null };
    }

    return {
      data: null,
      errorMessage: formatModuleError(
        existingError,
        'Could not check existing verification status.'
      ),
    };
  }

  if (!Array.isArray(existingRows)) {
    return {
      data: null,
      errorMessage: 'Unexpected response while checking existing verification status.',
    };
  }

  const existing = existingRows[0] as
    | Pick<BusinessVerificationRecord, 'id' | 'business_profile_id' | 'owner_id' | 'status'>
    | undefined;

  if (!existing) {
    const insertPayload = {
      business_profile_id: params.businessId,
      owner_id: auth.userId,
      ...editableFields,
    };

    const { data, error } = await client
      .from('business_verifications')
      .insert(insertPayload)
      .select('*');

    if (error) {
      if (isMissingSchemaError(error)) {
        const bundle = readLocalModulesBundle(auth.userId, params.businessId);
        if (bundle.verification.status === 'approved') {
          return {
            data: null,
            errorMessage:
              'Approved verification records are locked and cannot be modified by business owners.',
          };
        }
        const localRecord: BusinessVerificationRecord = {
          ...bundle.verification,
          ...insertPayload,
          approved_level: null,
          reviewer_notes: bundle.verification.reviewer_notes,
          reviewed_by: bundle.verification.reviewed_by,
          reviewed_at: bundle.verification.reviewed_at,
        };
        bundle.verification = localRecord;
        writeLocalModulesBundle(auth.userId, params.businessId, bundle);
        return { data: localRecord, errorMessage: null };
      }

      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        (error as { code?: unknown }).code === '23505'
      ) {
        return {
          data: null,
          errorMessage:
            'A verification record already exists for this business profile. Please reload and resubmit.',
        };
      }

      return {
        data: null,
        errorMessage: formatModuleError(error, 'Could not submit verification evidence.'),
      };
    }

    const inserted = Array.isArray(data)
      ? (data[0] as BusinessVerificationRecord | undefined)
      : undefined;
    if (!inserted) {
      return {
        data: null,
        errorMessage:
          'Verification submission succeeded, but the saved record could not be read back.',
      };
    }

    return {
      data: inserted,
      errorMessage: null,
    };
  }

  if (
    existing.business_profile_id !== params.businessId ||
    existing.owner_id !== auth.userId
  ) {
    return {
      data: null,
      errorMessage: 'You do not have permission to update this verification record.',
    };
  }

  if (existing.status === 'approved') {
    return {
      data: null,
      errorMessage:
        'Approved verification records are locked and cannot be modified by business owners.',
    };
  }

  if (!UPDATABLE_VERIFICATION_STATUSES.has(existing.status)) {
    return {
      data: null,
      errorMessage:
        'Verification record is in a state that cannot be resubmitted.',
    };
  }

  // Only update owner-permitted editable columns (never business_profile_id,
  // owner_id, approved_level, reviewer_notes, reviewed_at, or reviewed_by).
  const { data, error } = await client
    .from('business_verifications')
    .update(editableFields)
    .eq('business_profile_id', params.businessId)
    .eq('owner_id', auth.userId)
    .select('*');

  if (error) {
    if (isMissingSchemaError(error)) {
      const bundle = readLocalModulesBundle(auth.userId, params.businessId);
      if (bundle.verification.status === 'approved') {
        return {
          data: null,
          errorMessage:
            'Approved verification records are locked and cannot be modified by business owners.',
        };
      }
      const localRecord: BusinessVerificationRecord = {
        ...bundle.verification,
        ...editableFields,
        business_profile_id: params.businessId,
        owner_id: auth.userId,
        approved_level: null,
        reviewer_notes: bundle.verification.reviewer_notes,
        reviewed_by: bundle.verification.reviewed_by,
        reviewed_at: bundle.verification.reviewed_at,
      };
      bundle.verification = localRecord;
      writeLocalModulesBundle(auth.userId, params.businessId, bundle);
      return { data: localRecord, errorMessage: null };
    }

    return {
      data: null,
      errorMessage: formatModuleError(error, 'Could not submit verification evidence.'),
    };
  }

  const updated = Array.isArray(data)
    ? (data[0] as BusinessVerificationRecord | undefined)
    : undefined;
  if (!updated) {
    return {
      data: null,
      errorMessage:
        'Verification record could not be updated. It may be locked or no longer accessible.',
    };
  }

  return {
    data: updated,
    errorMessage: null,
  };
}

export async function upsertBusinessLocation(params: {
  businessId: string;
  expectedUserId?: string;
  locationId?: string;
  input: {
    location_type: BusinessLocationType;
    label: string;
    address_line1: string;
    address_line2?: string | null;
    city: string;
    state: string;
    postal_code?: string | null;
    country?: string;
    phone?: string | null;
    is_primary?: boolean;
    visibility: LocationVisibility;
  };
}): Promise<{ data: BusinessLocation | null; errorMessage: string | null }> {
  const auth = await resolveOwnerAuthId(params.expectedUserId);
  if (!auth.userId) {
    return { data: null, errorMessage: auth.errorMessage };
  }

  const label = params.input.label.trim();
  const address1 = params.input.address_line1.trim();
  const city = params.input.city.trim();
  const state = params.input.state.trim();

  if (!label || !address1 || !city || !state) {
    return {
      data: null,
      errorMessage: 'Location label, street address, city, and state are required.',
    };
  }

  const nowIso = new Date().toISOString();
  const recordId = params.locationId ?? createClientRecordId();
  const payload: BusinessLocation = {
    id: recordId,
    business_profile_id: params.businessId,
    owner_id: auth.userId,
    location_type: params.input.location_type,
    label,
    address_line1: address1,
    address_line2: normalizeOptionalText(params.input.address_line2),
    city,
    state,
    postal_code: normalizeOptionalText(params.input.postal_code),
    country: normalizeOptionalText(params.input.country) ?? 'India',
    phone: normalizeOptionalText(params.input.phone),
    is_primary: Boolean(params.input.is_primary),
    visibility: params.input.visibility,
    created_at: nowIso,
    updated_at: nowIso,
  };

  const client = getOptionalSupabaseClient()!;
  const query = params.locationId
    ? client
        .from('business_locations')
        .update({
          location_type: payload.location_type,
          label: payload.label,
          address_line1: payload.address_line1,
          address_line2: payload.address_line2,
          city: payload.city,
          state: payload.state,
          postal_code: payload.postal_code,
          country: payload.country,
          phone: payload.phone,
          is_primary: payload.is_primary,
          visibility: payload.visibility,
          updated_at: nowIso,
        })
        .eq('id', params.locationId)
        .eq('business_profile_id', params.businessId)
        .eq('owner_id', auth.userId)
        .select('*')
    : client.from('business_locations').insert(payload).select('*');

  const { data, error } = await query;

  if (error) {
    if (isMissingSchemaError(error)) {
      const bundle = readLocalModulesBundle(auth.userId, params.businessId);
      let nextLocations = [...bundle.locations];
      if (params.locationId) {
        const existingIndex = nextLocations.findIndex(
          (loc) =>
            loc.id === params.locationId &&
            loc.business_profile_id === params.businessId
        );
        if (existingIndex === -1) {
          return {
            data: null,
            errorMessage: 'Business location was not found for this business profile.',
          };
        }
        if (payload.is_primary) {
          nextLocations = nextLocations.map((loc) => ({ ...loc, is_primary: false }));
        }
        nextLocations = nextLocations.map((loc) =>
          loc.id === params.locationId &&
          loc.business_profile_id === params.businessId
            ? { ...payload, created_at: loc.created_at }
            : loc
        );
      } else {
        if (payload.is_primary) {
          nextLocations = nextLocations.map((loc) => ({ ...loc, is_primary: false }));
        }
        nextLocations.push(payload);
      }
      bundle.locations = nextLocations;
      writeLocalModulesBundle(auth.userId, params.businessId, bundle);
      return { data: payload, errorMessage: null };
    }
    return {
      data: null,
      errorMessage: formatModuleError(error, 'Could not save business location.'),
    };
  }

  if (params.locationId && (!data || data.length === 0)) {
    return {
      data: null,
      errorMessage: 'Business location was not found for this business profile.',
    };
  }

  return {
    data: ((data?.[0] as BusinessLocation | undefined) ?? payload),
    errorMessage: null,
  };
}

export async function deleteBusinessLocation(params: {
  businessId: string;
  locationId: string;
  expectedUserId?: string;
}): Promise<{ ok: boolean; errorMessage: string | null }> {
  const auth = await resolveOwnerAuthId(params.expectedUserId);
  if (!auth.userId) {
    return { ok: false, errorMessage: auth.errorMessage };
  }

  const client = getOptionalSupabaseClient()!;
  const { error } = await client
    .from('business_locations')
    .delete()
    .eq('id', params.locationId)
    .eq('business_profile_id', params.businessId)
    .eq('owner_id', auth.userId);

  if (error) {
    if (isMissingSchemaError(error)) {
      const bundle = readLocalModulesBundle(auth.userId, params.businessId);
      bundle.locations = bundle.locations.filter((loc) => loc.id !== params.locationId);
      writeLocalModulesBundle(auth.userId, params.businessId, bundle);
      return { ok: true, errorMessage: null };
    }
    return {
      ok: false,
      errorMessage: formatModuleError(error, 'Could not remove business location.'),
    };
  }

  return { ok: true, errorMessage: null };
}

export async function saveBusinessOperatingConfig(params: {
  businessId: string;
  expectedUserId?: string;
  input: Omit<BusinessOperatingConfig, 'business_profile_id' | 'owner_id' | 'updated_at'>;
}): Promise<{ data: BusinessOperatingConfig | null; errorMessage: string | null }> {
  const auth = await resolveOwnerAuthId(params.expectedUserId);
  if (!auth.userId) {
    return { data: null, errorMessage: auth.errorMessage };
  }

  if (params.input.vacation_mode_enabled) {
    if (!params.input.vacation_start_date || !params.input.vacation_end_date) {
      return {
        data: null,
        errorMessage: 'Scheduled vacation mode requires both start and end dates.',
      };
    }
    if (params.input.vacation_end_date < params.input.vacation_start_date) {
      return {
        data: null,
        errorMessage: 'Vacation end date cannot be earlier than the start date.',
      };
    }
  }

  const payload: BusinessOperatingConfig = {
    business_profile_id: params.businessId,
    owner_id: auth.userId,
    daily_hours: params.input.daily_hours,
    weekly_holidays: params.input.weekly_holidays,
    special_holidays: params.input.special_holidays,
    temporary_closure_active: Boolean(params.input.temporary_closure_active),
    temporary_closure_reason: normalizeOptionalText(
      params.input.temporary_closure_reason
    ),
    temporary_closure_until: normalizeOptionalText(params.input.temporary_closure_until),
    availability_status: params.input.availability_status,
    vacation_mode_enabled: Boolean(params.input.vacation_mode_enabled),
    vacation_start_date: normalizeOptionalText(params.input.vacation_start_date),
    vacation_end_date: normalizeOptionalText(params.input.vacation_end_date),
    vacation_message: normalizeOptionalText(params.input.vacation_message),
    updated_at: new Date().toISOString(),
  };

  const client = getOptionalSupabaseClient()!;
  const { data, error } = await client
    .from('business_operating_settings')
    .upsert(payload, { onConflict: 'business_profile_id' })
    .select('*');

  if (error) {
    if (isMissingSchemaError(error)) {
      const bundle = readLocalModulesBundle(auth.userId, params.businessId);
      bundle.operating = payload;
      writeLocalModulesBundle(auth.userId, params.businessId, bundle);
      return { data: payload, errorMessage: null };
    }
    return {
      data: null,
      errorMessage: formatModuleError(
        error,
        'Could not save operating hours and availability.'
      ),
    };
  }

  return {
    data: ((data?.[0] as BusinessOperatingConfig | undefined) ?? payload),
    errorMessage: null,
  };
}

export async function upsertBusinessDeliveryMethod(params: {
  businessId: string;
  expectedUserId?: string;
  methodId?: string;
  input: {
    method_type: DeliveryMethodType;
    title: string;
    description?: string | null;
    coverage_area?: string | null;
    estimated_timeline?: string | null;
    is_active: boolean;
    visibility: DeliveryVisibility;
  };
}): Promise<{ data: BusinessDeliveryMethod | null; errorMessage: string | null }> {
  const auth = await resolveOwnerAuthId(params.expectedUserId);
  if (!auth.userId) {
    return { data: null, errorMessage: auth.errorMessage };
  }

  const title = params.input.title.trim();
  if (!title) {
    return {
      data: null,
      errorMessage: 'Delivery method title is required.',
    };
  }

  const nowIso = new Date().toISOString();
  const recordId = params.methodId ?? createClientRecordId();
  const payload: BusinessDeliveryMethod = {
    id: recordId,
    business_profile_id: params.businessId,
    owner_id: auth.userId,
    method_type: params.input.method_type,
    title,
    description: normalizeOptionalText(params.input.description),
    coverage_area: normalizeOptionalText(params.input.coverage_area),
    estimated_timeline: normalizeOptionalText(params.input.estimated_timeline),
    is_active: Boolean(params.input.is_active),
    visibility: params.input.visibility,
    created_at: nowIso,
    updated_at: nowIso,
  };

  const client = getOptionalSupabaseClient()!;
  const query = params.methodId
    ? client
        .from('business_delivery_methods')
        .update({
          method_type: payload.method_type,
          title: payload.title,
          description: payload.description,
          coverage_area: payload.coverage_area,
          estimated_timeline: payload.estimated_timeline,
          is_active: payload.is_active,
          visibility: payload.visibility,
          updated_at: nowIso,
        })
        .eq('id', params.methodId)
        .eq('business_profile_id', params.businessId)
        .eq('owner_id', auth.userId)
        .select('*')
    : client.from('business_delivery_methods').insert(payload).select('*');

  const { data, error } = await query;

  if (error) {
    if (isMissingSchemaError(error)) {
      const bundle = readLocalModulesBundle(auth.userId, params.businessId);
      if (params.methodId) {
        const exists = bundle.deliveryMethods.some(
          (m) =>
            m.id === params.methodId &&
            m.business_profile_id === params.businessId
        );
        if (!exists) {
          return {
            data: null,
            errorMessage: 'Delivery method was not found for this business profile.',
          };
        }
      }
      const next = params.methodId
        ? bundle.deliveryMethods.map((m) =>
            m.id === params.methodId && m.business_profile_id === params.businessId
              ? { ...payload, created_at: m.created_at }
              : m
          )
        : [...bundle.deliveryMethods, payload];
      bundle.deliveryMethods = next;
      writeLocalModulesBundle(auth.userId, params.businessId, bundle);
      return { data: payload, errorMessage: null };
    }
    return {
      data: null,
      errorMessage: formatModuleError(error, 'Could not save delivery method.'),
    };
  }

  if (params.methodId && (!data || data.length === 0)) {
    return {
      data: null,
      errorMessage: 'Delivery method was not found for this business profile.',
    };
  }

  return {
    data: ((data?.[0] as BusinessDeliveryMethod | undefined) ?? payload),
    errorMessage: null,
  };
}

export async function deleteBusinessDeliveryMethod(params: {
  businessId: string;
  methodId: string;
  expectedUserId?: string;
}): Promise<{ ok: boolean; errorMessage: string | null }> {
  const auth = await resolveOwnerAuthId(params.expectedUserId);
  if (!auth.userId) {
    return { ok: false, errorMessage: auth.errorMessage };
  }

  const client = getOptionalSupabaseClient()!;
  const { error } = await client
    .from('business_delivery_methods')
    .delete()
    .eq('id', params.methodId)
    .eq('business_profile_id', params.businessId)
    .eq('owner_id', auth.userId);

  if (error) {
    if (isMissingSchemaError(error)) {
      const bundle = readLocalModulesBundle(auth.userId, params.businessId);
      bundle.deliveryMethods = bundle.deliveryMethods.filter(
        (m) => m.id !== params.methodId
      );
      writeLocalModulesBundle(auth.userId, params.businessId, bundle);
      return { ok: true, errorMessage: null };
    }
    return {
      ok: false,
      errorMessage: formatModuleError(error, 'Could not delete delivery method.'),
    };
  }

  return { ok: true, errorMessage: null };
}

export async function fetchPublicBusinessGrowProfile(
  businessId: string
): Promise<PublicGrowProfile | null> {
  const trimmedId = businessId.trim();
  if (!trimmedId) return null;

  const client = getOptionalSupabaseClient();
  if (!client) return null;

  try {
    const { data, error } = await client.rpc('get_public_business_growprofile', {
      p_business_id: trimmedId,
    });
    if (error || !data) return null;

    const record = Array.isArray(data) ? data[0] : data;
    if (!record || typeof record !== 'object') return null;

    const raw = record as Partial<PublicGrowProfile>;
    if (!raw.business_id || !raw.business_name) return null;

    return {
      ...raw,
      business_id: raw.business_id,
      role: raw.role ?? 'wholesaler',
      business_name: raw.business_name,
      logo: sanitizeHttpUrl(raw.logo),
      cover_image: sanitizeHttpUrl(raw.cover_image),
      introduction: raw.introduction ?? null,
      category: raw.category ?? null,
      primary_location_summary: raw.primary_location_summary ?? null,
      is_public_published: raw.is_public_published === true,
      contact_public: raw.contact_public === true,
      public_contact: {
        phone: raw.public_contact?.phone ?? null,
        email: raw.public_contact?.email ?? null,
        website_url: sanitizeHttpUrl(raw.public_contact?.website_url),
      },
      verified_trust_level: raw.verified_trust_level ?? null,
      public_locations: Array.isArray(raw.public_locations)
        ? raw.public_locations
        : [],
      operating_summary: raw.operating_summary ?? {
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
      public_delivery_methods: Array.isArray(raw.public_delivery_methods)
        ? raw.public_delivery_methods
        : [],
    };
  } catch {
    return null;
  }
}

export type { SpecialHolidayDate };
