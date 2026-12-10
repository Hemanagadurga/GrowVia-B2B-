
import { useCallback, useEffect, useState } from 'react';
import type { AppSection } from '../../types/growviaApp';
import { parseGrowviaRole, type GrowviaRole } from '../../types/growvia';
import { AccountView } from '../account/AccountView';
import { BusinessProfilePanel } from '../businesses/BusinessProfilePanel';
import { useBusinesses } from '../businesses/BusinessContext';
import { isBusinessProfileEligibleRole } from '../businesses/businessService';
import { MessagesView } from '../communication/MessagesView';
import { NotificationsView } from '../communication/NotificationsView';
import { BusinessGrowthView } from '../growth/BusinessGrowthView';
import { CreatePublishView } from '../create/CreatePublishView';
import { AppShell } from '../layout/AppShell';
import { ConnectionsView } from '../marketplace/ConnectionsView';
import { useDemoMarketplace } from '../marketplace/DemoMarketplaceContext';
import { DiscoverView } from '../marketplace/DiscoverView';
import { ProductManagementView } from '../marketplace/ProductManagementView';
import { toRoleCatalogProduct } from '../marketplace/supabaseProductService';
import { RoleSwitcher } from '../roles/RoleSwitcher';
import { CreatorWorkspaceView } from '../workspace/CreatorWorkspaceView';
import { CustomerWorkspaceView } from '../workspace/CustomerWorkspaceView';
import { RoleDashboard } from '../workspace/RoleDashboard';
import { StorefrontWorkspaceView } from '../storefront/StorefrontWorkspaceView';
import { ProfilePage } from '../profile/ProfilePage';
import { useGrowviaApp } from '../app-state/GrowviaAppContext';
import {
  NavigationProvider,
  useAppNavigation,
} from '../navigation/NavigationContext';
import { isSectionAvailableForRole } from '../navigation/navigationRoutes';
import { useAuth } from './AuthContext';

type RetailerWorkspaceTab = 'overview' | 'profile' | 'storefront';

