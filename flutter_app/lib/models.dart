class MenuItem {
  final int id;
  final String slug;
  final String name;
  final String category;
  final String description;
  final int priceCents;
  final int stock;
  final bool isAvailable;
  final String? imageUrl;
  final String updatedAt;

  const MenuItem({
    required this.id,
    required this.slug,
    required this.name,
    required this.category,
    required this.description,
    required this.priceCents,
    required this.stock,
    required this.isAvailable,
    this.imageUrl,
    required this.updatedAt,
  });

  bool get isSoldOut => !isAvailable || stock <= 0;

  String get formattedPrice => 'RM ${(priceCents / 100).toStringAsFixed(2)}';

  factory MenuItem.fromJson(Map<String, dynamic> json) {
    return MenuItem(
      id: (json['id'] as num).toInt(),
      slug: json['slug'] as String? ?? '',
      name: json['name'] as String? ?? '',
      category: json['category'] as String? ?? 'Mains',
      description: json['description'] as String? ?? '',
      priceCents: (json['priceCents'] as num).toInt(),
      stock: (json['stock'] as num).toInt(),
      isAvailable: json['isAvailable'] as bool? ?? false,
      imageUrl: json['imageUrl'] as String?,
      updatedAt: json['updatedAt'] as String? ?? '',
    );
  }
}

class OrderItem {
  final int id;
  final int orderId;
  final int menuItemId;
  final String itemName;
  final int unitPriceCents;
  final int quantity;

  const OrderItem({
    required this.id,
    required this.orderId,
    required this.menuItemId,
    required this.itemName,
    required this.unitPriceCents,
    required this.quantity,
  });

  String get formattedSubtotal =>
      'RM ${((unitPriceCents * quantity) / 100).toStringAsFixed(2)}';

  factory OrderItem.fromJson(Map<String, dynamic> json) {
    return OrderItem(
      id: (json['id'] as num).toInt(),
      orderId: (json['orderId'] as num).toInt(),
      menuItemId: (json['menuItemId'] as num).toInt(),
      itemName: json['itemName'] as String? ?? '',
      unitPriceCents: (json['unitPriceCents'] as num).toInt(),
      quantity: (json['quantity'] as num).toInt(),
    );
  }
}

class CafeOrder {
  final int id;
  final String orderCode;
  final String customerName;
  final String pickupTime;
  final String notes;
  final int totalCents;
  final String status;
  final String createdAt;
  final String updatedAt;
  final List<OrderItem> items;

  const CafeOrder({
    required this.id,
    required this.orderCode,
    required this.customerName,
    required this.pickupTime,
    required this.notes,
    required this.totalCents,
    required this.status,
    required this.createdAt,
    required this.updatedAt,
    required this.items,
  });

  String get formattedTotal => 'RM ${(totalCents / 100).toStringAsFixed(2)}';

  static const List<String> workflowStatuses = [
    'Pending',
    'Preparing',
    'Ready for Pickup',
    'Completed',
  ];

  String? get nextStatus {
    final idx = workflowStatuses.indexOf(status);
    if (idx == -1 || idx >= workflowStatuses.length - 1) return null;
    return workflowStatuses[idx + 1];
  }

  factory CafeOrder.fromJson(Map<String, dynamic> json) {
    final rawItems = (json['items'] as List<dynamic>?) ?? const [];
    return CafeOrder(
      id: (json['id'] as num).toInt(),
      orderCode: json['orderCode'] as String? ?? '',
      customerName: json['customerName'] as String? ?? '',
      pickupTime: json['pickupTime'] as String? ?? '',
      notes: json['notes'] as String? ?? '',
      totalCents: (json['totalCents'] as num).toInt(),
      status: json['status'] as String? ?? 'Pending',
      createdAt: json['createdAt'] as String? ?? '',
      updatedAt: json['updatedAt'] as String? ?? '',
      items: rawItems
          .map((item) => OrderItem.fromJson(item as Map<String, dynamic>))
          .toList(),
    );
  }
}
