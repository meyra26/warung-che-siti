import 'package:flutter/material.dart';

import 'api_service.dart';
import 'models.dart';

void main() {
  runApp(const WarungCheSitiApp());
}

class WarungCheSitiApp extends StatelessWidget {
  const WarungCheSitiApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Warung Che Siti',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        useMaterial3: true,
        colorScheme: ColorScheme.fromSeed(
          seedColor: const Color(0xFF1E40AF),
          surface: const Color(0xFFF8FAFC),
        ),
        scaffoldBackgroundColor: const Color(0xFFF8FAFC),
      ),
      home: const HomeShell(),
    );
  }
}

class HomeShell extends StatefulWidget {
  const HomeShell({super.key});

  @override
  State<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends State<HomeShell> {
  final ApiService _api = ApiService();

  int _tabIndex = 0;

  List<MenuItem> _menuItems = [];
  bool _menuLoading = true;
  String? _menuError;

  List<CafeOrder> _orders = [];
  bool _ordersLoading = false;
  String? _ordersError;

  /// Maps menuItemId -> quantity
  final Map<int, int> _cart = {};
  bool _submittingOrder = false;
  String? _submitError;
  int? _conflictItemId;
  int? _lastPlacedOrderId;

  int? _busyStaffItemId;
  bool _resettingDemo = false;
  String? _staffError;
  int? _updatingOrderId;

  bool _faultSimulated = false;
  bool _faultBusy = false;

  @override
  void initState() {
    super.initState();
    _loadMenu();
    _loadOrders();
    _loadFaultStatus();
  }

  Future<void> _loadMenu() async {
    setState(() {
      _menuLoading = true;
      _menuError = null;
    });
    try {
      final items = await _api.fetchMenu();
      if (!mounted) return;
      setState(() => _menuItems = items);
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => _menuError = e.message);
    } catch (_) {
      if (!mounted) return;
      setState(() => _menuError = 'Unable to load the café menu.');
    } finally {
      if (mounted) {
        setState(() => _menuLoading = false);
      }
    }
  }

