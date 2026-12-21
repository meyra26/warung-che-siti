import { AlertCircle, Minus, Plus, RefreshCw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatRM } from '../lib/format';
import type { CartEntry, MenuCategory, MenuItem } from '../types';
import { DishMedia } from './DishMedia';

interface MenuScreenProps {
  items: MenuItem[];
  loading: boolean;
  error: string | null;
  cart: CartEntry[];
  onRetry: () => void;
  onAdd: (menuItemId: number) => void;
  onUpdateQty: (menuItemId: number, delta: number) => void;
  onGoToCart: () => void;
}

const CATEGORIES: Array<'All' | MenuCategory> = ['All', 'Mains', 'Kuih & Toast', 'Drinks'];

export function MenuScreen({
  items,
  loading,
  error,
  cart,
  onRetry,
  onAdd,
  onUpdateQty,
  onGoToCart,
}: MenuScreenProps) {
  const [selectedCategory, setSelectedCategory] = useState<'All' | MenuCategory>('All');

  const cartMap = useMemo(() => {
    const map = new Map<number, number>();
    for (const entry of cart) {
      map.set(entry.menuItemId, entry.quantity);
    }
    return map;
  }, [cart]);

  const filteredItems = useMemo(() => {
    if (selectedCategory === 'All') return items;
    return items.filter((item) => item.category === selectedCategory);
  }, [items, selectedCategory]);

  const cartSummary = useMemo(() => {
    let count = 0;
    let totalCents = 0;
    for (const entry of cart) {
      const dish = items.find((i) => i.id === entry.menuItemId);
      if (dish) {
        count += entry.quantity;
        totalCents += dish.priceCents * entry.quantity;
      }
    }
    return { count, totalCents };
  }, [cart, items]);

  if (loading && items.length === 0) {
    return (
      <section aria-label="Loading daily menu" className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="h-7 w-48 bg-slate-200 rounded-md animate-pulse" />
          <div className="h-9 w-24 bg-slate-200 rounded-lg animate-pulse" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3"
            >
              <div className="aspect-[4/3] w-full bg-slate-200 rounded-xl animate-pulse" />
              <div className="h-5 w-2/3 bg-slate-200 rounded animate-pulse" />
              <div className="h-4 w-full bg-slate-100 rounded animate-pulse" />
              <div className="h-11 w-full bg-slate-100 rounded-xl animate-pulse" />
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (error && items.length === 0) {
    return (
      <section
        role="alert"
        className="bg-white rounded-2xl border border-red-200 p-6 max-w-lg mx-auto my-8 text-center space-y-4"
      >
        <div className="w-12 h-12 rounded-xl bg-red-50 text-red-700 flex items-center justify-center mx-auto">
          <AlertCircle className="w-6 h-6" />
        </div>
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-slate-900">Menu Unavailable</h2>
          <p className="text-sm text-slate-600 leading-relaxed">{error}</p>
        </div>
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-800 text-white text-sm font-medium hover:bg-blue-900 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
        >
          <RefreshCw className="w-4 h-4" />
          Retry Connection
        </button>
      </section>
    );
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
            Daily Kelantanese Menu
          </h1>
          <p className="text-sm text-slate-600">
            Freshly cooked in Kota Bharu style · Live kitchen stock
          </p>
        </div>

        <button
          type="button"
          onClick={onRetry}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 active:scale-[0.98] transition-all disabled:opacity-50 cursor-pointer self-start sm:self-auto whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh Stock
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
            <p className="text-sm text-red-900">{error}</p>
          </div>
          <button
            type="button"
            onClick={onRetry}
            className="min-h-[44px] px-4 py-2 rounded-lg bg-red-700 text-white text-xs font-semibold hover:bg-red-800 cursor-pointer whitespace-nowrap shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Interactive Filter Segmented Control */}
      <div
        role="tablist"
        aria-label="Menu categories"
        className="flex items-center gap-1.5 p-1 bg-slate-200/70 rounded-xl overflow-x-auto"
      >
        {CATEGORIES.map((category) => {
          const active = selectedCategory === category;
          return (
            <button
              key={category}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSelectedCategory(category)}
              className={`min-h-[44px] px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {category}
            </button>
          );
        })}
      </div>

      {/* Responsive Menu Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredItems.map((item) => {
          const soldOut = !item.isAvailable || item.stock <= 0;
          const qtyInCart = cartMap.get(item.id) ?? 0;
          const atStockLimit = qtyInCart >= item.stock;

          return (
            <article
              key={item.id}
              className={`group bg-white rounded-2xl border p-4 flex flex-col justify-between gap-4 transition-colors ${
                soldOut ? 'border-slate-200 bg-slate-50/70' : 'border-slate-200'
              }`}
            >
              <div className="space-y-3">
                <DishMedia
                  slug={item.slug}
                  name={item.name}
                  imageUrl={item.imageUrl}
                  soldOut={soldOut}
                />

                <div className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="text-lg font-semibold text-slate-900 leading-snug">
                      {item.name}
                    </h2>
                    <span className="font-mono tabular-nums text-base font-semibold text-slate-900 whitespace-nowrap shrink-0">
                      {formatRM(item.priceCents)}
                    </span>
                  </div>

                  {/* Unboxed quiet metadata with typographic separator */}
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-slate-500">{item.category}</span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    {soldOut ? (
                      <span className="font-semibold text-red-700">Sold Out</span>
                    ) : item.stock <= 2 ? (
                      <span className="font-semibold text-amber-700 font-mono tabular-nums">
                        Only {item.stock} left
                      </span>
                    ) : (
                      <span className="text-emerald-700 font-medium font-mono tabular-nums">
                        {item.stock} in stock
                      </span>
                    )}
                  </div>

                  <p className="text-sm text-slate-600 leading-relaxed line-clamp-2">
                    {item.description}
                  </p>
                </div>
              </div>

              <div className="pt-1">
                {soldOut ? (
                  <button
                    type="button"
                    disabled
                    aria-disabled="true"
                    className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-slate-200 text-slate-500 text-sm font-semibold cursor-not-allowed whitespace-nowrap"
                  >
                    Sold Out
                  </button>
                ) : qtyInCart > 0 ? (
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1 bg-slate-100 rounded-xl p-1">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.id, -1)}
                        aria-label={`Decrease quantity of ${item.name}`}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg bg-white text-slate-800 border border-slate-200 hover:bg-slate-50 active:scale-[0.97] transition-all cursor-pointer"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span
                        className="min-w-[36px] text-center font-mono tabular-nums text-sm font-semibold text-slate-900"
                        aria-live="polite"
                      >
                        {qtyInCart}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.id, 1)}
                        disabled={atStockLimit}
                        aria-label={`Increase quantity of ${item.name}`}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg bg-white text-slate-800 border border-slate-200 hover:bg-slate-50 active:scale-[0.97] transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={onGoToCart}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-blue-800 text-white text-sm font-medium hover:bg-blue-900 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
                    >
                      View Cart
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => onAdd(item.id)}
                    className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-blue-800 text-white text-sm font-medium hover:bg-blue-900 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
                  >
                    Add to Order
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {/* Inline Cart Callout Banner (scrollable, non-sticky so 15% mobile sticky cap is respected) */}
      {cartSummary.count > 0 && (
        <div className="bg-blue-950 text-white rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-0.5">
            <p className="text-sm font-medium text-blue-100">
              {cartSummary.count} {cartSummary.count === 1 ? 'item' : 'items'} in your order
            </p>
            <p className="text-xl font-bold font-mono tabular-nums">
              {formatRM(cartSummary.totalCents)}
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToCart}
            className="min-h-[44px] px-6 py-2.5 rounded-xl bg-white text-blue-950 text-sm font-semibold hover:bg-blue-50 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap shrink-0"
          >
            Review & Pick Up Time
          </button>
        </div>
      )}
    </section>
  );
}
