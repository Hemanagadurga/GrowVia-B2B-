import { useCallback, useEffect, useRef, useState } from 'react';
import type { AppSection, DiscoverFilterState } from '../../types/growviaApp';
import { parseGrowviaRole, type GrowviaRole } from '../../types/growvia';
import { AccountView } from '../account/AccountView';
import { BusinessProfilePanel } from '../businesses/BusinessProfilePanel';
import { BusinessProfilePageView } from '../businesses/BusinessProfilePageView';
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
import { CustomerCartView } from '../storefront/CustomerCartView';
import { CustomerOrdersView } from '../storefront/CustomerOrdersView';
import { StorefrontWorkspaceView } from '../storefront/StorefrontWorkspaceView';
import { CreatorWorkspaceView } from '../workspace/CreatorWorkspaceView';
import {
  type BusinessNavigationTarget,
  CustomerWorkspaceView,
} from '../workspace/CustomerWorkspaceView';
import { RoleDashboard } from '../workspace/RoleDashboard';
import { ProfilePage } from '../profile/ProfilePage';
import { useGrowviaApp } from '../app-state/GrowviaAppContext';
import { MyWebsiteView } from '../website/MyWebsiteView';
import { RoleWebsiteProvider } from '../website/RoleWebsiteContext';
import { isWebsiteEligibleRole } from '../website/roleWebsiteService';
import { useAuth } from './AuthContext';

type RetailerWorkspaceTab = 'overview' | 'profile' | 'storefront';

interface NavigationSnapshot {
  section: AppSection;
  viewingBusiness: BusinessNavigationTarget | null;
  retailerWorkspaceTab: RetailerWorkspaceTab;
}

function getDefaultDiscoverFilters(role: GrowviaRole | null): DiscoverFilterState {
  return {
    catalogLens: role === 'customer' ? 'storefronts' : 'wholesale',
    businessRoleFilter: 'all',
    searchQuery: '',
    categoryFilter: 'all',
    locationFilter: 'all',
    localFirstOnly: false,
    sourceFilter: 'all',
  };
}

export function AuthenticatedHome() {
  return (
    <RoleWebsiteProvider>
      <AuthenticatedHomeContent />
    </RoleWebsiteProvider>
  );
}

