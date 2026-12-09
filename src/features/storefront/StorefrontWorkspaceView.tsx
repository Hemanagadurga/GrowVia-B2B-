
import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Globe,
  Loader2,
  Palette,
  RefreshCw,
  Sparkles,
  Store,
} from 'lucide-react';
import { getOptionalSupabaseClient } from '../../lib/supabase';
import { useAuth } from '../auth/AuthContext';
import { useBusinesses } from '../businesses/BusinessContext';

interface StorefrontRecord {
  id: string;
  owner_id: string;
  business_profile_id: string;
  slug: string;
  enabled: boolean;
  public_name: string;
  logo: string | null;
  cover_image: string | null;
  introduction: string | null;
  location: string | null;
  contact_public: boolean;
}

function createStoreSlug(name: string, businessId: string): string {
  const base = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 45);

  return `${base || 'business'}-${businessId.slice(0, 8)}`;
}

function getDesignRecommendation(category: string | null) {
  const value = (category ?? '').toLowerCase();

  if (/fashion|clothing|apparel|textile|boutique/.test(value)) {
    return {
      name: 'Fashion & Lifestyle',
      description:
        'An elegant, image-focused design with collections and product highlights.',
    };
  }

  if (/food|grocery|pickle|bakery|organic|agriculture/.test(value)) {
    return {
      name: 'Fresh Market',
      description:
        'A fresh, welcoming design with product categories and business storytelling.',
    };
  }

  if (/electronic|technology|computer|mobile/.test(value)) {
    return {
      name: 'Modern Technology',
      description:
        'A clean product-focused design with specifications and clear enquiry actions.',
    };
  }

  return {
    name: 'Modern Business',
    description:
      'A professional storefront with business information, product collections and enquiries.',
  };
}

