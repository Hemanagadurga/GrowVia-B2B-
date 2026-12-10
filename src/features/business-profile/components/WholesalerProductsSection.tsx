import { type FormEvent, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  Package,
  Plus,
} from 'lucide-react';
import {
  DEMO_PRODUCT_CATEGORIES,
  PRODUCT_AUDIENCE_LABELS,
  PRODUCT_AUDIENCE_VISIBILITIES,
  PRODUCT_AVAILABILITY_STATUSES,
  type DemoProduct,
  type DemoProductInput,
  type ProductAudienceVisibility,
  type ProductAvailabilityStatus,
} from '../../../types/demoMarketplace';
import type { BusinessProfile } from '../../../types/growvia';
import { useDemoMarketplace } from '../../marketplace/DemoMarketplaceContext';
import { DEMO_PRODUCT_IMAGE_PRESETS } from '../../marketplace/demoMarketplaceSeed';
import { ManageableProductCard } from '../../marketplace/ManageableProductCard';
import { ProductPhotoCaptureField } from '../../marketplace/ProductPhotoCaptureField';
import { useStorefrontSlug } from '../../storefront/storefrontSlug';

interface WholesalerProductsSectionProps {
  business: BusinessProfile;
  isPublicPublished: boolean;
  onOpenBusinessInfo: () => void;
}

interface ProductFormState {
  name: string;
  category: string;
  subcategory: string;
  product_type: string;
  description: string;
  image_url: string;
  selling_price: string;
  wholesale_price: string;
  moq: string;
  bulk_pricing: string;
  stock_quantity: string;
  availability_status: ProductAvailabilityStatus;
  audience_visibility: ProductAudienceVisibility;
}

const EMPTY_FORM: ProductFormState = {
  name: '',
  category: DEMO_PRODUCT_CATEGORIES[0],
  subcategory: '',
  product_type: 'wholesale',
  description: '',
  image_url: DEMO_PRODUCT_IMAGE_PRESETS[0].id,
  selling_price: '',
  wholesale_price: '',
  moq: '10',
  bulk_pricing: '',
  stock_quantity: '',
  availability_status: 'Ready to Ship',
  audience_visibility: 'public',
};

function formFromProduct(product: DemoProduct): ProductFormState {
  const selling =
    product.selling_price != null && product.selling_price > 0
      ? product.selling_price
      : product.wholesale_price;

  return {
    name: product.name,
    category: product.category,
    subcategory: product.subcategory ?? '',
    product_type: product.product_type ?? 'wholesale',
    description: product.description,
    image_url: product.image_url ?? '',
    selling_price: String(selling),
    wholesale_price:
      product.trade_wholesale_price != null
        ? String(product.trade_wholesale_price)
        : '',
    moq: String(product.moq),
    bulk_pricing: product.bulk_pricing ?? '',
    stock_quantity:
      product.stock_quantity != null ? String(product.stock_quantity) : '',
    availability_status: product.availability_status ?? 'Ready to Ship',
    audience_visibility: product.audience_visibility ?? 'public',
  };
}