function AuthenticatedHomeContent() {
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

  const isOnboardingComplete = profile?.onboarding_complete === true;

  const activeRoleIsAssigned =
    Boolean(profile?.active_role) &&
    assignedRoles.some(
      (assignment) => assignment.role === profile?.active_role
    );

  const activeRole = parseGrowviaRole(profile?.active_role);

  const [activeSection, setActiveSection] =
    useState<AppSection>('dashboard');
  const [viewingBusiness, setViewingBusiness] =
    useState<BusinessNavigationTarget | null>(null);
  const [retailerWorkspaceTab, setRetailerWorkspaceTab] =
    useState<RetailerWorkspaceTab>('overview');
  const [shareableLinkOpen, setShareableLinkOpen] = useState(false);

  const [historyStack, setHistoryStack] = useState<NavigationSnapshot[]>([]);
  const [discoverFilters, setDiscoverFilters] = useState<DiscoverFilterState>(
    () => getDefaultDiscoverFilters(activeRole)
  );

  const prevRoleRef = useRef<GrowviaRole | null>(activeRole);

  // Reset invalid cross-role sections cleanly when switching roles without deleting user data
  useEffect(() => {
    if (prevRoleRef.current === activeRole) return;
    prevRoleRef.current = activeRole;

    setDiscoverFilters((prev) => ({
      ...prev,
      catalogLens: activeRole === 'customer' ? 'storefronts' : 'wholesale',
    }));

    setViewingBusiness(null);
    setHistoryStack([]);

    if (activeRole === 'customer') {
      if (
        activeSection === 'products' ||
        activeSection === 'connections' ||
        activeSection === 'workspace' ||
        activeSection === 'my-website'
      ) {
        setActiveSection('dashboard');
      }
    } else if (
      (!isWebsiteEligibleRole(activeRole) && activeSection === 'my-website') ||
      activeSection === 'cart' ||
      activeSection === 'orders'
    ) {
      setActiveSection('dashboard');
    }
  }, [activeRole, activeSection]);

  const navigateTo = useCallback(
    (nextSection: AppSection) => {
      if (nextSection === activeSection && !viewingBusiness) {
        return;
      }

      setHistoryStack((prev) => {
        const snapshot: NavigationSnapshot = {
          section: activeSection,
          viewingBusiness,
          retailerWorkspaceTab,
        };
        const last = prev[prev.length - 1];
        if (
          last &&
          last.section === snapshot.section &&
          last.viewingBusiness?.id === snapshot.viewingBusiness?.id &&
          last.retailerWorkspaceTab === snapshot.retailerWorkspaceTab
        ) {
          return prev;
        }
        return [...prev.slice(-24), snapshot];
      });

      if (typeof window !== 'undefined' && window.history?.pushState) {
        window.history.pushState(
          { growviaSection: nextSection, growviaInApp: true },
          ''
        );
      }

      setViewingBusiness(null);
      setActiveSection(nextSection);
    },
    [activeSection, retailerWorkspaceTab, viewingBusiness]
  );

  const openBusinessProfile = useCallback(
    (business: BusinessNavigationTarget) => {
      setHistoryStack((prev) => [
        ...prev.slice(-24),
        {
          section: activeSection,
          viewingBusiness,
          retailerWorkspaceTab,
        },
      ]);

      if (typeof window !== 'undefined' && window.history?.pushState) {
        window.history.pushState(
          { growviaBusiness: business.id, growviaInApp: true },
          ''
        );
      }

      setViewingBusiness(business);
    },
    [activeSection, retailerWorkspaceTab, viewingBusiness]
  );

  const goBack = useCallback(() => {
    setHistoryStack((prev) => {
      if (prev.length === 0) {
        setViewingBusiness(null);
        setActiveSection('dashboard');
        return prev;
      }
      const previous = prev[prev.length - 1];
      setActiveSection(previous.section);
      setViewingBusiness(previous.viewingBusiness);
      setRetailerWorkspaceTab(previous.retailerWorkspaceTab);
      return prev.slice(0, -1);
    });
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    function handlePopState() {
      if (
        historyStack.length > 0 ||
        viewingBusiness !== null ||
        activeSection !== 'dashboard'
      ) {
        goBack();
      }
    }

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [activeSection, goBack, historyStack.length, viewingBusiness]);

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

  const hasBackDestination =
    historyStack.length > 0 ||
    activeSection !== 'dashboard' ||
    Boolean(viewingBusiness);

  return (
    <AppShell
      activeSection={activeSection}
      onNavigate={navigateTo}
      pendingConnectionsCount={pendingCount}
      showBack={hasBackDestination}
      onBack={hasBackDestination ? goBack : undefined}
    >
      {viewingBusiness ? (
        <BusinessProfilePageView
          business={viewingBusiness}
          onBack={goBack}
          onNavigate={navigateTo}
        />
      ) : (
        <>
          {activeSection === 'dashboard' && (
            <RoleDashboard
              onNavigate={navigateTo}
              onOpenBusinessProfile={openBusinessProfile}
            />
          )}

          {activeSection === 'create' && (
            <CreatePublishView onNavigate={navigateTo} onBack={goBack} />
          )}

          {activeSection === 'discover' && (
            <DiscoverView
              filterState={discoverFilters}
              onFilterStateChange={setDiscoverFilters}
              onOpenConnections={() => navigateTo('connections')}
              onOpenMessages={() => navigateTo('messages')}
              onOpenBusinessProfile={openBusinessProfile}
              onNavigate={navigateTo}
            />
          )}

          {activeSection === 'cart' && (
            <CustomerCartView onNavigate={navigateTo} onBack={goBack} />
          )}

          {activeSection === 'orders' && (
            <CustomerOrdersView onNavigate={navigateTo} onBack={goBack} />
          )}

          {activeSection === 'my-website' && (
            <MyWebsiteView onNavigate={navigateTo} />
          )}

          {activeSection === 'products' && (
            <ProductManagementView onNavigate={navigateTo} />
          )}

          {activeSection === 'connections' && (
            <ConnectionsView
              onOpenDiscover={() => navigateTo('discover')}
              onOpenMessages={() => navigateTo('messages')}
              onOpenBusinessProfile={openBusinessProfile}
            />
          )}

          {activeSection === 'growth' && (
            <BusinessGrowthView onNavigate={navigateTo} />
          )}

          {activeSection === 'messages' && <MessagesView />}

          {activeSection === 'notifications' && (
            <NotificationsView onNavigate={navigateTo} />
          )}

          {activeSection === 'profile' && profile && (
            <ProfilePage
              userId={profile.id}
              displayName={profile.display_name?.trim() || 'Growvia Member'}
              avatarUrl={
                profile.profile_photo || profile.avatar_url || undefined
              }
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
              onEditProfile={() => navigateTo('account')}
              onOpenPartners={() =>
                navigateTo(
                  activeRole === 'customer' ? 'discover' : 'connections'
                )
              }
            />
          )}

          {activeSection === 'account' && (
            <AccountView onNavigate={navigateTo} />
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
                    <RoleDashboard
                      onNavigate={navigateTo}
                      onOpenBusinessProfile={openBusinessProfile}
                    />
                  )}

                  {retailerWorkspaceTab === 'profile' && <BusinessProfilePanel />}

                  {retailerWorkspaceTab === 'storefront' && (
                    <StorefrontWorkspaceView />
                  )}
                </>
              ) : activeRole === 'creator' ? (
                <CreatorWorkspaceView onNavigate={navigateTo} />
              ) : activeRole === 'customer' ? (
                <CustomerWorkspaceView
                  onNavigate={navigateTo}
                  onBack={goBack}
                  onOpenBusinessProfile={openBusinessProfile}
                />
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
      )}
    </AppShell>
  );
}
