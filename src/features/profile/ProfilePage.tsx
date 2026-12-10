import { useMemo, useState, type ReactNode } from 'react';
import {
  Building2,
  Check,
  Copy,
  ExternalLink,
  Grid3X3,
  Image as ImageIcon,
  Info,
  MapPin,
  Package,
  Pencil,
} from 'lucide-react';
import type { BusinessProfile, GrowviaRole } from '../../types/growvia';
import type {
  FeedPost,
  RoleCatalogProduct,
} from '../../types/growviaApp';
import { useStorefrontSlug } from '../storefront/storefrontSlug';

interface ProfilePageProps {
  userId: string;
  displayName: string;
  email?: string;
  avatarUrl?: string;
  role: GrowviaRole;
  business: BusinessProfile | null;
  bio?: string;
  headline?: string;
  city?: string;
  posts: FeedPost[];
  products: RoleCatalogProduct[];
  partnersCount: number;
  onEditProfile?: () => void;
  onOpenPartners?: () => void;
  onOpenPost?: (post: FeedPost) => void;
}

type ProfileTab = 'posts' | 'products' | 'about';

export function ProfilePage({
  userId,
  displayName,
  avatarUrl,
  role,
  business,
  bio,
  headline,
  city,
  posts,
  products,
  partnersCount,
  onEditProfile,
  onOpenPartners,
  onOpenPost,
}: ProfilePageProps) {
  const [activeTab, setActiveTab] = useState<ProfileTab>('posts');
  const [copiedLink, setCopiedLink] = useState(false);
  const { slug: storefrontSlug } = useStorefrontSlug(business);

  function handleCopyShareLink() {
    if (!storefrontSlug || typeof window === 'undefined') return;
    const shareUrl = `${window.location.origin}/store/${storefrontSlug}`;
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(shareUrl);
    }
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 1800);
  }

  const userPosts = useMemo(
    () => posts.filter((post) => post.author_id === userId),
    [posts, userId]
  );

  const userProducts = useMemo(
    () => products.filter((product) => product.owner_id === userId),
    [products, userId]
  );

  const name = business?.business_name || displayName || 'Your Profile';
  const description =
    business?.introduction || bio || headline || 'Add your profile description.';
  const location = business?.location || city || 'Location not added';
  const profileImage = business?.logo || avatarUrl;
  const coverImage = business?.cover_image;

  return (
    <main className="mx-auto w-full max-w-6xl space-y-6 pb-10">
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="relative h-44 bg-gradient-to-r from-emerald-800 via-emerald-700 to-teal-600 sm:h-56">
          {coverImage && (
            <img
              src={coverImage}
              alt="Cover"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          )}
        </div>

        <div className="px-5 pb-6 sm:px-8">
          <div className="-mt-14 flex flex-wrap items-end justify-between gap-3">
            <div className="flex h-28 w-28 sm:h-32 sm:w-32 items-center justify-center overflow-hidden rounded-full border-4 border-white bg-slate-100 shadow-sm">
              {profileImage ? (
                <img
                  src={profileImage}
                  alt={name}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <Building2 size={40} className="text-slate-400" />
              )}
            </div>

            <div className="mb-1 flex flex-wrap items-center gap-2">
              {storefrontSlug && (
                <>
                  <button
                    type="button"
                    onClick={handleCopyShareLink}
                    className="inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
                  >
                    {copiedLink ? (
                      <>
                        <Check size={14} />
                        <span>Link Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy size={14} />
                        <span>Copy Share Link</span>
                      </>
                    )}
                  </button>
                  <a
                    href={`/store/${storefrontSlug}`}
                    className="inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                  >
                    <span>Web Profile</span>
                    <ExternalLink size={14} />
                  </a>
                </>
              )}
              <button
                type="button"
                onClick={onEditProfile}
                className="inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
              >
                <Pencil size={14} />
                <span>Edit profile</span>
              </button>
            </div>
          </div>

          <div className="mt-4">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {name}
            </h1>

            <p className="mt-0.5 text-sm font-medium capitalize text-emerald-700">
              {String(role).replaceAll('_', ' ')}
            </p>

            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600">
              {description}
            </p>

            <div className="mt-3 flex flex-wrap gap-4 text-xs font-medium text-slate-500">
              {business?.category && (
                <span className="flex items-center gap-1.5">
                  <Building2 size={14} />
                  {business.category}
                </span>
              )}

              <span className="flex items-center gap-1.5">
                <MapPin size={14} />
                {location}
              </span>
            </div>

            <div className="mt-5 flex flex-wrap gap-6 text-sm tabular-nums">
              <span>
                <strong className="text-slate-900">{userPosts.length}</strong>{' '}
                <span className="text-slate-500">Posts</span>
              </span>

              <span>
                <strong className="text-slate-900">{userProducts.length}</strong>{' '}
                <span className="text-slate-500">Products</span>
              </span>

              <button
                type="button"
                onClick={onOpenPartners}
                className="hover:underline"
              >
                <strong className="text-slate-900">{partnersCount}</strong>{' '}
                <span className="text-slate-500">Partners</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="flex border-b border-slate-200">
          <Tab
            active={activeTab === 'posts'}
            onClick={() => setActiveTab('posts')}
            icon={<Grid3X3 size={16} />}
          >
            Posts
          </Tab>

          <Tab
            active={activeTab === 'products'}
            onClick={() => setActiveTab('products')}
            icon={<Package size={16} />}
          >
            Products
          </Tab>

          <Tab
            active={activeTab === 'about'}
            onClick={() => setActiveTab('about')}
            icon={<Info size={16} />}
          >
            About
          </Tab>
        </div>

        <div className="p-5 sm:p-8">
          {activeTab === 'posts' &&
            (userPosts.length === 0 ? (
              <EmptyState
                title="No posts yet"
                description="Your published posts will appear here."
              />
            ) : (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {userPosts.map((post) => (
                  <button
                    key={post.id}
                    type="button"
                    onClick={() => onOpenPost?.(post)}
                    className="overflow-hidden rounded-xl border border-slate-200 bg-white text-left transition hover:border-slate-300"
                  >
                    {post.image_url ? (
                      <img
                        src={post.image_url}
                        alt={post.title}
                        referrerPolicy="no-referrer"
                        className="aspect-[4/3] w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-36 items-center justify-center bg-slate-50 text-slate-400">
                        <ImageIcon size={28} />
                      </div>
                    )}

                    <div className="p-4">
                      <h3 className="font-semibold text-slate-900 line-clamp-2">
                        {post.title || 'Untitled post'}
                      </h3>

                      {post.body && (
                        <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-slate-600">
                          {post.body}
                        </p>
                      )}

                      <div className="mt-3 flex justify-between text-[11px] text-slate-400 tabular-nums">
                        <span className="capitalize">
                          {post.post_type || 'Post'}
                        </span>
                        <span>
                          {post.created_at
                            ? new Date(post.created_at).toLocaleDateString()
                            : ''}
                        </span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            ))}

          {activeTab === 'products' &&
            (userProducts.length === 0 ? (
              <EmptyState
                title="No products yet"
                description="Your published products will appear here."
              />
            ) : (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {userProducts.map((product) => (
                  <article
                    key={product.id}
                    className="overflow-hidden rounded-xl border border-slate-200 bg-white"
                  >
                    {product.image_url ? (
                      <img
                        src={product.image_url}
                        alt={product.name}
                        referrerPolicy="no-referrer"
                        className="aspect-[4/3] w-full object-cover"
                      />
                    ) : (
                      <div className="flex aspect-[4/3] items-center justify-center bg-slate-50 text-slate-400">
                        <Package size={32} />
                      </div>
                    )}

                    <div className="p-4">
                      <h3 className="font-semibold text-slate-900 line-clamp-2">
                        {product.name}
                      </h3>

                      <p className="mt-1 text-xs text-slate-500">
                        {product.category}
                        {product.subcategory ? ` · ${product.subcategory}` : ''}
                      </p>

                      {product.description && (
                        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600">
                          {product.description}
                        </p>
                      )}

                      {product.price != null && (
                        <p className="mt-3 text-sm font-bold text-emerald-700 tabular-nums">
                          ₹{product.price}
                          {product.unit_label ? ` / ${product.unit_label}` : ''}
                        </p>
                      )}

                      {product.moq != null && (
                        <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                          Minimum order: {product.moq}
                        </p>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            ))}

          {activeTab === 'about' && (
            <div className="max-w-2xl space-y-5">
              <AboutItem label="Name" value={name} />
              <AboutItem
                label="Role"
                value={String(role).replaceAll('_', ' ')}
              />
              <AboutItem label="Business category" value={business?.category} />
              <AboutItem label="Description" value={description} />
              <AboutItem label="Location" value={location} />
            </div>
          )}
        </div>
      </section>
    </main>
  );
}

function Tab({
  active,
  onClick,
  icon,
  children,
}: {
  active: boolean;
  onClick: () => void;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex min-h-[44px] flex-1 items-center justify-center gap-2 border-b-2 px-4 py-3 text-xs sm:text-sm font-semibold transition-colors ${
        active
          ? 'border-emerald-700 text-emerald-800'
          : 'border-transparent text-slate-500 hover:bg-slate-50 hover:text-slate-800'
      }`}
    >
      {icon}
      <span>{children}</span>
    </button>
  );
}

function EmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="flex flex-col items-center py-12 text-center">
      <div className="mb-3 rounded-xl bg-slate-100 p-3.5 text-slate-400">
        <Package size={26} />
      </div>
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      <p className="mt-1 text-xs text-slate-500">{description}</p>
    </div>
  );
}

function AboutItem({
  label,
  value,
}: {
  label: string;
  value?: string | null;
}) {
  return (
    <div className="border-b border-slate-100 pb-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
        {label}
      </p>
      <p className="mt-1 text-sm text-slate-800">{value || 'Not added'}</p>
    </div>
  );
}
