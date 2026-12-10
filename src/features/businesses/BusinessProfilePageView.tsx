/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { useState } from 'react';
import {
  Building2,
  Check,
  MapPin,
  MessageSquare,
  Package,
  ShieldCheck,
  Star,
  Store,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { type GrowviaRole, parseGrowviaRole } from '../../types/growvia';
import type { AppSection, FeedPost, RoleCatalogProduct } from '../../types/growviaApp';
import { useGrowviaApp } from '../app-state/GrowviaAppContext';
import { useAuth } from '../auth/AuthContext';
import { BackButton } from '../common/BackButton';
import { formatWholesaleInr } from '../marketplace/demoMarketplaceService';
import { ProductVisual } from '../marketplace/ProductVisual';
import { GROWVIA_ROLE_LABELS } from '../onboarding/activityDefinitions';

interface BusinessProfilePageProps {
  business: {
    id: string;
    name: string;
    role: GrowviaRole;
    location: string;
    category: string;
    summary: string;
    ownerId?: string;
  };
  onBack: () => void;
  onNavigate: (section: AppSection) => void;
}

export function BusinessProfilePageView({
  business,
  onBack,
  onNavigate,
}: BusinessProfilePageProps) {
  const { user, profile } = useAuth();
  const {
    feedPosts,
    roleCatalogProducts,
    partneredBusinessIds,
    togglePartner,
    startOrOpenConversation,
    addToCart,
  } = useGrowviaApp();

  const activeRole = profile?.active_role ?? 'customer';
  const isPartnered = partneredBusinessIds.includes(business.id);
  const [copiedLink, setCopiedLink] = useState(false);

  const businessPosts = feedPosts.filter(
    (p) => p.business_id === business.id || p.author_id === business.ownerId
  );

  const businessProducts = roleCatalogProducts.filter(
    (prod) => prod.business_id === business.id || prod.owner_id === business.ownerId
  );

  async function handleShareProfile() {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(
          `${business.name} on Growvia — ${window.location.origin}`
        );
      }
    } catch {
      // Ignore clipboard error
    }
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <BackButton label="Back to Feed &amp; Explore" onClick={onBack} />
        <button
          type="button"
          onClick={() => void handleShareProfile()}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
        >
          {copiedLink ? <Check className="h-4 w-4 text-emerald-700" /> : <Store className="h-4 w-4" />}
          <span>{copiedLink ? 'Profile Link Copied' : 'Share Profile'}</span>
        </button>
      </div>

      {/* Hero Header Card */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="h-36 sm:h-48 bg-gradient-to-r from-emerald-800 via-emerald-700 to-teal-800 p-6 flex flex-col justify-end text-white relative">
          <div className="absolute inset-0 bg-black/10" />
          <div className="relative z-10 flex items-end gap-4">
            <div className="flex h-16 w-16 sm:h-20 sm:w-20 shrink-0 items-center justify-center rounded-2xl border-2 border-white bg-white text-emerald-950 font-bold text-xl shadow-md">
              {business.name.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0 pb-1">
              <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-sm">
                {GROWVIA_ROLE_LABELS[business.role]}
              </span>
              <h1 className="mt-1 text-xl sm:text-2xl font-bold truncate tracking-tight">
                {business.name}
              </h1>
            </div>
          </div>
        </div>

        <div className="p-5 sm:p-7 space-y-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1 text-xs text-slate-600">
              <p className="flex items-center gap-1.5 font-medium text-slate-800">
                <MapPin className="h-4 w-4 text-slate-400 shrink-0" />
                <span>{business.location}</span>
                <span>·</span>
                <span>{business.category}</span>
              </p>
              <p className="leading-relaxed">{business.summary}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => togglePartner(business.id, business.name)}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-semibold transition-colors ${
                  isPartnered
                    ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                    : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                }`}
              >
                {isPartnered ? <UserCheck className="h-4 w-4 text-emerald-700" /> : <UserPlus className="h-4 w-4" />}
                <span>{isPartnered ? 'Partnered' : 'Add Partner'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  startOrOpenConversation({
                    counterparty_id: business.id,
                    counterparty_name: business.name,
                    counterparty_role: business.role,
                    counterparty_location: business.location,
                    subject: `Direct inquiry with ${business.name}`,
                    sender_role: parseGrowviaRole(activeRole) ?? 'customer',
                  });
                  onNavigate('messages');
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors"
              >
                <MessageSquare className="h-4 w-4" />
                <span>Send Message</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 border-t border-slate-100 pt-5 text-center">
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-lg font-bold text-slate-900 tabular-nums">{businessProducts.length}</p>
              <p className="text-[11px] text-slate-500">Catalog Products</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-lg font-bold text-slate-900 tabular-nums">{businessPosts.length}</p>
              <p className="text-[11px] text-slate-500">Updates &amp; Offers</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-lg font-bold text-slate-900 tabular-nums">4.9 ★</p>
              <p className="text-[11px] text-slate-500">Business Rating</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-lg font-bold text-emerald-800 tabular-nums">Verified</p>
              <p className="text-[11px] text-slate-500">Growvia Status</p>
            </div>
          </div>
        </div>
      </section>

      {/* Products & Catalog */}
      <section className="space-y-4">
        <h2 className="text-base font-bold text-slate-900">Featured Products &amp; Catalog</h2>
        {businessProducts.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
            No products published by this business profile yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {businessProducts.map((prod) => (
              <article key={prod.id} className="rounded-2xl border border-slate-200 bg-white overflow-hidden flex flex-col justify-between">
                <div>
                  <ProductVisual imageUrl={prod.image_url} productName={prod.name} category={prod.category} className="aspect-[4/3] w-full" />
                  <div className="p-4 space-y-2">
                    <p className="text-[11px] text-slate-500">{prod.category} · {prod.availability_status || 'Ready'}</p>
                    <h3 className="text-sm font-bold text-slate-900">{prod.name}</h3>
                    <p className="text-xs text-slate-600 line-clamp-2">{prod.description}</p>
                  </div>
                </div>

                <div className="p-4 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-sm font-bold text-slate-900 tabular-nums">
                    {formatWholesaleInr(prod.selling_price ?? prod.price)}
                  </span>
                  {activeRole === 'customer' ? (
                    <button
                      type="button"
                      onClick={() => {
                        addToCart({
                          productId: prod.id,
                          name: prod.name,
                          price: prod.selling_price ?? prod.price,
                          imageUrl: prod.image_url,
                          businessName: business.name,
                          unitLabel: prod.unit_label,
                        });
                      }}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                    >
                      <span>Add to Cart</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        startOrOpenConversation({
                          counterparty_id: business.id,
                          counterparty_name: business.name,
                          counterparty_role: business.role,
                          counterparty_location: business.location,
                          subject: `Wholesale inquiry for ${prod.name}`,
                          sender_role: parseGrowviaRole(activeRole) ?? 'retailer',
                        });
                        onNavigate('messages');
                      }}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <span>Enquire</span>
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Business Updates & Offers */}
      <section className="space-y-4">
        <h2 className="text-base font-bold text-slate-900">Business Updates &amp; Offers</h2>
        {businessPosts.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
            No updates or offers posted by this business yet.
          </div>
        ) : (
          <div className="space-y-4">
            {businessPosts.map((post) => (
              <article key={post.id} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-emerald-700 capitalize">{post.post_type}</span>
                  <span className="text-[11px] text-slate-400">
                    {new Date(post.created_at).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-slate-900">{post.title}</h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{post.body}</p>
                {post.image_url && (
                  <div className="aspect-[16/9] rounded-xl overflow-hidden bg-slate-100">
                    <img src={post.image_url} alt={post.title} referrerPolicy="no-referrer" className="h-full w-full object-cover" />
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
