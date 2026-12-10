import { useEffect } from 'react';
import { ShieldCheck, Trash2, X } from 'lucide-react';
import type { DemoProduct, DemoSupplier } from '../../types/demoMarketplace';
import { VERIFICATION_TRUST_LABELS } from '../business-profile/businessProfileModulesService';
import { formatWholesaleInr } from './demoMarketplaceService';
import { ProductVisual } from './ProductVisual';

interface ProductCompareModalProps {
  items: Array<{ product: DemoProduct; supplier: DemoSupplier }>;
  onRemove: (productId: string) => void;
  onSelectProduct: (supplier: DemoSupplier, product: DemoProduct) => void;
  onClose: () => void;
}

export function ProductCompareModal({
  items,
  onRemove,
  onSelectProduct,
  onClose,
}: ProductCompareModalProps) {
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="compare-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 sm:p-6 overflow-y-auto"
    >
      <div className="w-full max-w-5xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-6 py-4">
          <div>
            <p className="text-xs font-medium text-emerald-700">
              Retailer Sourcing Comparison · {items.length} of 3 selected
            </p>
            <h2
              id="compare-modal-title"
              className="mt-0.5 text-lg font-bold tracking-tight text-slate-900"
            >
              Side-by-Side Wholesale Comparison
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close product comparison"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6">
          {items.length === 0 ? (
            <p className="text-sm text-slate-600 py-8 text-center">
              Select up to 3 wholesale products in Discover to compare pricing,
              MOQ, and supplier verification side-by-side.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 align-top">
                    <th className="w-40 py-3 pr-4 font-semibold text-slate-500">
                      Specification
                    </th>
                    {items.map(({ product, supplier }) => (
                      <th key={product.id} className="w-1/3 px-3 pb-4 font-normal">
                        <div className="overflow-hidden rounded-xl border border-slate-200 mb-3">
                          <ProductVisual
                            imageUrl={product.image_url}
                            productName={product.name}
                            category={product.category}
                            className="aspect-[4/3] w-full"
                          />
                        </div>
                        <p className="text-sm font-semibold text-slate-900 line-clamp-2">
                          {product.name}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {supplier.business_name}
                        </p>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 tabular-nums">
                  <tr>
                    <th className="py-3 pr-4 font-medium text-slate-500">
                      Main Listed Price
                    </th>
                    {items.map(({ product }) => {
                      const listedPrice =
                        product.selling_price != null && product.selling_price > 0
                          ? product.selling_price
                          : product.wholesale_price;
                      return (
                        <td
                          key={product.id}
                          className="px-3 py-3 text-sm font-bold text-slate-900"
                        >
                          {formatWholesaleInr(listedPrice)} / {product.unit_label}
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <th className="py-3 pr-4 font-medium text-slate-500">
                      Wholesale Rate
                    </th>
                    {items.map(({ product }) => (
                      <td key={product.id} className="px-3 py-3 text-slate-800">
                        {product.trade_wholesale_price != null
                          ? `${formatWholesaleInr(product.trade_wholesale_price)} / ${product.unit_label}`
                          : '—'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th className="py-3 pr-4 font-medium text-slate-500">
                      Minimum Order Qty
                    </th>
                    {items.map(({ product }) => (
                      <td
                        key={product.id}
                        className="px-3 py-3 font-semibold text-slate-800"
                      >
                        {product.moq} {product.unit_label}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th className="py-3 pr-4 font-medium text-slate-500">
                      Estimated MOQ Spend
                    </th>
                    {items.map(({ product }) => {
                      const listedPrice =
                        product.selling_price != null && product.selling_price > 0
                          ? product.selling_price
                          : product.wholesale_price;
                      return (
                        <td key={product.id} className="px-3 py-3 text-slate-800">
                          {formatWholesaleInr(listedPrice * product.moq)}
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <th className="py-3 pr-4 font-medium text-slate-500">
                      Availability
                    </th>
                    {items.map(({ product }) => (
                      <td key={product.id} className="px-3 py-3 text-slate-700">
                        {product.availability_status ?? 'Ready to Ship'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th className="py-3 pr-4 font-medium text-slate-500">
                      Category
                    </th>
                    {items.map(({ product }) => (
                      <td key={product.id} className="px-3 py-3 text-slate-700">
                        {product.category}
                        {product.subcategory ? ` · ${product.subcategory}` : ''}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th className="py-3 pr-4 font-medium text-slate-500">
                      Supplier Location
                    </th>
                    {items.map(({ supplier, product }) => (
                      <td key={product.id} className="px-3 py-3 text-slate-700">
                        {supplier.location}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th className="py-3 pr-4 font-medium text-slate-500">
                      Trust Verification
                    </th>
                    {items.map(({ supplier, product }) => (
                      <td key={product.id} className="px-3 py-3 text-slate-700">
                        {supplier.verified_trust_level ? (
                          <span className="inline-flex items-center gap-1 font-medium text-emerald-800">
                            <ShieldCheck className="h-3.5 w-3.5" />
                            <span>
                              {
                                VERIFICATION_TRUST_LABELS[
                                  supplier.verified_trust_level
                                ]
                              }
                            </span>
                          </span>
                        ) : (
                          'Standard profile'
                        )}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th className="py-3 pr-4 font-medium text-slate-500">
                      Actions
                    </th>
                    {items.map(({ product, supplier }) => (
                      <td key={product.id} className="px-3 py-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onSelectProduct(supplier, product)}
                            className="inline-flex min-h-[36px] items-center rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
                          >
                            View &amp; connect
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemove(product.id)}
                            aria-label={`Remove ${product.name} from comparison`}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-600 hover:bg-slate-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Remove</span>
                          </button>
                        </div>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
