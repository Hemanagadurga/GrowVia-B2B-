import { useEffect, useState } from 'react';
import { AlertCircle, Check, CheckCircle2, Loader2 } from 'lucide-react';
import type { GrowviaRole, UserRoleAssignment } from '../../types/growvia';
import { useAuth } from '../auth/AuthContext';
import { GROWVIA_ROLE_LABELS } from '../onboarding/activityDefinitions';
import type { RoleSwitchResult } from './roleService';

export interface RoleSwitcherViewProps {
  assignedRoles: readonly UserRoleAssignment[];
  activeRole?: string | null;
  onboardingComplete?: boolean | null;
  switchingRole: boolean;
  roleSwitchError: string | null;
  disabled?: boolean;
  onSwitchRole: (role: GrowviaRole) => Promise<RoleSwitchResult>;
}

export function RoleSwitcherView({
  assignedRoles,
  activeRole,
  onboardingComplete,
  switchingRole,
  roleSwitchError,
  disabled = false,
  onSwitchRole,
}: RoleSwitcherViewProps) {
  const [pendingRole, setPendingRole] = useState<GrowviaRole | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!switchingRole) {
      setPendingRole(null);
    }
  }, [switchingRole]);

  if (onboardingComplete !== true || assignedRoles.length === 0) {
    return null;
  }

  const activeRoleLabel =
    activeRole && activeRole in GROWVIA_ROLE_LABELS
      ? GROWVIA_ROLE_LABELS[activeRole as GrowviaRole]
      : activeRole || 'None';

  async function handleSelectRole(role: GrowviaRole) {
    if (switchingRole || disabled) {
      return;
    }

    setSuccessMessage(null);
    setPendingRole(role);

    const result = await onSwitchRole(role);
    setPendingRole(null);

    if (result.ok && !result.isNoOp && result.activeRole) {
      setSuccessMessage(
        `Active role switched to ${GROWVIA_ROLE_LABELS[result.activeRole]}.`
      );
    }
  }

  const controlsDisabled = switchingRole || disabled;

  return (
    <section
      aria-labelledby="role-switcher-heading"
      className="mt-8 border-t border-slate-200 pt-6"
    >
      <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
        <div>
          <h2
            id="role-switcher-heading"
            className="text-sm font-semibold text-slate-900"
          >
            Active Role Switcher
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Switch between roles assigned to your account. Current active role:{' '}
            <span className="font-semibold text-slate-900">{activeRoleLabel}</span>
          </p>
        </div>

        <span className="text-xs text-slate-500 tabular-nums">
          {assignedRoles.length}{' '}
          {assignedRoles.length === 1 ? 'assigned role' : 'assigned roles'}
        </span>
      </div>

      <div
        role="group"
        aria-label="Assigned Growvia roles"
        className="mt-4 flex flex-wrap gap-2.5"
      >
        {assignedRoles.map((assignment) => {
          const role = assignment.role;
          const label = GROWVIA_ROLE_LABELS[role];
          const isCurrent = activeRole === role;
          const isPending = switchingRole && pendingRole === role;

          return (
            <button
              key={role}
              type="button"
              aria-pressed={isCurrent}
              aria-label={
                isCurrent
                  ? `${label} (currently active role)`
                  : `Switch active role to ${label}`
              }
              disabled={controlsDisabled}
              onClick={() => void handleSelectRole(role)}
              className={`flex min-h-[40px] items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${
                isCurrent
                  ? 'border-emerald-700 bg-emerald-700 text-white'
                  : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
              }`}
            >
              {isPending ? (
                <Loader2 className="h-4 w-4 animate-spin shrink-0" />
              ) : isCurrent ? (
                <Check className="h-4 w-4 shrink-0" />
              ) : null}
              <span>{label}</span>
              {isCurrent && (
                <span className="text-xs text-emerald-100">· Active</span>
              )}
            </button>
          );
        })}
      </div>

      {switchingRole && (
        <p
          role="status"
          className="mt-3 flex items-center gap-2 text-xs font-medium text-slate-600"
        >
          <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-700" />
          <span>
            {pendingRole
              ? `Switching active role to ${GROWVIA_ROLE_LABELS[pendingRole]}...`
              : 'Updating active role...'}
          </span>
        </p>
      )}

      {!switchingRole && roleSwitchError && (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-900"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
            <p>{roleSwitchError}</p>
          </div>
        </div>
      )}

      {!switchingRole && !roleSwitchError && successMessage && (
        <div
          role="status"
          className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-950"
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
            <p>{successMessage}</p>
          </div>
        </div>
      )}
    </section>
  );
}

export function RoleSwitcher() {
  const {
    profile,
    profileLoading,
    assignedRoles,
    assignedRolesLoading,
    switchingRole,
    roleSwitchError,
    switchActiveRole,
  } = useAuth();

  return (
    <RoleSwitcherView
      assignedRoles={assignedRoles}
      activeRole={profile?.active_role ?? null}
      onboardingComplete={profile?.onboarding_complete ?? null}
      switchingRole={switchingRole}
      roleSwitchError={roleSwitchError}
      disabled={profileLoading || assignedRolesLoading}
      onSwitchRole={switchActiveRole}
    />
  );
}
