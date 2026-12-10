/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { useState } from 'react';
import {
  CheckCircle2,
  Package,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import type { AppSection } from '../../types/growviaApp';
import { useGrowviaApp } from '../app-state/GrowviaAppContext';
import { BackButton } from '../common/BackButton';
import { formatWholesaleInr } from '../marketplace/demoMarketplaceService';
import { ProductVisual } from '../marketplace/ProductVisual';

interface CustomerCartViewProps {
  onNavigate: (section: AppSection) => void;
  onBack?: () => void;
}

export function CustomerCartView({ onNavigate, onBack }: CustomerCartViewProps) {
  const { cartItems, removeFromCart, updateCartQuantity, placeOrder } = useGrowviaApp();
  const [orderSuccess, setOrderSuccess] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const subtotal = cartItems.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );
  const shippingFee = cartItems.length > 0 ? 99 : 0;
  const totalAmount = subtotal + shippingFee;

  function handleCheckout() {
    setErrorMsg(null);
    const res = placeOrder();
    if (!res.ok) {
      setErrorMsg(res.errorMessage ?? 'Unable to place order.');
      return;
    }
    setOrderSuccess(`Order #${res.orderId?.slice(-6)} placed successfully!`);
  }

  if (orderSuccess) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-4 shadow-sm">
        <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
        <h2 className="text-xl font-bold text-slate-900">Order Confirmed</h2>
        <p className="text-xs sm:text-sm text-slate-600">{orderSuccess}</p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-4">
          <button
            type="button"
            onClick={() => {
              setOrderSuccess(null);
              onNavigate('orders');
            }}
            className="inline-flex min-h-[40px] items-center rounded-xl bg-emerald-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800"
          >
            View My Orders
          </button>
          <button
            type="button"
            onClick={() => {
              setOrderSuccess(null);
              onNavigate('discover');
            }}
            className="inline-flex min-h-[40px] items-center rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Continue Shopping
          </button>
        </div>
      </div>
    );
  }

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
            Customer Shopping Cart
          </p>
          <h1 className="mt-0.5 text-xl font-bold tracking-tight text-slate-900">
            Your Bag ({cartItems.length} items)
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('orders')}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Package className="h-4 w-4 text-emerald-700" />
            <span>My Orders</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('discover')}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            <ShoppingBag className="h-4 w-4 text-emerald-700" />
            <span>Explore More Shops</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-900">
          {errorMsg}
        </div>
      )}

      {cartItems.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center space-y-3">
          <ShoppingBag className="mx-auto h-10 w-10 text-slate-300" />
          <h3 className="text-sm font-bold text-slate-900">Your shopping cart is empty</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Discover verified small business storefronts and add retail items to your cart.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('discover')}
            className="mt-2 inline-flex min-h-[40px] items-center rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
          >
            Explore Marketplace
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Cart Items List */}
          <div className="lg:col-span-8 space-y-4">
            {cartItems.map((item) => (
              <article key={item.id} className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                  <div className="h-20 w-20 shrink-0 rounded-xl overflow-hidden bg-slate-100">
                    <ProductVisual imageUrl={item.imageUrl} productName={item.name} category="Retail" className="h-full w-full" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-emerald-800 truncate">{item.businessName}</p>
                    <h3 className="text-sm font-bold text-slate-900 truncate">{item.name}</h3>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {formatWholesaleInr(item.price)} per {item.unitLabel}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end w-full sm:w-auto gap-4">
                  <div className="flex items-center gap-2">
                    <label htmlFor={`qty-${item.id}`} className="sr-only">Quantity</label>
                    <select
                      id={`qty-${item.id}`}
                      value={item.quantity}
                      onChange={(e) => updateCartQuantity(item.id, Number(e.target.value))}
                      className="h-9 rounded-lg border border-slate-300 bg-white px-2 text-xs font-semibold text-slate-800"
                    >
                      {[1, 2, 3, 4, 5, 10, 20, 50].map((n) => (
                        <option key={n} value={n}>{n} {item.unitLabel}</option>
                      ))}
                    </select>
                  </div>

                  <div className="text-right min-w-[70px] tabular-nums">
                    <p className="text-sm font-bold text-slate-900">
                      {formatWholesaleInr(item.price * item.quantity)}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => removeFromCart(item.id)}
                    aria-label={`Remove ${item.name}`}
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-400 hover:text-red-600 hover:border-red-200 transition-colors"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </article>
            ))}
          </div>

          {/* Cart Summary & Checkout */}
          <div className="lg:col-span-4 space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4 shadow-xs">
              <h3 className="text-sm font-bold text-slate-900">Order Summary</h3>

              <div className="space-y-2 text-xs text-slate-600 border-t border-slate-100 pt-3">
                <div className="flex justify-between">
                  <span>Subtotal ({cartItems.length} items)</span>
                  <span className="font-semibold text-slate-900 tabular-nums">{formatWholesaleInr(subtotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Estimated Delivery / Shipping</span>
                  <span className="font-semibold text-slate-900 tabular-nums">{formatWholesaleInr(shippingFee)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-100 pt-2 text-sm font-bold text-slate-900">
                  <span>Total Amount</span>
                  <span className="text-emerald-800 tabular-nums">{formatWholesaleInr(totalAmount)}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCheckout}
                className="w-full flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-emerald-700 py-3 text-xs font-bold text-white hover:bg-emerald-800 transition-colors"
              >
                <Package className="h-4 w-4" />
                <span>Place Secure Order</span>
              </button>

              <p className="text-[11px] text-center text-slate-500">
                Secure checkout backed by Growvia buyer protection &amp; direct seller dispatch.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
