import { AlertCircle, Minus, Plus, RotateCcw, ServerOff } from 'lucide-react';
import { formatRM } from '../lib/format';
import type { MenuItem } from '../types';

interface StaffScreenProps {
  items: MenuItem[];
  busyItemId: number | null;
  resetting: boolean;
  faultSimulated: boolean;
  faultBusy: boolean;
  error: string | null;
  onToggleAvailability: (item: MenuItem) => Promise<void>;
  onAdjustStock: (item: MenuItem, delta: number) => Promise<void>;
  onResetDemo: () => Promise<void>;
  onToggleFault: () => Promise<void>;
}

export function StaffScreen({
  items,
  busyItemId,
  resetting,
  faultSimulated,
  faultBusy,
  error,
  onToggleAvailability,
  onAdjustStock,
  onResetDemo,
  onToggleFault,
}: StaffScreenProps) {
  return (
    <section className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Staff & Operator Controls
          </h1>
          <p className="text-sm text-slate-600">
            Toggle daily dish availability immediately or adjust kitchen stock counts
          </p>
        </div>

        <button
          type="button"
          onClick={onResetDemo}
          disabled={resetting}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-800 text-sm font-medium hover:bg-slate-50 active:scale-[0.98] transition-all disabled:opacity-50 cursor-pointer self-start sm:self-auto whitespace-nowrap shrink-0"
        >
          <RotateCcw className={`w-4 h-4 ${resetting ? 'animate-spin' : ''}`} />
          {resetting ? 'Resetting...' : 'Reset Demo Stock'}
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-start gap-3"
        >
          <AlertCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
          <p className="text-sm text-red-900">{error}</p>
        </div>
      )}

      {/* Availability Toggle List */}
      <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
        {items.map((item) => {
          const isAvailable = item.isAvailable && item.stock > 0;
          const isBusy = busyItemId === item.id;

          return (
            <div
              key={item.id}
              className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h2 className="text-base font-semibold text-slate-900">{item.name}</h2>
                  <span className="font-mono tabular-nums text-sm text-slate-500">
                    {formatRM(item.priceCents)}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-500">{item.category}</span>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  {isAvailable ? (
                    <span className="font-semibold text-emerald-700">
                      In Stock ({item.stock})
                    </span>
                  ) : (
                    <span className="font-semibold text-red-700">Sold Out</span>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                {/* Quick Stock Stepper */}
                <div className="flex items-center gap-1 bg-slate-100 rounded-xl p-1">
                  <button
                    type="button"
                    disabled={isBusy || item.stock <= 0}
                    onClick={() => onAdjustStock(item, -1)}
                    aria-label={`Decrease stock for ${item.name}`}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg bg-white border border-slate-200 text-slate-800 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="min-w-[36px] text-center font-mono tabular-nums text-sm font-semibold text-slate-900">
                    {item.stock}
                  </span>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => onAdjustStock(item, 1)}
                    aria-label={`Increase stock for ${item.name}`}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg bg-white border border-slate-200 text-slate-800 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                {/* Immediate Availability Switch */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={isAvailable}
                  aria-label={`Toggle availability for ${item.name}`}
                  disabled={isBusy}
                  onClick={() => onToggleAvailability(item)}
                  className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap ${
                    isAvailable
                      ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                      : 'bg-red-700 text-white hover:bg-red-800'
                  }`}
                >
                  {isBusy
                    ? 'Saving...'
                    : isAvailable
                      ? 'Available · Mark Sold Out'
                      : 'Sold Out · Restock'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Live Demo Fault Test Tool */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
            <ServerOff className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-slate-900">
              Live Demo Fault Test
            </h2>
            <p className="text-sm text-slate-600">
              Simulate a temporary database outage (HTTP 503) to verify graceful mobile error states.
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={faultBusy}
          onClick={onToggleFault}
          className={`min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            faultSimulated
              ? 'bg-red-700 text-white hover:bg-red-800'
              : 'bg-slate-900 text-white hover:bg-slate-800'
          }`}
        >
          {faultBusy
            ? 'Updating...'
            : faultSimulated
              ? 'Restore Server Connection'
              : 'Simulate Server Outage'}
        </button>
      </div>
    </section>
  );
}
