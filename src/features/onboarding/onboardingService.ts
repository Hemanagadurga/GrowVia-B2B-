import {
  getOptionalSupabaseClient,
  SupabaseConfigurationError,
  validateSupabaseEnv,
} from '../../lib/supabase';
import {
  isGrowviaRole,
  type GrowviaActivityId,
  type GrowviaRole,
} from '../../types/growvia';
import {
  getRoleForActivity,
  resolveOnboardingRoles,
} from './activityDefinitions';

export interface OnboardingAssignmentInput {
  selectedActivityIds: readonly GrowviaActivityId[];
  additionalRoles?: readonly GrowviaRole[];
  preferredActiveRole?: GrowviaRole | null;
}

export interface PreparedOnboardingAssignment {
  ok: boolean;
  pRoles: GrowviaRole[];
  pPreferredActiveRole: GrowviaRole | null;
  errorMessage: string | null;
}

export interface OnboardingSubmissionResult {
  ok: boolean;
  assignedRoles: GrowviaRole[];
  preferredActiveRole: GrowviaRole | null;
  data?: unknown;
  errorMessage: string | null;
}

function formatOnboardingError(error: unknown, fallbackMessage: string): string {
  if (error instanceof SupabaseConfigurationError) {
    return error.message;
  }

  if (error && typeof error === 'object' && 'message' in error) {
    const raw = String((error as { message: unknown }).message || '').trim();
    const normalized = raw.toLowerCase();

    if (
      normalized.includes('already completed') ||
      normalized.includes('onboarding_complete') ||
      normalized.includes('already onboarded')
    ) {
      return 'Initial onboarding has already been completed for this account.';
    }

    if (
      normalized.includes('not authenticated') ||
      normalized.includes('jwt') ||
      normalized.includes('auth.uid')
    ) {
      return 'Your authentication session is no longer active. Please sign in again.';
    }

    if (normalized.includes('failed to fetch') || normalized.includes('network')) {
      return 'Unable to reach Growvia onboarding services. Check your connection and try again.';
    }

    if (raw) {
      return raw;
    }
  }

  return fallbackMessage;
}

/**
 * Pure validation and payload preparation for public.assign_onboarding_roles.
 * Resolves activities + independent roles via resolveOnboardingRoles(),
 * rejects empty or invalid role selections, and rejects any preferred role
 * that is not part of the resolved selection.
 */
export function prepareOnboardingAssignment(
  input: OnboardingAssignmentInput
): PreparedOnboardingAssignment {
  const selectedActivityIds = Array.isArray(input.selectedActivityIds)
    ? input.selectedActivityIds
    : [];
  const additionalRoles = Array.isArray(input.additionalRoles)
    ? input.additionalRoles
    : [];

  for (const activityId of selectedActivityIds) {
    if (getRoleForActivity(activityId) === null) {
      return {
        ok: false,
        pRoles: [],
        pPreferredActiveRole: null,
        errorMessage: 'One or more selected onboarding activities are invalid.',
      };
    }
  }

  for (const role of additionalRoles) {
    if (!isGrowviaRole(role)) {
      return {
        ok: false,
        pRoles: [],
        pPreferredActiveRole: null,
        errorMessage: 'One or more selected additional roles are invalid.',
      };
    }
  }

  const pRoles = resolveOnboardingRoles(selectedActivityIds, additionalRoles);
  if (pRoles.length === 0) {
    return {
      ok: false,
      pRoles: [],
      pPreferredActiveRole: null,
      errorMessage: 'Select at least one activity or role to continue.',
    };
  }

  const preferred = input.preferredActiveRole ?? null;
  if (preferred !== null) {
    if (!isGrowviaRole(preferred) || !pRoles.includes(preferred)) {
      return {
        ok: false,
        pRoles: [],
        pPreferredActiveRole: null,
        errorMessage:
          'Your preferred starting role must be one of the roles you selected.',
      };
    }
  }

  return {
    ok: true,
    pRoles,
    pPreferredActiveRole: preferred,
    errorMessage: null,
  };
}

/**
 * Submits initial onboarding role selections exclusively through the
 * public.assign_onboarding_roles Supabase RPC.
 * Never writes directly to public.user_roles or public.profiles.
 */
export async function submitOnboardingRoles(
  input: OnboardingAssignmentInput
): Promise<OnboardingSubmissionResult> {
  const prepared = prepareOnboardingAssignment(input);
  if (!prepared.ok) {
    return {
      ok: false,
      assignedRoles: [],
      preferredActiveRole: null,
      errorMessage: prepared.errorMessage,
    };
  }

  const client = getOptionalSupabaseClient();
  if (!client) {
    return {
      ok: false,
      assignedRoles: [],
      preferredActiveRole: null,
      errorMessage:
        validateSupabaseEnv().errorMessage ?? 'Supabase is not configured.',
    };
  }

  try {
    const { data: userData, error: userError } = await client.auth.getUser();
    if (userError) {
      return {
        ok: false,
        assignedRoles: [],
        preferredActiveRole: null,
        errorMessage: formatOnboardingError(
          userError,
          'Could not verify your authenticated session.'
        ),
      };
    }

    if (!userData.user?.id) {
      return {
        ok: false,
        assignedRoles: [],
        preferredActiveRole: null,
        errorMessage: 'You must be signed in to complete initial onboarding.',
      };
    }

    const { data, error } = await client.rpc('assign_onboarding_roles', {
      p_roles: prepared.pRoles,
      p_preferred_active_role: prepared.pPreferredActiveRole,
    });

    if (error) {
      return {
        ok: false,
        assignedRoles: [],
        preferredActiveRole: null,
        errorMessage: formatOnboardingError(
          error,
          'Unable to save your onboarding selections right now.'
        ),
      };
    }

    return {
      ok: true,
      assignedRoles: prepared.pRoles,
      preferredActiveRole: prepared.pPreferredActiveRole ?? prepared.pRoles[0],
      data,
      errorMessage: null,
    };
  } catch (err) {
    return {
      ok: false,
      assignedRoles: [],
      preferredActiveRole: null,
      errorMessage: formatOnboardingError(
        err,
        'Unable to reach Growvia onboarding services.'
      ),
    };
  }
}
