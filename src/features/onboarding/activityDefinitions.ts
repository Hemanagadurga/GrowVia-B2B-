import {
  isGrowviaRole,
  type GrowviaActivity,
  type GrowviaActivityId,
  type GrowviaAdditionalRoleOption,
  type GrowviaRole,
} from '../../types/growvia';

export const ONBOARDING_ACTIVITIES: readonly GrowviaActivity[] = [
  {
    id: 'buy_for_business',
    title: 'Buy products for my business',
    description: 'Find wholesalers, manufacturers and suppliers.',
    role: 'retailer',
  },
  {
    id: 'sell_to_customers',
    title: 'Sell products to customers',
    description: 'Promote products and manage my business store.',
    role: 'seller',
  },
  {
    id: 'supply_in_bulk',
    title: 'Supply products in bulk',
    description: 'Connect with retailers and bulk buyers.',
    role: 'wholesaler',
  },
  {
    id: 'promote_and_collaborate',
    title: 'Promote and collaborate',
    description: 'Work with businesses, brands and creators.',
    role: 'creator',
  },
  {
    id: 'discover_and_shop',
    title: 'Discover shops, products and offers',
    description: 'Explore businesses and shop for yourself.',
    role: 'customer',
  },
] as const;

/**
 * Additional standalone roles selectable during onboarding that are not
 * subsumed by the five primary activity cards. Selecting a role indicates
 * account activity only and never implies business verification.
 */
export const ADDITIONAL_ONBOARDING_ROLES: readonly GrowviaAdditionalRoleOption[] = [
  {
    role: 'manufacturer',
    title: 'Manufacture and supply goods',
    description: 'Produce products and connect with wholesalers, retailers and partners.',
  },
] as const;

export const GROWVIA_ROLE_LABELS: Readonly<Record<GrowviaRole, string>> = {
  retailer: 'Retailer',
  seller: 'Seller',
  wholesaler: 'Wholesaler',
  manufacturer: 'Manufacturer',
  creator: 'Creator',
  customer: 'Customer',
};

const ACTIVITY_BY_ID: ReadonlyMap<GrowviaActivityId, GrowviaActivity> = new Map(
  ONBOARDING_ACTIVITIES.map((activity) => [activity.id, activity])
);

export function getActivityById(
  activityId: GrowviaActivityId
): GrowviaActivity | undefined {
  return ACTIVITY_BY_ID.get(activityId);
}

export function getRoleForActivity(
  activityId: GrowviaActivityId
): GrowviaRole | null {
  return ACTIVITY_BY_ID.get(activityId)?.role ?? null;
}

/**
 * Validates and deduplicates an arbitrary list of role values while preserving
 * deterministic first-seen order.
 */
export function deduplicateGrowviaRoles(
  roles: readonly unknown[]
): GrowviaRole[] {
  const seen = new Set<GrowviaRole>();
  const result: GrowviaRole[] = [];

  for (const candidate of roles) {
    if (isGrowviaRole(candidate) && !seen.has(candidate)) {
      seen.add(candidate);
      result.push(candidate);
    }
  }

  return result;
}

/**
 * Converts selected onboarding activities and any independently selected
 * additional roles (such as 'manufacturer') into a deduplicated GrowviaRole array.
 */
export function resolveOnboardingRoles(
  selectedActivityIds: readonly GrowviaActivityId[],
  additionalRoles: readonly GrowviaRole[] = []
): GrowviaRole[] {
  const mappedRoles: GrowviaRole[] = [];

  for (const activityId of selectedActivityIds) {
    const role = getRoleForActivity(activityId);
    if (role) {
      mappedRoles.push(role);
    }
  }

  return deduplicateGrowviaRoles([...mappedRoles, ...additionalRoles]);
}
