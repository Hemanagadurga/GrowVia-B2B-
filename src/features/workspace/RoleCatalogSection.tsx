import { type FormEvent, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Package,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { DEMO_PRODUCT_CATEGORIES } from '../../types/demoMarketplace';
import type { BusinessProfile } from '../../types/growvia';
import type { RoleCatalogProduct } from '../../types/growviaApp';
import {
  type RoleCatalogProductInput,
  useGrowviaApp,
} from '../app-state/GrowviaAppContext';
import { DEMO_PRODUCT_IMAGE_PRESETS } from '../marketplace/demoMarketplaceSeed';
import { formatWholesaleInr } from '../marketplace/demoMarketplaceService';
import { ProductVisual } from '../marketplace/ProductVisual';

interface RoleCatalogSectionProps {
  business: BusinessProfile;
  role: 'seller' | 'manufacturer';
  isPublicPublished: boolean;
  onOpenBusinessInfo?: () => void;
}

interface CatalogFormState {
  name: string;
  category: string;
  description: string;
  image_url: string;
  price: string;
  unit_label: string;
  moq: string;
  lead_time: string;
  specifications: string;
  is_published: boolean;
  is_promoted: boolean;
}

function createEmptyForm(role: 'seller' | 'manufacturer', category?: string | null): CatalogFormState {
  const defaultCategory =
    category && DEMO_PRODUCT_CATEGORIES.some((c) => c === category)
      ? category
      : DEMO_PRODUCT_CATEGORIES[0];
  return {
    name: '',
    category: defaultCategory,
    description: '',
    image_url: DEMO_PRODUCT_IMAGE_PRESETS[0].id,
    price: '',
    unit_label: role === 'manufacturer' ? 'unit (OEM)' : 'piece',
    moq: role === 'manufacturer' ? '250' : '1',
    lead_time: role === 'manufacturer' ? '7–10 business days' : '2–3 business days dispatch',
    specifications: '',
    is_published: true,
    is_promoted: false,
  };
}

function formFromItem(item: RoleCatalogProduct): CatalogFormState {
  return {
    name: item.name,
    category: item.category,
    description: item.description,
    image_url: item.image_url ?? '',
    price: String(item.price),
    unit_label: item.unit_label,
    moq: String(item.moq),
    lead_time: item.lead_time,
    specifications: item.specifications,
    is_published: item.is_published,
    is_promoted: item.is_promoted,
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

  const products = roleCatalogProducts.filter(
    (item) => item.business_id === business.id && item.role === role
  );

  const [formMode, setFormMode] = useState<'list' | 'create' | 'edit'>('list');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<CatalogFormState>(() =>
    createEmptyForm(role, business.category)
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const isManufacturer = role === 'manufacturer';

  function openCreate() {
    setErrorMsg(null);
    setSuccessMsg(null);
    setEditingId(null);
    setForm(createEmptyForm(role, business.category));
    setFormMode('create');
  }

  function openEdit(item: RoleCatalogProduct) {
    setErrorMsg(null);
    setSuccessMsg(null);
    setEditingId(item.id);
    setForm(formFromItem(item));
    setFormMode('edit');
  }

  function cancelForm() {
    setErrorMsg(null);
    setEditingId(null);
    setForm(createEmptyForm(role, business.category));
    setFormMode('list');
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const parsedPrice = Number(form.price);
    const parsedMoq = Number(form.moq);

    const input: RoleCatalogProductInput = {
      name: form.name,
      category: form.category,
      description: form.description,
      image_url: form.image_url.trim() || null,
      price: parsedPrice,
      unit_label: form.unit_label,
      moq: Number.isInteger(parsedMoq) ? parsedMoq : NaN,
      lead_time: form.lead_time,
      specifications: form.specifications,
      is_published: form.is_published,
      is_promoted: form.is_promoted,
    };

    const res = saveRoleCatalogProduct({
      businessId: business.id,
      role,
      productId: formMode === 'edit' && editingId ? editingId : undefined,
      input,
    });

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
    setForm(createEmptyForm(role, business.category));
    setFormMode('list');
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h4 className="text-base font-semibold text-slate-900">
            {isManufacturer
              ? 'Manufacturer Production & OEM Catalog'
              : 'Seller Storefront Product Catalog'}
          </h4>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            {isManufacturer
              ? `Publish factory-direct specifications, MOQ batches, and lead times for ${business.business_name} (stored locally in browser demo).`
              : `Manage retail storefront items, pricing, and featured promotions for ${business.business_name} (stored locally in browser demo).`}
          </p>
        </div>

        {formMode === 'list' && (
          <button
            type="button"
            onClick={openCreate}
            className="flex min-h-[40px] items-center gap-1.5 self-start rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{isManufacturer ? 'Add OEM line' : 'Add storefront item'}</span>
          </button>
        )}
      </div>

      {!isPublicPublished && onOpenBusinessInfo && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs leading-relaxed text-amber-950">
            Publish your Public GrowProfile in Business Info so customers and
            trade partners can discover this business across Growvia.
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
              ? 'Edit catalog item'
              : isManufacturer
                ? `Add OEM / manufacturing listing to ${business.business_name}`
                : `Add storefront product to ${business.business_name}`}
          </h5>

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
                htmlFor="role-cat-category"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Category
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
                htmlFor="role-cat-preset"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Studio visual preset
              </label>
              <select
                id="role-cat-preset"
                value={
                  form.image_url.startsWith('preset:') ? form.image_url : 'custom'
                }
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    image_url: e.target.value === 'custom' ? '' : e.target.value,
                  }))
                }
                className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              >
                {DEMO_PRODUCT_IMAGE_PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.label}
                  </option>
                ))}
                <option value="custom">Custom http(s) URL or typographic card</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="role-cat-price"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                {isManufacturer ? 'Indicative factory unit price (INR)' : 'Storefront price (INR)'}{' '}
                <span className="text-rose-700">*</span>
              </label>
              <input
                id="role-cat-price"
                type="number"
                min="1"
                step="0.01"
                required
                value={form.price}
                onChange={(e) => setForm((p) => ({ ...p, price: e.target.value }))}
                className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 tabular-nums focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="role-cat-moq"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  {isManufacturer ? 'Batch MOQ' : 'Min qty'}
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
              <div>
                <label
                  htmlFor="role-cat-unit"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Unit label
                </label>
                <input
                  id="role-cat-unit"
                  type="text"
                  value={form.unit_label}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, unit_label: e.target.value }))
                  }
                  className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="role-cat-lead"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                {isManufacturer ? 'Production lead time' : 'Dispatch timeline'}
              </label>
              <input
                id="role-cat-lead"
                type="text"
                value={form.lead_time}
                onChange={(e) =>
                  setForm((p) => ({ ...p, lead_time: e.target.value }))
                }
                placeholder="e.g., 7 business days"
                className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="role-cat-specs"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                {isManufacturer ? 'Technical specifications' : 'Material & key specs'}
              </label>
              <input
                id="role-cat-specs"
                type="text"
                value={form.specifications}
                onChange={(e) =>
                  setForm((p) => ({ ...p, specifications: e.target.value }))
                }
                placeholder="e.g., 180 GSM Kraft · Custom tooling"
                className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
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
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            <div className="sm:col-span-2 flex flex-wrap gap-6">
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={form.is_published}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, is_published: e.target.checked }))
                  }
                  className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                />
                <span>Published in Growvia Discover</span>
              </label>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={form.is_promoted}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, is_promoted: e.target.checked }))
                  }
                  className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                />
                <span>Highlight as promoted item</span>
              </label>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="submit"
              className="flex min-h-[40px] items-center rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
            >
              {formMode === 'edit' ? 'Save changes' : 'Create listing'}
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
            No {isManufacturer ? 'OEM production lines' : 'storefront items'} added yet
          </p>
          <p className="text-xs text-slate-600 max-w-md mx-auto">
            Add your first listing for {business.business_name} to showcase it
            across Discover and Business Growth.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {products.map((item) => (
            <article
              key={item.id}
              className="overflow-hidden rounded-xl border border-slate-200 bg-white flex flex-col"
            >
              <ProductVisual
                imageUrl={item.image_url}
                productName={item.name}
                category={item.category}
                className="aspect-[4/3] w-full"
              />
              <div className="flex-1 p-4 space-y-2">
                <p className="text-xs text-slate-500">
                  {item.category} · {item.is_published ? 'Published' : 'Draft'}
                  {item.is_promoted ? ' · Promoted' : ''}
                </p>
                <h5 className="text-sm font-semibold text-slate-900 line-clamp-2">
                  {item.name}
                </h5>
                <p className="text-xs font-semibold text-slate-800 tabular-nums">
                  {formatWholesaleInr(item.price)} / {item.unit_label}
                  {isManufacturer ? ` · MOQ ${item.moq}` : ''}
                </p>
                {item.lead_time && (
                  <p className="text-xs text-slate-600">
                    Lead time: {item.lead_time}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2 border-t border-slate-100 px-4 py-3">
                <button
                  type="button"
                  onClick={() => openEdit(item)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    deleteRoleCatalogProduct(item.id);
                    setSuccessMsg(`Deleted "${item.name}".`);
                  }}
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
