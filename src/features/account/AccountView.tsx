import { type FormEvent, useEffect, useState } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  HelpCircle,
  Loader2,
  Lock,
  LogOut,
  RefreshCw,
  Send,
  ShieldCheck,
  User,
} from 'lucide-react';
import { parseGrowviaRole } from '../../types/growvia';
import type { AppSection } from '../../types/growviaApp';
import { useGrowviaApp } from '../app-state/GrowviaAppContext';
import { useAuth } from '../auth/AuthContext';
import { useBusinesses } from '../businesses/BusinessContext';
import { isBusinessProfileEligibleRole } from '../businesses/businessService';
import { GROWVIA_ROLE_LABELS } from '../onboarding/activityDefinitions';
import { RoleSwitcher } from '../roles/RoleSwitcher';

interface AccountViewProps {
  onNavigate: (section: AppSection) => void;
}

type AccountTab =
  | 'profile'
  | 'account'
  | 'business'
  | 'privacy'
  | 'support';

function formatJoinedDate(isoTimestamp?: string | null): string {
  if (!isoTimestamp) return 'Just now';
  const parsed = new Date(isoTimestamp);
  if (Number.isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function AccountView({ onNavigate }: AccountViewProps) {
  const {
    user,
    profile,
    profileLoading,
    assignedRoles,
    assignedRolesLoading,
    signingOut,
    refreshProfile,
    signOut,
  } = useAuth();
  const { roleBusinessProfiles, activeBusiness } = useBusinesses();
  const {
    personalExtras,
    updatePersonalProfileExtras,
    notificationPreferences,
    updateNotificationPreferences,
    supportTickets,
    submitSupportTicket,
  } = useGrowviaApp();

  const [tab, setTab] = useState<AccountTab>('profile');
  const [extrasForm, setExtrasForm] = useState(personalExtras);
  useEffect(() => {
  setExtrasForm(personalExtras);
}, [personalExtras]);
  const [extrasSaved, setExtrasSaved] = useState<string | null>(null);

  const [supportSubject, setSupportSubject] = useState('');
  const [supportCategory, setSupportCategory] = useState('Account & Roles');
  const [supportMessage, setSupportMessage] = useState('');
  const [supportError, setSupportError] = useState<string | null>(null);
  const [supportSuccess, setSupportSuccess] = useState<string | null>(null);

  const displayName =
    profile?.display_name?.trim() ||
    (typeof user?.user_metadata?.display_name === 'string'
      ? user.user_metadata.display_name.trim()
      : '') ||
    user?.email ||
    'Growvia Member';

  const activeRole = parseGrowviaRole(profile?.active_role);
  const activeRoleLabel = activeRole
    ? GROWVIA_ROLE_LABELS[activeRole]
    : 'None';

  function handleSaveExtras(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();

  updatePersonalProfileExtras(extrasForm);

  setExtrasSaved('Your personal profile details have been saved.');
}
  function handleSupportSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSupportError(null);
    setSupportSuccess(null);
    const res = submitSupportTicket({
      subject: supportSubject,
      category: supportCategory,
      message: supportMessage,
    });
    if (!res.ok) {
      setSupportError(res.errorMessage ?? 'Unable to record support inquiry.');
      return;
    }
    setSupportSubject('');
    setSupportMessage('');
    setSupportSuccess(
      'Support inquiry recorded in local demo history. Backend ticketing will connect in the next phase.'
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs font-medium text-emerald-700">
              Account &amp; Role Hub
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
              {displayName}
            </h1>
            <p className="mt-1 text-xs text-slate-600">
              {user?.email ?? profile?.email ?? '—'} · Active role:{' '}
              <span className="font-semibold text-slate-900">
                {activeRoleLabel}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void refreshProfile()}
              disabled={profileLoading || assignedRolesLoading}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${
                  profileLoading || assignedRolesLoading ? 'animate-spin' : ''
                }`}
              />
              <span>Refresh Supabase record</span>
            </button>

            <button
              type="button"
              onClick={() => void signOut()}
              disabled={signingOut}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-rose-200 bg-white px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 whitespace-nowrap disabled:opacity-60"
            >
              {signingOut ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <LogOut className="h-3.5 w-3.5" />
              )}
              <span>{signingOut ? 'Signing out...' : 'Sign out'}</span>
            </button>
          </div>
        </div>

        {/* Account Section Tabs */}
        <div
          role="tablist"
          aria-label="Account hub sections"
          className="flex flex-wrap gap-2 border-t border-slate-200 pt-5"
        >
          {(
            [
              { id: 'profile', label: 'Personal Profile', icon: User },
              { id: 'account', label: 'Account & Roles', icon: ShieldCheck },
              { id: 'business', label: 'Business Settings', icon: Building2 },
              { id: 'privacy', label: 'Privacy & Alerts', icon: Lock },
              { id: 'support', label: 'Help & Support', icon: HelpCircle },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'border-emerald-700 bg-emerald-50 text-emerald-950'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: PERSONAL PROFILE */}
        {tab === 'profile' && (
          <div className="space-y-6 border-t border-slate-200 pt-6">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Synced Account Record (<code className="font-mono text-xs">public.profiles</code>)
              </h2>
              <dl className="mt-4 grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                <div>
                  <dt className="text-slate-500">Display name</dt>
                  <dd className="mt-1 font-semibold text-slate-900">
                    {displayName}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Email</dt>
                  <dd className="mt-1 font-medium text-slate-900 break-all">
                    {user?.email ?? profile?.email ?? '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Onboarding</dt>
                  <dd className="mt-1 font-medium text-slate-900">
                    {profile?.onboarding_complete ? 'Complete' : 'Incomplete'}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Member since</dt>
                  <dd className="mt-1 font-medium text-slate-900 tabular-nums">
                    {formatJoinedDate(profile?.created_at ?? user?.created_at)}
                  </dd>
                </div>
              </dl>
            </div>

            <form onSubmit={handleSaveExtras} className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900">
                  Personal Profile Preferences (Frontend Demo State)
                </h2>
              </div>

              {extrasSaved && (
                <div
                  role="status"
                  className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-950 flex items-center gap-2"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
                  <span>{extrasSaved}</span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="acct-headline"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Headline
                  </label>
                  <input
                    id="acct-headline"
                    type="text"
                    value={extrasForm.headline}
                    onChange={(e) =>
                      setExtrasForm((p) => ({ ...p, headline: e.target.value }))
                    }
                    className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label
                    htmlFor="acct-city"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    City / Region
                  </label>
                  <input
                    id="acct-city"
                    type="text"
                    value={extrasForm.city}
                    onChange={(e) =>
                      setExtrasForm((p) => ({ ...p, city: e.target.value }))
                    }
                    className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label
                    htmlFor="acct-phone"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Contact phone (optional)
                  </label>
                  <input
                    id="acct-phone"
                    type="tel"
                    value={extrasForm.phone}
                    onChange={(e) =>
                      setExtrasForm((p) => ({ ...p, phone: e.target.value }))
                    }
                    placeholder="+91 98..."
                    className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label
                    htmlFor="acct-bio"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    About
                  </label>
                  <textarea
                    id="acct-bio"
                    rows={3}
                    value={extrasForm.bio}
                    onChange={(e) =>
                      setExtrasForm((p) => ({ ...p, bio: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="inline-flex min-h-[40px] items-center rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
                >
                  Save personal preferences
                </button>
              </div>
            </form>
          </div>
        )}

        {/* TAB 2: ACCOUNT & ROLE SWITCHER */}
        {tab === 'account' && (
          <div className="space-y-4 border-t border-slate-200 pt-2">
            <RoleSwitcher />

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs text-slate-600 space-y-1">
              <p className="font-semibold text-slate-900">
                Assigned Roles (<code className="font-mono">user_roles</code>)
              </p>
              <p>
                {assignedRoles.length > 0
                  ? assignedRoles
                      .map((r) => GROWVIA_ROLE_LABELS[r.role])
                      .join(' · ')
                  : 'No roles assigned yet.'}
              </p>
            </div>
          </div>
        )}

        {/* TAB 3: BUSINESS SETTINGS */}
        {tab === 'business' && (
          <div className="space-y-4 border-t border-slate-200 pt-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Business Profiles for {activeRoleLabel}
                </h2>
                <p className="mt-1 text-xs text-slate-600">
                  {isBusinessProfileEligibleRole(activeRole)
                    ? `You currently have ${roleBusinessProfiles.length} ${activeRoleLabel.toLowerCase()} business ${
                        roleBusinessProfiles.length === 1 ? 'profile' : 'profiles'
                      }.`
                    : `${activeRoleLabel} accounts use a personal role workspace rather than commercial business profiles.`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('workspace')}
                className="inline-flex min-h-[40px] items-center rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap self-start"
              >
                Open Business Workspace
              </button>
            </div>

            {activeBusiness && (
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs space-y-1">
                <p className="font-semibold text-slate-900">
                  Active business: {activeBusiness.business_name}
                </p>
                <p className="text-slate-600">
                  {activeBusiness.category ?? 'Uncategorized'} ·{' '}
                  {activeBusiness.location ?? 'Location not set'} · Contact{' '}
                  {activeBusiness.contact_public ? 'Public' : 'Private'}
                </p>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: PRIVACY & ALERTS */}
        {tab === 'privacy' && (
          <div className="space-y-5 border-t border-slate-200 pt-6">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2 text-xs text-slate-700">
              <p className="font-semibold text-slate-900">
                Growvia Public vs. Wholesale Privacy Architecture
              </p>
              <p className="leading-relaxed">
                Public GrowProfiles expose only published storefronts, general
                city summaries, public delivery options, and approved contact
                channels. Wholesale-only warehouses, WhatsApp numbers, GSTIN
                evidence, and private trade terms remain gated until a
                Retailer–Wholesaler connection is accepted.
              </p>
            </div>

            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-slate-900">
                Alert &amp; Digest Controls
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs text-slate-700">
                {(
                  [
                    ['connection_updates', 'Connection request status updates'],
                    ['new_messages', 'Direct inquiry & message alerts'],
                    ['growth_reviews', 'New Partner Reviews & Growth offers'],
                    ['collaboration_invites', 'Creator collaboration updates'],
                    ['weekly_digest_email', 'Weekly Growvia summary digest'],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={notificationPreferences[key]}
                      onChange={(e) =>
                        updateNotificationPreferences({
                          [key]: e.target.checked,
                        })
                      }
                      className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: HELP & SUPPORT */}
        {tab === 'support' && (
          <div className="space-y-6 border-t border-slate-200 pt-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-1.5 text-xs">
                <p className="font-semibold text-slate-900">
                  How do I switch roles or manage multiple businesses?
                </p>
                <p className="text-slate-600 leading-relaxed">
                  Use the Role Switcher in the top bar or Account &amp; Roles tab.
                  Each commercial role (Retailer, Wholesaler, Seller,
                  Manufacturer) supports multiple separate business profiles.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-1.5 text-xs">
                <p className="font-semibold text-slate-900">
                  Where is marketplace demo data stored?
                </p>
                <p className="text-slate-600 leading-relaxed">
                  Your account, assigned roles, and core business profiles come
                  from Supabase. Demo catalogs, Business Growth posts, messages,
                  and connections persist in your browser localStorage.
                </p>
              </div>
            </div>

            <form
              onSubmit={handleSupportSubmit}
              className="rounded-xl border border-slate-200 bg-white p-5 space-y-4"
            >
              <h2 className="text-sm font-semibold text-slate-900">
                Submit a Support Request
              </h2>
              {supportError && (
                <div
                  role="alert"
                  className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900 flex items-center gap-2"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 text-rose-700" />
                  <span>{supportError}</span>
                </div>
              )}
              {supportSuccess && (
                <div
                  role="status"
                  className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-950 flex items-center gap-2"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
                  <span>{supportSuccess}</span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="support-cat"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Topic
                  </label>
                  <select
                    id="support-cat"
                    value={supportCategory}
                    onChange={(e) => setSupportCategory(e.target.value)}
                    className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900"
                  >
                    <option value="Account & Roles">Account &amp; Roles</option>
                    <option value="Business Verification">
                      Business Verification
                    </option>
                    <option value="Wholesale Connections">
                      Wholesale Connections
                    </option>
                    <option value="General Feedback">General Feedback</option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="support-subj"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Subject
                  </label>
                  <input
                    id="support-subj"
                    type="text"
                    value={supportSubject}
                    onChange={(e) => setSupportSubject(e.target.value)}
                    placeholder="Brief summary..."
                    className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label
                    htmlFor="support-msg"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Details
                  </label>
                  <textarea
                    id="support-msg"
                    rows={3}
                    value={supportMessage}
                    onChange={(e) => setSupportMessage(e.target.value)}
                    placeholder="Describe what you need help with..."
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs text-slate-900"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Send support inquiry</span>
              </button>
            </form>

            {supportTickets.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-slate-700">
                  Recent Support Tickets ({supportTickets.length})
                </h3>
                <ul className="space-y-2">
                  {supportTickets.map((t) => (
                    <li
                      key={t.id}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">
                          {t.subject}
                        </span>
                        <span className="text-emerald-800 font-medium capitalize">
                          {t.status}
                        </span>
                      </div>
                      <p className="text-slate-600">{t.category} · {t.message}</p>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
