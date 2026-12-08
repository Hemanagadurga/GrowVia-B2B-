import {
  getOptionalSupabaseClient,
  SupabaseConfigurationError,
  validateSupabaseEnv,
} from '../../lib/supabase';
import {
  isGrowviaRole,
  type GrowviaRole,
  type UserRoleAssignment,
} from '../../types/growvia';

export interface AssignedRolesFetchResult {
  roles: UserRoleAssignment[];
  errorMessage: string | null;
}

function formatRoleFetchError(error: unknown, fallbackMessage: string): string {
  if (error instanceof SupabaseConfigurationError) {
    return error.message;
  }

  if (error && typeof error === 'object' && 'message' in error) {
    const raw = String((error as { message: unknown }).message || '').trim();
    const normalized = raw.toLowerCase();
    if (normalized.includes('failed to fetch') || normalized.includes('network')) {
      return 'Unable to reach Growvia role services. Check your connection and try again.';
    }
    if (raw) {
      return raw;
    }
  }

  return fallbackMessage;
}

/**
 * Pure normalization helper that filters user_roles rows to the authenticated
 * user_id, validates each role with isGrowviaRole(), and deduplicates by role.
 */
export function normalizeAssignedRoleRows(
  rows: readonly unknown[],
  authenticatedUserId: string
): UserRoleAssignment[] {
  const seen = new Set<GrowviaRole>();
  const normalized: UserRoleAssignment[] = [];

  for (const row of rows) {
    if (!row || typeof row !== 'object') {
      continue;
    }

    const record = row as {
      user_id?: unknown;
      role?: unknown;
      created_at?: unknown;
    };

    if (record.user_id !== authenticatedUserId) {
      continue;
    }

    if (!isGrowviaRole(record.role) || seen.has(record.role)) {
      continue;
    }

    seen.add(record.role);
    normalized.push({
      user_id: record.user_id,
      role: record.role,
      created_at:
        typeof record.created_at === 'string' ? record.created_at : null,
    });
  }

  return normalized;
}

/**
 * Read-only fetch of assigned roles from public.user_roles for the currently
 * authenticated Supabase user. Never writes to user_roles and never returns
 * another user's records.
 */
export async function fetchAssignedRoles(
  expectedUserId?: string
): Promise<AssignedRolesFetchResult> {
  const client = getOptionalSupabaseClient();
  if (!client) {
    return {
      roles: [],
      errorMessage:
        validateSupabaseEnv().errorMessage ?? 'Supabase is not configured.',
    };
  }

  try {
    const { data: userData, error: userError } = await client.auth.getUser();
    if (userError) {
      return {
        roles: [],
        errorMessage: formatRoleFetchError(
          userError,
          'Could not verify the authenticated user.'
        ),
      };
    }

    const authUserId = userData.user?.id;
    if (!authUserId) {
      return {
        roles: [],
        errorMessage: null,
      };
    }

    if (expectedUserId && authUserId !== expectedUserId) {
      return {
        roles: [],
        errorMessage: null,
      };
    }

    const { data, error } = await client
      .from('user_roles')
      .select('user_id, role, created_at')
      .eq('user_id', authUserId)
      .order('created_at', { ascending: true });

    if (error) {
      return {
        roles: [],
        errorMessage: formatRoleFetchError(
          error,
          'Could not load your assigned Growvia roles.'
        ),
      };
    }

    const validRoles = normalizeAssignedRoleRows(data ?? [], authUserId);
    return {
      roles: validRoles,
      errorMessage: null,
    };
  } catch (err) {
    return {
      roles: [],
      errorMessage: formatRoleFetchError(
        err,
        'Could not reach your assigned Growvia roles.'
      ),
    };
  }
}

export interface PrepareRoleSwitchInput {
  targetRole: unknown;
  assignedRoles: readonly UserRoleAssignment[];
  currentActiveRole?: string | null;
  onboardingComplete?: boolean | null;
}

export interface PreparedRoleSwitch {
  ok: boolean;
  role: GrowviaRole | null;
  isNoOp: boolean;
  errorMessage: string | null;
}

export interface SwitchActiveRoleInput extends PrepareRoleSwitchInput {
  expectedUserId?: string;
}

export interface RoleSwitchResult {
  ok: boolean;
  activeRole: GrowviaRole | null;
  isNoOp: boolean;
  errorMessage: string | null;
}