function AuthenticatedHomeShell() {
  const { profile, assignedRoles } = useAuth();
  const { activeBusiness, roleBusinessProfiles } = useBusinesses();
  const { retailerRequests, wholesalerRequests, myDatabaseProducts } =
    useDemoMarketplace();

  const {
    feedPosts,
    roleCatalogProducts,
    partneredBusinessIds,
    personalExtras,
  } = useGrowviaApp();

  // Section, workspace tab and nested screens are URL-backed so browser
  // Back/Forward, refresh and deep links all behave predictably.
  const {
    section: activeSection,
    tab: activeTab,
    navigate,
    canGoBack,
    goBack,
  } = useAppNavigation();

  // Child screens keep their existing `onNavigate(section)` contract.
  const setActiveSection = useCallback(
    (section: AppSection) => navigate(section),
    [navigate]
  );

  const retailerWorkspaceTab: RetailerWorkspaceTab =
    activeTab === 'profile' || activeTab === 'storefront'
      ? activeTab
      : 'overview';
  const setRetailerWorkspaceTab = useCallback(
    (tab: RetailerWorkspaceTab) => navigate('workspace', { tab }),
    [navigate]
  );

  const [shareableLinkOpen, setShareableLinkOpen] = useState(false);

  const isOnboardingComplete = profile?.onboarding_complete === true;

  const activeRoleIsAssigned =
    Boolean(profile?.active_role) &&
    assignedRoles.some(
      (assignment) => assignment.role === profile?.active_role
    );

  const activeRole = profile?.active_role ?? null;
  const parsedActiveRole: GrowviaRole | null = parseGrowviaRole(activeRole);

  // Switching role must never strand the user on a screen that role cannot use.
  useEffect(() => {
    if (!parsedActiveRole) return;
    if (!isSectionAvailableForRole(activeSection, parsedActiveRole)) {
      navigate('dashboard', { replace: true });
    }
  }, [activeSection, navigate, parsedActiveRole]);

  const pendingCount =
    activeRole === 'wholesaler'
      ? activeBusiness?.role === 'wholesaler'
        ? wholesalerRequests.filter(
            (request) =>
              request.supplier_id === activeBusiness.id &&
              request.status === 'pending'
          ).length
        : 0
      : activeRole === 'retailer'
        ? roleBusinessProfiles.length > 0 && !activeBusiness
          ? 0
          : retailerRequests.filter(
              (request) =>
                (request.retailer_business_id ?? null) ===
                  (activeBusiness?.role === 'retailer'
                    ? activeBusiness.id
                    : null) && request.status === 'pending'
            ).length
        : 0;

  const canManageBusinessStorefront =
    isOnboardingComplete &&
    activeRoleIsAssigned &&
    isBusinessProfileEligibleRole(profile?.active_role);

  return (
    <AppShell
      activeSection={activeSection}
      onNavigate={setActiveSection}
      pendingConnectionsCount={pendingCount}
      showBack={canGoBack}
      onBack={goBack}
    >
      <>
          {activeSection === 'dashboard' && (
            <RoleDashboard onNavigate={setActiveSection} />
          )}

          {activeSection === 'create' && (
            <CreatePublishView onNavigate={setActiveSection} />
          )}

          {activeSection === 'discover' && (
            <DiscoverView
              onOpenConnections={() => setActiveSection('connections')}
              onOpenMessages={() => setActiveSection('messages')}
            />
          )}

          {activeSection === 'products' && (
            <ProductManagementView onNavigate={setActiveSection} />
          )}

          {activeSection === 'connections' && (
            <ConnectionsView
              onOpenDiscover={() => setActiveSection('discover')}
              onOpenMessages={() => setActiveSection('messages')}
            />
          )}

          {activeSection === 'growth' && (
            <BusinessGrowthView onNavigate={setActiveSection} />
          )}

          {activeSection === 'messages' && <MessagesView />}

          {activeSection === 'notifications' && (
            <NotificationsView onNavigate={setActiveSection} />
          )}

          {activeSection === 'profile' && profile && (
            <ProfilePage
              userId={profile.id}
              displayName={profile.display_name?.trim() || 'Growvia Member'}
              avatarUrl={profile.profile_photo || profile.avatar_url || undefined}
              role={parseGrowviaRole(activeRole) ?? 'retailer'}
              business={activeBusiness}
              bio={personalExtras.bio}
              headline={personalExtras.headline}
              city={personalExtras.city}
              posts={feedPosts}
              products={[
                ...myDatabaseProducts.map(toRoleCatalogProduct),
                ...roleCatalogProducts.filter((item) => item.is_demo_seeded),
              ]}
              partnersCount={partneredBusinessIds.length}
              onEditProfile={() => setActiveSection('account')}
              onOpenPartners={() => setActiveSection('connections')}
            />
          )}

          {activeSection === 'account' && (
            <AccountView onNavigate={setActiveSection} />
          )}

          {activeSection === 'workspace' && (
            <div className="space-y-6">
              {activeRole === 'retailer' ? (
                <>
                  <div
                    role="tablist"
                    aria-label="Retailer workspace tabs"
                    className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5"
                  >
                    {(
                      [
                        { id: 'overview', label: 'Overview' },
                        { id: 'profile', label: 'Business Profile' },
                        { id: 'storefront', label: 'Shareable Web Profile' },
                      ] as const
                    ).map((item) => {
                      const active = retailerWorkspaceTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setRetailerWorkspaceTab(item.id)}
                          className={`min-h-[44px] sm:min-h-[38px] rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-emerald-700 text-white'
                              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                          }`}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>

                  {retailerWorkspaceTab === 'overview' && (
                    <RoleDashboard onNavigate={setActiveSection} />
                  )}

                  {retailerWorkspaceTab === 'profile' && <BusinessProfilePanel />}

                  {retailerWorkspaceTab === 'storefront' && (
                    <StorefrontWorkspaceView />
                  )}
                </>
              ) : activeRole === 'creator' ? (
                <CreatorWorkspaceView onNavigate={setActiveSection} />
              ) : activeRole === 'customer' ? (
                <CustomerWorkspaceView onNavigate={setActiveSection} />
              ) : (
                <div className="space-y-6">
                  <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-8">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
                        Business Profile &amp; Role Management
                      </p>

                      <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
                        My Business &amp; Active Role
                      </h1>

                      <p className="mt-1 text-sm text-slate-600">
                        Manage your active Growvia role and your business profiles,
                        locations, delivery methods, and verification details.
                      </p>
                    </div>

                    {isOnboardingComplete && assignedRoles.length > 0 && (
                      <RoleSwitcher />
                    )}

                    {canManageBusinessStorefront && <BusinessProfilePanel />}
                  </section>

                  {canManageBusinessStorefront && (
                    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                      <button
                        type="button"
                        onClick={() => setShareableLinkOpen((prev) => !prev)}
                        aria-expanded={shareableLinkOpen}
                        className="flex min-h-[60px] w-full items-center justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-slate-50 sm:px-6"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
                            Optional Shareable Web Profile
                          </p>
                          <h2 className="mt-0.5 text-sm font-bold text-slate-900 sm:text-base">
                            Public Catalog &amp; Profile Link
                          </h2>
                          <p className="mt-0.5 text-xs text-slate-500">
                            Copy or preview an optional web link to share your business outside the app.
                          </p>
                        </div>
                        <span className="inline-flex min-h-[38px] shrink-0 items-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700">
                          {shareableLinkOpen ? 'Hide' : 'Open Link'}
                        </span>
                      </button>

                      {shareableLinkOpen && (
                        <div className="border-t border-slate-200 p-4 sm:p-6">
                          <StorefrontWorkspaceView />
                        </div>
                      )}
                    </section>
                  )}
                </div>
              )}
            </div>
          )}
      </>
    </AppShell>
  );
}

export function AuthenticatedHome() {
  return (
    <NavigationProvider>
      <AuthenticatedHomeShell />
    </NavigationProvider>
  );
}
