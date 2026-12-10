
import { useState } from 'react';
import type { AppSection } from '../../types/growviaApp';
import { parseGrowviaRole } from '../../types/growvia';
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
import { RoleSwitcher } from '../roles/RoleSwitcher';
import { CreatorWorkspaceView } from '../workspace/CreatorWorkspaceView';
import { CustomerWorkspaceView } from '../workspace/CustomerWorkspaceView';
import { RoleDashboard } from '../workspace/RoleDashboard';
import { StorefrontWorkspaceView } from '../storefront/StorefrontWorkspaceView';
import { ProfilePage } from '../profile/ProfilePage';
import { useGrowviaApp } from '../app-state/GrowviaAppContext';
import { useAuth } from './AuthContext';

type RetailerWorkspaceTab = 'overview' | 'profile' | 'storefront';

export function AuthenticatedHome() {
  const { profile, assignedRoles } = useAuth();
  const { activeBusiness, roleBusinessProfiles } = useBusinesses();
  const { retailerRequests, wholesalerRequests } = useDemoMarketplace();

  const {
    feedPosts,
    roleCatalogProducts,
    partneredBusinessIds,
    personalExtras,
  } = useGrowviaApp();

  const [activeSection, setActiveSection] =
    useState<AppSection>('dashboard');

  const [retailerWorkspaceTab, setRetailerWorkspaceTab] =
    useState<RetailerWorkspaceTab>('overview');

  const isOnboardingComplete = profile?.onboarding_complete === true;

  const activeRoleIsAssigned =
    Boolean(profile?.active_role) &&
    assignedRoles.some(
      (assignment) => assignment.role === profile?.active_role
    );

  const activeRole = profile?.active_role ?? null;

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
    >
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
          role={parseGrowviaRole(activeRole)}
          business={activeBusiness}
          bio={personalExtras.bio}
          headline={personalExtras.headline}
          city={personalExtras.city}
          posts={feedPosts}
          products={roleCatalogProducts}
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
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setRetailerWorkspaceTab('overview')}
                  className={`rounded-xl px-5 py-3 text-sm font-semibold transition-colors ${
                    retailerWorkspaceTab === 'overview'
                      ? 'bg-emerald-600 text-white'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Overview
                </button>

                <button
                  type="button"
                  onClick={() => setRetailerWorkspaceTab('profile')}
                  className={`rounded-xl px-5 py-3 text-sm font-semibold transition-colors ${
                    retailerWorkspaceTab === 'profile'
                      ? 'bg-emerald-600 text-white'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Business Profile
                </button>

                <button
                  type="button"
                  onClick={() => setRetailerWorkspaceTab('storefront')}
                  className={`rounded-xl px-5 py-3 text-sm font-semibold transition-colors ${
                    retailerWorkspaceTab === 'storefront'
                      ? 'bg-emerald-600 text-white'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  My Digital Storefront
                </button>
              </div>

              {retailerWorkspaceTab === 'overview' && (
                <RoleDashboard onNavigate={setActiveSection} />
              )}

              {retailerWorkspaceTab === 'profile' && (
                <BusinessProfilePanel />
              )}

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
              <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
                <div>
                  <p className="text-xs font-medium text-emerald-700">
                    Business Profile &amp; Role Management
                  </p>

                  <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
                    Workspace &amp; Business Profiles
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

              {canManageBusinessStorefront && <StorefrontWorkspaceView />}
            </div>
          )}
        </div>
      )}
    </AppShell>
  );
}
