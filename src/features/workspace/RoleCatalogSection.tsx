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
  type ProductAudienceVisibility,
  type ProductAvailabilityStatus,
} from '../../types/demoMarketplace';
import type { BusinessProfile } from '../../types/growvia';
import type { RoleCatalogProduct } from '../../types/growviaApp';
import {
  type RoleCatalogProductInput,
  useGrowviaApp,
} from '../app-state/GrowviaAppContext';
import { DEMO_PRODUCT_IMAGE_PRESETS } from '../marketplace/demoMarketplaceSeed';
import { ManageableProductCard } from '../marketplace/ManageableProductCard';
import { ProductPhotoCaptureField } from '../marketplace/ProductPhotoCaptureField';
import { useStorefrontSlug } from '../storefront/storefrontSlug';

type CatalogSectionRole = 'retailer' | 'seller' | 'manufacturer';

interface RoleCatalogSectionProps {
  business: BusinessProfile;
  role: CatalogSectionRole;
  isPublicPublished: boolean;
  onOpenBusinessInfo?: () => void;
}

interface CatalogFormState {
  name: string;
  category: string;
  subcategory: string;
  product_type: string;
  description: string;
  image_url: string;
  selling_price: string;
  wholesale_price: string;
  moq: string;
  stock_quantity: string;
  bulk_pricing: string;
  availability_status: ProductAvailabilityStatus;
  audience_visibility: ProductAudienceVisibility;
}

function createEmptyForm(
  role: CatalogSectionRole,
  category?: string | null
): CatalogFormState {
  const defaultCategory =
    category && DEMO_PRODUCT_CATEGORIES.some((c) => c === category)
      ? category
      : DEMO_PRODUCT_CATEGORIES[0];
  return {
    name: '',
    category: defaultCategory,
    subcategory: '',
    product_type: role === 'manufacturer' ? 'oem' : 'retail',
    description: '',
    image_url: DEMO_PRODUCT_IMAGE_PRESETS[0].id,
    selling_price: '',
    wholesale_price: '',
    moq: role === 'manufacturer' ? '100' : '1',
    stock_quantity: '',
    bulk_pricing: '',
    availability_status:
      role === 'manufacturer' ? 'Made to Order' : 'Ready to Ship',
    audience_visibility: 'public',
  };
}

function formFromItem(
  item: RoleCatalogProduct,
  role: CatalogSectionRole
): CatalogFormState {
  return {
    name: item.name,
    category: item.category,
    subcategory: item.subcategory ?? '',
    product_type:
      item.product_type || (role === 'manufacturer' ? 'oem' : 'retail'),
    description: item.description,
    image_url: item.image_url ?? '',
    selling_price: String(item.selling_price ?? item.price),
    wholesale_price:
      item.wholesale_price != null ? String(item.wholesale_price) : '',
    moq: String(item.moq),
    stock_quantity:
      item.stock_quantity != null ? String(item.stock_quantity) : '',
    bulk_pricing: item.bulk_pricing ?? item.specifications ?? '',
    availability_status: item.availability_status ?? 'Ready to Ship',
    audience_visibility:
      item.audience_visibility ?? (item.is_published ? 'public' : 'private'),
  };
}

