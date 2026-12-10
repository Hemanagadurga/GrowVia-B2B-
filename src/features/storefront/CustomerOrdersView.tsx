/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { Package, ShoppingBag, Truck } from 'lucide-react';
import type { AppSection } from '../../types/growviaApp';
import { useGrowviaApp } from '../app-state/GrowviaAppContext';
import { BackButton } from '../common/BackButton';
import { formatWholesaleInr } from '../marketplace/demoMarketplaceService';

interface CustomerOrdersViewProps {
  onBack?: () => void;
  onNavigate?: (section: AppSection) => void;
}

export function CustomerOrdersView({ onBack, onNavigate }: CustomerOrdersViewProps) {
  const { orders } = useGrowviaApp();

  return (
    <div className="space-y-6">
      {onBack && (
        <div>
          <BackButton onClick={onBack} />
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
            Customer Orders History
          </p>
          <h2 className="mt-0.5 text-xl font-bold tracking-tight text-slate-900">
            Placed Orders &amp; Dispatch Status
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Track active shipments and review order history across small-business storefronts.
          </p>
        </div>
        {onNavigate && (
          <button
            type="button"
            onClick={() => onNavigate('discover')}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            <ShoppingBag className="h-4 w-4 text-emerald-700" />
            <span>Explore Shops</span>
          </button>
        )}
      </div>

      {orders.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center space-y-3">
          <Package className="mx-auto h-9 w-9 text-slate-300" />
          <h3 className="text-sm font-bold text-slate-900">No orders placed yet</h3>
          <p className="text-xs text-slate-500">
            Orders placed through your customer shopping cart will appear here.
          </p>
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('discover')}
              className="mt-2 inline-flex min-h-[40px] items-center rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              Browse Products
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <article key={order.id} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <p className="text-xs font-semibold text-emerald-800">
                    Order #{order.id.slice(-8)}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Placed on {new Date(order.createdAt).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' })}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 capitalize border border-emerald-200">
                    <Truck className="h-3.5 w-3.5 text-emerald-700" />
                    <span>Status: {order.status}</span>
                  </span>
                  <span className="text-sm font-bold text-slate-900 tabular-nums">
                    {formatWholesaleInr(order.totalAmount)}
                  </span>
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="text-xs font-semibold text-slate-700">Items in this order:</h4>
                <ul className="divide-y divide-slate-100">
                  {order.items.map((item) => (
                    <li key={item.id} className="py-2 flex items-center justify-between text-xs">
                      <div className="min-w-0 pr-2">
                        <p className="font-semibold text-slate-900 truncate">{item.name}</p>
                        <p className="text-[11px] text-slate-500">{item.businessName} · Qty: {item.quantity} {item.unitLabel}</p>
                      </div>
                      <span className="font-medium text-slate-800 tabular-nums shrink-0">
                        {formatWholesaleInr(item.price * item.quantity)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
