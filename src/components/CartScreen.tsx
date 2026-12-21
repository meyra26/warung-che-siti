import { AlertTriangle, Clock, Loader2, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import {
  formatRM,
  getDefaultPickupTime,
  getQuickPickupSlots,
  validatePickupTime,
} from '../lib/format';
import type { CartEntry, MenuItem } from '../types';

interface CartScreenProps {
  menuItems: MenuItem[];
  cart: CartEntry[];
  submitting: boolean;
  submitError: string | null;
  conflictItemId: number | null;
  onUpdateQty: (menuItemId: number, delta: number) => void;
  onRemoveItem: (menuItemId: number) => void;
  onRefreshMenu: () => void;
  onBrowseMenu: () => void;
  onSubmitOrder: (payload: {
    customerName: string;
    pickupTime: string;
    pickupTimestamp: string;
    notes: string;
  }) => Promise<void>;
}

export function CartScreen({
  menuItems,
  cart,
  submitting,
  submitError,
  conflictItemId,
  onUpdateQty,
  onRemoveItem,
  onRefreshMenu,
  onBrowseMenu,
  onSubmitOrder,
}: CartScreenProps) {
  const [customerName, setCustomerName] = useState('');
  const [pickupTime, setPickupTime] = useState(() => getDefaultPickupTime());
  const [notes, setNotes] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const quickSlots = useMemo(() => getQuickPickupSlots(), []);

  const lineItems = useMemo(() => {
    return cart
      .map((entry) => {
        const dish = menuItems.find((m) => m.id === entry.menuItemId);
        return dish ? { entry, dish } : null;
      })
      .filter((row): row is { entry: CartEntry; dish: MenuItem } => row !== null);
  }, [cart, menuItems]);

  const totalCents = useMemo(() => {
    return lineItems.reduce(
      (sum, row) => sum + row.dish.priceCents * row.entry.quantity,
      0
    );
  }, [lineItems]);

  const hasUnavailableInCart = lineItems.some(
    ({ entry, dish }) => !dish.isAvailable || dish.stock <= 0 || entry.quantity > dish.stock
  );

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setValidationError(null);

    if (lineItems.length === 0) {
      setValidationError('Your cart is empty. Add at least one dish or drink.');
      return;
    }

    for (const { entry, dish } of lineItems) {
      if (!Number.isInteger(entry.quantity) || entry.quantity <= 0) {
        setValidationError(`Quantity for ${dish.name} must be at least 1.`);
        return;
      }
      if (!dish.isAvailable || dish.stock <= 0) {
        setValidationError(`Sorry, ${dish.name} is sold out. Please remove it from your cart.`);
        return;
      }
      if (entry.quantity > dish.stock) {
        setValidationError(
          `Only ${dish.stock} portion${dish.stock === 1 ? '' : 's'} of ${dish.name} left.`
        );
        return;
      }
    }

    const trimmedName = customerName.trim();
    if (trimmedName.length < 2 || trimmedName.length > 60) {
      setValidationError('Please enter your pickup name (at least 2 characters).');
      return;
    }

    const timeCheck = validatePickupTime(pickupTime);
    if (!timeCheck.valid || !timeCheck.isoTimestamp) {
      setValidationError(timeCheck.error ?? 'Invalid pickup time.');
      return;
    }

    await onSubmitOrder({
      customerName: trimmedName,
      pickupTime,
      pickupTimestamp: timeCheck.isoTimestamp,
      notes: notes.trim(),
    });
  }

  if (lineItems.length === 0) {
    return (
      <section className="bg-white rounded-2xl border border-slate-200 p-8 max-w-lg mx-auto text-center space-y-4">
        <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center mx-auto">
          <ShoppingBag className="w-6 h-6" />
        </div>
        <div className="space-y-1">
          <h1 className="text-xl font-bold text-slate-900">Your Order Cart is Empty</h1>
          <p className="text-sm text-slate-600">
            Select Nasi Kerabu, Roti Titab, or Teh Beng Caramel from the daily menu to start an order.
          </p>
        </div>
        <button
          type="button"
          onClick={onBrowseMenu}
          className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-800 text-white text-sm font-medium hover:bg-blue-900 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
        >
          Browse Menu
        </button>
      </section>
    );
  }

  const activeError = validationError ?? submitError;

  return (
    <section className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          Review & Place Order
        </h1>
        <p className="text-sm text-slate-600">
          Confirm quantities and choose your kopitiam pickup time
        </p>
      </div>

      {activeError && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-red-900">Cannot place order</p>
              <p className="text-sm text-red-800">{activeError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRefreshMenu}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-white border border-red-200 text-red-800 text-xs font-semibold hover:bg-red-100 cursor-pointer whitespace-nowrap shrink-0"
          >
            Sync Live Stock
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Selected Items List */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
          <div className="p-4 sm:p-5 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Selected Items</h2>
            <button
              type="button"
              onClick={onBrowseMenu}
              className="min-h-[44px] px-3 py-1.5 text-sm font-medium text-blue-800 hover:underline cursor-pointer whitespace-nowrap"
            >
              Add More Items
            </button>
          </div>

          {lineItems.map(({ entry, dish }) => {
            const soldOut = !dish.isAvailable || dish.stock <= 0;
            const exceedsStock = entry.quantity > dish.stock;
            const isConflicted = conflictItemId === dish.id || soldOut || exceedsStock;

            return (
              <div
                key={dish.id}
                className={`p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  isConflicted ? 'bg-red-50/60' : ''
                }`}
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-semibold text-slate-900 truncate">
                      {dish.name}
                    </h3>
                  </div>

                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono tabular-nums">
                      {formatRM(dish.priceCents)} each
                    </span>
                    <span aria-hidden="true">·</span>
                    {soldOut ? (
                      <span className="font-semibold text-red-700">Sold Out</span>
                    ) : exceedsStock ? (
                      <span className="font-semibold text-red-700 font-mono tabular-nums">
                        Only {dish.stock} left
                      </span>
                    ) : (
                      <span className="font-mono tabular-nums">{dish.stock} available</span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                  <div className="flex items-center gap-1 bg-slate-100 rounded-xl p-1">
                    <button
                      type="button"
                      onClick={() => onUpdateQty(dish.id, -1)}
                      aria-label={`Decrease quantity of ${dish.name}`}
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg bg-white text-slate-800 border border-slate-200 hover:bg-slate-50 cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="min-w-[32px] text-center font-mono tabular-nums text-sm font-semibold text-slate-900">
                      {entry.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => onUpdateQty(dish.id, 1)}
                      disabled={soldOut || entry.quantity >= dish.stock}
                      aria-label={`Increase quantity of ${dish.name}`}
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg bg-white text-slate-800 border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  <span className="font-mono tabular-nums text-sm font-semibold text-slate-900 min-w-[74px] text-right">
                    {formatRM(dish.priceCents * entry.quantity)}
                  </span>

                  <button
                    type="button"
                    onClick={() => onRemoveItem(dish.id)}
                    aria-label={`Remove ${dish.name} from order`}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Pickup Details & Checkout Form */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 space-y-5"
        >
          <h2 className="text-base font-semibold text-slate-900">Pickup Details</h2>

          <div className="space-y-1.5">
            <label
              htmlFor="customer-name"
              className="block text-sm font-medium text-slate-700"
            >
              Your Name
            </label>
            <input
              id="customer-name"
              type="text"
              required
              maxLength={60}
              value={customerName}
              onChange={(e) => {
                setCustomerName(e.target.value);
                if (validationError) setValidationError(null);
              }}
              placeholder="e.g. Aisyah Rahman"
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:border-blue-700"
            />
          </div>

          <div className="space-y-2">
            <label
              htmlFor="pickup-time"
              className="flex items-center gap-1.5 text-sm font-medium text-slate-700"
            >
              <Clock className="w-4 h-4 text-slate-500" />
              Pickup Time
            </label>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {quickSlots.map((slot) => {
                const selected = pickupTime === slot.timeHHMM;
                return (
                  <button
                    key={slot.label}
                    type="button"
                    onClick={() => {
                      setPickupTime(slot.timeHHMM);
                      setValidationError(null);
                    }}
                    className={`min-h-[44px] px-2.5 py-2 rounded-xl border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      selected
                        ? 'bg-blue-800 border-blue-800 text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span className="block">{slot.label}</span>
                    <span className="block font-mono tabular-nums opacity-85">
                      {slot.timeHHMM}
                    </span>
                  </button>
                );
              })}
            </div>

            <input
              id="pickup-time"
              type="time"
              required
              value={pickupTime}
              onChange={(e) => {
                setPickupTime(e.target.value);
                if (validationError) setValidationError(null);
              }}
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono tabular-nums text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:border-blue-700"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="order-notes" className="block text-sm font-medium text-slate-700">
              Kitchen Note (optional)
            </label>
            <input
              id="order-notes"
              type="text"
              maxLength={200}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Kurang manis, extra sambal"
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:border-blue-700"
            />
          </div>

          <div className="border-t border-slate-100 pt-4 space-y-2">
            <div className="flex items-center justify-between text-sm text-slate-600">
              <span>Items total</span>
              <span className="font-mono tabular-nums">{formatRM(totalCents)}</span>
            </div>
            <div className="flex items-center justify-between text-base font-bold text-slate-900">
              <span>Order Total</span>
              <span className="font-mono tabular-nums text-lg">{formatRM(totalCents)}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || hasUnavailableInCart}
            className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-blue-800 text-white text-sm font-semibold hover:bg-blue-900 active:scale-[0.98] transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Submitting Order...
              </>
            ) : hasUnavailableInCart ? (
              'Resolve Unavailable Items First'
            ) : (
              `Place Order · ${formatRM(totalCents)}`
            )}
          </button>
        </form>
      </div>
    </section>
  );
}
