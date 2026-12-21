import { ClipboardList, ShoppingBag, SlidersHorizontal, Utensils } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { CartScreen } from './components/CartScreen';
import { MenuScreen } from './components/MenuScreen';
import { OrdersScreen } from './components/OrdersScreen';
import { StaffScreen } from './components/StaffScreen';
import {
  ApiError,
  fetchMenu,
  fetchOrders,
  getFaultStatus,
  placeOrder,
  resetDemoMenu,
  setFaultStatus,
  updateItemAvailability,
  updateOrderStatus,
} from './lib/api';
import type { CartEntry, MenuItem, Order, OrderStatus } from './types';

type ActiveTab = 'menu' | 'cart' | 'orders' | 'staff';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('menu');

  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [menuLoading, setMenuLoading] = useState(true);
  const [menuError, setMenuError] = useState<string | null>(null);

  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState<string | null>(null);

  const [cart, setCart] = useState<CartEntry[]>([]);
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [conflictItemId, setConflictItemId] = useState<number | null>(null);
  const [lastPlacedOrderId, setLastPlacedOrderId] = useState<number | null>(null);

  const [busyStaffItemId, setBusyStaffItemId] = useState<number | null>(null);
  const [staffError, setStaffError] = useState<string | null>(null);
  const [resettingDemo, setResettingDemo] = useState(false);
  const [updatingOrderId, setUpdatingOrderId] = useState<number | null>(null);

  const [faultSimulated, setFaultSimulated] = useState(false);
  const [faultBusy, setFaultBusy] = useState(false);

  const loadMenu = useCallback(async () => {
    setMenuLoading(true);
    setMenuError(null);
    try {
      const items = await fetchMenu();
      setMenuItems(items);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to load the café menu.';
      setMenuError(message);
    } finally {
      setMenuLoading(false);
    }
  }, []);

  const loadOrders = useCallback(async () => {
    setOrdersLoading(true);
    setOrdersError(null);
    try {
      const data = await fetchOrders();
      setOrders(data);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to load orders from server.';
      setOrdersError(message);
    } finally {
      setOrdersLoading(false);
    }
  }, []);

  const loadFaultState = useCallback(async () => {
    try {
      const active = await getFaultStatus();
      setFaultSimulated(active);
    } catch {
      // Ignore fault check failure when server itself is unreachable
    }
  }, []);

  useEffect(() => {
    void loadMenu();
    void loadOrders();
    void loadFaultState();
  }, [loadMenu, loadOrders, loadFaultState]);

  function handleTabChange(next: ActiveTab) {
    setActiveTab(next);
    setSubmitError(null);
    setConflictItemId(null);
    setStaffError(null);
    if (next === 'menu' || next === 'cart' || next === 'staff') {
      void loadMenu();
    }
    if (next === 'orders') {
      void loadOrders();
    }
  }

  function handleAddToCart(menuItemId: number) {
    const item = menuItems.find((m) => m.id === menuItemId);
    if (!item || !item.isAvailable || item.stock <= 0) return;

    setCart((prev) => {
      const existing = prev.find((e) => e.menuItemId === menuItemId);
      if (existing) {
        if (existing.quantity >= item.stock) return prev;
        return prev.map((e) =>
          e.menuItemId === menuItemId ? { ...e, quantity: e.quantity + 1 } : e
        );
      }
      return [...prev, { menuItemId, quantity: 1 }];
    });
  }

  function handleUpdateCartQty(menuItemId: number, delta: number) {
    const item = menuItems.find((m) => m.id === menuItemId);
    setSubmitError(null);
    setConflictItemId(null);

    setCart((prev) =>
      prev
        .map((entry) => {
          if (entry.menuItemId !== menuItemId) return entry;
          const nextQty = entry.quantity + delta;
          if (nextQty <= 0) return null;
          if (item && delta > 0 && nextQty > item.stock) return entry;
          return { ...entry, quantity: nextQty };
        })
        .filter((entry): entry is CartEntry => entry !== null)
    );
  }

  function handleRemoveFromCart(menuItemId: number) {
    setSubmitError(null);
    setConflictItemId(null);
    setCart((prev) => prev.filter((e) => e.menuItemId !== menuItemId));
  }

  async function handleSubmitOrder(payload: {
    customerName: string;
    pickupTime: string;
    pickupTimestamp: string;
    notes: string;
  }) {
    setSubmittingOrder(true);
    setSubmitError(null);
    setConflictItemId(null);

    try {
      const created = await placeOrder({
        customerName: payload.customerName,
        pickupTime: payload.pickupTime,
        pickupTimestamp: payload.pickupTimestamp,
        notes: payload.notes,
        items: cart,
      });

      setCart([]);
      setLastPlacedOrderId(created.id);
      setOrders((prev) => [created, ...prev]);
      await loadMenu();
      setActiveTab('orders');
    } catch (err) {
      if (err instanceof ApiError) {
        setSubmitError(err.message);
        if (err.itemId) {
          setConflictItemId(err.itemId);
        }
        if (err.status === 409) {
          await loadMenu();
        }
      } else {
        setSubmitError('Failed to place order. Please try again.');
      }
    } finally {
      setSubmittingOrder(false);
    }
  }

  async function handleToggleAvailability(item: MenuItem) {
    setBusyStaffItemId(item.id);
    setStaffError(null);
    const currentlyAvailable = item.isAvailable && item.stock > 0;
    try {
      const updated = await updateItemAvailability(item.id, {
        isAvailable: !currentlyAvailable,
      });
      setMenuItems((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
    } catch (err) {
      setStaffError(
        err instanceof Error ? err.message : 'Failed to update item availability.'
      );
    } finally {
      setBusyStaffItemId(null);
    }
  }

  async function handleAdjustStock(item: MenuItem, delta: number) {
    const nextStock = Math.max(0, item.stock + delta);
    setBusyStaffItemId(item.id);
    setStaffError(null);
    try {
      const updated = await updateItemAvailability(item.id, {
        stock: nextStock,
      });
      setMenuItems((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
    } catch (err) {
      setStaffError(
        err instanceof Error ? err.message : 'Failed to update stock count.'
      );
    } finally {
      setBusyStaffItemId(null);
    }
  }

  async function handleResetDemo() {
    setResettingDemo(true);
    setStaffError(null);
    try {
      const items = await resetDemoMenu();
      setMenuItems(items);
    } catch (err) {
      setStaffError(
        err instanceof Error ? err.message : 'Failed to reset demo stock.'
      );
    } finally {
      setResettingDemo(false);
    }
  }

  async function handleToggleFault() {
    setFaultBusy(true);
    setStaffError(null);
    try {
      const nextState = await setFaultStatus(!faultSimulated);
      setFaultSimulated(nextState);
      if (!nextState) {
        await Promise.all([loadMenu(), loadOrders()]);
      } else {
        setMenuError(
          'Backend database is temporarily unreachable (simulated outage). Please retry in a moment.'
        );
        setOrdersError(
          'Backend database is temporarily unreachable (simulated outage). Please retry in a moment.'
        );
      }
    } catch (err) {
      setStaffError(
        err instanceof Error ? err.message : 'Failed to toggle fault test.'
      );
    } finally {
      setFaultBusy(false);
    }
  }

  async function handleAdvanceOrderStatus(orderId: number, nextStatus: OrderStatus) {
    setUpdatingOrderId(orderId);
    setOrdersError(null);
    try {
      const updated = await updateOrderStatus(orderId, nextStatus);
      setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
    } catch (err) {
      setOrdersError(
        err instanceof Error ? err.message : 'Failed to update order status.'
      );
    } finally {
      setUpdatingOrderId(null);
    }
  }

  const cartCount = useMemo(
    () => cart.reduce((sum, entry) => sum + entry.quantity, 0),
    [cart]
  );

  const activeOrdersCount = useMemo(
    () => orders.filter((o) => o.status !== 'Completed').length,
    [orders]
  );

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* 3-Zone Sticky Top Bar (compact h-12 on mobile to respect 15% sticky cap) */}
      <header className="sticky top-0 z-30 h-12 md:h-16 bg-white/90 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Wordmark */}
          <button
            type="button"
            onClick={() => handleTabChange('menu')}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Warung Che Siti
          </button>

          {/* Zone 2: Clean Desktop Navigation Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            <button
              type="button"
              onClick={() => handleTabChange('menu')}
              className={`min-h-[44px] px-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'menu'
                  ? 'text-blue-800 underline underline-offset-8 decoration-2'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Menu
            </button>
            <button
              type="button"
              onClick={() => handleTabChange('cart')}
              className={`min-h-[44px] px-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'cart'
                  ? 'text-blue-800 underline underline-offset-8 decoration-2'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Order Cart
            </button>
            <button
              type="button"
              onClick={() => handleTabChange('orders')}
              className={`min-h-[44px] px-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'orders'
                  ? 'text-blue-800 underline underline-offset-8 decoration-2'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Orders{activeOrdersCount > 0 ? ` (${activeOrdersCount})` : ''}
            </button>
            <button
              type="button"
              onClick={() => handleTabChange('staff')}
              className={`min-h-[44px] px-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'staff'
                  ? 'text-blue-800 underline underline-offset-8 decoration-2'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Staff View
            </button>
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => handleTabChange('cart')}
              className="min-h-[36px] md:min-h-[44px] px-3.5 md:px-4 py-1.5 md:py-2 rounded-xl bg-blue-800 text-white text-xs md:text-sm font-medium hover:bg-blue-900 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap shrink-0 font-mono tabular-nums"
            >
              Cart ({cartCount})
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Feed */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-24 md:py-8">
        {activeTab === 'menu' && (
          <MenuScreen
            items={menuItems}
            loading={menuLoading}
            error={menuError}
            cart={cart}
            onRetry={loadMenu}
            onAdd={handleAddToCart}
            onUpdateQty={handleUpdateCartQty}
            onGoToCart={() => handleTabChange('cart')}
          />
        )}

        {activeTab === 'cart' && (
          <CartScreen
            menuItems={menuItems}
            cart={cart}
            submitting={submittingOrder}
            submitError={submitError}
            conflictItemId={conflictItemId}
            onUpdateQty={handleUpdateCartQty}
            onRemoveItem={handleRemoveFromCart}
            onRefreshMenu={() => {
              setSubmitError(null);
              setConflictItemId(null);
              void loadMenu();
            }}
            onBrowseMenu={() => handleTabChange('menu')}
            onSubmitOrder={handleSubmitOrder}
          />
        )}

        {activeTab === 'orders' && (
          <OrdersScreen
            orders={orders}
            loading={ordersLoading}
            error={ordersError}
            updatingOrderId={updatingOrderId}
            lastPlacedOrderId={lastPlacedOrderId}
            onRefresh={loadOrders}
            onAdvanceStatus={handleAdvanceOrderStatus}
            onBrowseMenu={() => handleTabChange('menu')}
          />
        )}

        {activeTab === 'staff' && (
          <StaffScreen
            items={menuItems}
            busyItemId={busyStaffItemId}
            resetting={resettingDemo}
            faultSimulated={faultSimulated}
            faultBusy={faultBusy}
            error={staffError}
            onToggleAvailability={handleToggleAvailability}
            onAdjustStock={handleAdjustStock}
            onResetDemo={handleResetDemo}
            onToggleFault={handleToggleFault}
          />
        )}
      </main>

      {/* Mobile Bottom Thumb-Zone Tab Bar (56px height) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
      >
        <div className="grid grid-cols-4 h-14 items-center">
          <button
            type="button"
            onClick={() => handleTabChange('menu')}
            className={`h-full flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
              activeTab === 'menu' ? 'text-blue-800' : 'text-slate-500'
            }`}
          >
            <Utensils className="w-5 h-5" strokeWidth={activeTab === 'menu' ? 2.25 : 1.75} />
            <span className="text-[11px] font-medium tracking-tight">Menu</span>
          </button>

          <button
            type="button"
            onClick={() => handleTabChange('cart')}
            className={`relative h-full flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
              activeTab === 'cart' ? 'text-blue-800' : 'text-slate-500'
            }`}
          >
            <div className="relative">
              <ShoppingBag
                className="w-5 h-5"
                strokeWidth={activeTab === 'cart' ? 2.25 : 1.75}
              />
              {cartCount > 0 && (
                <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-blue-800 text-white text-[10px] font-mono font-bold flex items-center justify-center">
                  {cartCount}
                </span>
              )}
            </div>
            <span className="text-[11px] font-medium tracking-tight">Cart</span>
          </button>

          <button
            type="button"
            onClick={() => handleTabChange('orders')}
            className={`relative h-full flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
              activeTab === 'orders' ? 'text-blue-800' : 'text-slate-500'
            }`}
          >
            <div className="relative">
              <ClipboardList
                className="w-5 h-5"
                strokeWidth={activeTab === 'orders' ? 2.25 : 1.75}
              />
              {activeOrdersCount > 0 && (
                <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-emerald-700 text-white text-[10px] font-mono font-bold flex items-center justify-center">
                  {activeOrdersCount}
                </span>
              )}
            </div>
            <span className="text-[11px] font-medium tracking-tight">Orders</span>
          </button>

          <button
            type="button"
            onClick={() => handleTabChange('staff')}
            className={`h-full flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
              activeTab === 'staff' ? 'text-blue-800' : 'text-slate-500'
            }`}
          >
            <SlidersHorizontal
              className="w-5 h-5"
              strokeWidth={activeTab === 'staff' ? 2.25 : 1.75}
            />
            <span className="text-[11px] font-medium tracking-tight">Staff</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
