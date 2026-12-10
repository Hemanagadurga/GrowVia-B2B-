import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Eye,
  Loader2,
  MoreVertical,
  Pencil,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import {
  PRODUCT_AUDIENCE_LABELS,
  PRODUCT_AUDIENCE_VISIBILITIES,
  type ProductAudienceVisibility,
  type ProductAvailabilityStatus,
} from '../../types/demoMarketplace';
import { formatWholesaleInr } from './demoMarketplaceService';
import { ProductVisual } from './ProductVisual';

export interface ManageableProductItem {
  id: string;
  name: string;
  category: string;
  subcategory?: string | null;
  productType?: string | null;
  description: string;
  imageUrl?: string | null;
  listedPrice: number;
  wholesalePrice?: number | null;
  moq: number;
  unitLabel?: string;
  stockQuantity?: number | null;
  bulkPricing?: string | null;
  availabilityStatus: ProductAvailabilityStatus;
  audienceVisibility: ProductAudienceVisibility;
  businessName: string;
  storefrontSlug?: string | null;
}

interface ManageableProductCardProps {
  product: ManageableProductItem;
  busy?: boolean;
  onEdit: () => void;
  onDelete: () => Promise<void> | void;
  onChangeVisibility: (
    nextVisibility: ProductAudienceVisibility
  ) => Promise<void> | void;
}