  Future<void> _loadOrders() async {
    setState(() {
      _ordersLoading = true;
      _ordersError = null;
    });
    try {
      final orders = await _api.fetchOrders();
      if (!mounted) return;
      setState(() => _orders = orders);
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => _ordersError = e.message);
    } catch (_) {
      if (!mounted) return;
      setState(() => _ordersError = 'Unable to load orders from server.');
    } finally {
      if (mounted) {
        setState(() => _ordersLoading = false);
      }
    }
  }

  Future<void> _loadFaultStatus() async {
    try {
      final active = await _api.getFaultStatus();
      if (!mounted) return;
      setState(() => _faultSimulated = active);
    } catch (_) {
      // Ignore if backend is unreachable at startup
    }
  }

  void _switchTab(int index) {
    setState(() {
      _tabIndex = index;
      _submitError = null;
      _conflictItemId = null;
      _staffError = null;
    });
    if (index == 0 || index == 1 || index == 3) {
      _loadMenu();
    } else if (index == 2) {
      _loadOrders();
    }
  }

  void _addToCart(MenuItem item) {
    if (item.isSoldOut) return;
    setState(() {
      final current = _cart[item.id] ?? 0;
      if (current < item.stock) {
        _cart[item.id] = current + 1;
      }
    });
  }

  void _updateCartQty(int menuItemId, int delta) {
    MenuItem? item;
    for (final m in _menuItems) {
      if (m.id == menuItemId) {
        item = m;
        break;
      }
    }
    setState(() {
      _submitError = null;
      _conflictItemId = null;
      final current = _cart[menuItemId] ?? 0;
      final next = current + delta;
      if (next <= 0) {
        _cart.remove(menuItemId);
      } else if (item != null && delta > 0 && next > item.stock) {
        // Cap at available stock
      } else {
        _cart[menuItemId] = next;
      }
    });
  }

  void _removeFromCart(int menuItemId) {
    setState(() {
      _submitError = null;
      _conflictItemId = null;
      _cart.remove(menuItemId);
    });
  }

  Future<void> _submitOrder({
    required String customerName,
    required String pickupTime,
    required String pickupTimestamp,
    required String notes,
  }) async {
    setState(() {
      _submittingOrder = true;
      _submitError = null;
      _conflictItemId = null;
    });

    final payloadItems = _cart.entries
        .map((e) => {'menuItemId': e.key, 'quantity': e.value})
        .toList();

    try {
      final created = await _api.placeOrder(
        customerName: customerName,
        pickupTime: pickupTime,
        pickupTimestamp: pickupTimestamp,
        notes: notes,
        items: payloadItems,
      );
      if (!mounted) return;
      setState(() {
        _cart.clear();
        _lastPlacedOrderId = created.id;
        _orders = [created, ..._orders];
        _tabIndex = 2;
      });
      await _loadMenu();
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _submitError = e.message;
        _conflictItemId = e.itemId;
      });
      if (e.statusCode == 409) {
        await _loadMenu();
      }
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _submitError = 'Failed to submit order. Please try again.';
      });
    } finally {
      if (mounted) {
        setState(() => _submittingOrder = false);
      }
    }
  }

  Future<void> _toggleAvailability(MenuItem item) async {
    setState(() {
      _busyStaffItemId = item.id;
      _staffError = null;
    });
    try {
      final updated = await _api.updateItemAvailability(
        item.id,
        isAvailable: item.isSoldOut,
      );
      if (!mounted) return;
      setState(() {
        _menuItems =
            _menuItems.map((m) => m.id == updated.id ? updated : m).toList();
      });
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => _staffError = e.message);
    } finally {
      if (mounted) {
        setState(() => _busyStaffItemId = null);
      }
    }
  }

  Future<void> _adjustStock(MenuItem item, int delta) async {
    final nextStock = (item.stock + delta).clamp(0, 999);
    setState(() {
      _busyStaffItemId = item.id;
      _staffError = null;
    });
    try {
      final updated = await _api.updateItemAvailability(
        item.id,
        stock: nextStock,
      );
      if (!mounted) return;
      setState(() {
        _menuItems =
            _menuItems.map((m) => m.id == updated.id ? updated : m).toList();
      });
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => _staffError = e.message);
    } finally {
      if (mounted) {
        setState(() => _busyStaffItemId = null);
      }
    }
  }

  Future<void> _resetDemoStock() async {
    setState(() {
      _resettingDemo = true;
      _staffError = null;
    });
    try {
      final items = await _api.resetDemoMenu();
      if (!mounted) return;
      setState(() => _menuItems = items);
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => _staffError = e.message);
    } finally {
      if (mounted) {
        setState(() => _resettingDemo = false);
      }
    }
  }

  Future<void> _toggleFaultTest() async {
    setState(() {
      _faultBusy = true;
      _staffError = null;
    });
    try {
      final nextState = await _api.setFaultStatus(!_faultSimulated);
      if (!mounted) return;
      setState(() => _faultSimulated = nextState);
      if (!nextState) {
        await Future.wait([_loadMenu(), _loadOrders()]);
      } else {
        setState(() {
          _menuError =
              'Backend database is temporarily unreachable (simulated outage). Please retry in a moment.';
          _ordersError =
              'Backend database is temporarily unreachable (simulated outage). Please retry in a moment.';
        });
      }
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => _staffError = e.message);
    } finally {
      if (mounted) {
        setState(() => _faultBusy = false);
      }
    }
  }

  Future<void> _advanceOrderStatus(int orderId, String nextStatus) async {
    setState(() {
      _updatingOrderId = orderId;
      _ordersError = null;
    });
    try {
      final updated = await _api.updateOrderStatus(orderId, nextStatus);
      if (!mounted) return;
      setState(() {
        _orders =
            _orders.map((o) => o.id == updated.id ? updated : o).toList();
      });
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => _ordersError = e.message);
    } finally {
      if (mounted) {
        setState(() => _updatingOrderId = null);
      }
    }
  }

  int get _cartCount => _cart.values.fold(0, (sum, qty) => sum + qty);

  int get _activeOrdersCount =>
      _orders.where((o) => o.status != 'Completed').length;

  @override
  Widget build(BuildContext context) {
    final screens = [
      MenuBrowseScreen(
        items: _menuItems,
        loading: _menuLoading,
        error: _menuError,
        cart: _cart,
        api: _api,
        onRefresh: _loadMenu,
        onAdd: _addToCart,
        onUpdateQty: _updateCartQty,
        onOpenCart: () => _switchTab(1),
      ),
      CartScreen(
        menuItems: _menuItems,
        cart: _cart,
        submitting: _submittingOrder,
        submitError: _submitError,
        conflictItemId: _conflictItemId,
        onUpdateQty: _updateCartQty,
        onRemove: _removeFromCart,
        onSyncStock: () {
          setState(() {
            _submitError = null;
            _conflictItemId = null;
          });
          _loadMenu();
        },
        onBrowseMenu: () => _switchTab(0),
        onSubmitOrder: _submitOrder,
      ),
      OrdersStatusScreen(
        orders: _orders,
        loading: _ordersLoading,
        error: _ordersError,
        updatingOrderId: _updatingOrderId,
        highlightedOrderId: _lastPlacedOrderId,
        onRefresh: _loadOrders,
        onAdvanceStatus: _advanceOrderStatus,
        onBrowseMenu: () => _switchTab(0),
      ),
      StaffControlsScreen(
        items: _menuItems,
        busyItemId: _busyStaffItemId,
        resetting: _resettingDemo,
        faultSimulated: _faultSimulated,
        faultBusy: _faultBusy,
        error: _staffError,
        onToggleAvailability: _toggleAvailability,
        onAdjustStock: _adjustStock,
        onResetDemo: _resetDemoStock,
        onToggleFault: _toggleFaultTest,
      ),
    ];

    return Scaffold(
      appBar: AppBar(
        backgroundColor: Colors.white,
        surfaceTintColor: Colors.white,
        elevation: 0,
        bottom: const PreferredSize(
          preferredSize: Size.fromHeight(1),
          child: Divider(height: 1, color: Color(0xFFE2E8F0)),
        ),
        title: const Text(
          'Warung Che Siti',
          style: TextStyle(
            fontWeight: FontWeight.w700,
            color: Color(0xFF0F172A),
            fontSize: 18,
          ),
        ),
        actions: [
          Padding(
            padding: const EdgeInsets.only(right: 12),
            child: FilledButton(
              onPressed: () => _switchTab(1),
              style: FilledButton.styleFrom(
                backgroundColor: const Color(0xFF1E40AF),
                minimumSize: const Size(0, 38),
                padding: const EdgeInsets.symmetric(horizontal: 14),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(10),
                ),
              ),
              child: Text('Cart ($_cartCount)'),
            ),
          ),
        ],
      ),
      body: IndexedStack(
        index: _tabIndex,
        children: screens,
      ),
      bottomNavigationBar: NavigationBar(
        backgroundColor: Colors.white,
        indicatorColor: const Color(0xFFDBEAFE),
        selectedIndex: _tabIndex,
        onDestinationSelected: _switchTab,
        destinations: [
          const NavigationDestination(
            icon: Icon(Icons.restaurant_menu_outlined),
            selectedIcon: Icon(Icons.restaurant_menu),
            label: 'Menu',
          ),
          NavigationDestination(
            icon: Badge(
              isLabelVisible: _cartCount > 0,
              label: Text('$_cartCount'),
              child: const Icon(Icons.shopping_bag_outlined),
            ),
            selectedIcon: Badge(
              isLabelVisible: _cartCount > 0,
              label: Text('$_cartCount'),
              child: const Icon(Icons.shopping_bag),
            ),
            label: 'Cart',
          ),
          NavigationDestination(
            icon: Badge(
              isLabelVisible: _activeOrdersCount > 0,
              backgroundColor: const Color(0xFF047857),
              label: Text('$_activeOrdersCount'),
              child: const Icon(Icons.receipt_long_outlined),
            ),
            selectedIcon: Badge(
              isLabelVisible: _activeOrdersCount > 0,
              backgroundColor: const Color(0xFF047857),
              label: Text('$_activeOrdersCount'),
              child: const Icon(Icons.receipt_long),
            ),
            label: 'Orders',
          ),
          const NavigationDestination(
            icon: Icon(Icons.tune_outlined),
            selectedIcon: Icon(Icons.tune),
            label: 'Staff',
          ),
        ],
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// 1. MENU BROWSE SCREEN
// ---------------------------------------------------------------------------

class MenuBrowseScreen extends StatefulWidget {
  final List<MenuItem> items;
  final bool loading;
  final String? error;
  final Map<int, int> cart;
  final ApiService api;
  final Future<void> Function() onRefresh;
  final void Function(MenuItem item) onAdd;
  final void Function(int menuItemId, int delta) onUpdateQty;
  final VoidCallback onOpenCart;

  const MenuBrowseScreen({
    super.key,
    required this.items,
    required this.loading,
    required this.error,
    required this.cart,
    required this.api,
    required this.onRefresh,
    required this.onAdd,
    required this.onUpdateQty,
    required this.onOpenCart,
  });

  @override
  State<MenuBrowseScreen> createState() => _MenuBrowseScreenState();
}

class _MenuBrowseScreenState extends State<MenuBrowseScreen> {
  static const List<String> _categories = [
    'All',
    'Mains',
    'Kuih & Toast',
    'Drinks',
  ];
  String _selectedCategory = 'All';

  @override
  Widget build(BuildContext context) {
    if (widget.loading && widget.items.isEmpty) {
      return const Center(child: CircularProgressIndicator());
    }

    if (widget.error != null && widget.items.isEmpty) {
      return _ErrorStateCard(
        title: 'Menu Unavailable',
        message: widget.error!,
        onRetry: widget.onRefresh,
      );
    }

    final filtered = _selectedCategory == 'All'
        ? widget.items
        : widget.items.where((i) => i.category == _selectedCategory).toList();

    return RefreshIndicator(
      onRefresh: widget.onRefresh,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Row(
            children: [
              const Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Daily Kelantanese Menu',
                      style: TextStyle(
                        fontSize: 22,
                        fontWeight: FontWeight.w700,
                        color: Color(0xFF0F172A),
                      ),
                    ),
                    SizedBox(height: 2),
                    Text(
                      'Freshly cooked · Live kitchen stock',
                      style: TextStyle(fontSize: 13, color: Color(0xFF475569)),
                    ),
                  ],
                ),
              ),
              IconButton(
                onPressed: widget.loading ? null : widget.onRefresh,
                tooltip: 'Refresh Stock',
                icon: const Icon(Icons.refresh),
              ),
            ],
          ),
          const SizedBox(height: 12),
          if (widget.error != null) ...[
            _InlineAlertBanner(
              message: widget.error!,
              actionLabel: 'Retry',
              onAction: widget.onRefresh,
            ),
            const SizedBox(height: 12),
          ],
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: _categories.map((category) {
                final selected = _selectedCategory == category;
                return Padding(
                  padding: const EdgeInsets.only(right: 8),
                  child: ChoiceChip(
                    label: Text(category),
                    selected: selected,
                    onSelected: (_) =>
                        setState(() => _selectedCategory = category),
                  ),
                );
              }).toList(),
            ),
          ),
          const SizedBox(height: 12),
          for (final item in filtered) _buildMenuCard(item),
        ],
      ),
    );
  }

  Widget _buildMenuCard(MenuItem item) {
    final soldOut = item.isSoldOut;
    final qty = widget.cart[item.id] ?? 0;
    final resolvedImage = widget.api.resolveImageUrl(item.imageUrl);

    return Card(
      elevation: 0,
      color: soldOut ? const Color(0xFFF1F5F9) : Colors.white,
      margin: const EdgeInsets.only(bottom: 12),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: const BorderSide(color: Color(0xFFE2E8F0)),
      ),
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            ClipRRect(
              borderRadius: BorderRadius.circular(12),
              child: SizedBox(
                height: 150,
                width: double.infinity,
                child: Stack(
                  fit: StackFit.expand,
                  children: [
                    if (resolvedImage != null)
                      Image.network(
                        resolvedImage,
                        fit: BoxFit.cover,
                        errorBuilder: (_, __, ___) =>
                            _ImageFallback(name: item.name),
                      )
                    else
                      _ImageFallback(name: item.name),
                    if (soldOut)
                      Container(
                        color: Colors.black54,
                        alignment: Alignment.bottomLeft,
                        padding: const EdgeInsets.all(10),
                        child: Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 10,
                            vertical: 4,
                          ),
                          decoration: BoxDecoration(
                            color: const Color(0xFFDC2626),
                            borderRadius: BorderRadius.circular(6),
                          ),
                          child: const Text(
                            'Sold Out',
                            style: TextStyle(
                              color: Colors.white,
                              fontSize: 12,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ),
                      ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 12),
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  child: Text(
                    item.name,
                    style: const TextStyle(
                      fontSize: 17,
                      fontWeight: FontWeight.w600,
                      color: Color(0xFF0F172A),
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                Text(
                  item.formattedPrice,
                  style: const TextStyle(
                    fontSize: 15,
                    fontWeight: FontWeight.w700,
                    color: Color(0xFF0F172A),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 4),
            Text(
              soldOut
                  ? '${item.category} · Sold Out'
                  : item.stock <= 2
                      ? '${item.category} · Only ${item.stock} left'
                      : '${item.category} · ${item.stock} in stock',
              style: TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w600,
                color: soldOut
                    ? const Color(0xFFB91C1C)
                    : item.stock <= 2
                        ? const Color(0xFFB45309)
                        : const Color(0xFF047857),
              ),
            ),
            const SizedBox(height: 6),
            Text(
              item.description,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                fontSize: 13,
                color: Color(0xFF475569),
                height: 1.4,
              ),
            ),
            const SizedBox(height: 12),
            if (soldOut)
              SizedBox(
                width: double.infinity,
                height: 44,
                child: FilledButton(
                  onPressed: null,
                  child: const Text('Sold Out'),
                ),
              )
            else if (qty > 0)
              Row(
                children: [
                  _QtyStepper(
                    quantity: qty,
                    canIncrement: qty < item.stock,
                    onDecrement: () => widget.onUpdateQty(item.id, -1),
                    onIncrement: () => widget.onUpdateQty(item.id, 1),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: SizedBox(
                      height: 44,
                      child: FilledButton(
                        onPressed: widget.onOpenCart,
                        style: FilledButton.styleFrom(
                          backgroundColor: const Color(0xFF1E40AF),
                        ),
                        child: const Text('View Cart'),
                      ),
                    ),
                  ),
                ],
              )
            else
              SizedBox(
                width: double.infinity,
                height: 44,
                child: FilledButton(
                  onPressed: () => widget.onAdd(item),
                  style: FilledButton.styleFrom(
                    backgroundColor: const Color(0xFF1E40AF),
                  ),
                  child: const Text('Add to Order'),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// 2. ORDER / CART SCREEN
// ---------------------------------------------------------------------------

class CartScreen extends StatefulWidget {
  final List<MenuItem> menuItems;
  final Map<int, int> cart;
  final bool submitting;
  final String? submitError;
  final int? conflictItemId;
  final void Function(int menuItemId, int delta) onUpdateQty;
  final void Function(int menuItemId) onRemove;
  final VoidCallback onSyncStock;
  final VoidCallback onBrowseMenu;
  final Future<void> Function({
    required String customerName,
    required String pickupTime,
    required String pickupTimestamp,
    required String notes,
  }) onSubmitOrder;

  const CartScreen({
    super.key,
    required this.menuItems,
    required this.cart,
    required this.submitting,
    required this.submitError,
    required this.conflictItemId,
    required this.onUpdateQty,
    required this.onRemove,
    required this.onSyncStock,
    required this.onBrowseMenu,
    required this.onSubmitOrder,
  });

  @override
  State<CartScreen> createState() => _CartScreenState();
}

class _CartScreenState extends State<CartScreen> {
  final TextEditingController _nameController = TextEditingController();
  final TextEditingController _notesController = TextEditingController();
  late TimeOfDay _pickupTime;
  String? _validationError;

  @override
  void initState() {
    super.initState();
    final dt = DateTime.now().add(const Duration(minutes: 15));
    _pickupTime = TimeOfDay(hour: dt.hour, minute: dt.minute);
  }

  @override
  void dispose() {
    _nameController.dispose();
    _notesController.dispose();
    super.dispose();
  }

  String _formatHHMM(TimeOfDay t) {
    final h = t.hour.toString().padLeft(2, '0');
    final m = t.minute.toString().padLeft(2, '0');
    return '$h:$m';
  }

  DateTime _pickupDateTime(TimeOfDay t) {
    final now = DateTime.now();
    return DateTime(now.year, now.month, now.day, t.hour, t.minute);
  }

  Future<void> _pickTime() async {
    final picked = await showTimePicker(
      context: context,
      initialTime: _pickupTime,
    );
    if (picked != null && mounted) {
      setState(() {
        _pickupTime = picked;
        _validationError = null;
      });
    }
  }

  Future<void> _handleSubmit(List<_CartRow> rows) async {
    setState(() => _validationError = null);

    if (rows.isEmpty) {
      setState(() => _validationError = 'Your cart is empty.');
      return;
    }

    for (final row in rows) {
      if (row.quantity <= 0) {
        setState(() =>
            _validationError = 'Quantity for ${row.item.name} must be at least 1.');
        return;
      }
      if (row.item.isSoldOut) {
        setState(() => _validationError =
            'Sorry, ${row.item.name} is sold out. Please remove it from your cart.');
        return;
      }
      if (row.quantity > row.item.stock) {
        setState(() => _validationError =
            'Only ${row.item.stock} portion(s) of ${row.item.name} left.');
        return;
      }
    }

    final name = _nameController.text.trim();
    if (name.length < 2 || name.length > 60) {
      setState(() => _validationError =
          'Please enter your pickup name (2 to 60 characters).');
      return;
    }

    final candidate = _pickupDateTime(_pickupTime);
    if (candidate.isBefore(DateTime.now().subtract(const Duration(minutes: 1)))) {
      setState(() => _validationError =
          'Pickup time (${_formatHHMM(_pickupTime)}) has already passed. Pick an upcoming time.');
      return;
    }

    await widget.onSubmitOrder(
      customerName: name,
      pickupTime: _formatHHMM(_pickupTime),
      pickupTimestamp: candidate.toUtc().toIso8601String(),
      notes: _notesController.text.trim(),
    );
  }

  @override
  Widget build(BuildContext context) {
    final rows = <_CartRow>[];
    for (final entry in widget.cart.entries) {
      for (final item in widget.menuItems) {
        if (item.id == entry.key) {
          rows.add(_CartRow(item: item, quantity: entry.value));
          break;
        }
      }
    }

    if (rows.isEmpty) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.shopping_bag_outlined,
                  size: 48, color: Color(0xFF64748B)),
              const SizedBox(height: 12),
              const Text(
                'Your Order Cart is Empty',
                style: TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.w700,
                  color: Color(0xFF0F172A),
                ),
              ),
              const SizedBox(height: 6),
              const Text(
                'Add Nasi Kerabu, Roti Titab, or Teh Beng Caramel from the daily menu.',
                textAlign: TextAlign.center,
                style: TextStyle(color: Color(0xFF475569)),
              ),
              const SizedBox(height: 16),
              FilledButton(
                onPressed: widget.onBrowseMenu,
                style: FilledButton.styleFrom(
                  backgroundColor: const Color(0xFF1E40AF),
                ),
                child: const Text('Browse Menu'),
              ),
            ],
          ),
        ),
      );
    }

    final totalCents = rows.fold<int>(
      0,
      (sum, row) => sum + row.item.priceCents * row.quantity,
    );
    final hasConflict = rows.any(
      (r) => r.item.isSoldOut || r.quantity > r.item.stock,
    );
    final activeError = _validationError ?? widget.submitError;

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        const Text(
          'Review & Place Order',
          style: TextStyle(
            fontSize: 22,
            fontWeight: FontWeight.w700,
            color: Color(0xFF0F172A),
          ),
        ),
        const SizedBox(height: 12),
        if (activeError != null) ...[
          _InlineAlertBanner(
            message: activeError,
            actionLabel: 'Sync Stock',
            onAction: widget.onSyncStock,
          ),
          const SizedBox(height: 12),
        ],
        for (final row in rows)
          Card(
            elevation: 0,
            color: (widget.conflictItemId == row.item.id ||
                    row.item.isSoldOut ||
                    row.quantity > row.item.stock)
                ? const Color(0xFFFEF2F2)
                : Colors.white,
            margin: const EdgeInsets.only(bottom: 10),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(14),
              side: const BorderSide(color: Color(0xFFE2E8F0)),
            ),
            child: Padding(
              padding: const EdgeInsets.all(12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          row.item.name,
                          style: const TextStyle(
                            fontSize: 15,
                            fontWeight: FontWeight.w600,
                            color: Color(0xFF0F172A),
                          ),
                        ),
                      ),
                      IconButton(
                        onPressed: () => widget.onRemove(row.item.id),
                        icon: const Icon(Icons.delete_outline,
                            color: Color(0xFF64748B)),
                        tooltip: 'Remove',
                      ),
                    ],
                  ),
                  Text(
                    row.item.isSoldOut
                        ? '${row.item.formattedPrice} · Sold Out'
                        : '${row.item.formattedPrice} · ${row.item.stock} available',
                    style: TextStyle(
                      fontSize: 12,
                      color: row.item.isSoldOut || row.quantity > row.item.stock
                          ? const Color(0xFFB91C1C)
                          : const Color(0xFF64748B),
                    ),
                  ),
                  const SizedBox(height: 8),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      _QtyStepper(
                        quantity: row.quantity,
                        canIncrement:
                            !row.item.isSoldOut && row.quantity < row.item.stock,
                        onDecrement: () => widget.onUpdateQty(row.item.id, -1),
                        onIncrement: () => widget.onUpdateQty(row.item.id, 1),
                      ),
                      Text(
                        'RM ${((row.item.priceCents * row.quantity) / 100).toStringAsFixed(2)}',
                        style: const TextStyle(
                          fontSize: 15,
                          fontWeight: FontWeight.w700,
                          color: Color(0xFF0F172A),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
        const SizedBox(height: 8),
        Card(
          elevation: 0,
          color: Colors.white,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(16),
            side: const BorderSide(color: Color(0xFFE2E8F0)),
          ),
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Pickup Details',
                  style: TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.w700,
                    color: Color(0xFF0F172A),
                  ),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: _nameController,
                  maxLength: 60,
                  decoration: const InputDecoration(
                    labelText: 'Your Name',
                    hintText: 'e.g. Aisyah Rahman',
                    border: OutlineInputBorder(),
                    counterText: '',
                  ),
                  onChanged: (_) {
                    if (_validationError != null) {
                      setState(() => _validationError = null);
                    }
                  },
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    const Icon(Icons.schedule,
                        size: 18, color: Color(0xFF475569)),
                    const SizedBox(width: 6),
                    Text(
                      'Pickup Time: ${_formatHHMM(_pickupTime)}',
                      style: const TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w600,
                        color: Color(0xFF0F172A),
                      ),
                    ),
                    const Spacer(),
                    OutlinedButton(
                      onPressed: _pickTime,
                      child: const Text('Change'),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 8,
                  children: [10, 20, 30, 45].map((mins) {
                    return ActionChip(
                      label: Text('+$mins min'),
                      onPressed: () {
                        final dt =
                            DateTime.now().add(Duration(minutes: mins));
                        setState(() {
                          _pickupTime =
                              TimeOfDay(hour: dt.hour, minute: dt.minute);
                          _validationError = null;
                        });
                      },
                    );
                  }).toList(),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: _notesController,
                  maxLength: 200,
                  decoration: const InputDecoration(
                    labelText: 'Kitchen Note (optional)',
                    hintText: 'e.g. Kurang manis, extra sambal',
                    border: OutlineInputBorder(),
                    counterText: '',
                  ),
                ),
                const Divider(height: 24),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Text(
                      'Order Total',
                      style: TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.w700,
                        color: Color(0xFF0F172A),
                      ),
                    ),
                    Text(
                      'RM ${(totalCents / 100).toStringAsFixed(2)}',
                      style: const TextStyle(
                        fontSize: 18,
                        fontWeight: FontWeight.w700,
                        color: Color(0xFF0F172A),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 14),
                SizedBox(
                  width: double.infinity,
                  height: 48,
                  child: FilledButton(
                    onPressed: (widget.submitting || hasConflict)
                        ? null
                        : () => _handleSubmit(rows),
                    style: FilledButton.styleFrom(
                      backgroundColor: const Color(0xFF1E40AF),
                    ),
                    child: widget.submitting
                        ? const SizedBox(
                            height: 20,
                            width: 20,
                            child: CircularProgressIndicator(
                              strokeWidth: 2,
                              color: Colors.white,
                            ),
                          )
                        : Text(hasConflict
                            ? 'Resolve Unavailable Items'
                            : 'Place Order · RM ${(totalCents / 100).toStringAsFixed(2)}'),
                  ),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class _CartRow {
  final MenuItem item;
  final int quantity;
  const _CartRow({required this.item, required this.quantity});
}

// ---------------------------------------------------------------------------
// 3. ORDER STATUS SCREEN
// ---------------------------------------------------------------------------

class OrdersStatusScreen extends StatelessWidget {
  final List<CafeOrder> orders;
  final bool loading;
  final String? error;
  final int? updatingOrderId;
  final int? highlightedOrderId;
  final Future<void> Function() onRefresh;
  final Future<void> Function(int orderId, String nextStatus) onAdvanceStatus;
  final VoidCallback onBrowseMenu;

  const OrdersStatusScreen({
    super.key,
    required this.orders,
    required this.loading,
    required this.error,
    required this.updatingOrderId,
    required this.highlightedOrderId,
    required this.onRefresh,
    required this.onAdvanceStatus,
    required this.onBrowseMenu,
  });

  @override
  Widget build(BuildContext context) {
    return RefreshIndicator(
      onRefresh: onRefresh,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Row(
            children: [
              const Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Order Status',
                      style: TextStyle(
                        fontSize: 22,
                        fontWeight: FontWeight.w700,
                        color: Color(0xFF0F172A),
                      ),
                    ),
                    SizedBox(height: 2),
                    Text(
                      'Pending → Preparing → Ready for Pickup',
                      style: TextStyle(fontSize: 13, color: Color(0xFF475569)),
                    ),
                  ],
                ),
              ),
              IconButton(
                onPressed: loading ? null : onRefresh,
                tooltip: 'Refresh Orders',
                icon: const Icon(Icons.refresh),
              ),
            ],
          ),
          const SizedBox(height: 12),
          if (error != null) ...[
            _InlineAlertBanner(
              message: error!,
              actionLabel: 'Retry',
              onAction: onRefresh,
            ),
            const SizedBox(height: 12),
          ],
          if (loading && orders.isEmpty)
            const Padding(
              padding: EdgeInsets.all(32),
              child: Center(child: CircularProgressIndicator()),
            )
          else if (orders.isEmpty)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 48, horizontal: 16),
              child: Column(
                children: [
                  const Icon(Icons.receipt_long_outlined,
                      size: 48, color: Color(0xFF64748B)),
                  const SizedBox(height: 12),
                  const Text(
                    'No Orders Placed Yet',
                    style: TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.w700,
                      color: Color(0xFF0F172A),
                    ),
                  ),
                  const SizedBox(height: 12),
                  FilledButton(
                    onPressed: onBrowseMenu,
                    style: FilledButton.styleFrom(
                      backgroundColor: const Color(0xFF1E40AF),
                    ),
                    child: const Text('Go to Menu'),
                  ),
                ],
              ),
            )
          else
            for (final order in orders) _buildOrderCard(order),
        ],
      ),
    );
  }

  Widget _buildOrderCard(CafeOrder order) {
    final stepIndex = CafeOrder.workflowStatuses.indexOf(order.status);
    final nextStatus = order.nextStatus;
    final highlighted = highlightedOrderId == order.id;

    return Card(
      elevation: 0,
      color: Colors.white,
      margin: const EdgeInsets.only(bottom: 12),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: BorderSide(
          color: highlighted
              ? const Color(0xFF1D4ED8)
              : const Color(0xFFE2E8F0),
          width: highlighted ? 1.5 : 1,
        ),
      ),
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    '${order.orderCode} · ${order.customerName}',
                    style: const TextStyle(
                      fontSize: 15,
                      fontWeight: FontWeight.w700,
                      color: Color(0xFF0F172A),
                    ),
                  ),
                ),
                Text(
                  order.status,
                  style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                    color: order.status == 'Ready for Pickup'
                        ? const Color(0xFF047857)
                        : order.status == 'Preparing'
                            ? const Color(0xFF1E40AF)
                            : const Color(0xFFB45309),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 4),
            Text(
              'Pickup ${order.pickupTime}',
              style: const TextStyle(fontSize: 12, color: Color(0xFF64748B)),
            ),
            const SizedBox(height: 10),
            Row(
              children: List.generate(4, (i) {
                final reached = i <= stepIndex;
                return Expanded(
                  child: Container(
                    height: 6,
                    margin: EdgeInsets.only(right: i < 3 ? 6 : 0),
                    decoration: BoxDecoration(
                      color: reached
                          ? (order.status == 'Ready for Pickup'
                              ? const Color(0xFF059669)
                              : const Color(0xFF1D4ED8))
                          : const Color(0xFFE2E8F0),
                      borderRadius: BorderRadius.circular(99),
                    ),
                  ),
                );
              }),
            ),
            const Divider(height: 20),
            for (final item in order.items)
              Padding(
                padding: const EdgeInsets.only(bottom: 4),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(
                      '${item.quantity}x ${item.itemName}',
                      style: const TextStyle(
                          fontSize: 13, color: Color(0xFF334155)),
                    ),
                    Text(
                      item.formattedSubtotal,
                      style: const TextStyle(
                          fontSize: 13, color: Color(0xFF475569)),
                    ),
                  ],
                ),
              ),
            if (order.notes.isNotEmpty) ...[
              const SizedBox(height: 6),
              Text(
                'Note: ${order.notes}',
                style: const TextStyle(
                  fontSize: 12,
                  fontStyle: FontStyle.italic,
                  color: Color(0xFF475569),
                ),
              ),
            ],
            const Divider(height: 20),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  'Total ${order.formattedTotal}',
                  style: const TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w700,
                    color: Color(0xFF0F172A),
                  ),
                ),
                if (nextStatus != null)
                  OutlinedButton(
                    onPressed: updatingOrderId == order.id
                        ? null
                        : () => onAdvanceStatus(order.id, nextStatus),
                    child: Text(
                      updatingOrderId == order.id
                          ? 'Updating...'
                          : 'Mark $nextStatus',
                    ),
                  ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// 4. STAFF / OPERATOR CONTROLS SCREEN
// ---------------------------------------------------------------------------

class StaffControlsScreen extends StatelessWidget {
  final List<MenuItem> items;
  final int? busyItemId;
  final bool resetting;
  final bool faultSimulated;
  final bool faultBusy;
  final String? error;
  final Future<void> Function(MenuItem item) onToggleAvailability;
  final Future<void> Function(MenuItem item, int delta) onAdjustStock;
  final Future<void> Function() onResetDemo;
  final Future<void> Function() onToggleFault;

  const StaffControlsScreen({
    super.key,
    required this.items,
    required this.busyItemId,
    required this.resetting,
    required this.faultSimulated,
    required this.faultBusy,
    required this.error,
    required this.onToggleAvailability,
    required this.onAdjustStock,
    required this.onResetDemo,
    required this.onToggleFault,
  });

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Row(
          children: [
            const Expanded(
              child: Text(
                'Staff Controls',
                style: TextStyle(
                  fontSize: 22,
                  fontWeight: FontWeight.w700,
                  color: Color(0xFF0F172A),
                ),
              ),
            ),
            OutlinedButton.icon(
              onPressed: resetting ? null : onResetDemo,
              icon: const Icon(Icons.restart_alt, size: 18),
              label: Text(resetting ? 'Resetting...' : 'Reset Demo'),
            ),
          ],
        ),
        const SizedBox(height: 4),
        const Text(
          'Toggle dishes sold out immediately or adjust stock counts.',
          style: TextStyle(fontSize: 13, color: Color(0xFF475569)),
        ),
        const SizedBox(height: 12),
        if (error != null) ...[
          _InlineAlertBanner(message: error!),
          const SizedBox(height: 12),
        ],
        for (final item in items)
          Card(
            elevation: 0,
            color: Colors.white,
            margin: const EdgeInsets.only(bottom: 10),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(14),
              side: const BorderSide(color: Color(0xFFE2E8F0)),
            ),
            child: Padding(
              padding: const EdgeInsets.all(12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          '${item.name} (${item.formattedPrice})',
                          style: const TextStyle(
                            fontSize: 15,
                            fontWeight: FontWeight.w600,
                            color: Color(0xFF0F172A),
                          ),
                        ),
                      ),
                      Switch(
                        value: !item.isSoldOut,
                        onChanged: busyItemId == item.id
                            ? null
                            : (_) => onToggleAvailability(item),
                      ),
                    ],
                  ),
                  const SizedBox(height: 4),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        item.isSoldOut
                            ? 'Sold Out'
                            : 'In Stock (${item.stock})',
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w600,
                          color: item.isSoldOut
                              ? const Color(0xFFB91C1C)
                              : const Color(0xFF047857),
                        ),
                      ),
                      _QtyStepper(
                        quantity: item.stock,
                        canIncrement: busyItemId != item.id,
                        canDecrement: busyItemId != item.id && item.stock > 0,
                        onDecrement: () => onAdjustStock(item, -1),
                        onIncrement: () => onAdjustStock(item, 1),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
        const SizedBox(height: 8),
        Card(
          elevation: 0,
          color: Colors.white,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(14),
            side: const BorderSide(color: Color(0xFFE2E8F0)),
          ),
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Live Demo Fault Test',
                  style: TextStyle(
                    fontSize: 15,
                    fontWeight: FontWeight.w700,
                    color: Color(0xFF0F172A),
                  ),
                ),
                const SizedBox(height: 4),
                const Text(
                  'Simulate a backend HTTP 503 outage to test error states.',
                  style: TextStyle(fontSize: 13, color: Color(0xFF475569)),
                ),
                const SizedBox(height: 10),
                SizedBox(
                  width: double.infinity,
                  height: 44,
                  child: FilledButton(
                    onPressed: faultBusy ? null : onToggleFault,
                    style: FilledButton.styleFrom(
                      backgroundColor: faultSimulated
                          ? const Color(0xFFB91C1C)
                          : const Color(0xFF0F172A),
                    ),
                    child: Text(
                      faultBusy
                          ? 'Updating...'
                          : faultSimulated
                              ? 'Restore Server Connection'
                              : 'Simulate Server Outage',
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

// ---------------------------------------------------------------------------
// SHARED UI HELPERS
// ---------------------------------------------------------------------------

class _QtyStepper extends StatelessWidget {
  final int quantity;
  final bool canIncrement;
  final bool canDecrement;
  final VoidCallback onDecrement;
  final VoidCallback onIncrement;

  const _QtyStepper({
    required this.quantity,
    required this.canIncrement,
    this.canDecrement = true,
    required this.onDecrement,
    required this.onIncrement,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: const Color(0xFFF1F5F9),
        borderRadius: BorderRadius.circular(10),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          IconButton(
            onPressed: canDecrement ? onDecrement : null,
            icon: const Icon(Icons.remove, size: 18),
            visualDensity: VisualDensity.compact,
          ),
          ConstrainedBox(
            constraints: const BoxConstraints(minWidth: 28),
            child: Text(
              '$quantity',
              textAlign: TextAlign.center,
              style: const TextStyle(
                fontWeight: FontWeight.w700,
                fontSize: 14,
              ),
            ),
          ),
          IconButton(
            onPressed: canIncrement ? onIncrement : null,
            icon: const Icon(Icons.add, size: 18),
            visualDensity: VisualDensity.compact,
          ),
        ],
      ),
    );
  }
}

class _ImageFallback extends StatelessWidget {
  final String name;
  const _ImageFallback({required this.name});

  @override
  Widget build(BuildContext context) {
    return Container(
      color: const Color(0xFFE2E8F0),
      alignment: Alignment.center,
      padding: const EdgeInsets.all(12),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          const Icon(Icons.restaurant, size: 32, color: Color(0xFF64748B)),
          const SizedBox(height: 6),
          Text(
            name,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w600,
              color: Color(0xFF475569),
            ),
          ),
        ],
      ),
    );
  }
}

