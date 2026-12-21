export type MenuCategory = 'Mains' | 'Kuih & Toast' | 'Drinks';

export type OrderStatus = 'Pending' | 'Preparing' | 'Ready for Pickup' | 'Completed';

export interface MenuItem {
  id: number;
  slug: string;
  name: string;
  category: MenuCategory;
  description: string;
  priceCents: number;
  stock: number;
  isAvailable: boolean;
  imageUrl: string | null;
  updatedAt: string;
}

export interface OrderItem {
  id: number;
  orderId: number;
  menuItemId: number;
  itemName: string;
  unitPriceCents: number;
  quantity: number;
}

export interface Order {
  id: number;
  orderCode: string;
  customerName: string;
  pickupTime: string;
  notes: string;
  totalCents: number;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
}

export interface CartEntry {
  menuItemId: number;
  quantity: number;
}

export interface ApiErrorPayload {
  error: string;
  code?: string;
  itemId?: number;
  itemName?: string;
  availableStock?: number;
}
