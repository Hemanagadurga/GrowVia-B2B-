import type { BusinessProfileRole } from '../features/businesses/businessService';
import type { BusinessProfile, GrowviaRole } from './growvia';

export type VerificationTrustLevel =
  | 'basic_business_verified'
  | 'wholesale_verified'
  | 'trusted_wholesale_partner';

export type VerificationStatus =
  | 'not_submitted'
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'resubmission_required';

export type VerificationEvidenceType =
  | 'gstin'
  | 'registration_evidence'
  | 'address_proof'
  | 'authorized_representative'
  | 'wholesale_activity_evidence'
  | 'alternative_document';

export interface BusinessVerificationEvidenceItem {
  id: string;
  evidence_type: VerificationEvidenceType;
  document_label: string;
  reference_number: string | null;
  document_url_or_note: string | null;
  submitted_at: string;
}

export interface BusinessVerificationRecord {
  id: string;
  business_profile_id: string;
  owner_id: string;
  requested_level: VerificationTrustLevel;
  approved_level: VerificationTrustLevel | null;
  status: VerificationStatus;
  gstin_number: string | null;
  uses_alternative_evidence: boolean;
  evidence_items: BusinessVerificationEvidenceItem[];
  submission_notes: string | null;
  reviewer_notes: string | null;
  reviewed_by: string | null;
  submitted_at: string | null;
  reviewed_at: string | null;
  updated_at: string;
}

export type BusinessLocationType =
  | 'head_office'
  | 'branch'
  | 'warehouse'
  | 'manufacturing_unit'
  | 'pickup_point';

export type LocationVisibility = 'public' | 'wholesale_only' | 'owner_private';

export interface BusinessLocation {
  id: string;
  business_profile_id: string;
  owner_id: string;
  location_type: BusinessLocationType;
  label: string;
  address_line1: string;
  address_line2: string | null;
  city: string;
  state: string;
  postal_code: string | null;
  country: string;
  phone: string | null;
  is_primary: boolean;
  visibility: LocationVisibility;
  created_at: string;
  updated_at: string;
}

export type DayOfWeekKey =
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday'
  | 'saturday'
  | 'sunday';

export interface DailyOperatingHours {
  day: DayOfWeekKey;
  is_open: boolean;
  open_time: string;
  close_time: string;
}

export interface SpecialHolidayDate {
  id: string;
  date: string;
  label: string;
  is_closed: boolean;
  note: string | null;
}

export type BusinessAvailabilityStatus =
  | 'accepting_orders'
  | 'temporarily_unavailable'
  | 'seasonal'
  | 'closed';

export interface BusinessOperatingConfig {
  business_profile_id: string;
  owner_id: string;
  daily_hours: DailyOperatingHours[];
  weekly_holidays: DayOfWeekKey[];
  special_holidays: SpecialHolidayDate[];
  temporary_closure_active: boolean;
  temporary_closure_reason: string | null;
  temporary_closure_until: string | null;
  availability_status: BusinessAvailabilityStatus;
  vacation_mode_enabled: boolean;
  vacation_start_date: string | null;
  vacation_end_date: string | null;
  vacation_message: string | null;
  updated_at: string;
}

export type DeliveryMethodType =
  | 'local_delivery'
  | 'courier_transport'
  | 'pickup'
  | 'pan_india'
  | 'custom';

export type DeliveryVisibility = 'public' | 'wholesale_only';

export interface BusinessDeliveryMethod {
  id: string;
  business_profile_id: string;
  owner_id: string;
  method_type: DeliveryMethodType;
  title: string;
  description: string | null;
  coverage_area: string | null;
  estimated_timeline: string | null;
  is_active: boolean;
  visibility: DeliveryVisibility;
  created_at: string;
  updated_at: string;
}

export const PUBLIC_LOCATION_SUMMARY_MAX_LENGTH = 120;

export interface BusinessContactPreferences {
  business_profile_id: string;
  owner_id: string;
  business_phone: string | null;
  business_email: string | null;
  website_url: string | null;
  whatsapp_number: string | null;
  show_phone_publicly: boolean;
  show_email_publicly: boolean;
  show_website_publicly: boolean;
  wholesale_inquiry_note: string | null;
  public_location_summary: string | null;
  is_public_published: boolean;
  published_at: string | null;
  updated_at: string;
}

export interface BusinessProfileModulesBundle {
  contactPreferences: BusinessContactPreferences;
  verification: BusinessVerificationRecord;
  locations: BusinessLocation[];
  operating: BusinessOperatingConfig;
  deliveryMethods: BusinessDeliveryMethod[];
  persistenceMode: 'supabase' | 'local_preview';
  schemaWarning: string | null;
}

/**
 * Sanitized visitor-facing GrowProfile projection.
 * Derived strictly from the same underlying BusinessProfile identity without
 * exposing wholesale pricing, MOQ, bulk discounts, restricted stock, raw
 * verification evidence, or private/wholesale-only records.
 */
export interface PublicGrowProfile {
  business_id: string;
  role: GrowviaRole;
  business_name: string;
  logo: string | null;
  cover_image: string | null;
  introduction: string | null;
  category: string | null;
  primary_location_summary: string | null;
  is_public_published: boolean;
  contact_public: boolean;
  public_contact: {
    phone: string | null;
    email: string | null;
    website_url: string | null;
  };
  verified_trust_level: VerificationTrustLevel | null;
  public_locations: Array<
    Pick<
      BusinessLocation,
      | 'id'
      | 'location_type'
      | 'label'
      | 'address_line1'
      | 'address_line2'
      | 'city'
      | 'state'
      | 'postal_code'
      | 'country'
      | 'phone'
      | 'is_primary'
    >
  >;
  operating_summary: {
    daily_hours: DailyOperatingHours[];
    weekly_holidays: DayOfWeekKey[];
    special_holidays: SpecialHolidayDate[];
    temporary_closure_active: boolean;
    temporary_closure_reason: string | null;
    temporary_closure_until: string | null;
    availability_status: BusinessAvailabilityStatus;
    vacation_mode_enabled: boolean;
    vacation_start_date: string | null;
    vacation_end_date: string | null;
    vacation_message: string | null;
  };
  public_delivery_methods: Array<
    Pick<
      BusinessDeliveryMethod,
      'id' | 'method_type' | 'title' | 'description' | 'coverage_area' | 'estimated_timeline'
    >
  >;
}

export interface BusinessProfileModuleContext {
  business: BusinessProfile;
  role: BusinessProfileRole;
}
