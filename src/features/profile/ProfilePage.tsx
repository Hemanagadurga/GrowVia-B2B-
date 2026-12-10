
import { useMemo, useState, type ReactNode } from 'react';
import {
  MapPin,
  Pencil,
  Grid3X3,
  Package,
  Info,
  Building2,
  Image as ImageIcon,
} from 'lucide-react';

import type { BusinessProfile, GrowviaRole } from '../../types/growvia';
import type {
  FeedPost,
  RoleCatalogProduct,
} from '../../types/growviaApp';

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

  const userPosts = useMemo(
    () => posts.filter((post) => post.author_id === userId),
    [posts, userId],
  );

  const userProducts = useMemo(
    () => products.filter((product) => product.owner_id === userId),
    [products, userId],
  );

  const name = business?.business_name || displayName || 'Your Profile';
  const description =
    business?.introduction || bio || headline || 'Add your profile description.';
  const location = business?.location || city || 'Location not added';
  const profileImage = business?.logo || avatarUrl;
  const coverImage = business?.cover_image;

  return (
    <main className="mx-auto w-full max-w-6xl space-y-6 pb-10">
      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="relative h-48 bg-gradient-to-r from-emerald-700 via-green-600 to-teal-400 sm:h-64">
          {coverImage && (
            <img
              src={coverImage}
              alt="Cover"
              className="h-full w-full object-cover"
            />
          )}
        </div>

        <div className="px-5 pb-6 sm:px-8">
          <div className="-mt-16 flex items-end justify-between">
            <div className="flex h-32 w-32 items-center justify-center overflow-hidden rounded-full border-4 border-white bg-gray-100 shadow-md">
              {profileImage ? (
                <img
                  src={profileImage}
                  alt={name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <Building2 size={42} className="text-gray-400" />
              )}
            </div>

            <button
              onClick={onEditProfile}
              className="mb-2 flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold hover:bg-gray-50"
            >
              <Pencil size={16} />
              Edit profile
            </button>
          </div>

          <div className="mt-4">
            <h1 className="text-2xl font-bold text-gray-900">{name}</h1>

            <p className="mt-1 text-sm font-medium capitalize text-emerald-700">
              {String(role).replaceAll('_', ' ')}
            </p>

            <p className="mt-3 max-w-2xl text-sm leading-6 text-gray-600">
              {description}
            </p>

            <div className="mt-3 flex flex-wrap gap-4 text-sm text-gray-500">
              {business?.category && (
                <span className="flex items-center gap-1.5">
                  <Building2 size={15} />
                  {business.category}
                </span>
              )}

              <span className="flex items-center gap-1.5">
                <MapPin size={15} />
                {location}
              </span>
            </div>

            <div className="mt-5 flex flex-wrap gap-6 text-sm">
              <span>
                <strong>{userPosts.length}</strong>{' '}
                <span className="text-gray-500">Posts</span>
              </span>

              <span>
                <strong>{userProducts.length}</strong>{' '}
                <span className="text-gray-500">Products</span>
              </span>

              <button onClick={onOpenPartners} className="hover:underline">
                <strong>{partnersCount}</strong>{' '}
                <span className="text-gray-500">Partners</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
        <div className="flex border-b border-gray-200">
          <Tab
            active={activeTab === 'posts'}
            onClick={() => setActiveTab('posts')}
            icon={<Grid3X3 size={17} />}
          >
            Posts
          </Tab>

          <Tab
            active={activeTab === 'products'}
            onClick={() => setActiveTab('products')}
            icon={<Package size={17} />}
          >
            Products
          </Tab>

          <Tab
            active={activeTab === 'about'}
            onClick={() => setActiveTab('about')}
            icon={<Info size={17} />}
          >
            About
          </Tab>
        </div>

        <div className="p-5 sm:p-8">
          {activeTab === 'posts' && (
            userPosts.length === 0 ? (
              <EmptyState
                title="No posts yet"
                description="Your published posts will appear here."
              />
            ) : (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {userPosts.map((post) => (
                  <button
                    key={post.id}
                    onClick={() => onOpenPost?.(post)}
                    className="overflow-hidden rounded-xl border border-gray-200 text-left transition hover:shadow-md"
                  >
                    {post.image_url ? (
                      <img
                        src={post.image_url}
                        alt={post.title}
                        className="h-48 w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-36 items-center justify-center bg-gray-50 text-gray-400">
                        <ImageIcon size={30} />
                      </div>
                    )}

                    <div className="p-4">
                      <h3 className="font-semibold text-gray-900">
                        {post.title || 'Untitled post'}
                      </h3>

                      {post.body && (
                        <p className="mt-2 line-clamp-3 text-sm text-gray-500">
                          {post.body}
                        </p>
                      )}

                      <div className="mt-3 flex justify-between text-xs text-gray-400">
                        <span>{post.post_type || 'Post'}</span>
                        <span>{post.created_at ? new Date(post.created_at).toLocaleDateString() : ''}</span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )
          )}

          {activeTab === 'products' && (
            userProducts.length === 0 ? (
              <EmptyState
                title="No products yet"
                description="Your published products will appear here."
              />
            ) : (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {userProducts.map((product) => (
                  <article
                    key={product.id}
                    className="overflow-hidden rounded-xl border border-gray-200"
                  >
                    {product.image_url ? (
                      <img
                        src={product.image_url}
                        alt={product.name}
                        className="h-48 w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-48 items-center justify-center bg-gray-50 text-gray-400">
                        <Package size={34} />
                      </div>
                    )}

                    <div className="p-4">
                      <h3 className="font-semibold text-gray-900">
                        {product.name}
                      </h3>

                      <p className="mt-1 text-sm text-gray-500">
                        {product.category}
                        {product.subcategory ? ` · ${product.subcategory}` : ''}
                      </p>

                      {product.description && (
                        <p className="mt-2 line-clamp-2 text-sm text-gray-600">
                          {product.description}
                        </p>
                      )}

                      {product.price != null && (
                        <p className="mt-3 font-bold text-emerald-700">
                          ₹{product.price}
                          {product.unit_label ? ` / ${product.unit_label}` : ''}
                        </p>
                      )}

                      {product.moq != null && (
                        <p className="mt-1 text-xs text-gray-500">
                          Minimum order: {product.moq}
                        </p>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )
          )}

          {activeTab === 'about' && (
            <div className="max-w-2xl space-y-5">
              <AboutItem label="Name" value={name} />
              <AboutItem label="Role" value={String(role).replaceAll('_', ' ')} />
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
      onClick={onClick}
      className={`flex flex-1 items-center justify-center gap-2 border-b-2 px-4 py-4 text-sm font-semibold ${
        active
          ? 'border-emerald-600 text-emerald-700'
          : 'border-transparent text-gray-500 hover:bg-gray-50'
      }`}
    >
      {icon}
      {children}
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
    <div className="flex flex-col items-center py-14 text-center">
      <div className="mb-4 rounded-full bg-gray-100 p-4 text-gray-400">
        <Package size={28} />
      </div>
      <h3 className="font-semibold text-gray-800">{title}</h3>
      <p className="mt-2 text-sm text-gray-500">{description}</p>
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
    <div className="border-b border-gray-100 pb-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
        {label}
      </p>
      <p className="mt-1 text-sm text-gray-800">{value || 'Not added'}</p>
    </div>
  );
}
