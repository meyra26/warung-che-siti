import type { ApiErrorPayload, MenuItem, Order, OrderStatus } from '../types';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');

export class ApiError extends Error {
  status: number;
  code?: string;
  itemId?: number;
  itemName?: string;
  availableStock?: number;

  constructor(status: number, payload: ApiErrorPayload) {
    super(payload.error);
    this.status = status;
    this.code = payload.code;
    this.itemId = payload.itemId;
    this.itemName = payload.itemName;
    this.availableStock = payload.availableStock;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const url = `${API_BASE_URL}${path}`;
  let response: Response;

  try {
    response = await fetch(url, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
    });
  } catch {
    throw new ApiError(0, {
      error:
        'Cannot reach the café server. Please check if the backend is running and try again.',
      code: 'NETWORK_ERROR',
    });
  }

  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    if (!response.ok) {
      throw new ApiError(response.status, {
        error: `Server returned an unexpected response (${response.status}).`,
        code: 'INVALID_RESPONSE',
      });
    }
  }

  if (!response.ok) {
    const payload = (data ?? {}) as Partial<ApiErrorPayload>;
    throw new ApiError(response.status, {
      error:
        typeof payload.error === 'string' && payload.error.trim().length > 0
          ? payload.error
          : `Request failed with status ${response.status}.`,
      code: payload.code,
      itemId: payload.itemId,
      itemName: payload.itemName,
      availableStock: payload.availableStock,
    });
  }

  return data as T;
}

export async function fetchMenu(): Promise<MenuItem[]> {
  const data = await request<{ items: MenuItem[] }>('/api/menu');
  return data.items;
}

export async function updateItemAvailability(
  id: number,
  payload: { isAvailable?: boolean; stock?: number }
): Promise<MenuItem> {
  const data = await request<{ item: MenuItem }>(`/api/menu/${id}/availability`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return data.item;
}

export async function resetDemoMenu(): Promise<MenuItem[]> {
  const data = await request<{ items: MenuItem[] }>('/api/menu/reset-demo', {
    method: 'POST',
  });
  return data.items;
}

export async function fetchOrders(): Promise<Order[]> {
  const data = await request<{ orders: Order[] }>('/api/orders');
  return data.orders;
}

export async function placeOrder(payload: {
  customerName: string;
  pickupTime: string;
  pickupTimestamp: string;
  notes: string;
  items: Array<{ menuItemId: number; quantity: number }>;
}): Promise<Order> {
  const data = await request<{ order: Order }>('/api/orders', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data.order;
}

export async function updateOrderStatus(
  orderId: number,
  status: OrderStatus
): Promise<Order> {
  const data = await request<{ order: Order }>(`/api/orders/${orderId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
  return data.order;
}

export async function getFaultStatus(): Promise<boolean> {
  const data = await request<{ simulatedOutage: boolean }>('/api/system/fault');
  return data.simulatedOutage;
}

export async function setFaultStatus(enabled: boolean): Promise<boolean> {
  const data = await request<{ simulatedOutage: boolean }>('/api/system/fault', {
    method: 'POST',
    body: JSON.stringify({ enabled }),
  });
  return data.simulatedOutage;
}