function formatRoleSwitchError(error: unknown, fallbackMessage: string): string {
  if (error instanceof SupabaseConfigurationError) {
    return error.message;
  }

  if (error && typeof error === 'object' && 'message' in error) {
    const raw = String((error as { message: unknown }).message || '').trim();
    const normalized = raw.toLowerCase();

    if (
      normalized.includes('not assigned') ||
      normalized.includes('user_roles') ||
      normalized.includes('not permitted') ||
      normalized.includes('unauthorized role')
    ) {
      return 'You can only switch to a role already assigned to your Growvia account.';
    }

    if (normalized.includes('onboarding')) {
      return 'Complete initial onboarding before switching your active role.';
    }

    if (
      normalized.includes('not authenticated') ||
      normalized.includes('jwt') ||
      normalized.includes('auth.uid')
    ) {
      return 'Your authentication session is no longer active. Please sign in again.';
    }

    if (normalized.includes('failed to fetch') || normalized.includes('network')) {
      return 'Unable to reach Growvia role services. Check your connection and try again.';
    }

    if (raw) {
      return raw;
    }
  }

  return fallbackMessage;
}

/**
 * Pure validation helper for active role switching.
 * Rejects invalid role strings, incomplete onboarding, and roles not present
 * in assignedRoles. Marks switching to the already-active role as a no-op.
 */
export function prepareRoleSwitch(
  input: PrepareRoleSwitchInput
): PreparedRoleSwitch {
  if (!isGrowviaRole(input.targetRole)) {
    return {
      ok: false,
      role: null,
      isNoOp: false,
      errorMessage: 'Selected role is not a valid Growvia role.',
    };
  }

  if (input.onboardingComplete !== true) {
    return {
      ok: false,
      role: null,
      isNoOp: false,
      errorMessage: 'Complete initial onboarding before switching your active role.',
    };
  }

  const isAssigned = input.assignedRoles.some(
    (assignment) => assignment.role === input.targetRole
  );
  if (!isAssigned) {
    return {
      ok: false,
      role: null,
      isNoOp: false,
      errorMessage:
        'You can only switch to a role already assigned to your Growvia account.',
    };
  }

  return {
    ok: true,
    role: input.targetRole,
    isNoOp: input.currentActiveRole === input.targetRole,
    errorMessage: null,
  };
}

/**
 * Switches the authenticated user's active role exclusively via the
 * public.switch_active_role(p_role) Supabase RPC.
 * Never writes directly to public.profiles or public.user_roles.
 */
export async function switchActiveRole(
  input: SwitchActiveRoleInput
): Promise<RoleSwitchResult> {
  const prepared = prepareRoleSwitch(input);
  if (!prepared.ok || !prepared.role) {
    return {
      ok: false,
      activeRole: null,
      isNoOp: false,
      errorMessage: prepared.errorMessage,
    };
  }

  if (prepared.isNoOp) {
    return {
      ok: true,
      activeRole: prepared.role,
      isNoOp: true,
      errorMessage: null,
    };
  }

  const client = getOptionalSupabaseClient();
  if (!client) {
    return {
      ok: false,
      activeRole: null,
      isNoOp: false,
      errorMessage:
        validateSupabaseEnv().errorMessage ?? 'Supabase is not configured.',
    };
  }

  try {
    const { data: userData, error: userError } = await client.auth.getUser();
    if (userError) {
      return {
        ok: false,
        activeRole: null,
        isNoOp: false,
        errorMessage: formatRoleSwitchError(
          userError,
          'Could not verify your authenticated session.'
        ),
      };
    }

    const authUserId = userData.user?.id;
    if (!authUserId) {
      return {
        ok: false,
        activeRole: null,
        isNoOp: false,
        errorMessage: 'You must be signed in to switch your active role.',
      };
    }

    if (input.expectedUserId && authUserId !== input.expectedUserId) {
      return {
        ok: false,
        activeRole: null,
        isNoOp: false,
        errorMessage: 'Your active account changed. Please try switching roles again.',
      };
    }

    const { error } = await client.rpc('switch_active_role', {
      p_role: prepared.role,
    });

    if (error) {
      return {
        ok: false,
        activeRole: null,
        isNoOp: false,
        errorMessage: formatRoleSwitchError(
          error,
          'Unable to switch your active role right now.'
        ),
      };
    }

    return {
      ok: true,
      activeRole: prepared.role,
      isNoOp: false,
      errorMessage: null,
    };
  } catch (err) {
    return {
      ok: false,
      activeRole: null,
      isNoOp: false,
      errorMessage: formatRoleSwitchError(
        err,
        'Unable to reach Growvia role services.'
      ),
    };
  }
}