export function RoleCatalogSection({
  business,
  role,
  isPublicPublished,
  onOpenBusinessInfo,
}: RoleCatalogSectionProps) {
  const {
    roleCatalogProducts,
    saveRoleCatalogProduct,
    deleteRoleCatalogProduct,
  } = useGrowviaApp();
  const { slug: storefrontSlug } = useStorefrontSlug(business);

  const products = roleCatalogProducts.filter(
    (item) => item.business_id === business.id && item.role === role
  );

  const [formMode, setFormMode] = useState<'list' | 'create' | 'edit'>('list');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<CatalogFormState>(() =>
    createEmptyForm(role, business.category)
  );
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [filePreviewUrl, setFilePreviewUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyProductId, setBusyProductId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const isManufacturer = role === 'manufacturer';
  const isRetailer = role === 'retailer';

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
    setAdvancedOpen(isManufacturer);
    setForm(createEmptyForm(role, business.category));
    setFormMode('create');
  }

  function openEdit(item: RoleCatalogProduct) {
    setErrorMsg(null);
    setSuccessMsg(null);
    setEditingId(item.id);
    clearSelectedFile();
    setAdvancedOpen(true);
    setForm(formFromItem(item, role));
    setFormMode('edit');
  }

  function cancelForm() {
    setErrorMsg(null);
    setEditingId(null);
    clearSelectedFile();
    setForm(createEmptyForm(role, business.category));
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

    const input: RoleCatalogProductInput = {
      name: form.name,
      category: form.category,
      subcategory: form.subcategory.trim() || null,
      product_type:
        form.product_type.trim() || (isManufacturer ? 'oem' : 'retail'),
      description: form.description,
      image_url: form.image_url.trim() || null,
      image_file: selectedFile,
      price: parsedSellingPrice,
      selling_price: parsedSellingPrice,
      wholesale_price: parsedWholesalePrice,
      unit_label: 'unit',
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
      lead_time: form.availability_status,
      specifications: form.bulk_pricing.trim(),
      is_published: form.audience_visibility !== 'private',
      is_promoted: false,
    };

    setSaving(true);
    const res = await saveRoleCatalogProduct({
      businessId: business.id,
      role,
      productId: formMode === 'edit' && editingId ? editingId : undefined,
      input,
    });
    setSaving(false);

    if (!res.ok || !res.product) {
      setErrorMsg(res.errorMessage ?? 'Unable to save catalog item.');
      return;
    }

    setSuccessMsg(
      formMode === 'edit'
        ? `Updated "${res.product.name}".`
        : `Added "${res.product.name}" to ${business.business_name}.`
    );
    setEditingId(null);
    clearSelectedFile();
    setForm(createEmptyForm(role, business.category));
    setFormMode('list');
  }

  async function handleQuickVisibilityChange(
    item: RoleCatalogProduct,
    nextVisibility: ProductAudienceVisibility
  ) {
    setErrorMsg(null);
    setSuccessMsg(null);
    setBusyProductId(item.id);
    const listedPrice = item.selling_price ?? item.price;

    const res = await saveRoleCatalogProduct({
      businessId: business.id,
      role,
      productId: item.id,
      input: {
        name: item.name,
        category: item.category,
        subcategory: item.subcategory ?? null,
        product_type:
          item.product_type || (isManufacturer ? 'oem' : 'retail'),
        description: item.description,
        image_url: item.image_url,
        price: listedPrice,
        selling_price: listedPrice,
        wholesale_price: item.wholesale_price ?? null,
        unit_label: item.unit_label || 'unit',
        moq: item.moq,
        bulk_pricing: item.bulk_pricing ?? null,
        stock_quantity: item.stock_quantity ?? null,
        availability_status: item.availability_status ?? 'Ready to Ship',
        audience_visibility: nextVisibility,
        lead_time: item.availability_status ?? item.lead_time,
        specifications: item.specifications ?? '',
        is_published: nextVisibility !== 'private',
        is_promoted: item.is_promoted,
      },
    });
    setBusyProductId(null);

    if (!res.ok) {
      setErrorMsg(res.errorMessage ?? 'Unable to update visibility.');
      return;
    }
    setSuccessMsg(
      `Updated visibility for "${item.name}" to ${PRODUCT_AUDIENCE_LABELS[nextVisibility]}.`
    );
  }

  async function handleDelete(item: RoleCatalogProduct) {
    setErrorMsg(null);
    setSuccessMsg(null);
    setBusyProductId(item.id);
    const res = await deleteRoleCatalogProduct(item.id);
    setBusyProductId(null);
    if (!res.ok) {
      setErrorMsg(res.errorMessage ?? 'Unable to delete catalog item.');
      return;
    }
    setSuccessMsg(`Deleted "${item.name}".`);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h4 className="text-base font-semibold text-slate-900">
            {isManufacturer
              ? 'Manufacturer Production & OEM Catalog'
              : isRetailer
                ? 'Retailer Product Catalog'
                : 'Seller Product Catalog'}
          </h4>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            {isManufacturer
              ? `Publish factory-direct specifications, MOQ batches, availability, and audience visibility for ${business.business_name}.`
              : isRetailer
                ? `Publish retail products with photos, pricing, stock, and visibility for ${business.business_name} and the shared Retailer Website.`
                : `Add products with phone photos, pricing, stock, and visibility for ${business.business_name}.`}
          </p>
        </div>

        {formMode === 'list' && (
          <button
            type="button"
            onClick={openCreate}
            className="flex min-h-[44px] sm:min-h-[40px] items-center gap-1.5 self-start rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
          >
            <Plus className="h-4 w-4" />
            <span>
              {isManufacturer
                ? 'Add OEM line'
                : isRetailer
                  ? 'Add retail product'
                  : 'Add product'}
            </span>
          </button>
        )}
      </div>

      {!isPublicPublished && onOpenBusinessInfo && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs leading-relaxed text-amber-950">
            Publish your Public GrowProfile in Business Info so customers and
            trade partners can view full business details alongside your listings.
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
                ? 'Edit catalog item'
                : isManufacturer
                  ? `Add OEM / manufacturing listing to ${business.business_name}`
                  : isRetailer
                    ? `Add retail product to ${business.business_name}`
                    : `Add storefront product to ${business.business_name}`}
            </h5>
            <p className="mt-0.5 text-xs text-slate-500">
              Start with product name, price, and visual. Advanced B2B terms,
              stock, and visibility are right below.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label
                htmlFor="role-cat-name"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Product / SKU name <span className="text-rose-700">*</span>
              </label>
              <input
                id="role-cat-name"
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                placeholder={
                  isManufacturer
                    ? 'e.g., Custom Die-Cut Kraft Mailer Box (OEM Run)'
                    : 'e.g., Hammered Brass Countertop Canister Set'
                }
                className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="role-cat-selling-price"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                {isManufacturer
                  ? 'Main listed factory price (INR)'
                  : 'Main listed price (INR)'}{' '}
                <span className="text-rose-700">*</span>
              </label>
              <input
                id="role-cat-selling-price"
                type="number"
                min="0.01"
                step="0.01"
                required
                value={form.selling_price}
                onChange={(e) =>
                  setForm((p) => ({ ...p, selling_price: e.target.value }))
                }
                className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 tabular-nums focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="role-cat-category"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Category <span className="text-rose-700">*</span>
              </label>
              <select
                id="role-cat-category"
                value={form.category}
                onChange={(e) =>
                  setForm((p) => ({ ...p, category: e.target.value }))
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
                htmlFor="role-cat-bulk"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                {isManufacturer
                  ? 'Bulk pricing / technical specs (optional)'
                  : 'Offer / bulk discount note (optional)'}
              </label>
              <input
                id="role-cat-bulk"
                type="text"
                value={form.bulk_pricing}
                onChange={(e) =>
                  setForm((p) => ({ ...p, bulk_pricing: e.target.value }))
                }
                placeholder="e.g., 180 GSM Kraft · 500+ pcs discounted"
                className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="role-cat-moq"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                {isManufacturer ? 'Batch MOQ' : 'Minimum order quantity'}{' '}
                <span className="text-rose-700">*</span>
              </label>
              <input
                id="role-cat-moq"
                type="number"
                min="1"
                step="1"
                value={form.moq}
                onChange={(e) => setForm((p) => ({ ...p, moq: e.target.value }))}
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
                  setForm((p) => ({ ...p, image_url: nextUrl }))
                }
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="role-cat-desc"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Description
              </label>
              <textarea
                id="role-cat-desc"
                rows={2}
                value={form.description}
                onChange={(e) =>
                  setForm((p) => ({ ...p, description: e.target.value }))
                }
                placeholder="Material, packaging, and dispatch timeline..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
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
                    htmlFor="role-cat-wholesale-price"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Optional wholesale price (INR)
                  </label>
                  <input
                    id="role-cat-wholesale-price"
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={form.wholesale_price}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, wholesale_price: e.target.value }))
                    }
                    placeholder="Optional B2B / bulk rate"
                    className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 tabular-nums focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="role-cat-stock"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Stock quantity (optional)
                  </label>
                  <input
                    id="role-cat-stock"
                    type="number"
                    min="0"
                    step="1"
                    value={form.stock_quantity}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, stock_quantity: e.target.value }))
                    }
                    placeholder="e.g., 250"
                    className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 tabular-nums focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="role-cat-availability"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Availability status <span className="text-rose-700">*</span>
                  </label>
                  <select
                    id="role-cat-availability"
                    value={form.availability_status}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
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
                    htmlFor="role-cat-visibility"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Audience visibility <span className="text-rose-700">*</span>
                  </label>
                  <select
                    id="role-cat-visibility"
                    value={form.audience_visibility}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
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
                    htmlFor="role-cat-subcategory"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Subcategory (optional)
                  </label>
                  <input
                    id="role-cat-subcategory"
                    type="text"
                    value={form.subcategory}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, subcategory: e.target.value }))
                    }
                    placeholder="e.g., Cookware, Packaging Cartons"
                    className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="role-cat-type"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Product type
                  </label>
                  <input
                    id="role-cat-type"
                    type="text"
                    value={form.product_type}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, product_type: e.target.value }))
                    }
                    placeholder={isManufacturer ? 'oem' : 'retail'}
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
                    ? 'Save changes'
                    : 'Create listing'}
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
            No{' '}
            {isManufacturer
              ? 'OEM production lines'
              : isRetailer
                ? 'retail products'
                : 'storefront items'}{' '}
            added yet
          </p>
          <p className="text-xs text-slate-600 max-w-md mx-auto">
            Add your first listing for {business.business_name} to showcase it
            across Discover and the shared role marketplace.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {products.map((item) => {
            const listedPrice = item.selling_price ?? item.price;

            return (
              <ManageableProductCard
                key={item.id}
                busy={busyProductId === item.id}
                product={{
                  id: item.id,
                  name: item.name,
                  category: item.category,
                  subcategory: item.subcategory,
                  productType: item.product_type,
                  description: item.description,
                  imageUrl: item.image_url,
                  listedPrice,
                  wholesalePrice: item.wholesale_price ?? null,
                  moq: item.moq,
                  unitLabel: item.unit_label,
                  stockQuantity: item.stock_quantity ?? null,
                  bulkPricing: item.bulk_pricing ?? item.specifications ?? null,
                  availabilityStatus:
                    item.availability_status ?? 'Ready to Ship',
                  audienceVisibility:
                    item.audience_visibility ??
                    (item.is_published ? 'public' : 'private'),
                  businessName: business.business_name,
                  storefrontSlug,
                }}
                onEdit={() => openEdit(item)}
                onDelete={() => handleDelete(item)}
                onChangeVisibility={(vis) =>
                  handleQuickVisibilityChange(item, vis)
                }
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
