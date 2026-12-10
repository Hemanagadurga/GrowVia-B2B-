/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { type FormEvent, useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  Compass,
  MapPin,
  MessageSquare,
  Package,
  ShoppingBag,
} from 'lucide-react';
import { type GrowviaRole } from '../../types/growvia';
import { DEMO_PRODUCT_CATEGORIES } from '../../types/demoMarketplace';
import type { AppSection } from '../../types/growviaApp';
import { useGrowviaApp } from '../app-state/GrowviaAppContext';
import { BackButton } from '../common/BackButton';
import { useDemoMarketplace } from '../marketplace/DemoMarketplaceContext';
import { CustomerCartView } from '../storefront/CustomerCartView';
import { CustomerOrdersView } from '../storefront/CustomerOrdersView';

export interface BusinessNavigationTarget {
  id: string;
  name: string;
  role: GrowviaRole;
  location: string;
  category: string;
  summary: string;
  ownerId?: string;
}

interface CustomerWorkspaceViewProps {
  onNavigate: (section: AppSection) => void;
  onBack?: () => void;
  onOpenBusinessProfile?: (business: BusinessNavigationTarget) => void;
  initialTab?: CustomerTab;
}

type CustomerTab = 'saved' | 'cart' | 'orders';

export function CustomerWorkspaceView({
  onNavigate,
  onBack,
  onOpenBusinessProfile,
  initialTab = 'saved',
}: CustomerWorkspaceViewProps) {
  const {
    customerPreferences,
    updateCustomerPreferences,
    toggleSavedSupplier,
    startOrOpenConversation,
    cartItems,
    orders,
  } = useGrowviaApp();
  const { discoverSuppliers } = useDemoMarketplace();

  const [activeTab, setActiveTab] = useState<CustomerTab>(initialTab);
  const [preferredCity, setPreferredCity] = useState(
    customerPreferences.preferred_city
  );
  const [selectedInterests, setSelectedInterests] = useState<string[]>(
    customerPreferences.interests
  );
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const savedSuppliers = discoverSuppliers.filter((sup) =>
    customerPreferences.saved_supplier_ids.includes(sup.id)
  );

  function toggleInterest(cat: string) {
    setSelectedInterests((prev) =>
      prev.includes(cat) ? prev.filter((item) => item !== cat) : [...prev, cat]
    );
  }

  function handleSavePreferences(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    updateCustomerPreferences({
      ...customerPreferences,
      preferred_city: preferredCity.trim() || 'India',
      interests: selectedInterests,
    });
    setSavedNotice('Shopping preferences updated.');
  }

  return (
    <div className="space-y-6">
      {onBack && (
        <div>
          <BackButton onClick={onBack} />
        </div>
      )}
      {/* Customer Workspace Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Customer workspace tabs"
        className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5"
      >
        {(
          [
            { id: 'saved', label: 'Saved Shops & Preferences', icon: Bookmark, count: savedSuppliers.length },
            { id: 'cart', label: 'Shopping Bag', icon: ShoppingBag, count: cartItems.length },
            { id: 'orders', label: 'My Orders', icon: Package, count: orders.length },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`flex min-h-[40px] items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                active
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && tab.count > 0 && (
                <span className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold tabular-nums ${active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'}`}>
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {activeTab === 'saved' && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-xs font-medium text-emerald-700">
                Customer Shopping &amp; Storefront Hub
              </p>
              <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900">
                Saved Storefronts &amp; Shopping Preferences
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 max-w-2xl">
                Explore public storefronts, follow partner offers in Business
                Growth, and message shops directly for retail product availability.
              </p>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('discover')}
              className="flex min-h-[40px] items-center gap-1.5 self-start rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap shrink-0"
            >
              <Compass className="h-3.5 w-3.5" />
              <span>Explore shops &amp; products</span>
            </button>
          </div>

          {savedNotice && (
            <div
              role="status"
              className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-950 flex items-center gap-2"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
              <span>{savedNotice}</span>
            </div>
          )}

          <form
            onSubmit={handleSavePreferences}
            className="grid grid-cols-1 gap-5 border-t border-slate-200 pt-5 md:grid-cols-12"
          >
            <div className="md:col-span-5">
              <label
                htmlFor="customer-city"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Preferred shopping city / region
              </label>
              <div className="relative">
                <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="customer-city"
                  type="text"
                  value={preferredCity}
                  onChange={(e) => setPreferredCity(e.target.value)}
                  className="h-11 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>
            </div>

            <div className="md:col-span-7">
              <span className="block text-xs font-medium text-slate-700 mb-2">
                Categories you follow
              </span>
              <div className="flex flex-wrap gap-2">
                {DEMO_PRODUCT_CATEGORIES.map((cat) => {
                  const active = selectedInterests.includes(cat);
                  return (
                    <button
                      key={cat}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleInterest(cat)}
                      className={`min-h-[36px] rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'border-emerald-700 bg-emerald-50 font-semibold text-emerald-950'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="md:col-span-12 flex justify-end">
              <button
                type="submit"
                className="flex min-h-[40px] items-center rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
              >
                Save shopping preferences
              </button>
            </div>
          </form>

          <div className="border-t border-slate-200 pt-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                Saved Businesses &amp; Storefronts
              </h3>
              <span className="text-xs text-slate-500 tabular-nums">
                {savedSuppliers.length} saved
              </span>
            </div>

            {savedSuppliers.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-600">
                No saved storefronts yet. Save shops from Discover to keep them in
                your quick list.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {savedSuppliers.map((sup) => (
                  <article
                    key={sup.id}
                    className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <p className="text-xs text-slate-500">
                        {sup.category} · {sup.location}
                      </p>
                      <h4 className="mt-1 text-sm font-semibold text-slate-900">
                        {sup.business_name}
                      </h4>
                      <p className="mt-1 text-xs text-slate-600 line-clamp-2">
                        {sup.introduction}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {onOpenBusinessProfile && (
                        <button
                          type="button"
                          onClick={() =>
                            onOpenBusinessProfile({
                              id: sup.id,
                              name: sup.business_name,
                              role: 'wholesaler',
                              location: sup.location,
                              category: sup.category,
                              summary: sup.introduction,
                              ownerId: sup.owner_id,
                            })
                          }
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-emerald-700 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 whitespace-nowrap"
                        >
                          <span>View Shop</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          startOrOpenConversation({
                            counterparty_id: sup.id,
                            counterparty_name: sup.business_name,
                            counterparty_role: 'wholesaler',
                            counterparty_location: sup.location,
                            subject: `Customer inquiry for ${sup.business_name}`,
                            sender_role: 'customer',
                          });
                          onNavigate('messages');
                        }}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                        <span>Message</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleSavedSupplier(sup.id)}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                      >
                        <Bookmark className="h-3.5 w-3.5" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {activeTab === 'cart' && <CustomerCartView onNavigate={onNavigate} />}
      {activeTab === 'orders' && <CustomerOrdersView onNavigate={onNavigate} />}
    </div>
  );
}
