export const GROWVIA_ROLES = [
  'retailer',
  'wholesaler',
  'seller',
  'manufacturer',
  'customer',
  'creator',
] as const;

export type GrowviaRole = (typeof GROWVIA_ROLES)[number];

export type GrowviaActivityId =
  | 'buy_for_business'
  | 'sell_to_customers'
  | 'supply_in_bulk'
  | 'promote_and_collaborate'
  | 'discover_and_shop';

export interface GrowviaActivity {
  id: GrowviaActivityId;
  title: string;
  description: string;
  role: GrowviaRole;
}

export interface GrowviaAdditionalRoleOption {
  role: GrowviaRole;
  title: string;
  description: string;
}

/**
 * Row representation of public.user_roles.
 * Assigning a role records user intent/activity access only and never implies
 * business verification.
 */
export interface UserRoleAssignment {
  user_id: string;
  role: GrowviaRole;
  created_at?: string | null;
}

export type AssignedRole = UserRoleAssignment;
export type ActiveRole = GrowviaRole | null;

export interface ActiveRoleUpdateResult {
  active_role: GrowviaRole;
  onboarding_complete: boolean;
}

export interface OnboardingRoleAssignmentResult {
  user_id: string;
  role: GrowviaRole;
  active_role: GrowviaRole;
  onboarding_complete: boolean;
}

/**
 * Row representation of public.business_profiles.
 * Multiple business profiles may exist under the same owner_id and role.
 */
export interface BusinessProfile {
  id: string;
  owner_id: string;
  role: GrowviaRole;
  business_name: string;
  logo: string | null;
  cover_image: string | null;
  introduction: string | null;
  category: string | null;
  location: string | null;
  contact_public: boolean;
  store_front_enabled: boolean;
  created_at: string;
  updated_at: string;
}

const GROWVIA_ROLE_SET: ReadonlySet<string> = new Set(GROWVIA_ROLES);

export function isGrowviaRole(value: unknown): value is GrowviaRole {
  return typeof value === 'string' && GROWVIA_ROLE_SET.has(value);
}

export function parseGrowviaRole(value: unknown): GrowviaRole | null {
  return isGrowviaRole(value) ? value : null;
}
