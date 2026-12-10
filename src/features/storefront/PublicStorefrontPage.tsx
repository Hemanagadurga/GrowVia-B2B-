import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ExternalLink,
  Globe,
  MapPin,
  Package,
  Pencil,
  Save,
  Store,
  X,
} from 'lucide-react';
import { getOptionalSupabaseClient } from '../../lib/supabase';
import { useAuth } from '../auth/AuthContext';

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

interface ProductRecord {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  selling_price: number | null;
  availability_status: string | null;
}

interface ProductLinkRecord {
  product_id: string;
  product: ProductRecord | ProductRecord[] | null;
}

interface ProductImageRecord {
  product_id: string;
  storage_path: string;
}

interface WebsiteProduct extends ProductRecord {
  image: string | null;
}

interface PublicStorefrontPageProps {
  slug: string;
}

function getImageUrl(path: string | null | undefined): string | null {
  if (!path) return null;

  if (path.startsWith('http://') || path.startsWith('https://')) {
    return path;
  }

  const client = getOptionalSupabaseClient();

  if (!client) return null;

  return client.storage.from('product-images').getPublicUrl(path).data.publicUrl;
}

function formatPrice(price: number | null): string {
  if (price === null || Number.isNaN(Number(price))) {
    return 'Contact for price';
  }

  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(price));
}

