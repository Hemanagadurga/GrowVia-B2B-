import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe,
  Loader2,
  Palette,
  RefreshCw,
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
        'An image-focused catalog link highlighting your collections and product photos.',
    };
  }

  if (/food|grocery|pickle|bakery|organic|agriculture/.test(value)) {
    return {
      name: 'Fresh Market',
      description:
        'A fresh, welcoming shareable profile showcasing product categories and business details.',
    };
  }

  if (/electronic|technology|computer|mobile/.test(value)) {
    return {
      name: 'Modern Technology',
      description:
        'A clean product-focused catalog link with specifications and quick enquiry actions.',
    };
  }

  return {
    name: 'Modern Business',
    description:
      'A structured shareable business link with profile details, product catalog, and enquiries.',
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
  const [copied, setCopied] = useState(false);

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
        setError('Supabase is not configured. Check your environment setup.');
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
              ? 'Your shareable web profile is up to date.'
              : 'Your shareable web link is ready.'
          );
        }
      } catch (err) {
        if (!cancelled) {
          const message =
            err instanceof Error
              ? err.message
              : 'Unable to prepare your shareable web link.';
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

  function handleCopyUrl() {
    if (!storefront) return;
    const url = `${window.location.origin}/store/${storefront.slug}`;
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(url);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  if (roleBusinessProfiles.length === 0) {
    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
        <Store className="h-8 w-8 text-emerald-700" />
        <h2 className="mt-3 text-xl font-bold text-slate-900">
          Optional Shareable Web Profile
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          Create your business profile first. Growvia will automatically
          prepare an optional web link you can share on WhatsApp or social bio.
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 p-5 sm:p-8 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
              Optional Shareable Web Profile
            </p>
            <h1 className="mt-1 text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
              Share your Growvia catalog anywhere
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
              Your Growvia profile and products automatically work as a
              lightweight web link for WhatsApp, messages, and social bios—no
              website setup required.
            </p>
          </div>

          {storefront && !loading && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyUrl}
                className="inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-700" />
                    <span className="text-emerald-700">Link copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy share link</span>
                  </>
                )}
              </button>
              <a
                href={`/store/${storefront.slug}`}
                className="inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
              >
                <span>Preview link</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          )}
        </div>

        <div className="space-y-5 p-6 sm:p-8">
          {roleBusinessProfiles.length > 1 && (
            <div className="max-w-md">
              <label
                htmlFor="storefront-business-select"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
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
              Select a business profile to prepare its shareable web link.
            </p>
          ) : (
            <>
              <div className="flex flex-col gap-4 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-center">
                {activeBusiness.logo ? (
                  <img
                    src={activeBusiness.logo}
                    alt={activeBusiness.business_name}
                    referrerPolicy="no-referrer"
                    className="h-16 w-16 rounded-xl border border-slate-200 object-cover shrink-0"
                  />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-emerald-50 shrink-0">
                    <Store className="h-8 w-8 text-emerald-700" />
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-slate-500">
                    Selected business
                  </p>
                  <h2 className="mt-0.5 text-lg font-bold text-slate-900 truncate">
                    {activeBusiness.business_name}
                  </h2>
                  <p className="mt-0.5 text-sm text-slate-600">
                    {activeBusiness.category || 'Business category not added'}
                    {activeBusiness.location
                      ? ` · ${activeBusiness.location}`
                      : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 shrink-0">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Synced with profile</span>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 p-4 space-y-1.5">
                <div className="flex items-center gap-2">
                  <Palette className="h-4 w-4 text-emerald-700" />
                  <h3 className="text-sm font-semibold text-slate-900">
                    Presentation preset: {recommendation.name}
                  </h3>
                </div>
                <p className="text-xs leading-relaxed text-slate-600">
                  {recommendation.description} Open the preview link if you want
                  to adjust your public headline, cover image, or visibility.
                </p>
              </div>

              {loading && (
                <div className="flex items-center gap-2 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                  <Loader2 className="h-5 w-5 animate-spin" />
                  <span>Preparing your shareable link...</span>
                </div>
              )}

              {error && (
                <div className="flex items-start gap-2 rounded-xl bg-rose-50 p-4 text-sm text-rose-800">
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {success && !loading && (
                <div className="flex items-start gap-2 rounded-xl bg-emerald-50 p-4 text-xs font-medium text-emerald-900">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                  <span>{success}</span>
                </div>
              )}

              {storefront && !loading && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-medium text-slate-500">
                        Shareable web link
                      </p>
                      <p className="mt-0.5 break-all font-mono text-sm font-semibold text-slate-900">
                        /store/{storefront.slug}
                      </p>
                    </div>

                    <span
                      className={`text-xs font-semibold ${
                        storefront.enabled
                          ? 'text-emerald-800'
                          : 'text-slate-600'
                      }`}
                    >
                      Status: {storefront.enabled ? 'Public' : 'Hidden'}
                    </span>
                  </div>

                  <p className="text-xs text-slate-600">
                    Copy this link or use “Preview link” above whenever you want
                    to send your catalog outside the app.
                  </p>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setStorefront(null);
                  setSuccess(null);
                  setError(null);
                  selectActiveBusiness(activeBusiness.id);
                }}
                disabled={loading}
                className="inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Sync share link</span>
              </button>
            </>
          )}
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-1.5">
          <Globe className="h-5 w-5 text-emerald-700" />
          <h3 className="text-sm font-semibold text-slate-900">
            Zero-effort web link
          </h3>
          <p className="text-xs leading-relaxed text-slate-600">
            Send one clean link on WhatsApp or social bios so buyers and
            retailers can view your catalog anytime.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-1.5">
          <Palette className="h-5 w-5 text-emerald-700" />
          <h3 className="text-sm font-semibold text-slate-900">
            Always synced with mobile
          </h3>
          <p className="text-xs leading-relaxed text-slate-600">
            Every product photo, offer, and profile edit you make from your
            phone updates this link automatically.
          </p>
        </div>
      </section>
    </div>
  );
}
