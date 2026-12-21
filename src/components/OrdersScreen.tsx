import { AlertCircle, CheckCircle2, ChefHat, Clock, PackageCheck, RefreshCw } from 'lucide-react';
import { formatOrderTimestamp, formatRM } from '../lib/format';
import type { Order, OrderStatus } from '../types';

interface OrdersScreenProps {
  orders: Order[];
  loading: boolean;
  error: string | null;
  updatingOrderId: number | null;
  lastPlacedOrderId: number | null;
  onRefresh: () => void;
  onAdvanceStatus: (orderId: number, nextStatus: OrderStatus) => Promise<void>;
  onBrowseMenu: () => void;
}

const STATUS_STEPS: OrderStatus[] = [
  'Pending',
  'Preparing',
  'Ready for Pickup',
  'Completed',
];

function getNextStatus(current: OrderStatus): OrderStatus | null {
  const idx = STATUS_STEPS.indexOf(current);
  if (idx === -1 || idx >= STATUS_STEPS.length - 1) return null;
  return STATUS_STEPS[idx + 1];
}

function StatusDisplay({ status }: { status: OrderStatus }) {
  if (status === 'Pending') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800">
        <Clock className="w-3.5 h-3.5" />
        Pending
      </span>
    );
  }
  if (status === 'Preparing') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-800">
        <ChefHat className="w-3.5 h-3.5" />
        Preparing
      </span>
    );
  }
  if (status === 'Ready for Pickup') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
        <PackageCheck className="w-3.5 h-3.5" />
        Ready for Pickup
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
      <CheckCircle2 className="w-3.5 h-3.5" />
      Completed
    </span>
  );
}

export function OrdersScreen({
  orders,
  loading,
  error,
  updatingOrderId,
  lastPlacedOrderId,
  onRefresh,
  onAdvanceStatus,
  onBrowseMenu,
}: OrdersScreenProps) {
  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Order Status
          </h1>
          <p className="text-sm text-slate-600">
            Track kitchen progress from Pending to Ready for Pickup
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 active:scale-[0.98] transition-all disabled:opacity-50 cursor-pointer self-start sm:self-auto whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh Orders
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
            onClick={onRefresh}
            className="min-h-[44px] px-4 py-2 rounded-lg bg-red-700 text-white text-xs font-semibold hover:bg-red-800 cursor-pointer whitespace-nowrap shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {loading && orders.length === 0 ? (
        <div className="space-y-4">
          {Array.from({ length: 2 }).map((_, idx) => (
            <div
              key={idx}
              className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3"
            >
              <div className="h-5 w-40 bg-slate-200 rounded animate-pulse" />
              <div className="h-4 w-64 bg-slate-100 rounded animate-pulse" />
              <div className="h-2 w-full bg-slate-100 rounded animate-pulse" />
            </div>
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 max-w-lg mx-auto text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center mx-auto">
            <Clock className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-slate-900">No Orders Placed Yet</h2>
            <p className="text-sm text-slate-600">
              Place your first order from the daily menu to see live kitchen status updates here.
            </p>
          </div>
          <button
            type="button"
            onClick={onBrowseMenu}
            className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-800 text-white text-sm font-medium hover:bg-blue-900 cursor-pointer whitespace-nowrap"
          >
            Go to Menu
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {orders.map((order) => {
            const stepIndex = STATUS_STEPS.indexOf(order.status);
            const nextStatus = getNextStatus(order.status);
            const isHighlighted = lastPlacedOrderId === order.id;

            return (
              <article
                key={order.id}
                className={`bg-white rounded-2xl border p-5 space-y-4 ${
                  isHighlighted ? 'border-blue-700 ring-1 ring-blue-700' : 'border-slate-200'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-base font-bold font-mono tabular-nums text-slate-900">
                        {order.orderCode}
                      </h2>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span className="text-sm font-medium text-slate-800">
                        {order.customerName}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span>
                        Pickup{' '}
                        <strong className="font-mono tabular-nums text-slate-800">
                          {order.pickupTime}
                        </strong>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        Placed {formatOrderTimestamp(order.createdAt)}
                      </span>
                    </div>
                  </div>

                  <StatusDisplay status={order.status} />
                </div>

                {/* 4-Step Progress Indicator */}
                <div className="space-y-1.5" aria-label={`Order progress: ${order.status}`}>
                  <div className="grid grid-cols-4 gap-1.5">
                    {STATUS_STEPS.map((step, index) => {
                      const reached = index <= stepIndex;
                      return (
                        <div
                          key={step}
                          className={`h-1.5 rounded-full transition-colors ${
                            reached
                              ? order.status === 'Ready for Pickup'
                                ? 'bg-emerald-600'
                                : 'bg-blue-700'
                              : 'bg-slate-200'
                          }`}
                        />
                      );
                    })}
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>Pending</span>
                    <span>Preparing</span>
                    <span>Ready</span>
                    <span>Picked Up</span>
                  </div>
                </div>

                {/* Itemized Summary */}
                <ul className="border-t border-slate-100 pt-3 space-y-1.5 text-sm">
                  {order.items.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-2 text-slate-700"
                    >
                      <span>
                        <span className="font-mono tabular-nums font-semibold text-slate-900 mr-1.5">
                          {item.quantity}x
                        </span>
                        {item.itemName}
                      </span>
                      <span className="font-mono tabular-nums text-slate-600 shrink-0">
                        {formatRM(item.unitPriceCents * item.quantity)}
                      </span>
                    </li>
                  ))}
                </ul>

                {order.notes && (
                  <p className="text-xs text-slate-600 bg-slate-50 rounded-lg px-3 py-2">
                    Note: {order.notes}
                  </p>
                )}

                <div className="border-t border-slate-100 pt-3 flex items-center justify-between gap-3">
                  <div className="text-sm">
                    <span className="text-slate-500 mr-1.5">Total</span>
                    <span className="font-mono tabular-nums font-bold text-slate-900">
                      {formatRM(order.totalCents)}
                    </span>
                  </div>

                  {nextStatus && (
                    <button
                      type="button"
                      disabled={updatingOrderId === order.id}
                      onClick={() => onAdvanceStatus(order.id, nextStatus)}
                      className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-800 text-xs font-semibold hover:bg-slate-100 active:scale-[0.98] transition-all disabled:opacity-50 cursor-pointer whitespace-nowrap"
                    >
                      {updatingOrderId === order.id
                        ? 'Updating...'
                        : `Mark ${nextStatus}`}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
