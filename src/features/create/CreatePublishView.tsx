import { type FormEvent, useEffect, useState } from 'react';
import {
  Briefcase,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileText,
  Heart,
  Image as ImageIcon,
  Loader2,
  Megaphone,
  MessageSquare,
  Package,
  Plus,
  Star,
  Tag,
  X,
} from 'lucide-react';
import {
  DEMO_PRODUCT_CATEGORIES,
  PRODUCT_AUDIENCE_LABELS,
  PRODUCT_AUDIENCE_VISIBILITIES,
  PRODUCT_AVAILABILITY_STATUSES,
  type ProductAudienceVisibility,
  type ProductAvailabilityStatus,
} from '../../types/demoMarketplace';
import type { AppSection, FeedPostType } from '../../types/growviaApp';
import { useGrowviaApp } from '../app-state/GrowviaAppContext';
import { useAuth } from '../auth/AuthContext';
import { useBusinesses } from '../businesses/BusinessContext';
import { BackButton } from '../common/BackButton';
import { DEMO_PRODUCT_IMAGE_PRESETS } from '../marketplace/demoMarketplaceSeed';
import { ProductPhotoCaptureField } from '../marketplace/ProductPhotoCaptureField';
import { GROWVIA_ROLE_LABELS } from '../onboarding/activityDefinitions';

interface CreatePublishViewProps {
  onNavigate: (section: AppSection) => void;
  onBack?: () => void;
}

type PublishCategory =
  | 'post'
  | 'product'
  | 'offer'
  | 'promotion'
  | 'collaboration'
  | 'customer_photo'
  | 'customer_appreciation'
  | 'customer_feedback';