export function WholesalerProductsSection({
  business,
  isPublicPublished,
  onOpenBusinessInfo,
}: WholesalerProductsSectionProps) {
  const {
    getProductsForSupplier,
    saveWholesalerProduct,
    deleteWholesalerProduct,
  } = useDemoMarketplace();
  const { slug: storefrontSlug } = useStorefrontSlug(business);

  const products = getProductsForSupplier(business.id);
  const [formMode, setFormMode] = useState<'list' | 'create' | 'edit'>('list');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [filePreviewUrl, setFilePreviewUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyProductId, setBusyProductId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (filePreviewUrl) {
        URL.revokeObjectURL(filePreviewUrl);
      }
    };
  }, [filePreviewUrl]);

  function clearSelectedFile() {
    if (filePreviewUrl) {
      URL.revokeObjectURL(filePreviewUrl);
    }
    setSelectedFile(null);
    setFilePreviewUrl(null);
  }

  function handleSelectFile(file: File | null) {
    clearSelectedFile();
    if (file) {
      setSelectedFile(file);
      setFilePreviewUrl(URL.createObjectURL(file));
    }
  }

  function openCreate() {
    setErrorMsg(null);
    setSuccessMsg(null);
    setEditingId(null);
    clearSelectedFile();
    setAdvancedOpen(false);
    setForm({
      ...EMPTY_FORM,
      category:
        business.category &&
        DEMO_PRODUCT_CATEGORIES.some((cat) => cat === business.category)
          ? business.category
          : DEMO_PRODUCT_CATEGORIES[0],
    });
    setFormMode('create');
  }

  function openEdit(product: DemoProduct) {
    setErrorMsg(null);
    setSuccessMsg(null);
    setEditingId(product.id);
    clearSelectedFile();
    setAdvancedOpen(true);
    setForm(formFromProduct(product));
    setFormMode('edit');
  }

  function cancelForm() {
    setErrorMsg(null);
    setEditingId(null);
    clearSelectedFile();
    setForm(EMPTY_FORM);
    setFormMode('list');
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const parsedSellingPrice = Number(form.selling_price);
    const parsedWholesalePrice = form.wholesale_price.trim()
      ? Number(form.wholesale_price)
      : null;
    const parsedMoq = Number(form.moq);
    const parsedStock = form.stock_quantity.trim()
      ? Number(form.stock_quantity)
      : null;

    const input: DemoProductInput = {
      name: form.name,
      category: form.category,
      subcategory: form.subcategory.trim() || null,
      product_type: form.product_type.trim() || 'wholesale',
      description: form.description,
      image_url: form.image_url.trim() || null,
      image_file: selectedFile,
      selling_price: parsedSellingPrice,
      wholesale_price: parsedWholesalePrice,
      moq: Number.isInteger(parsedMoq) ? parsedMoq : NaN,
      bulk_pricing: form.bulk_pricing.trim() || null,
      stock_quantity:
        parsedStock === null
          ? null
          : Number.isInteger(parsedStock)
            ? parsedStock
            : NaN,
      availability_status: form.availability_status,
      audience_visibility: form.audience_visibility,
      is_published: form.audience_visibility !== 'private',
    };

    setSaving(true);
    const res = await saveWholesalerProduct({
      supplier: business,
      productId: formMode === 'edit' && editingId ? editingId : undefined,
      input,
    });
    setSaving(false);

    if (!res.ok || !res.product) {
      setErrorMsg(res.errorMessage ?? 'Unable to save product.');
      return;
    }

    setSuccessMsg(
      formMode === 'edit'
        ? `Updated "${res.product.name}".`
        : `Added "${res.product.name}" to ${business.business_name}.`
    );
    setEditingId(null);
    clearSelectedFile();
    setForm(EMPTY_FORM);
    setFormMode('list');
  }

  async function handleQuickVisibilityChange(
    product: DemoProduct,
    nextVisibility: ProductAudienceVisibility
  ) {
    setErrorMsg(null);
    setSuccessMsg(null);
    setBusyProductId(product.id);
    const listed =
      product.selling_price != null && product.selling_price > 0
        ? product.selling_price
        : product.wholesale_price;

    const res = await saveWholesalerProduct({
      supplier: business,
      productId: product.id,
      input: {
        name: product.name,
        category: product.category,
        subcategory: product.subcategory ?? null,
        product_type: product.product_type ?? 'wholesale',
        description: product.description,
        image_url: product.image_url,
        selling_price: listed,
        wholesale_price: product.trade_wholesale_price ?? null,
        moq: product.moq,
        bulk_pricing: product.bulk_pricing ?? null,
        stock_quantity: product.stock_quantity ?? null,
        availability_status: product.availability_status ?? 'Ready to Ship',
        audience_visibility: nextVisibility,
        is_published: nextVisibility !== 'private',
      },
    });
    setBusyProductId(null);

    if (!res.ok) {
      setErrorMsg(res.errorMessage ?? 'Unable to update visibility.');
      return;
    }
    setSuccessMsg(
      `Updated visibility for "${product.name}" to ${PRODUCT_AUDIENCE_LABELS[nextVisibility]}.`
    );
  }

  async function handleDelete(product: DemoProduct) {
    setErrorMsg(null);
    setSuccessMsg(null);
    setBusyProductId(product.id);
    const res = await deleteWholesalerProduct({
      supplier: business,
      productId: product.id,
    });
    setBusyProductId(null);
    if (!res.ok) {
      setErrorMsg(res.errorMessage ?? 'Unable to delete product.');
      return;
    }
    setSuccessMsg(`Deleted "${product.name}".`);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h4 className="text-base font-semibold text-slate-900">
            Wholesale Product Catalog
          </h4>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Manage wholesale listings for {business.business_name}. Non-private
            products appear in Discover for eligible buyers.
          </p>
        </div>

        {formMode === 'list' && (
          <button
            type="button"
            onClick={openCreate}
            className="flex min-h-[40px] items-center gap-1.5 self-start rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add product</span>
          </button>
        )}
      </div>

      {!isPublicPublished && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs leading-relaxed text-amber-950">
            Your Public GrowProfile is currently an unpublished draft. Non-private
            products still appear in Discover for enquiries, while full company
            locations and operating hours stay hidden until you publish Business Info.
          </p>
          <button
            type="button"
            onClick={onOpenBusinessInfo}
            className="flex min-h-[36px] items-center rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-950 hover:bg-amber-100/60 whitespace-nowrap shrink-0"
          >
            Open Business Info
          </button>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900 flex items-start gap-2.5"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
          <p>{errorMsg}</p>
        </div>
      )}

      {!errorMsg && successMsg && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-950 flex items-start gap-2.5"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
          <p>{successMsg}</p>
        </div>
      )}

      {formMode !== 'list' ? (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          noValidate
          className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 space-y-5"
        >
          <div>
            <h5 className="text-sm font-semibold text-slate-900">
              {formMode === 'edit'
                ? 'Edit wholesale product'
                : `Add wholesale product to ${business.business_name}`}
            </h5>
            <p className="mt-0.5 text-xs text-slate-500">
              Enter core listing details below. Wholesale slabs, inventory, and
              visibility settings can be adjusted in the expandable section.
            </p>
          </div>

          {/* Core Essential Fields */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label
                htmlFor="ws-prod-name"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Product name <span className="text-rose-700">*</span>
              </label>
              <input
                id="ws-prod-name"
                type="text"
                required
                value={form.name}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, name: e.target.value }))
                }
                placeholder="e.g., Cold-Pressed Groundnut Oil (15L Tin)"
                className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="ws-prod-selling-price"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Main listed price (INR) <span className="text-rose-700">*</span>
              </label>
              <input
                id="ws-prod-selling-price"
                type="number"
                min="0.01"
                step="0.01"
                required
                value={form.selling_price}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    selling_price: e.target.value,
                  }))
                }
                placeholder="e.g., 280"
                className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 tabular-nums focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="ws-prod-category"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Category <span className="text-rose-700">*</span>
              </label>
              <select
                id="ws-prod-category"
                value={form.category}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, category: e.target.value }))
                }
                className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              >
                {DEMO_PRODUCT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="ws-prod-bulk-pricing"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Offer / bulk pricing note (optional)
              </label>
              <input
                id="ws-prod-bulk-pricing"
                type="text"
                value={form.bulk_pricing}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, bulk_pricing: e.target.value }))
                }
                placeholder="e.g., 50+ units: ₹220, 200+ units: ₹195"
                className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="ws-prod-moq"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Minimum order quantity (MOQ) <span className="text-rose-700">*</span>
              </label>
              <input
                id="ws-prod-moq"
                type="number"
                min="1"
                step="1"
                required
                value={form.moq}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, moq: e.target.value }))
                }
                className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 tabular-nums focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            {/* Smartphone Camera & Gallery Image Upload */}
            <div className="sm:col-span-2">
              <ProductPhotoCaptureField
                selectedFile={selectedFile}
                filePreviewUrl={filePreviewUrl}
                imageUrl={form.image_url}
                storageBucketLabel={
                  form.audience_visibility === 'private'
                    ? 'private-product-images'
                    : 'product-images'
                }
                onSelectFile={handleSelectFile}
                onChangeImageUrl={(nextUrl) =>
                  setForm((prev) => ({ ...prev, image_url: nextUrl }))
                }
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="ws-prod-desc"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Product summary
              </label>
              <textarea
                id="ws-prod-desc"
                rows={2}
                value={form.description}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, description: e.target.value }))
                }
                placeholder="Packaging, grade, dispatch notes..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>
          </div>

          {/* Collapsible Wholesale Terms, Inventory & Visibility */}
          <div className="rounded-xl border border-slate-200 bg-white">
            <button
              type="button"
              onClick={() => setAdvancedOpen((prev) => !prev)}
              aria-expanded={advancedOpen}
              className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50 rounded-xl"
            >
              <div>
                <p className="text-xs font-semibold text-slate-900">
                  Wholesale Terms, Inventory &amp; Visibility
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  {form.availability_status} ·{' '}
                  {PRODUCT_AUDIENCE_LABELS[form.audience_visibility]}
                  {form.wholesale_price ? ` · Wholesale ₹${form.wholesale_price}` : ''}
                </p>
              </div>
              {advancedOpen ? (
                <ChevronUp className="h-4 w-4 shrink-0 text-slate-500" />
              ) : (
                <ChevronDown className="h-4 w-4 shrink-0 text-slate-500" />
              )}
            </button>

            {advancedOpen && (
              <div className="grid grid-cols-1 gap-4 border-t border-slate-200 p-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="ws-prod-wholesale-price"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Optional wholesale price (INR)
                  </label>
                  <input
                    id="ws-prod-wholesale-price"
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={form.wholesale_price}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        wholesale_price: e.target.value,
                      }))
                    }
                    placeholder="Optional B2B / bulk rate"
                    className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 tabular-nums focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="ws-prod-stock"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Stock quantity (optional)
                  </label>
                  <input
                    id="ws-prod-stock"
                    type="number"
                    min="0"
                    step="1"
                    value={form.stock_quantity}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        stock_quantity: e.target.value,
                      }))
                    }
                    placeholder="e.g., 500"
                    className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 tabular-nums focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="ws-prod-availability"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Availability status <span className="text-rose-700">*</span>
                  </label>
                  <select
                    id="ws-prod-availability"
                    value={form.availability_status}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        availability_status: e.target
                          .value as ProductAvailabilityStatus,
                      }))
                    }
                    className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  >
                    {PRODUCT_AVAILABILITY_STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="ws-prod-visibility"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Audience visibility <span className="text-rose-700">*</span>
                  </label>
                  <select
                    id="ws-prod-visibility"
                    value={form.audience_visibility}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        audience_visibility: e.target
                          .value as ProductAudienceVisibility,
                      }))
                    }
                    className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  >
                    {PRODUCT_AUDIENCE_VISIBILITIES.map((vis) => (
                      <option key={vis} value={vis}>
                        {PRODUCT_AUDIENCE_LABELS[vis]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="ws-prod-subcategory"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Subcategory (optional)
                  </label>
                  <input
                    id="ws-prod-subcategory"
                    type="text"
                    value={form.subcategory}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        subcategory: e.target.value,
                      }))
                    }
                    placeholder="e.g., Whole Spices, Edible Oils"
                    className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="ws-prod-type"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Product type
                  </label>
                  <input
                    id="ws-prod-type"
                    type="text"
                    value={form.product_type}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        product_type: e.target.value,
                      }))
                    }
                    placeholder="wholesale"
                    className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="flex min-h-[40px] items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap disabled:opacity-60"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>
                {saving
                  ? 'Saving...'
                  : formMode === 'edit'
                    ? 'Save product'
                    : 'Create product'}
              </span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={cancelForm}
              className="flex min-h-[40px] items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap disabled:opacity-60"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : products.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center space-y-2.5">
          <Package className="mx-auto h-7 w-7 text-slate-400" />
          <p className="text-sm font-semibold text-slate-900">
            No products added for {business.business_name} yet
          </p>
          <p className="text-xs text-slate-600 max-w-md mx-auto">
            Add your first wholesale product to showcase it in Discover and
            receive Retailer connection enquiries.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {products.map((product) => {
            const listedPrice =
              product.selling_price != null && product.selling_price > 0
                ? product.selling_price
                : product.wholesale_price;

            return (
              <ManageableProductCard
                key={product.id}
                busy={busyProductId === product.id}
                product={{
                  id: product.id,
                  name: product.name,
                  category: product.category,
                  subcategory: product.subcategory,
                  productType: product.product_type,
                  description: product.description,
                  imageUrl: product.image_url,
                  listedPrice,
                  wholesalePrice: product.trade_wholesale_price ?? null,
                  moq: product.moq,
                  unitLabel: product.unit_label,
                  stockQuantity: product.stock_quantity ?? null,
                  bulkPricing: product.bulk_pricing ?? null,
                  availabilityStatus:
                    product.availability_status ?? 'Ready to Ship',
                  audienceVisibility:
                    product.audience_visibility ?? 'public',
                  businessName: business.business_name,
                  storefrontSlug,
                }}
                onEdit={() => openEdit(product)}
                onDelete={() => handleDelete(product)}
                onChangeVisibility={(vis) =>
                  handleQuickVisibilityChange(product, vis)
                }
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
