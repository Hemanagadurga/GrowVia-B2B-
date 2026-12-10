
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Building2,
  Compass,
  Handshake,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  Plus,
  Search,
  Settings,
  TrendingUp,
  UserCircle2,
  X,
} from 'lucide-react';
import { type GrowviaRole, parseGrowviaRole } from '../../types/growvia';
import type { AppSection } from '../../types/growviaApp';
import { useGrowviaApp } from '../app-state/GrowviaAppContext';
import { useAuth } from '../auth/AuthContext';
import { useBusinesses } from '../businesses/BusinessContext';
import { isBusinessProfileEligibleRole } from '../businesses/businessService';
import { useDemoMarketplace } from '../marketplace/DemoMarketplaceContext';
import { GROWVIA_ROLE_LABELS } from '../onboarding/activityDefinitions';

interface AppShellProps {
  activeSection: AppSection;
  onNavigate: (section: AppSection) => void;
  pendingConnectionsCount: number;
  children: ReactNode;
}

export function AppShell({
  activeSection,
  onNavigate,
  pendingConnectionsCount,
  children,
}: AppShellProps) {
  const {
    user,
    profile,
    assignedRoles,
    switchingRole,
    signingOut,
    switchActiveRole,
    signOut,
  } = useAuth();

  const {
    activeBusiness,
    roleBusinessProfiles,
    selectActiveBusiness,
  } = useBusinesses();

  const { discoverProducts, discoverSuppliers } = useDemoMarketplace();

  const {
    feedPosts,
    conversations,
    notifications,
    unreadNotificationsCount,
    unreadMessagesCount,
    markNotificationRead,
    markAllNotificationsRead,
  } = useGrowviaApp();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifPopoverOpen, setNotifPopoverOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  const searchWrapperRef = useRef<HTMLDivElement | null>(null);
  const notifWrapperRef = useRef<HTMLDivElement | null>(null);

  const activeRole = parseGrowviaRole(profile?.active_role);

  const displayName =
    profile?.display_name?.trim() ||
    (typeof user?.user_metadata?.display_name === 'string'
      ? user.user_metadata.display_name.trim()
      : '') ||
    user?.email ||
    'Growvia Member';

  const supportsProductsNav =
    activeRole === 'wholesaler' ||
    activeRole === 'seller' ||
    activeRole === 'manufacturer';

  const workspaceLabel =
    activeRole === 'creator'
      ? 'Creator Kit'
      : activeRole === 'customer'
        ? 'Saved Shops'
        : 'Business Workspace';

  const navItems = useMemo(() => {
    const items: Array<{
      id: AppSection;
      label: string;
      icon: typeof LayoutDashboard;
      badge?: number;
    }> = [
      { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
      { id: 'workspace', label: workspaceLabel, icon: Building2 },
      { id: 'discover', label: 'Explore', icon: Compass },
      { id: 'create', label: 'Create', icon: Plus },
      {
        id: 'connections',
        label: 'Network',
        icon: Handshake,
        badge: pendingConnectionsCount,
      },
    ];

    if (supportsProductsNav) {
      items.push({ id: 'products', label: 'Products', icon: Package });
    }

    items.push(
      { id: 'growth', label: 'Feed', icon: TrendingUp },
      {
        id: 'messages',
        label: 'Messages',
        icon: MessageSquare,
        badge: unreadMessagesCount,
      },
      {
  id: 'notifications',
  label: 'Notifications',
  icon: Bell,
  badge: unreadNotificationsCount,
},
{ id: 'profile', label: 'My Profile', icon: UserCircle2 },
{ id: 'account', label: 'Settings', icon: Settings }
    );

    return items;
  }, [
    pendingConnectionsCount,
    supportsProductsNav,
    unreadMessagesCount,
    unreadNotificationsCount,
    workspaceLabel,
  ]);

  const searchResults = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (q.length < 2) return [];

    const matches: Array<{
      id: string;
      title: string;
      subtitle: string;
      target: AppSection;
    }> = [];

    for (const prod of discoverProducts) {
      if (
        prod.name.toLowerCase().includes(q) ||
        prod.category.toLowerCase().includes(q)
      ) {
        matches.push({
          id: `sr-prod-${prod.id}`,
          title: prod.name,
          subtitle: `Discover · ${prod.category}`,
          target: 'discover',
        });
      }
      if (matches.length >= 3) break;
    }

    for (const sup of discoverSuppliers) {
      if (
        sup.business_name.toLowerCase().includes(q) ||
        sup.location.toLowerCase().includes(q)
      ) {
        matches.push({
          id: `sr-sup-${sup.id}`,
          title: sup.business_name,
          subtitle: `Supplier · ${sup.location}`,
          target: 'discover',
        });
      }
      if (matches.length >= 6) break;
    }

    for (const post of feedPosts) {
      if (
        post.title.toLowerCase().includes(q) ||
        post.business_name.toLowerCase().includes(q)
      ) {
        matches.push({
          id: `sr-post-${post.id}`,
          title: post.title,
          subtitle: `Feed · ${post.business_name}`,
          target: 'growth',
        });
      }
      if (matches.length >= 8) break;
    }

    for (const thread of conversations) {
      if (
        thread.counterparty_name.toLowerCase().includes(q) ||
        thread.subject.toLowerCase().includes(q)
      ) {
        matches.push({
          id: `sr-msg-${thread.id}`,
          title: thread.counterparty_name,
          subtitle: `Messages · ${thread.subject}`,
          target: 'messages',
        });
      }
      if (matches.length >= 10) break;
    }

    return matches;
  }, [
    conversations,
    discoverProducts,
    discoverSuppliers,
    feedPosts,
    globalSearch,
  ]);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      const target = event.target as Node;

      if (
        searchWrapperRef.current &&
        !searchWrapperRef.current.contains(target)
      ) {
        setSearchFocused(false);
      }

      if (
        notifWrapperRef.current &&
        !notifWrapperRef.current.contains(target)
      ) {
        setNotifPopoverOpen(false);
      }
    }

    function handleEsc(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setSearchFocused(false);
        setNotifPopoverOpen(false);
        setMobileMenuOpen(false);
      }
    }

    document.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('keydown', handleEsc);

    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('keydown', handleEsc);
    };
  }, []);

  function navigateAndClose(section: AppSection) {
    onNavigate(section);
    setMobileMenuOpen(false);
    setSearchFocused(false);
    setNotifPopoverOpen(false);
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Global Utility Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-3 sm:px-6">
          {/* Left: Mobile drawer trigger + Brand */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => navigateAndClose('dashboard')}
              className="text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded"
            >
              <span className="text-lg font-bold tracking-tight text-slate-900">
                Growvia
              </span>
            </button>
          </div>

          {/* Center: Global Search */}
          <div
            ref={searchWrapperRef}
            className="relative hidden md:block flex-1 max-w-md"
          >
            <label htmlFor="growvia-global-search" className="sr-only">
              Search products, businesses, updates, or conversations
            </label>

            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />

            <input
              id="growvia-global-search"
              type="search"
              value={globalSearch}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => {
                setGlobalSearch(e.target.value);
                setSearchFocused(true);
              }}
              placeholder="Search products, suppliers, updates..."
              className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />

            {searchFocused && globalSearch.trim().length >= 2 && (
              <div className="absolute left-0 right-0 top-11 z-40 rounded-xl border border-slate-200 bg-white p-2 shadow-lg">
                {searchResults.length === 0 ? (
                  <p className="px-3 py-2 text-xs text-slate-500">
                    No matching Growvia items found.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {searchResults.map((res) => (
                      <li key={res.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setGlobalSearch('');
                            navigateAndClose(res.target);
                          }}
                          className="w-full rounded-lg px-3 py-2 text-left hover:bg-slate-50"
                        >
                          <p className="text-xs font-semibold text-slate-900 truncate">
                            {res.title}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {res.subtitle}
                          </p>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          {/* Right: Role Selector, Business Selector, Notifications, Account */}
          <div className="flex items-center gap-2 shrink-0">
            {assignedRoles.length > 0 && (
              <div className="hidden sm:flex items-center gap-1.5">
                <label htmlFor="topbar-role-select" className="sr-only">
                  Active role
                </label>

                <select
                  id="topbar-role-select"
                  value={activeRole ?? ''}
                  disabled={switchingRole}
                  onChange={(e) => {
                    const next = e.target.value as GrowviaRole;
                    if (next && next !== activeRole) {
                      void switchActiveRole(next);
                    }
                  }}
                  className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-800 focus:border-emerald-600 focus:outline-none disabled:opacity-60"
                >
                  {assignedRoles.map((entry) => (
                    <option key={entry.role} value={entry.role}>
                      Role: {GROWVIA_ROLE_LABELS[entry.role]}
                    </option>
                  ))}
                </select>

                {switchingRole && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-700" />
                )}
              </div>
            )}

            {isBusinessProfileEligibleRole(activeRole) &&
              roleBusinessProfiles.length > 0 && (
                <div className="hidden xl:block">
                  <label htmlFor="topbar-biz-select" className="sr-only">
                    Active business
                  </label>

                  <select
                    id="topbar-biz-select"
                    value={activeBusiness?.id ?? ''}
                    onChange={(e) => selectActiveBusiness(e.target.value)}
                    className="h-9 max-w-[190px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:outline-none"
                  >
                    {roleBusinessProfiles.map((biz) => (
                      <option key={biz.id} value={biz.id}>
                        {biz.business_name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

            {/* Notifications Popover */}
            <div ref={notifWrapperRef} className="relative">
              <button
                type="button"
                onClick={() => setNotifPopoverOpen((p) => !p)}
                aria-label="Notifications"
                aria-expanded={notifPopoverOpen}
                className="relative flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 tabular-nums"
              >
                <Bell className="h-4 w-4 text-slate-600" />
                {unreadNotificationsCount > 0 && (
                  <span className="font-bold text-emerald-800">
                    {unreadNotificationsCount}
                  </span>
                )}
              </button>

              {notifPopoverOpen && (
                <div className="absolute right-0 top-11 z-40 w-80 rounded-xl border border-slate-200 bg-white p-3 shadow-lg space-y-2.5">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-xs font-semibold text-slate-900">
                      Notifications ({unreadNotificationsCount} unread)
                    </span>

                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="text-[11px] font-semibold text-emerald-800 hover:underline"
                    >
                      Mark all read
                    </button>
                  </div>

                  <ul className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
                    {notifications.slice(0, 4).map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => {
                            markNotificationRead(item.id);
                            navigateAndClose(item.target_section);
                          }}
                          className="w-full py-2.5 px-1 text-left hover:bg-slate-50 rounded"
                        >
                          <p
                            className={`text-xs text-slate-900 ${
                              item.read ? 'font-medium' : 'font-bold'
                            }`}
                          >
                            {item.title}
                          </p>

                          <p className="mt-0.5 text-[11px] text-slate-500 line-clamp-2">
                            {item.body}
                          </p>
                        </button>
                      </li>
                    ))}
                  </ul>

                  <button
                    type="button"
                    onClick={() => navigateAndClose('notifications')}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                  >
                    View all notifications
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => navigateAndClose('account')}
              className="hidden sm:flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
            >
              <UserCircle2 className="h-4 w-4 text-emerald-700" />
              <span className="max-w-[120px] truncate">{displayName}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Body Layout: Sidebar + Main Content */}
      <div className="mx-auto flex w-full max-w-[1440px] flex-1">
        {/* Desktop Sidebar */}
        <aside
          aria-label="Primary navigation"
          className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between border-r border-slate-200 bg-white px-4 py-6"
        >
          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateAndClose(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex min-h-[42px] w-full items-center justify-between gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-emerald-50 text-emerald-950 border border-emerald-200'
                      : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900 border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        active ? 'text-emerald-700' : 'text-slate-500'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>

                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span className="text-[11px] font-bold text-emerald-800 tabular-nums shrink-0">
                      ({item.badge})
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="border-t border-slate-200 pt-4 space-y-3">
            <div className="px-2 text-xs">
              <p className="text-slate-500">Active Role</p>
              <p className="font-semibold text-slate-900">
                {activeRole ? GROWVIA_ROLE_LABELS[activeRole] : 'Member'}
              </p>

              {activeBusiness && (
                <p className="mt-1 text-[11px] text-slate-500 truncate">
                  {activeBusiness.business_name}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => void signOut()}
              disabled={signingOut}
              className="flex min-h-[40px] w-full items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              {signingOut ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <LogOut className="h-3.5 w-3.5" />
              )}
              <span>{signingOut ? 'Signing out...' : 'Sign out'}</span>
            </button>
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-slate-950/50"
              onClick={() => setMobileMenuOpen(false)}
            />

            <div className="relative z-10 flex w-72 max-w-[85vw] flex-col justify-between bg-white p-5 shadow-xl">
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <span className="text-lg font-bold tracking-tight text-slate-900">
                    Growvia
                  </span>

                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    aria-label="Close navigation menu"
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {assignedRoles.length > 0 && (
                  <div>
                    <label
                      htmlFor="mobile-role-select"
                      className="block text-[11px] font-medium text-slate-500 mb-1"
                    >
                      Active role
                    </label>

                    <select
                      id="mobile-role-select"
                      value={activeRole ?? ''}
                      disabled={switchingRole}
                      onChange={(e) => {
                        const next = e.target.value as GrowviaRole;
                        if (next && next !== activeRole) {
                          void switchActiveRole(next);
                        }
                      }}
                      className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-900"
                    >
                      {assignedRoles.map((entry) => (
                        <option key={entry.role} value={entry.role}>
                          {GROWVIA_ROLE_LABELS[entry.role]}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <nav className="space-y-1">
                  {navItems.map((item) => {
                    const Icon = item.icon;
                    const active = activeSection === item.id;

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => navigateAndClose(item.id)}
                        className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs font-semibold ${
                          active
                            ? 'bg-emerald-50 text-emerald-950 border border-emerald-200'
                            : 'text-slate-700 hover:bg-slate-50 border border-transparent'
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <Icon className="h-4 w-4" />
                          <span>{item.label}</span>
                        </span>

                        {typeof item.badge === 'number' && item.badge > 0 && (
                          <span className="text-[11px] font-bold text-emerald-800 tabular-nums">
                            ({item.badge})
                          </span>
                        )}
                      </button>
                    );
                  })}
                </nav>
              </div>

              <button
                type="button"
                onClick={() => void signOut()}
                disabled={signingOut}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800"
              >
                <LogOut className="h-4 w-4" />
                <span>{signingOut ? 'Signing out...' : 'Sign out'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Main Workspace Canvas */}
        <main className="flex-1 min-w-0 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="mx-auto max-w-5xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