class _InlineAlertBanner extends StatelessWidget {
  final String message;
  final String? actionLabel;
  final VoidCallback? onAction;

  const _InlineAlertBanner({
    required this.message,
    this.actionLabel,
    this.onAction,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: const Color(0xFFFEF2F2),
        border: Border.all(color: const Color(0xFFFECACA)),
        borderRadius: BorderRadius.circular(12),
      ),
      child: Row(
        children: [
          const Icon(Icons.error_outline, color: Color(0xFFB91C1C), size: 20),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              message,
              style: const TextStyle(fontSize: 13, color: Color(0xFF7F1D1D)),
            ),
          ),
          if (actionLabel != null && onAction != null) ...[
            const SizedBox(width: 8),
            TextButton(
              onPressed: onAction,
              child: Text(actionLabel!),
            ),
          ],
        ],
      ),
    );
  }
}

class _ErrorStateCard extends StatelessWidget {
  final String title;
  final String message;
  final Future<void> Function() onRetry;

  const _ErrorStateCard({
    required this.title,
    required this.message,
    required this.onRetry,
  });

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Card(
          elevation: 0,
          color: Colors.white,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(16),
            side: const BorderSide(color: Color(0xFFFECACA)),
          ),
          child: Padding(
            padding: const EdgeInsets.all(20),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Icon(Icons.cloud_off,
                    size: 40, color: Color(0xFFB91C1C)),
                const SizedBox(height: 12),
                Text(
                  title,
                  style: const TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.w700,
                    color: Color(0xFF0F172A),
                  ),
                ),
                const SizedBox(height: 6),
                Text(
                  message,
                  textAlign: TextAlign.center,
                  style: const TextStyle(
                    fontSize: 13,
                    color: Color(0xFF475569),
                  ),
                ),
                const SizedBox(height: 16),
                FilledButton.icon(
                  onPressed: onRetry,
                  icon: const Icon(Icons.refresh),
                  label: const Text('Retry Connection'),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