function formatAvailability(status: string | null): string {
  if (!status) return 'Availability not specified';

  return status
    .replaceAll('_', ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default function PublicStorefrontPage({
  slug,
}: PublicStorefrontPageProps) {
  const { user, initializing, envStatus } = useAuth();
  const client = useMemo(
    () => (initializing ? null : getOptionalSupabaseClient()),
    [envStatus.isValid, initializing]
  );

  const [storefront, setStorefront] = useState<StorefrontRecord | null>(null);
  const [products, setProducts] = useState<WebsiteProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');

  const [publicName, setPublicName] = useState('');
  const [introduction, setIntroduction] = useState('');
  const [location, setLocation] = useState('');
  const [logo, setLogo] = useState('');
  const [coverImage, setCoverImage] = useState('');
  const [enabled, setEnabled] = useState(true);

  const isOwner = Boolean(
    user?.id && storefront?.owner_id === user.id
  );

  useEffect(() => {
    if (initializing) return;

    let cancelled = false;

    async function loadWebsite() {
      if (!client || !slug) {
        setError('Website could not be loaded.');
        setLoading(false);
        return;
      }

      setLoading(true);
      setError('');

      try {
        const { data: record, error: storefrontError } = await client
          .from('storefronts')
          .select(
            'id, owner_id, business_profile_id, slug, enabled, public_name, logo, cover_image, introduction, location, contact_public'
          )
          .eq('slug', slug)
          .maybeSingle();

        if (storefrontError) throw storefrontError;

        if (!record) {
          throw new Error('This business website does not exist.');
        }

        const website = record as StorefrontRecord;

        if (!website.enabled && website.owner_id !== user?.id) {
          throw new Error('This business website is not currently published.');
        }

        if (cancelled) return;

        setStorefront(website);
        setPublicName(website.public_name || '');
        setIntroduction(website.introduction || '');
        setLocation(website.location || '');
        setLogo(website.logo || '');
        setCoverImage(website.cover_image || '');
        setEnabled(website.enabled);

        const { data: links, error: productsError } = await client
          .from('storefront_products')
          .select(`
            product_id,
            product:products!inner (
              id,
              name,
              description,
              category,
              selling_price,
              availability_status
            )
          `)
          .eq('storefront_id', website.id);

        if (productsError) throw productsError;

        const productLinks = (links || []) as unknown as ProductLinkRecord[];

        const validProducts = productLinks
          .map((link) => {
            return Array.isArray(link.product)
              ? link.product[0]
              : link.product;
          })
          .filter(
            (product): product is ProductRecord => Boolean(product)
          );

        let imageRecords: ProductImageRecord[] = [];

        if (validProducts.length > 0) {
          const productIds = validProducts.map((product) => product.id);

          const { data: images } = await client
            .from('product_images')
            .select('product_id, storage_path')
            .in('product_id', productIds)
            .order('sort_order', { ascending: true });

          imageRecords = (images || []) as ProductImageRecord[];
        }

        if (cancelled) return;

        const imageByProduct = new Map<string, string>();

        for (const image of imageRecords) {
          if (!imageByProduct.has(image.product_id)) {
            const imageUrl = getImageUrl(image.storage_path);

            if (imageUrl) {
              imageByProduct.set(image.product_id, imageUrl);
            }
          }
        }

        setProducts(
          validProducts.map((product) => ({
            ...product,
            image: imageByProduct.get(product.id) || null,
          }))
        );
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to load this business website.'
          );
          setStorefront(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadWebsite();

    return () => {
      cancelled = true;
    };
  }, [client, slug, user?.id, initializing]);

  async function saveWebsite(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!client || !storefront || !user?.id || !isOwner) return;

    setSaving(true);
    setSaveMessage('');

    try {
      const updates = {
        public_name: publicName.trim(),
        introduction: introduction.trim() || null,
        location: location.trim() || null,
        logo: logo.trim() || null,
        cover_image: coverImage.trim() || null,
        enabled,
        updated_at: new Date().toISOString(),
      };

      const { data, error: updateError } = await client
        .from('storefronts')
        .update(updates)
        .eq('id', storefront.id)
        .eq('owner_id', user.id)
        .select(
          'id, owner_id, business_profile_id, slug, enabled, public_name, logo, cover_image, introduction, location, contact_public'
        )
        .single();

      if (updateError) throw updateError;

      setStorefront(data as StorefrontRecord);
      setEditing(false);
      setSaveMessage('Website updated successfully.');
    } catch (err) {
      console.error('Website save error:', err);
      setSaveMessage(
        err instanceof Error
          ? err.message
          : 'Could not save changes. Please try again.'
      );
    } finally {
      setSaving(false);
    }
  }

  function cancelEditing() {
    if (!storefront) return;

    setPublicName(storefront.public_name || '');
    setIntroduction(storefront.introduction || '');
    setLocation(storefront.location || '');
    setLogo(storefront.logo || '');
    setCoverImage(storefront.cover_image || '');
    setEnabled(storefront.enabled);
    setEditing(false);
    setSaveMessage('');
  }

  if (initializing || loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-emerald-600 border-t-transparent" />
          <p className="mt-4 text-sm text-slate-500">
            Loading business website...
          </p>
        </div>
      </div>
    );
  }

  if (!storefront) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <Store className="mx-auto h-12 w-12 text-emerald-700" />

          <h1 className="mt-4 text-xl font-bold text-slate-900">
            Website unavailable
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            {error || 'We could not find this business website.'}
          </p>

          <a
            href="/"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            <ArrowLeft size={16} />
            Back to Growvia
          </a>
        </div>
      </div>
    );
  }

  const cover = getImageUrl(storefront.cover_image);
  const businessLogo = getImageUrl(storefront.logo);

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-3.5">
          <a href="/" className="flex items-center gap-2 font-bold text-emerald-800">
            <Store size={20} />
            <span>Growvia</span>
          </a>

          {isOwner && (
            <button
              type="button"
              onClick={() => {
                setEditing(!editing);
                setSaveMessage('');
              }}
              className="inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-2 rounded-xl border border-emerald-700 px-4 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 whitespace-nowrap"
            >
              {editing ? <X size={15} /> : <Pencil size={15} />}
              <span>{editing ? 'Close editor' : 'Customize page'}</span>
            </button>
          )}
        </div>
      </header>

      {isOwner && editing && (
        <section className="border-b border-emerald-100 bg-emerald-50/70">
          <form
            onSubmit={saveWebsite}
            className="mx-auto max-w-5xl space-y-5 px-5 py-8"
          >
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-emerald-700">
                Shareable Web Profile
              </p>

              <h2 className="mt-1 text-2xl font-bold text-slate-900">
                Customize your shareable web profile
              </h2>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <label className="block text-sm font-medium text-slate-700">
                Business website name
                <input
                  value={publicName}
                  onChange={(event) => setPublicName(event.target.value)}
                  required
                  maxLength={100}
                  className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-600"
                />
              </label>

              <label className="block text-sm font-medium text-slate-700">
                Business location
                <input
                  value={location}
                  onChange={(event) => setLocation(event.target.value)}
                  maxLength={200}
                  className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-600"
                />
              </label>

              <label className="block text-sm font-medium text-slate-700 md:col-span-2">
                Business introduction
                <textarea
                  value={introduction}
                  onChange={(event) => setIntroduction(event.target.value)}
                  rows={4}
                  maxLength={1500}
                  className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-600"
                />
              </label>

              <label className="block text-sm font-medium text-slate-700">
                Logo image URL
                <input
                  type="url"
                  value={logo}
                  onChange={(event) => setLogo(event.target.value)}
                  placeholder="https://..."
                  className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-600"
                />
              </label>

              <label className="block text-sm font-medium text-slate-700">
                Cover image URL
                <input
                  type="url"
                  value={coverImage}
                  onChange={(event) => setCoverImage(event.target.value)}
                  placeholder="https://..."
                  className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-600"
                />
              </label>
            </div>

            <label className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 text-sm">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(event) => setEnabled(event.target.checked)}
                className="h-4 w-4 accent-emerald-700"
              />

              <span>
                <strong className="block text-slate-900">Publish public catalog link</strong>
                <span className="text-slate-500">
                  Allow customers and partners to open this shared link.
                </span>
              </span>
            </label>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={saving || !publicName.trim()}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
              >
                <Save size={16} />
                <span>{saving ? 'Saving...' : 'Save changes'}</span>
              </button>

              <button
                type="button"
                onClick={cancelEditing}
                className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>

              {saveMessage && (
                <p className="text-sm text-slate-700">{saveMessage}</p>
              )}
            </div>
          </form>
        </section>
      )}

      <main>
        <section className="relative isolate overflow-hidden bg-slate-950">
          {cover && (
            <img
              src={cover}
              alt=""
              referrerPolicy="no-referrer"
              className="absolute inset-0 h-full w-full object-cover opacity-40"
            />
          )}

          <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/65 to-slate-900/30" />

          <div className="relative mx-auto flex min-h-[360px] max-w-7xl items-center px-5 py-16 md:min-h-[420px]">
            <div className="max-w-3xl">
              {businessLogo && (
                <img
                  src={businessLogo}
                  alt={`${storefront.public_name} logo`}
                  referrerPolicy="no-referrer"
                  className="mb-5 h-20 w-20 rounded-2xl border border-white/30 bg-white object-cover p-1"
                />
              )}

              <p className="mb-3 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-emerald-300">
                <Globe size={14} />
                <span>Growvia Shareable Business Profile</span>
              </p>

              <h1 className="text-4xl font-bold tracking-tight text-white md:text-5xl">
                {storefront.public_name}
              </h1>

              {storefront.introduction && (
                <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-200 md:text-lg">
                  {storefront.introduction}
                </p>
              )}

              {storefront.location && (
                <p className="mt-4 flex items-center gap-2 text-sm text-slate-200">
                  <MapPin size={16} />
                  <span>{storefront.location}</span>
                </p>
              )}

              <a
                href="#products"
                className="mt-7 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-emerald-500"
              >
                <span>Explore products</span>
                <Package size={16} />
              </a>
            </div>
          </div>
        </section>

        <section id="products" className="bg-slate-50 py-14">
          <div className="mx-auto max-w-7xl px-5">
            <div className="mb-8 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-emerald-700">
                  Product Catalogue
                </p>
                <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                  Explore our products
                </h2>
              </div>
              <p className="text-sm font-medium text-slate-500 tabular-nums">
                {products.length} {products.length === 1 ? 'listing' : 'listings'}
              </p>
            </div>

            {products.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
                <Package className="mx-auto h-10 w-10 text-slate-400" />

                <h3 className="mt-4 text-lg font-semibold text-slate-900">
                  No products available yet
                </h3>

                <p className="mt-2 text-sm text-slate-500">
                  Products added to this business website will appear here.
                </p>
              </div>
            ) : (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {products.map((product) => (
                  <article
                    key={product.id}
                    className="group overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:border-slate-300"
                  >
                    <div className="aspect-[4/3] overflow-hidden bg-slate-100">
                      {product.image ? (
                        <img
                          src={product.image}
                          alt={product.name}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-slate-300">
                          <Package size={44} strokeWidth={1.2} />
                        </div>
                      )}
                    </div>

                    <div className="p-4 sm:p-5 space-y-2">
                      {product.category && (
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
                          {product.category}
                        </p>
                      )}

                      <h3 className="text-base font-bold text-slate-900 line-clamp-2">
                        {product.name}
                      </h3>

                      {product.description && (
                        <p className="line-clamp-2 text-xs leading-relaxed text-slate-600">
                          {product.description}
                        </p>
                      )}

                      <div className="pt-2 flex items-center justify-between gap-2 border-t border-slate-100">
                        <span className="text-sm font-bold text-slate-900 tabular-nums">
                          {formatPrice(product.selling_price)}
                        </span>

                        <span className="text-[11px] font-semibold text-emerald-700">
                          {formatAvailability(product.availability_status)}
                        </span>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>

        {storefront.location && (
          <section className="mx-auto max-w-7xl px-5 py-12">
            <div className="flex items-start gap-4 rounded-2xl border border-slate-200 bg-white p-6">
              <div className="rounded-xl bg-emerald-50 p-3 text-emerald-700">
                <MapPin size={22} />
              </div>

              <div>
                <h2 className="text-base font-bold text-slate-900">Our location</h2>
                <p className="mt-1 text-sm text-slate-600">
                  {storefront.location}
                </p>
              </div>
            </div>
          </section>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-slate-950 px-5 py-8 text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
          <div>
            <p className="font-bold">{storefront.public_name}</p>
            <p className="mt-1 text-xs text-slate-400">
              Powered by Growvia · Smart Business Growth App
            </p>
          </div>

          <a
            href="/"
            className="inline-flex items-center gap-2 text-sm text-slate-300 hover:text-white"
          >
            <span>Discover Growvia</span>
            <ExternalLink size={14} />
          </a>
        </div>
      </footer>
    </div>
  );
}
