import { Building2, Package } from 'lucide-react';
import { parseGrowviaRole } from '../../types/growvia';
import type { AppSection } from '../../types/growviaApp';
import { useAuth } from '../auth/AuthContext';
import { WholesalerProductsSection } from '../business-profile/components/WholesalerProductsSection';
import { useBusinesses } from '../businesses/BusinessContext';
import { GROWVIA_ROLE_LABELS } from '../onboarding/activityDefinitions';
import { RoleCatalogSection } from '../workspace/RoleCatalogSection';

interface ProductManagementViewProps {
  onNavigate: (section: AppSection) => void;
}

export function ProductManagementView({
  onNavigate,
}: ProductManagementViewProps) {
  const { profile } = useAuth();
  const {
    activeBusiness,
    roleBusinessProfiles,
    selectActiveBusiness,
  } = useBusinesses();

  const activeRole = parseGrowviaRole(profile?.active_role);
  const roleLabel = activeRole ? GROWVIA_ROLE_LABELS[activeRole] : 'Business';

  const supportsCatalog =
    activeRole === 'retailer' ||
    activeRole === 'wholesaler' ||
    activeRole === 'seller' ||
    activeRole === 'manufacturer';

  if (!supportsCatalog) {
    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-4">
        <Package className="h-7 w-7 text-slate-400" />
        <div className="space-y-1">
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Product Management
          </h1>
          <p className="text-sm text-slate-600 max-w-xl">
            Product catalogs are managed under Retailer, Wholesaler, Seller, or
            Manufacturer roles. Your current active role is {roleLabel}. Use
            Discover to browse catalogs or switch roles in Account Settings.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onNavigate('discover')}
            className="inline-flex min-h-[40px] items-center rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
          >
            Open Discover
          </button>
          <button
            type="button"
            onClick={() => onNavigate('account')}
            className="inline-flex min-h-[40px] items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            Switch Role in Account
          </button>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs font-medium text-emerald-700">
              {roleLabel} Catalog Management · Synced with Supabase
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
              {activeRole === 'wholesaler'
                ? 'Wholesale Product Catalog'
                : activeRole === 'manufacturer'
                  ? 'Manufacturing & OEM Catalog'
                  : activeRole === 'retailer'
                    ? 'Retailer Product Catalog'
                    : 'Storefront Product Catalog'}
            </h1>
            <p className="mt-1 text-sm text-slate-600 max-w-2xl">
              Add, edit, or publish listings for your active {roleLabel.toLowerCase()}{' '}
              business profile without leaving the catalog workflow.
            </p>
          </div>

          {roleBusinessProfiles.length > 0 && (
            <div className="w-full sm:w-64 shrink-0">
              <label
                htmlFor="prod-mgmt-biz-select"
                className="block text-xs font-medium text-slate-600 mb-1"
              >
                Active {roleLabel} business
              </label>
              <select
                id="prod-mgmt-biz-select"
                value={activeBusiness?.id ?? ''}
                onChange={(e) => selectActiveBusiness(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              >
                {roleBusinessProfiles.map((biz) => (
                  <option key={biz.id} value={biz.id}>
                    {biz.business_name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {!activeBusiness ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <Building2 className="mt-0.5 h-5 w-5 shrink-0 text-slate-500" />
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  Create or select a {roleLabel} business first
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  Products belong to an active {roleLabel.toLowerCase()} business
                  profile. Open Business Workspace to create one.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('workspace')}
              className="inline-flex min-h-[40px] items-center rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap shrink-0"
            >
              Open Business Workspace
            </button>
          </div>
        ) : activeRole === 'wholesaler' ? (
          <div className="border-t border-slate-200 pt-6">
            <WholesalerProductsSection
              business={activeBusiness}
              isPublicPublished={activeBusiness.store_front_enabled}
              onOpenBusinessInfo={() => onNavigate('workspace')}
            />
          </div>
        ) : (
          <div className="border-t border-slate-200 pt-6">
            <RoleCatalogSection
              business={activeBusiness}
              role={activeRole}
              isPublicPublished={activeBusiness.store_front_enabled}
              onOpenBusinessInfo={() => onNavigate('workspace')}
            />
          </div>
        )}
      </section>
    </div>
  );
}