export function ManageableProductCard({
  product,
  busy = false,
  onEdit,
  onDelete,
  onChangeVisibility,
}: ManageableProductCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    function handleOutsideClick(event: MouseEvent) {
      if (
        menuRef.current &&
        !menuRef.current.contains(event.target as Node)
      ) {
        setMenuOpen(false);
        setConfirmDelete(false);
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        setConfirmDelete(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [menuOpen]);

  useEffect(() => {
    if (!detailsOpen) return;
    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setDetailsOpen(false);
      }
    }
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [detailsOpen]);

  function handleCopyShare() {
    const shareTarget = product.storefrontSlug
      ? `${window.location.origin}/store/${product.storefrontSlug}`
      : window.location.href;
    const shareText = `${product.name} · ${formatWholesaleInr(product.listedPrice)} (MOQ ${product.moq}) — ${product.businessName} ${shareTarget}`;
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(shareText);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  const visLabel = PRODUCT_AUDIENCE_LABELS[product.audienceVisibility];

  return (
    <>
      <article className="group relative flex flex-col rounded-xl border border-slate-200 bg-white transition-colors hover:border-slate-300">
        <div className="overflow-hidden rounded-t-xl">
          <ProductVisual
            imageUrl={product.imageUrl}
            productName={product.name}
            category={product.category}
            className="aspect-[4/3] w-full"
          />
        </div>

        <div className="flex-1 p-4 space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs text-slate-500">
              {product.category}
              {product.subcategory ? ` · ${product.subcategory}` : ''}
              {' · '}
              <span
                className={
                  product.availabilityStatus === 'Currently Unavailable'
                    ? 'font-medium text-rose-700'
                    : 'font-medium text-emerald-700'
                }
              >
                {product.availabilityStatus}
              </span>
            </p>

            {/* 3-dot Overflow Menu */}
            <div ref={menuRef} className="relative shrink-0">
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setMenuOpen((prev) => !prev);
                  setConfirmDelete(false);
                }}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-label={`Actions for ${product.name}`}
                className="inline-flex h-10 w-10 sm:h-8 sm:w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50"
              >
                {busy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <MoreVertical className="h-4 w-4" />
                )}
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 top-9 z-30 w-60 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      setDetailsOpen(true);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                  >
                    <Eye className="h-3.5 w-3.5 text-slate-500" />
                    <span>View details</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onEdit();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                  >
                    <Pencil className="h-3.5 w-3.5 text-slate-500" />
                    <span>Edit listing</span>
                  </button>

                  <div className="my-1.5 border-t border-slate-100 pt-1.5">
                    <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      Reach &amp; Visibility
                    </p>
                    {PRODUCT_AUDIENCE_VISIBILITIES.map((vis) => {
                      const active = product.audienceVisibility === vis;
                      return (
                        <button
                          key={vis}
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setMenuOpen(false);
                            if (!active) {
                              void onChangeVisibility(vis);
                            }
                          }}
                          className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-1.5 text-left text-xs ${
                            active
                              ? 'bg-emerald-50 font-semibold text-emerald-800'
                              : 'text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <span className="truncate">
                            {PRODUCT_AUDIENCE_LABELS[vis]}
                          </span>
                          {active && (
                            <Check className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-1 border-t border-slate-100 pt-1.5">
                    {!confirmDelete ? (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => setConfirmDelete(true)}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-rose-700 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Delete listing</span>
                      </button>
                    ) : (
                      <div className="space-y-1.5 rounded-lg bg-rose-50 p-2">
                        <p className="text-[11px] font-medium text-rose-900">
                          Delete this listing permanently?
                        </p>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setMenuOpen(false);
                              setConfirmDelete(false);
                              void onDelete();
                            }}
                            className="flex-1 rounded-md bg-rose-700 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-rose-800"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(false)}
                            className="flex-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          <h5
            onClick={() => setDetailsOpen(true)}
            className="cursor-pointer text-sm font-semibold leading-snug text-slate-900 line-clamp-2 hover:text-emerald-800"
          >
            {product.name}
          </h5>

          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1 text-xs tabular-nums">
            <span className="font-bold text-slate-900">
              {formatWholesaleInr(product.listedPrice)}
            </span>
            {product.wholesalePrice != null && (
              <span className="font-semibold text-emerald-700">
                Wholesale: {formatWholesaleInr(product.wholesalePrice)}
              </span>
            )}
            <span className="text-slate-500">MOQ {product.moq}</span>
          </div>

          <p className="text-[11px] text-slate-500">
            Visibility: <span className="font-medium text-slate-700">{visLabel}</span>
            {product.stockQuantity != null
              ? ` · Stock: ${product.stockQuantity}`
              : ''}
          </p>

          {product.bulkPricing && (
            <p className="text-[11px] text-slate-600 line-clamp-1">
              {product.bulkPricing}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-slate-100 px-4 py-2.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onEdit}
              disabled={busy}
              className="inline-flex min-h-[40px] sm:min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap disabled:opacity-50"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={() => setDetailsOpen(true)}
              className="inline-flex min-h-[40px] sm:min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap"
            >
              <span>Details</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopyShare}
            className="inline-flex min-h-[40px] sm:min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 whitespace-nowrap"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-700" />
                <span className="text-emerald-700">Copied</span>
              </>
            ) : (
              <>
                <Share2 className="h-3.5 w-3.5" />
                <span>Share</span>
              </>
            )}
          </button>
        </div>
      </article>

      {detailsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Product details for ${product.name}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="relative">
              <ProductVisual
                imageUrl={product.imageUrl}
                productName={product.name}
                category={product.category}
                className="aspect-[16/9] w-full"
              />
              <button
                type="button"
                onClick={() => setDetailsOpen(false)}
                aria-label="Close details modal"
                className="absolute right-3 top-3 inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/95 text-slate-700 shadow-sm hover:bg-white hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-4">
              <div className="space-y-1">
                <p className="text-xs font-medium text-slate-500">
                  {product.category}
                  {product.subcategory ? ` · ${product.subcategory}` : ''}
                  {product.productType ? ` · ${product.productType}` : ''}
                </p>
                <h3 className="text-lg font-semibold text-slate-900">
                  {product.name}
                </h3>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs tabular-nums">
                <div>
                  <p className="text-[11px] text-slate-500">Listed price</p>
                  <p className="mt-0.5 font-bold text-slate-900">
                    {formatWholesaleInr(product.listedPrice)}
                  </p>
                </div>
                {product.wholesalePrice != null && (
                  <div>
                    <p className="text-[11px] text-slate-500">Wholesale rate</p>
                    <p className="mt-0.5 font-bold text-emerald-700">
                      {formatWholesaleInr(product.wholesalePrice)}
                    </p>
                  </div>
                )}
                <div>
                  <p className="text-[11px] text-slate-500">Minimum order</p>
                  <p className="mt-0.5 font-semibold text-slate-900">
                    MOQ {product.moq} {product.unitLabel ?? 'units'}
                  </p>
                </div>
              </div>

              <div className="space-y-1.5 text-xs text-slate-700">
                <p>
                  <span className="font-semibold text-slate-900">
                    Availability:
                  </span>{' '}
                  {product.availabilityStatus}
                </p>
                <p>
                  <span className="font-semibold text-slate-900">
                    Audience visibility:
                  </span>{' '}
                  {visLabel}
                </p>
                {product.stockQuantity != null && (
                  <p className="tabular-nums">
                    <span className="font-semibold text-slate-900">Stock:</span>{' '}
                    {product.stockQuantity}
                  </p>
                )}
                {product.bulkPricing && (
                  <p>
                    <span className="font-semibold text-slate-900">
                      Bulk / Offer terms:
                    </span>{' '}
                    {product.bulkPricing}
                  </p>
                )}
              </div>

              {product.description && (
                <p className="text-xs leading-relaxed text-slate-600 border-t border-slate-100 pt-3">
                  {product.description}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={handleCopyShare}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-700" />
                      <span className="text-emerald-700">Link copied</span>
                    </>
                  ) : (
                    <>
                      <Share2 className="h-3.5 w-3.5" />
                      <span>Copy share text</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDetailsOpen(false);
                    onEdit();
                  }}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>Edit listing</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
