import { useMemo, useState } from 'react';
import { Bell, CheckCheck, SlidersHorizontal } from 'lucide-react';
import type {
  AppSection,
  NotificationCategory,
} from '../../types/growviaApp';
import { useGrowviaApp } from '../app-state/GrowviaAppContext';

interface NotificationsViewProps {
  onNavigate: (section: AppSection) => void;
}

const CATEGORY_LABELS: Record<'all' | NotificationCategory, string> = {
  all: 'All alerts',
  connection: 'Connections',
  message: 'Messages',
  growth: 'Business Growth',
  collaboration: 'Collaborations',
  verification: 'Verification',
};

function formatNotifDate(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return 'Recent';
  return parsed.toLocaleDateString('en-IN', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function NotificationsView({ onNavigate }: NotificationsViewProps) {
  const {
    notifications,
    unreadNotificationsCount,
    notificationPreferences,
    markNotificationRead,
    markAllNotificationsRead,
    updateNotificationPreferences,
  } = useGrowviaApp();

  const [filter, setFilter] = useState<'all' | NotificationCategory>('all');
  const [showPrefs, setShowPrefs] = useState(false);

  const filtered = useMemo(() => {
    if (filter === 'all') return notifications;
    return notifications.filter((n) => n.category === filter);
  }, [filter, notifications]);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs font-medium text-emerald-700 tabular-nums">
              Activity Feed · {unreadNotificationsCount} unread
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
              Notifications &amp; Alert Preferences
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Stay updated on connection responses, direct messages, partner
              reviews, and collaboration briefs.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowPrefs((p) => !p)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>{showPrefs ? 'Hide preferences' : 'Preferences'}</span>
            </button>
            <button
              type="button"
              onClick={markAllNotificationsRead}
              disabled={unreadNotificationsCount === 0}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap disabled:opacity-50"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              <span>Mark all read</span>
            </button>
          </div>
        </div>

        {showPrefs && (
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Notification Preferences
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs text-slate-700">
              {(
                [
                  ['connection_updates', 'Retailer–Wholesaler connection updates'],
                  ['new_messages', 'Direct inquiry & chat messages'],
                  ['growth_reviews', 'Partner Reviews & Business Growth offers'],
                  ['collaboration_invites', 'Creator collaboration briefs & pitches'],
                  ['weekly_digest_email', 'Weekly marketplace activity summary'],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={notificationPreferences[key]}
                    onChange={(e) =>
                      updateNotificationPreferences({ [key]: e.target.checked })
                    }
                    className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-2 border-t border-slate-200 pt-5">
          {(
            ['all', 'connection', 'message', 'growth', 'collaboration'] as const
          ).map((key) => {
            const active = filter === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`min-h-[36px] rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'border-emerald-700 bg-emerald-50 text-emerald-950'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {CATEGORY_LABELS[key]}
              </button>
            );
          })}
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-8 text-center space-y-2">
            <Bell className="mx-auto h-7 w-7 text-slate-400" />
            <p className="text-sm font-semibold text-slate-900">
              No notifications in this category
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-200 border-t border-slate-200">
            {filtered.map((item) => (
              <li
                key={item.id}
                className={`py-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between ${
                  item.read ? 'opacity-80' : ''
                }`}
              >
                <div className="space-y-1">
                  <p className="text-xs text-slate-500 tabular-nums">
                    {CATEGORY_LABELS[item.category]} ·{' '}
                    {formatNotifDate(item.created_at)}
                    {!item.read && ' · Unread'}
                  </p>
                  <p
                    className={`text-sm text-slate-900 ${
                      item.read ? 'font-medium' : 'font-bold'
                    }`}
                  >
                    {item.title}
                  </p>
                  <p className="text-xs text-slate-600">{item.body}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {!item.read && (
                    <button
                      type="button"
                      onClick={() => markNotificationRead(item.id)}
                      className="min-h-[36px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                    >
                      Mark read
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      markNotificationRead(item.id);
                      onNavigate(item.target_section);
                    }}
                    className="min-h-[36px] rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
                  >
                    Open
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