export function StorefrontWorkspaceView() {
  const { user } = useAuth();
  const {
    activeBusiness,
    roleBusinessProfiles,
    selectActiveBusiness,
  } = useBusinesses();

  const [storefront, setStorefront] = useState<StorefrontRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const recommendation = useMemo(
    () => getDesignRecommendation(activeBusiness?.category ?? null),
    [activeBusiness?.category]
  );

  useEffect(() => {
    let cancelled = false;

    async function ensureStorefront() {
      if (!user?.id || !activeBusiness?.id) {
        setStorefront(null);
        setLoading(false);
        setError(null);
        return;
      }

      const client = getOptionalSupabaseClient();

      if (!client) {
        setError('Supabase is not configured. Check your .env file.');
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);
      setSuccess(null);

      const business = activeBusiness;

      const storefrontPayload = {
        public_name: business.business_name,
        logo: business.logo,
        cover_image: business.cover_image,
        introduction: business.introduction,
        location: business.location,
        contact_public: business.contact_public,
      };

      try {
        // First check whether this business already has a storefront.
        const { data: existing, error: fetchError } = await client
          .from('storefronts')
          .select(
            'id, owner_id, business_profile_id, slug, enabled, public_name, logo, cover_image, introduction, location, contact_public'
          )
          .eq('owner_id', user.id)
          .eq('business_profile_id', business.id)
          .maybeSingle();

        if (fetchError) throw fetchError;

        let result: StorefrontRecord;

        if (existing) {
          // Keep the existing storefront identity and publication status.
          const { data, error: updateError } = await client
            .from('storefronts')
            .update(storefrontPayload)
            .eq('id', existing.id)
            .eq('owner_id', user.id)
            .select(
              'id, owner_id, business_profile_id, slug, enabled, public_name, logo, cover_image, introduction, location, contact_public'
            )
            .single();

          if (updateError) throw updateError;
          result = data as StorefrontRecord;
        } else {
          // Create one unique storefront for this business profile.
          const { data, error: insertError } = await client
            .from('storefronts')
            .insert({
              owner_id: user.id,
              business_profile_id: business.id,
              slug: createStoreSlug(business.business_name, business.id),
              enabled: business.store_front_enabled,
              ...storefrontPayload,
            })
            .select(
              'id, owner_id, business_profile_id, slug, enabled, public_name, logo, cover_image, introduction, location, contact_public'
            )
            .single();

          if (insertError) throw insertError;
          result = data as StorefrontRecord;
        }

        if (!cancelled) {
          setStorefront(result);
          setSuccess(
            existing
              ? 'Your storefront details are synchronised.'
              : 'Your storefront has been created automatically.'
          );
        }
      } catch (err) {
        if (!cancelled) {
          const message =
            err instanceof Error
              ? err.message
              : 'Unable to prepare your storefront.';
          setError(message);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void ensureStorefront();

    return () => {
      cancelled = true;
    };
  }, [
    user?.id,
    activeBusiness?.id,
    activeBusiness?.business_name,
    activeBusiness?.logo,
    activeBusiness?.cover_image,
    activeBusiness?.introduction,
    activeBusiness?.location,
    activeBusiness?.contact_public,
    activeBusiness?.store_front_enabled,
  ]);

  if (roleBusinessProfiles.length === 0) {
    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
        <Store className="h-8 w-8 text-emerald-700" />
        <h2 className="mt-3 text-xl font-bold text-slate-900">
          Your Digital Storefront
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          Create your business profile first. Growvia will automatically
          prepare a website for your business.
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="bg-gradient-to-r from-emerald-950 via-emerald-800 to-teal-700 p-6 text-white sm:p-8">
          <div className="flex items-center gap-2 text-emerald-100">
            <Sparkles className="h-5 w-5" />
            <span className="text-xs font-semibold uppercase tracking-wider">
              Growvia Automatic Website Engine
            </span>
          </div>

          <h1 className="mt-3 text-2xl font-bold sm:text-3xl">
            Your business deserves its own website.
          </h1>

          <p className="mt-2 max-w-2xl text-sm text-emerald-50">
            Growvia uses your business profile and product catalogue to prepare
            a unique digital storefront. You manage it; your customers visit it.
          </p>
        </div>

        <div className="space-y-5 p-5 sm:p-7">
          {roleBusinessProfiles.length > 1 && (
            <div className="max-w-md">
              <label
                htmlFor="storefront-business-select"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Select business
              </label>
              <select
                id="storefront-business-select"
                value={activeBusiness?.id ?? ''}
                onChange={(event) => selectActiveBusiness(event.target.value)}
                className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
              >
                {roleBusinessProfiles.map((business) => (
                  <option key={business.id} value={business.id}>
                    {business.business_name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {!activeBusiness ? (
            <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
              Select a business profile to prepare its storefront.
            </p>
          ) : (
            <>
              <div className="flex flex-col gap-4 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-center">
                {activeBusiness.logo ? (
                  <img
                    src={activeBusiness.logo}
                    alt=""
                    className="h-16 w-16 rounded-xl border border-slate-200 object-cover"
                  />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-emerald-50">
                    <Store className="h-8 w-8 text-emerald-700" />
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-slate-500">
                    Selected business
                  </p>
                  <h2 className="mt-1 text-lg font-bold text-slate-900">
                    {activeBusiness.business_name}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {activeBusiness.category || 'Business category not added'}
                    {activeBusiness.location
                      ? ` · ${activeBusiness.location}`
                      : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2 text-sm font-semibold text-emerald-700">
                  <CheckCircle2 className="h-5 w-5" />
                  Business connected
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 p-4">
                <div className="flex items-center gap-2">
                  <Palette className="h-5 w-5 text-emerald-700" />
                  <h3 className="font-semibold text-slate-900">
                    Recommended website style
                  </h3>
                </div>
                <p className="mt-2 text-base font-semibold text-slate-800">
                  {recommendation.name}
                </p>
                <p className="mt-1 text-sm text-slate-600">
                  {recommendation.description}
                </p>
                <p className="mt-3 text-xs text-slate-500">
                  This is the initial category-based recommendation. Actual AI
                  generation and custom editing will be connected in the next
                  development step.
                </p>
              </div>

              {loading && (
                <div className="flex items-center gap-2 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                  <Loader2 className="h-5 w-5 animate-spin" />
                  Preparing your storefront...
                </div>
              )}

              {error && (
                <div className="flex items-start gap-2 rounded-xl bg-red-50 p-4 text-sm text-red-700">
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {success && !loading && (
                <div className="flex items-start gap-2 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
                  <span>{success}</span>
                </div>
              )}

              {storefront && !loading && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-medium text-slate-500">
                        Your storefront record
                      </p>
                      <p className="mt-1 break-all font-semibold text-slate-900">
                        /store/{storefront.slug}
                      </p>
                    </div>

                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        storefront.enabled
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {storefront.enabled ? 'Enabled' : 'Not published'}
                    </span>
                  </div>

                  <p className="mt-3 text-xs text-slate-600">
                    Your storefront record is ready. The public website page
                    and owner editing tools are the next implementation step.
                  </p>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setStorefront(null);
                  setSuccess(null);
                  setError(null);
                  // Re-selecting the business refreshes the automatic sync.
                  selectActiveBusiness(activeBusiness.id);
                }}
                disabled={loading}
                className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <RefreshCw className="h-4 w-4" />
                Refresh business selection
              </button>
            </>
          )}
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <Globe className="h-6 w-6 text-emerald-700" />
          <h3 className="mt-3 font-semibold text-slate-900">
            One website for everyone
          </h3>
          <p className="mt-1 text-sm text-slate-600">
            Customers will see the published storefront. The authorised owner
            will also get website management controls.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <Palette className="h-6 w-6 text-emerald-700" />
          <h3 className="mt-3 font-semibold text-slate-900">
            AI and manual customisation
          </h3>
          <p className="mt-1 text-sm text-slate-600">
            The owner will be able to request AI changes or edit website
            sections, content and design manually.
          </p>
        </div>
      </section>
    </div>
  );
}
