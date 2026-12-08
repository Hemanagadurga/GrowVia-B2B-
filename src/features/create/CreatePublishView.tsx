import { type FormEvent, useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  FileText,
  Megaphone,
  Package,
  Plus,
  Sparkles,
  Tag,
} from 'lucide-react';
import type { AppSection, FeedPostType } from '../../types/growviaApp';
import { useGrowviaApp } from '../app-state/GrowviaAppContext';
import { useAuth } from '../auth/AuthContext';
import { useBusinesses } from '../businesses/BusinessContext';
import { GROWVIA_ROLE_LABELS } from '../onboarding/activityDefinitions';

interface CreatePublishViewProps {
  onNavigate: (section: AppSection) => void;
}

type PublishCategory = 'post' | 'product' | 'offer' | 'promotion' | 'collaboration';

export function CreatePublishView({ onNavigate }: CreatePublishViewProps) {
  const { profile } = useAuth();
  const { activeBusiness } = useBusinesses();
  const {
    createFeedPost,
    saveRoleCatalogProduct,
    createCollaborationOpportunity,
  } = useGrowviaApp();

  const activeRole = profile?.active_role ?? 'retailer';
  const roleLabel = GROWVIA_ROLE_LABELS[activeRole as keyof typeof GROWVIA_ROLE_LABELS] || 'Business';

  const [category, setCategory] = useState<PublishCategory>('post');

  // Post / Offer / Promotion state
  const [postType, setPostType] = useState<FeedPostType>('promotion');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [offerBadge, setOfferBadge] = useState('');
  const [linkedProduct, setLinkedProduct] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Product state
  const [prodName, setProdName] = useState('');
  const [prodCategory, setProdCategory] = useState('Grocery & Spices');
  const [prodDesc, setProdDesc] = useState('');
  const [prodPrice, setProdPrice] = useState('');
  const [prodUnit, setProdUnit] = useState('kg');
  const [prodMoq, setProdMoq] = useState('10');
  const [prodLeadTime, setProdLeadTime] = useState('3–5 business days');

  // Collaboration state
  const [collabTitle, setCollabTitle] = useState('');
  const [collabCategory, setCollabCategory] = useState('Home & Lifestyle');
  const [collabDeliverables, setCollabDeliverables] = useState('');
  const [collabComp, setCollabComp] = useState('₹15,000 + Product Sample Kit');
  const [collabNiche, setCollabNiche] = useState('Retail & Unboxing Storytellers');

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (category === 'post' || category === 'offer' || category === 'promotion') {
      const pType: FeedPostType =
        category === 'offer' ? 'offer' : category === 'promotion' ? 'promotion' : postType;

      const res = createFeedPost({
        post_type: pType,
        title,
        body,
        offer_badge: offerBadge,
        linked_product_name: linkedProduct,
        image_url: imageUrl.trim() || null,
        business_id: activeBusiness?.id ?? null,
        business_name: activeBusiness?.business_name ?? `${roleLabel} Studio`,
        location: activeBusiness?.location ?? 'India',
        author_role: activeRole as any,
      });

      if (!res.ok) {
        setErrorMsg(res.errorMessage ?? 'Unable to publish update.');
        return;
      }
      setSuccessMsg('Successfully published to the Growvia Business Network feed.');
      setTitle('');
      setBody('');
      setOfferBadge('');
      setLinkedProduct('');
      setImageUrl('');
    } else if (category === 'product') {
      if (!activeBusiness) {
        setErrorMsg('Please select or create an active business profile before publishing products.');
        return;
      }
      const pPrice = Number(prodPrice);
      const pMoq = Number(prodMoq);

      const res = saveRoleCatalogProduct({
        businessId: activeBusiness.id,
        role: activeBusiness.role === 'manufacturer' ? 'manufacturer' : 'seller',
        input: {
          name: prodName,
          category: prodCategory,
          description: prodDesc,
          image_url: imageUrl.trim() || null,
          price: pPrice,
          unit_label: prodUnit,
          moq: pMoq,
          lead_time: prodLeadTime,
          specifications: '',
          is_published: true,
          is_promoted: false,
        },
      });

      if (!res.ok) {
        setErrorMsg(res.errorMessage ?? 'Unable to save product catalog item.');
        return;
      }
      setSuccessMsg(`Published product "${prodName}" to your catalog.`);
      setProdName('');
      setProdDesc('');
      setProdPrice('');
    } else if (category === 'collaboration') {
      const res = createCollaborationOpportunity({
        brand_name: activeBusiness?.business_name ?? `${roleLabel} Partner`,
        brand_role: activeRole as any,
        location: activeBusiness?.location ?? 'India',
        category: collabCategory,
        title: collabTitle,
        deliverables: collabDeliverables,
        compensation: collabComp,
        preferred_creator_niche: collabNiche,
      });

      if (!res.ok) {
        setErrorMsg(res.errorMessage ?? 'Unable to publish collaboration brief.');
        return;
      }
      setSuccessMsg('Published collaboration opportunity for creators.');
      setCollabTitle('');
      setCollabDeliverables('');
    }
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header Banner */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-4">
        <div className="flex items-center gap-2.5 text-emerald-800">
          <Sparkles className="h-5 w-5" />
          <span className="text-xs font-bold tracking-wide uppercase">
            Unified Business Publishing Hub
          </span>
        </div>
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Create &amp; Publish
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            Share business updates, showcase wholesale or storefront products, launch seasonal offers, or post creator collaboration briefs to grow your network.
          </p>
        </div>

        {/* Category Selector Tabs */}
        <div className="flex flex-wrap gap-2 pt-2">
          {[
            { id: 'post', label: 'Business Post', icon: FileText },
            { id: 'product', label: 'Product Listing', icon: Package },
            { id: 'offer', label: 'Offer & Announcement', icon: Tag },
            { id: 'promotion', label: 'Promotion', icon: Megaphone },
            { id: 'collaboration', label: 'Collaboration Brief', icon: Briefcase },
          ].map((item) => {
            const Icon = item.icon;
            const active = category === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setCategory(item.id as PublishCategory);
                  setErrorMsg(null);
                  setSuccessMsg(null);
                }}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition-all ${
                  active
                    ? 'bg-emerald-700 text-white shadow-sm'
                    : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Form Section */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
        {errorMsg && (
          <div className="mb-6 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs font-medium text-rose-800">
            {errorMsg}
          </div>
        )}
        {successMsg && (
          <div className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs font-semibold text-emerald-900 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {(category === 'post' || category === 'offer' || category === 'promotion') && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Headline <span className="text-rose-700">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. New Organic Spices Harvest Arriving This Week"
                    className="h-11 w-full rounded-xl border border-slate-300 px-3.5 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  />
                </div>
                {category === 'offer' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Offer Badge Tag
                    </label>
                    <input
                      type="text"
                      value={offerBadge}
                      onChange={(e) => setOfferBadge(e.target.value)}
                      placeholder="e.g. 15% Bulk Discount · MOQ 50kg"
                      className="h-11 w-full rounded-xl border border-slate-300 px-3.5 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                    />
                  </div>
                )}
                {category === 'promotion' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Featured Product / SKU Name
                    </label>
                    <input
                      type="text"
                      value={linkedProduct}
                      onChange={(e) => setLinkedProduct(e.target.value)}
                      placeholder="e.g. Premium Byadagi Chilli Powder"
                      className="h-11 w-full rounded-xl border border-slate-300 px-3.5 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Post Content <span className="text-rose-700">*</span>
                </label>
                <textarea
                  required
                  rows={4}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Share details about your stock, wholesale terms, business milestone, or commercial proposition..."
                  className="w-full rounded-xl border border-slate-300 p-3.5 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Image or Banner URL (Optional)
                </label>
                <input
                  type="url"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://images.unsplash.com/photo-..."
                  className="h-11 w-full rounded-xl border border-slate-300 px-3.5 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>
            </>
          )}

          {category === 'product' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Product Name <span className="text-rose-700">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={prodName}
                    onChange={(e) => setProdName(e.target.value)}
                    placeholder="e.g. Artisan Brass Cookware Set"
                    className="h-11 w-full rounded-xl border border-slate-300 px-3.5 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Category <span className="text-rose-700">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={prodCategory}
                    onChange={(e) => setProdCategory(e.target.value)}
                    placeholder="e.g. Home & Kitchenware"
                    className="h-11 w-full rounded-xl border border-slate-300 px-3.5 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Price (₹) <span className="text-rose-700">*</span>
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={prodPrice}
                    onChange={(e) => setProdPrice(e.target.value)}
                    placeholder="1250"
                    className="h-11 w-full rounded-xl border border-slate-300 px-3.5 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Unit Label <span className="text-rose-700">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={prodUnit}
                    onChange={(e) => setProdUnit(e.target.value)}
                    placeholder="kg, piece, carton"
                    className="h-11 w-full rounded-xl border border-slate-300 px-3.5 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Minimum Order Quantity (MOQ)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={prodMoq}
                    onChange={(e) => setProdMoq(e.target.value)}
                    placeholder="10"
                    className="h-11 w-full rounded-xl border border-slate-300 px-3.5 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Product Description
                </label>
                <textarea
                  rows={3}
                  value={prodDesc}
                  onChange={(e) => setProdDesc(e.target.value)}
                  placeholder="Describe material specs, durability, packaging, and dispatch timeline..."
                  className="w-full rounded-xl border border-slate-300 p-3.5 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>
            </>
          )}

          {category === 'collaboration' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Campaign Title <span className="text-rose-700">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={collabTitle}
                    onChange={(e) => setCollabTitle(e.target.value)}
                    placeholder="e.g. Unboxing & Storefront Review Campaign"
                    className="h-11 w-full rounded-xl border border-slate-300 px-3.5 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Preferred Creator Niche
                  </label>
                  <input
                    type="text"
                    value={collabNiche}
                    onChange={(e) => setCollabNiche(e.target.value)}
                    placeholder="e.g. Retail & Lifestyle Storytellers"
                    className="h-11 w-full rounded-xl border border-slate-300 px-3.5 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Deliverables &amp; Requirements <span className="text-rose-700">*</span>
                </label>
                <textarea
                  required
                  rows={3}
                  value={collabDeliverables}
                  onChange={(e) => setCollabDeliverables(e.target.value)}
                  placeholder="e.g. 1 Instagram Reel + 2 Stories featuring our wholesale product showcase..."
                  className="w-full rounded-xl border border-slate-300 p-3.5 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Compensation / Budget <span className="text-rose-700">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={collabComp}
                  onChange={(e) => setCollabComp(e.target.value)}
                  placeholder="e.g. ₹15,000 + Free Product Kit"
                  className="h-11 w-full rounded-xl border border-slate-300 px-3.5 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>
            </>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="inline-flex min-h-[44px] items-center rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-700 px-6 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800 shadow-sm"
            >
              <Plus className="h-4 w-4" />
              <span>Publish Now</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