export function CreatePublishView({ onNavigate, onBack }: CreatePublishViewProps) {
  const { profile } = useAuth();
  const { activeBusiness } = useBusinesses();
  const {
    createFeedPost,
    saveRoleCatalogProduct,
    createCollaborationOpportunity,
  } = useGrowviaApp();

  const activeRole = profile?.active_role ?? 'retailer';
  const isCustomer = activeRole === 'customer';
  const roleLabel =
    GROWVIA_ROLE_LABELS[activeRole as keyof typeof GROWVIA_ROLE_LABELS] ||
    'Business';

  const canListCatalogProduct =
    activeRole === 'retailer' ||
    activeRole === 'wholesaler' ||
    activeRole === 'seller' ||
    activeRole === 'manufacturer';

  const canPublishCollabBrief =
    activeRole === 'wholesaler' ||
    activeRole === 'seller' ||
    activeRole === 'manufacturer' ||
    activeRole === 'retailer';

  const [category, setCategory] = useState<PublishCategory>(() =>
    isCustomer ? 'customer_photo' : canListCatalogProduct ? 'product' : 'post'
  );

  // Keep category aligned if role changes while mounted
  useEffect(() => {
    if (isCustomer) {
      setCategory('customer_photo');
    } else if (
      category === 'customer_photo' ||
      category === 'customer_appreciation' ||
      category === 'customer_feedback'
    ) {
      setCategory(canListCatalogProduct ? 'product' : 'post');
    }
  }, [canListCatalogProduct, isCustomer]);

  // Post / Offer / Promotion / Customer share state
  const [postType] = useState<FeedPostType>('update');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [offerBadge, setOfferBadge] = useState('');
  const [linkedProduct, setLinkedProduct] = useState('');
  const [optionalRating, setOptionalRating] = useState<number>(0);
  const [imageUrl, setImageUrl] = useState('');
  const [postPhotoDataUrl, setPostPhotoDataUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Product state
  const [prodName, setProdName] = useState('');
  const [prodCategory, setProdCategory] = useState<string>(
    DEMO_PRODUCT_CATEGORIES[0]
  );
  const [prodSubcategory, setProdSubcategory] = useState('');
  const [prodDesc, setProdDesc] = useState('');
  const [prodSellingPrice, setProdSellingPrice] = useState('');
  const [prodWholesalePrice, setProdWholesalePrice] = useState('');
  const [prodMoq, setProdMoq] = useState('10');
  const [prodStock, setProdStock] = useState('');
  const [prodBulkPricing, setProdBulkPricing] = useState('');
  const [prodAvailability, setProdAvailability] =
    useState<ProductAvailabilityStatus>('Ready to Ship');
  const [prodVisibility, setProdVisibility] =
    useState<ProductAudienceVisibility>('public');
  const [prodAdvancedOpen, setProdAdvancedOpen] = useState(false);
  const [prodImageValue, setProdImageValue] = useState<string>(
    DEMO_PRODUCT_IMAGE_PRESETS[0].id
  );
  const [prodFile, setProdFile] = useState<File | null>(null);
  const [prodFilePreview, setProdFilePreview] = useState<string | null>(null);

  // Collaboration state
  const [collabTitle, setCollabTitle] = useState('');
  const [collabCategory] = useState('Home & Lifestyle');
  const [collabDeliverables, setCollabDeliverables] = useState('');
  const [collabComp, setCollabComp] = useState('₹15,000 + Product Sample Kit');
  const [collabNiche, setCollabNiche] = useState(
    'Retail & Unboxing Storytellers'
  );

  useEffect(() => {
    return () => {
      if (prodFilePreview) {
        URL.revokeObjectURL(prodFilePreview);
      }
    };
  }, [prodFilePreview]);

  function handleSelectProductFile(file: File | null) {
    if (prodFilePreview) {
      URL.revokeObjectURL(prodFilePreview);
    }
    setProdFile(file);
    setProdFilePreview(file ? URL.createObjectURL(file) : null);
  }

  function handleFeedPhotoUpload(file: File | null) {
    if (!file) {
      setPostPhotoDataUrl(null);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPostPhotoDataUrl(reader.result);
        setImageUrl('');
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (
      category === 'customer_photo' ||
      category === 'customer_appreciation' ||
      category === 'customer_feedback'
    ) {
      const badgeLabel =
        category === 'customer_photo'
          ? 'Experience Share'
          : category === 'customer_appreciation'
            ? 'Customer Appreciation'
            : optionalRating > 0
              ? `Customer Feedback · ${optionalRating}/5 ★`
              : 'Customer Feedback';

      const displayName =
        profile?.display_name?.trim() || 'Growvia Customer';

      const res = createFeedPost({
        post_type: 'update',
        title,
        body,
        offer_badge: badgeLabel,
        linked_product_name: linkedProduct,
        image_url: postPhotoDataUrl || imageUrl.trim() || null,
        business_id: null,
        business_name: displayName,
        location: 'Community Share',
        author_role: 'customer',
      });

      if (!res.ok) {
        setErrorMsg(res.errorMessage ?? 'Unable to share post.');
        return;
      }
      setSuccessMsg('Shared with the Growvia community and Home feed.');
      setTitle('');
      setBody('');
      setLinkedProduct('');
      setOptionalRating(0);
      setImageUrl('');
      setPostPhotoDataUrl(null);
    } else if (
      category === 'post' ||
      category === 'offer' ||
      category === 'promotion'
    ) {
      const pType: FeedPostType =
        category === 'offer'
          ? 'offer'
          : category === 'promotion'
            ? 'promotion'
            : postType;

      const res = createFeedPost({
        post_type: pType,
        title,
        body,
        offer_badge: offerBadge,
        linked_product_name: linkedProduct,
        image_url: postPhotoDataUrl || imageUrl.trim() || null,
        business_id: activeBusiness?.id ?? null,
        business_name: activeBusiness?.business_name ?? `${roleLabel} Studio`,
        location: activeBusiness?.location ?? 'India',
        author_role: activeRole as any,
      });

      if (!res.ok) {
        setErrorMsg(res.errorMessage ?? 'Unable to publish update.');
        return;
      }
      setSuccessMsg('Shared to your Growvia Home business feed.');
      setTitle('');
      setBody('');
      setOfferBadge('');
      setLinkedProduct('');
      setImageUrl('');
      setPostPhotoDataUrl(null);
    } else if (category === 'product') {
      if (!activeBusiness) {
        setErrorMsg(
          'Please select or create an active business profile before publishing products.'
        );
        return;
      }

      if (
        activeBusiness.role !== 'retailer' &&
        activeBusiness.role !== 'wholesaler' &&
        activeBusiness.role !== 'seller' &&
        activeBusiness.role !== 'manufacturer'
      ) {
        setErrorMsg(
          'Switch to a Retailer, Wholesaler, Seller, or Manufacturer business profile to publish catalog products.'
        );
        return;
      }

      const pPrice = Number(prodSellingPrice);
      const pWholesalePrice = prodWholesalePrice.trim()
        ? Number(prodWholesalePrice)
        : null;
      const pMoq = Number(prodMoq);
      const pStock = prodStock.trim() ? Number(prodStock) : null;
      const resolvedImageUrl = prodImageValue.trim() || null;

      setSubmitting(true);
      const res = await saveRoleCatalogProduct({
        businessId: activeBusiness.id,
        role: activeBusiness.role,
        input: {
          name: prodName,
          category: prodCategory,
          subcategory: prodSubcategory.trim() || null,
          product_type:
            activeBusiness.role === 'wholesaler'
              ? 'wholesale'
              : activeBusiness.role === 'manufacturer'
                ? 'oem'
                : 'retail',
          description: prodDesc,
          image_url: resolvedImageUrl,
          image_file: prodFile,
          price: pPrice,
          selling_price: pPrice,
          wholesale_price: pWholesalePrice,
          unit_label: 'unit',
          moq: Number.isInteger(pMoq) ? pMoq : NaN,
          bulk_pricing: prodBulkPricing.trim() || null,
          stock_quantity:
            pStock === null ? null : Number.isInteger(pStock) ? pStock : NaN,
          availability_status: prodAvailability,
          audience_visibility: prodVisibility,
          lead_time: prodAvailability,
          specifications: prodBulkPricing.trim(),
          is_published: prodVisibility !== 'private',
          is_promoted: false,
        },
      });
      setSubmitting(false);

      if (!res.ok) {
        setErrorMsg(res.errorMessage ?? 'Unable to save product catalog item.');
        return;
      }
      setSuccessMsg(
        `Published "${prodName}" for ${activeBusiness.business_name}.`
      );
      setProdName('');
      setProdSubcategory('');
      setProdDesc('');
      setProdSellingPrice('');
      setProdWholesalePrice('');
      setProdStock('');
      setProdBulkPricing('');
      setProdImageValue(DEMO_PRODUCT_IMAGE_PRESETS[0].id);
      handleSelectProductFile(null);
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

  const isCustomerShareMode =
    category === 'customer_photo' ||
    category === 'customer_appreciation' ||
    category === 'customer_feedback';

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between gap-2">
        <BackButton
          label="Back"
          onClick={onBack ?? (() => onNavigate('dashboard'))}
        />
      </div>

      {/* Header Banner */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7 space-y-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
            {isCustomer ? 'Add / Share with Growvia' : 'Add to Business'}
          </p>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            {isCustomer
              ? 'Share a product photo, appreciate a shop, or add feedback'
              : 'Add a product, create an offer, or share a business update'}
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            {isCustomer
              ? 'Upload an unboxing or storefront photo, highlight a business you enjoyed, or leave optional written feedback—no review is required.'
              : 'Capture product photos from your phone camera or gallery, announce deals to your Growvia Home feed, or invite creators to collaborate.'}
          </p>
        </div>

        {/* Category Selector Tabs (scrollable on mobile, 44px touch targets) */}
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible">
          {(isCustomer
            ? [
                {
                  id: 'customer_photo',
                  label: 'Photo & Experience',
                  icon: Camera,
                },
                {
                  id: 'customer_appreciation',
                  label: 'Appreciation',
                  icon: Heart,
                },
                {
                  id: 'customer_feedback',
                  label: 'Feedback / Review (Optional)',
                  icon: MessageSquare,
                },
              ]
            : [
                ...(canListCatalogProduct
                  ? [{ id: 'product', label: 'Product & Photo', icon: Package }]
                  : []),
                { id: 'post', label: 'Business Update', icon: FileText },
                { id: 'offer', label: 'Create Offer', icon: Tag },
                { id: 'promotion', label: 'Promotion', icon: Megaphone },
                ...(canPublishCollabBrief
                  ? [
                      {
                        id: 'collaboration',
                        label: 'Collab Brief',
                        icon: Briefcase,
                      },
                    ]
                  : []),
              ]
          ).map((item) => {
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
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-emerald-700 text-white shadow-xs'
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
          <div
            role="alert"
            className="mb-6 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs font-medium text-rose-800"
          >
            {errorMsg}
          </div>
        )}
        {successMsg && (
          <div
            role="status"
            className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs font-semibold text-emerald-900 flex flex-wrap items-center justify-between gap-3"
          >
            <span className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
              <span>{successMsg}</span>
            </span>
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="inline-flex min-h-[34px] items-center rounded-lg bg-emerald-700 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              View on Home
            </button>
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
          {(category === 'post' ||
            category === 'offer' ||
            category === 'promotion' ||
            isCustomerShareMode) && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {isCustomerShareMode ? 'Share Title' : 'Headline'}{' '}
                    <span className="text-rose-700">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={
                      category === 'customer_appreciation'
                        ? 'e.g. Loved the brassware packaging from CraftHome'
                        : category === 'customer_feedback'
                          ? 'e.g. Quick delivery & genuine cotton texture'
                          : isCustomerShareMode
                            ? 'e.g. Unboxing my local spice order'
                            : 'e.g. New Organic Spices Harvest Arriving This Week'
                    }
                    className="h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  />
                </div>
                {category === 'offer' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Offer highlight note
                    </label>
                    <input
                      type="text"
                      value={offerBadge}
                      onChange={(e) => setOfferBadge(e.target.value)}
                      placeholder="e.g. 15% Bulk Discount · MOQ 50kg"
                      className="h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                    />
                  </div>
                )}
                {(category === 'promotion' || isCustomerShareMode) && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      {isCustomerShareMode
                        ? 'Product or Shop Name (Optional)'
                        : 'Featured Product / SKU Name'}
                    </label>
                    <input
                      type="text"
                      value={linkedProduct}
                      onChange={(e) => setLinkedProduct(e.target.value)}
                      placeholder={
                        isCustomerShareMode
                          ? 'e.g. CraftHome Direct or Brass Tiffin Box'
                          : 'e.g. Premium Byadagi Chilli Powder'
                      }
                      className="h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                    />
                  </div>
                )}
              </div>

              {category === 'customer_feedback' && (
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700">
                    Optional Rating (leave unset if just sharing a note)
                  </span>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() =>
                          setOptionalRating((prev) =>
                            prev === star ? 0 : star
                          )
                        }
                        aria-label={`Rate ${star} out of 5`}
                        aria-pressed={optionalRating >= star}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white hover:bg-amber-50"
                      >
                        <Star
                          className={`h-4 w-4 ${
                            optionalRating >= star
                              ? 'fill-amber-500 text-amber-500'
                              : 'text-slate-300'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {category === 'offer'
                    ? 'Offer Details'
                    : category === 'promotion'
                      ? 'Promotion Details'
                      : category === 'customer_appreciation'
                        ? 'Appreciation Note'
                        : category === 'customer_feedback'
                          ? 'Your Experience or Feedback'
                          : category === 'customer_photo'
                            ? 'Caption / Story'
                            : 'Business Update Details'}{' '}
                  <span className="text-rose-700">*</span>
                </label>
                <textarea
                  required
                  rows={4}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder={
                    isCustomerShareMode
                      ? 'Share what you liked about this product or local business...'
                      : 'Share details about your stock, wholesale terms, business milestone, or commercial proposition...'
                  }
                  className="w-full rounded-xl border border-slate-300 p-3.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>

              {/* Mobile Photo Attachment for Updates, Offers & Promotions */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                <p className="text-xs font-semibold text-slate-800">
                  Add a Photo or Visual (Optional)
                </p>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <label className="flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-emerald-700 bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800">
                    <Camera className="h-4 w-4" />
                    <span>Take Photo</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={(e) => {
                        handleFeedPhotoUpload(e.target.files?.[0] ?? null);
                        e.target.value = '';
                      }}
                      className="sr-only"
                    />
                  </label>
                  <label className="flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100">
                    <ImageIcon className="h-4 w-4 text-emerald-700" />
                    <span>Choose from Gallery</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      onChange={(e) => {
                        handleFeedPhotoUpload(e.target.files?.[0] ?? null);
                        e.target.value = '';
                      }}
                      className="sr-only"
                    />
                  </label>
                </div>

                {postPhotoDataUrl ? (
                  <div className="relative overflow-hidden rounded-xl border border-emerald-200 bg-white">
                    <img
                      src={postPhotoDataUrl}
                      alt="Post photo preview"
                      className="aspect-[16/9] max-h-48 w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setPostPhotoDataUrl(null)}
                      aria-label="Remove attached photo"
                      className="absolute right-2 top-2 flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl bg-slate-900/75 text-white"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <input
                    type="url"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="Or paste an image URL https://..."
                    className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  />
                )}
              </div>
            </>
          )}

          {category === 'product' && (
            <>
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-700">
                Publishing under:{' '}
                <span className="font-semibold text-slate-900">
                  {activeBusiness
                    ? `${activeBusiness.business_name} (${activeBusiness.role})`
                    : 'No active business selected'}
                </span>
              </div>

              {/* Essential Product Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Product Name <span className="text-rose-700">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={prodName}
                    onChange={(e) => setProdName(e.target.value)}
                    placeholder="e.g. Artisan Brass Cookware Set"
                    className="h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Main Listed Price (₹) <span className="text-rose-700">*</span>
                  </label>
                  <input
                    type="number"
                    required
                    min="0.01"
                    step="0.01"
                    value={prodSellingPrice}
                    onChange={(e) => setProdSellingPrice(e.target.value)}
                    placeholder="1250"
                    className="h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 tabular-nums focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Category <span className="text-rose-700">*</span>
                  </label>
                  <select
                    value={prodCategory}
                    onChange={(e) => setProdCategory(e.target.value)}
                    className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  >
                    {DEMO_PRODUCT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Offer / Bulk Discount Note (Optional)
                  </label>
                  <input
                    type="text"
                    value={prodBulkPricing}
                    onChange={(e) => setProdBulkPricing(e.target.value)}
                    placeholder="e.g., 50+ units: ₹900 · Introductory wholesale rate"
                    className="h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  />
                </div>
              </div>

              {/* Smartphone Camera & Gallery Image Upload */}
              <ProductPhotoCaptureField
                selectedFile={prodFile}
                filePreviewUrl={prodFilePreview}
                imageUrl={prodImageValue}
                storageBucketLabel={
                  prodVisibility === 'private'
                    ? 'private-product-images'
                    : 'product-images'
                }
                onSelectFile={handleSelectProductFile}
                onChangeImageUrl={(nextUrl) => setProdImageValue(nextUrl)}
              />

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Product Description
                </label>
                <textarea
                  rows={2}
                  value={prodDesc}
                  onChange={(e) => setProdDesc(e.target.value)}
                  placeholder="Describe material specs, packaging, and dispatch timeline..."
                  className="w-full rounded-xl border border-slate-300 p-3.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>

              {/* Collapsible Wholesale Terms, Inventory & Visibility */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/50">
                <button
                  type="button"
                  onClick={() => setProdAdvancedOpen((prev) => !prev)}
                  aria-expanded={prodAdvancedOpen}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50 rounded-xl"
                >
                  <div>
                    <p className="text-xs font-semibold text-slate-900">
                      Wholesale Terms, Inventory &amp; Visibility
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      MOQ {prodMoq || '10'} · {prodAvailability} ·{' '}
                      {PRODUCT_AUDIENCE_LABELS[prodVisibility]}
                    </p>
                  </div>
                  {prodAdvancedOpen ? (
                    <ChevronUp className="h-4 w-4 shrink-0 text-slate-500" />
                  ) : (
                    <ChevronDown className="h-4 w-4 shrink-0 text-slate-500" />
                  )}
                </button>

                {prodAdvancedOpen && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-slate-200 bg-white p-4 rounded-b-xl">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Optional Wholesale Price (₹)
                      </label>
                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={prodWholesalePrice}
                        onChange={(e) => setProdWholesalePrice(e.target.value)}
                        placeholder="950"
                        className="h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 tabular-nums focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Minimum Order Quantity (MOQ)
                      </label>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={prodMoq}
                        onChange={(e) => setProdMoq(e.target.value)}
                        placeholder="10"
                        className="h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 tabular-nums focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Availability Status
                      </label>
                      <select
                        value={prodAvailability}
                        onChange={(e) =>
                          setProdAvailability(
                            e.target.value as ProductAvailabilityStatus
                          )
                        }
                        className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                      >
                        {PRODUCT_AVAILABILITY_STATUSES.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Audience Visibility
                      </label>
                      <select
                        value={prodVisibility}
                        onChange={(e) =>
                          setProdVisibility(
                            e.target.value as ProductAudienceVisibility
                          )
                        }
                        className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                      >
                        {PRODUCT_AUDIENCE_VISIBILITIES.map((vis) => (
                          <option key={vis} value={vis}>
                            {PRODUCT_AUDIENCE_LABELS[vis]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Subcategory (Optional)
                      </label>
                      <input
                        type="text"
                        value={prodSubcategory}
                        onChange={(e) => setProdSubcategory(e.target.value)}
                        placeholder="e.g. Organic Spices"
                        className="h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Stock Quantity (Optional)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={prodStock}
                        onChange={(e) => setProdStock(e.target.value)}
                        placeholder="500"
                        className="h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 tabular-nums focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                      />
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {category === 'collaboration' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Campaign Title <span className="text-rose-700">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={collabTitle}
                    onChange={(e) => setCollabTitle(e.target.value)}
                    placeholder="e.g. Unboxing & Storefront Review Campaign"
                    className="h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Preferred Creator Niche
                  </label>
                  <input
                    type="text"
                    value={collabNiche}
                    onChange={(e) => setCollabNiche(e.target.value)}
                    placeholder="e.g. Retail & Lifestyle Storytellers"
                    className="h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Deliverables &amp; Requirements{' '}
                  <span className="text-rose-700">*</span>
                </label>
                <textarea
                  required
                  rows={3}
                  value={collabDeliverables}
                  onChange={(e) => setCollabDeliverables(e.target.value)}
                  placeholder="e.g. 1 Instagram Reel + 2 Stories featuring our wholesale product showcase..."
                  className="w-full rounded-xl border border-slate-300 p-3.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Compensation / Budget <span className="text-rose-700">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={collabComp}
                  onChange={(e) => setCollabComp(e.target.value)}
                  placeholder="e.g. ₹15,000 + Free Product Kit"
                  className="h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>
            </>
          )}

          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onBack ?? (() => onNavigate('dashboard'))}
              className="inline-flex min-h-[46px] sm:min-h-[42px] items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[48px] sm:min-h-[42px] items-center justify-center gap-2 rounded-xl bg-emerald-700 px-6 py-2 text-xs font-semibold text-white hover:bg-emerald-800 shadow-sm disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              <span>
                {submitting
                  ? 'Saving...'
                  : category === 'product'
                    ? 'Add to Business'
                    : category === 'offer'
                      ? 'Create Offer'
                      : category === 'post'
                        ? 'Share Business Update'
                        : category === 'promotion'
                          ? 'Share Promotion'
                          : category === 'customer_photo'
                            ? 'Share Photo'
                            : category === 'customer_appreciation'
                              ? 'Share Appreciation'
                              : category === 'customer_feedback'
                                ? 'Share Feedback'
                                : 'Publish Collab Brief'}
              </span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
