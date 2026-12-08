import { type FormEvent, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Package,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  DEMO_PRODUCT_CATEGORIES,
  type DemoProduct,
  type DemoProductInput,
} from '../../../types/demoMarketplace';
import type { BusinessProfile } from '../../../types/growvia';
import { useDemoMarketplace } from '../../marketplace/DemoMarketplaceContext';
import { DEMO_PRODUCT_IMAGE_PRESETS } from '../../marketplace/demoMarketplaceSeed';
import { formatWholesaleInr } from '../../marketplace/demoMarketplaceService';
import { ProductVisual } from '../../marketplace/ProductVisual';

interface WholesalerProductsSectionProps {
  business: BusinessProfile;
  isPublicPublished: boolean;
  onOpenBusinessInfo: () => void;
}

interface ProductFormState {
  name: string;
  category: string;
  description: string;
  image_url: string;
  wholesale_price: string;
  unit_label: string;
  moq: string;
  is_published: boolean;
}

const EMPTY_FORM: ProductFormState = {
  name: '',
  category: DEMO_PRODUCT_CATEGORIES[0],
  description: '',
  image_url: DEMO_PRODUCT_IMAGE_PRESETS[0].id,
  wholesale_price: '',
  unit_label: 'kg',
  moq: '10',
  is_published: true,
};

function formFromProduct(product: DemoProduct): ProductFormState {
  return {
    name: product.name,
    category: product.category,
    description: product.description,
    image_url: product.image_url ?? '',
    wholesale_price: String(product.wholesale_price),
    unit_label: product.unit_label,
    moq: String(product.moq),
    is_published: product.is_published,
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

  const products = getProductsForSupplier(business.id);
  const [formMode, setFormMode] = useState<'list' | 'create' | 'edit'>('list');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  function openCreate() {
    setErrorMsg(null);
    setSuccessMsg(null);
    setEditingId(null);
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
    setForm(formFromProduct(product));
    setFormMode('edit');
  }

  function cancelForm() {
    setErrorMsg(null);
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormMode('list');
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const parsedPrice = Number(form.wholesale_price);
    const parsedMoq = Number(form.moq);

    const input: DemoProductInput = {
      name: form.name,
      category: form.category,
      description: form.description,
      image_url: form.image_url.trim() || null,
      wholesale_price: parsedPrice,
      unit_label: form.unit_label,
      moq: Number.isInteger(parsedMoq) ? parsedMoq : NaN,
      is_published: form.is_published,
    };

    const res = saveWholesalerProduct({
      supplier: business,
      productId: formMode === 'edit' && editingId ? editingId : undefined,
      input,
    });

    if (!res.ok || !res.product) {
      setErrorMsg(res.errorMessage ?? 'Unable to save demo product.');
      return;
    }

    setSuccessMsg(
      formMode === 'edit'
        ? `Updated "${res.product.name}".`
        : `Added "${res.product.name}" to ${business.business_name}.`
    );
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormMode('list');
  }

  function handleDelete(product: DemoProduct) {
    setErrorMsg(null);
    setSuccessMsg(null);
    const res = deleteWholesalerProduct({
      supplier: business,
      productId: product.id,
    });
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
            Wholesaler Demo Product Catalog
          </h4>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Manage demo wholesale products for {business.business_name} (stored
            in browser localStorage). Published products appear in Discover once
            your Public GrowProfile is published.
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
            Your Public GrowProfile is currently an unpublished draft, so your
            products will stay hidden from Discover until you publish it in
            Business Info.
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
          onSubmit={handleSubmit}
          noValidate
          className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 space-y-4"
        >
          <h5 className="text-sm font-semibold text-slate-900">
            {formMode === 'edit'
              ? 'Edit wholesale product'
              : `Add wholesale product to ${business.business_name}`}
          </h5>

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
                htmlFor="ws-prod-image-preset"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Studio image preset or URL
              </label>
              <select
                id="ws-prod-image-preset"
                value={
                  form.image_url.startsWith('preset:') ? form.image_url : 'custom'
                }
                onChange={(e) => {
                  const val = e.target.value;
                  setForm((prev) => ({
                    ...prev,
                    image_url: val === 'custom' ? '' : val,
                  }));
                }}
                className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              >
                {DEMO_PRODUCT_IMAGE_PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.label}
                  </option>
                ))}
                <option value="custom">Custom http(s) URL or fallback card</option>
              </select>
            </div>

            {!form.image_url.startsWith('preset:') && (
              <div className="sm:col-span-2">
                <label
                  htmlFor="ws-prod-image-url"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Custom image URL (optional)
                </label>
                <input
                  id="ws-prod-image-url"
                  type="url"
                  value={form.image_url}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, image_url: e.target.value }))
                  }
                  placeholder="https://... (leave empty for typographic product card)"
                  className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="ws-prod-price"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Wholesale price (INR) <span className="text-rose-700">*</span>
              </label>
              <input
                id="ws-prod-price"
                type="number"
                min="1"
                step="0.01"
                required
                value={form.wholesale_price}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    wholesale_price: e.target.value,
                  }))
                }
                placeholder="e.g., 240"
                className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 tabular-nums focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="ws-prod-moq"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  MOQ <span className="text-rose-700">*</span>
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
              <div>
                <label
                  htmlFor="ws-prod-unit"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Unit <span className="text-rose-700">*</span>
                </label>
                <input
                  id="ws-prod-unit"
                  type="text"
                  required
                  value={form.unit_label}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, unit_label: e.target.value }))
                  }
                  placeholder="kg, piece, tin"
                  className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>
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

            <div className="sm:col-span-2">
              <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={form.is_published}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      is_published: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                />
                <span>
                  Publish this product to Discover (when business GrowProfile
                  is published)
                </span>
              </label>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="submit"
              className="flex min-h-[40px] items-center rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
            >
              {formMode === 'edit' ? 'Save product' : 'Create product'}
            </button>
            <button
              type="button"
              onClick={cancelForm}
              className="flex min-h-[40px] items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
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
            Add your first wholesale demo product to showcase it in Discover and
            test incoming Retailer connection inquiries.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {products.map((product) => (
            <article
              key={product.id}
              className="overflow-hidden rounded-xl border border-slate-200 bg-white flex flex-col"
            >
              <ProductVisual
                imageUrl={product.image_url}
                productName={product.name}
                category={product.category}
                className="aspect-[4/3] w-full"
              />
              <div className="flex-1 p-4 space-y-2">
                <p className="text-xs text-slate-500">
                  {product.category} ·{' '}
                  {product.is_published && isPublicPublished
                    ? 'Visible in Discover'
                    : product.is_published
                      ? 'Awaiting published GrowProfile'
                      : 'Hidden draft'}
                </p>
                <h5 className="text-sm font-semibold text-slate-900 line-clamp-2">
                  {product.name}
                </h5>
                <p className="text-xs font-semibold text-slate-800 tabular-nums">
                  {formatWholesaleInr(product.wholesale_price)} /{' '}
                  {product.unit_label} · MOQ {product.moq} {product.unit_label}
                </p>
              </div>
              <div className="flex items-center gap-2 border-t border-slate-100 px-4 py-3">
                <button
                  type="button"
                  onClick={() => openEdit(product)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(product)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
