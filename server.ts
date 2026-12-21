import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import {
  getAllMenuItems,
  getAllOrders,
  OrderConflictError,
  OrderNotFoundError,
  placeOrderTransaction,
  resetMenuToDemoSeed,
  updateMenuItemAvailability,
  updateOrderStatus,
} from './src/db/database.ts';
import type { OrderStatus } from './src/types.ts';

const ALLOWED_ORDER_STATUSES: readonly OrderStatus[] = [
  'Pending',
  'Preparing',
  'Ready for Pickup',
  'Completed',
];

let simulatedOutage = false;

function isValidTimeHHMM(value: string): boolean {
  return /^([01]\d|2[0-3]):([0-5]\d)$/.test(value);
}

export async function createApp() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.use('/api', (req, res, next) => {
    // Allow cross-origin requests for decoupled containerized frontends (no cookies/credentials)
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // Fault-simulation endpoints remain reachable so operator can toggle demo outage on/off
  app.get('/api/system/fault', (_req, res) => {
    res.json({ simulatedOutage });
  });

  app.post('/api/system/fault', (req, res) => {
    const enabled = Boolean(req.body?.enabled);
    simulatedOutage = enabled;
    res.json({ simulatedOutage });
  });

  // Middleware to simulate backend/database unavailability during live demo fault tests
  app.use('/api', (req, res, next) => {
    if (simulatedOutage && !req.path.startsWith('/system/fault')) {
      res.status(503).json({
        error:
          'Backend database is temporarily unreachable (simulated outage). Please retry in a moment.',
        code: 'SERVICE_UNAVAILABLE',
      });
      return;
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'warung-che-siti-api' });
  });

  app.get('/api/menu', (_req, res) => {
    try {
      const items = getAllMenuItems();
      res.json({ items });
    } catch (err) {
      console.error('GET /api/menu error:', err);
      res.status(500).json({ error: 'Failed to load menu from database.' });
    }
  });

  app.patch('/api/menu/:id/availability', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid menu item ID.' });
      return;
    }

    const { isAvailable, stock } = req.body ?? {};
    if (isAvailable !== undefined && typeof isAvailable !== 'boolean') {
      res.status(400).json({ error: 'isAvailable must be a boolean.' });
      return;
    }
    if (stock !== undefined && (!Number.isInteger(stock) || stock < 0 || stock > 999)) {
      res.status(400).json({ error: 'stock must be an integer between 0 and 999.' });
      return;
    }
    if (isAvailable === undefined && stock === undefined) {
      res.status(400).json({ error: 'Provide isAvailable or stock to update.' });
      return;
    }

    try {
      const updated = updateMenuItemAvailability(id, { isAvailable, stock });
      if (!updated) {
        res.status(404).json({ error: 'Menu item not found.' });
        return;
      }
      res.json({ item: updated });
    } catch (err) {
      console.error('PATCH /api/menu/:id/availability error:', err);
      res.status(500).json({ error: 'Failed to update menu availability.' });
    }
  });

  app.post('/api/menu/reset-demo', (_req, res) => {
    try {
      const items = resetMenuToDemoSeed();
      res.json({ items });
    } catch (err) {
      console.error('POST /api/menu/reset-demo error:', err);
      res.status(500).json({ error: 'Failed to reset demo stock.' });
    }
  });

  app.get('/api/orders', (_req, res) => {
    try {
      const orders = getAllOrders();
      res.json({ orders });
    } catch (err) {
      console.error('GET /api/orders error:', err);
      res.status(500).json({ error: 'Failed to load orders.' });
    }
  });

  app.post('/api/orders', (req, res) => {
    const body = req.body ?? {};
    const customerName =
      typeof body.customerName === 'string' ? body.customerName.trim() : '';
    const pickupTime =
      typeof body.pickupTime === 'string' ? body.pickupTime.trim() : '';
    const pickupTimestamp =
      typeof body.pickupTimestamp === 'string' ? body.pickupTimestamp.trim() : '';
    const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 200) : '';
    const rawItems = Array.isArray(body.items) ? body.items : null;

    if (customerName.length < 2 || customerName.length > 60) {
      res.status(400).json({
        error: 'Please enter a pickup name (2 to 60 characters).',
        code: 'INVALID_CUSTOMER_NAME',
      });
      return;
    }

    if (!isValidTimeHHMM(pickupTime)) {
      res.status(400).json({
        error: 'Please choose a valid pickup time.',
        code: 'INVALID_PICKUP_TIME',
      });
      return;
    }

    if (pickupTimestamp) {
      const parsedTs = Date.parse(pickupTimestamp);
      if (Number.isNaN(parsedTs)) {
        res.status(400).json({
          error: 'Invalid pickup timestamp.',
          code: 'INVALID_PICKUP_TIME',
        });
        return;
      }
      // Allow 60 seconds grace for network latency / clock drift
      if (parsedTs < Date.now() - 60_000) {
        res.status(400).json({
          error: 'Pickup time cannot be in the past. Please pick an upcoming time.',
          code: 'PAST_PICKUP_TIME',
        });
        return;
      }
    }

    if (!rawItems || rawItems.length === 0) {
      res.status(400).json({
        error: 'Your order cart is empty. Add at least one dish or drink.',
        code: 'EMPTY_CART',
      });
      return;
    }

    const mergedById = new Map<number, number>();
    for (const entry of rawItems) {
      const menuItemId = Number(entry?.menuItemId);
      const quantity = Number(entry?.quantity);
      if (!Number.isInteger(menuItemId) || menuItemId <= 0) {
        res.status(400).json({ error: 'Invalid menu item in cart.' });
        return;
      }
      if (!Number.isInteger(quantity) || quantity <= 0 || quantity > 50) {
        res.status(400).json({
          error: 'Item quantity must be a whole number of at least 1.',
          code: 'INVALID_QUANTITY',
        });
        return;
      }
      mergedById.set(menuItemId, (mergedById.get(menuItemId) ?? 0) + quantity);
    }

    const normalizedItems = Array.from(mergedById.entries()).map(
      ([menuItemId, quantity]) => ({ menuItemId, quantity })
    );

    try {
      const order = placeOrderTransaction({
        customerName,
        pickupTime,
        notes,
        items: normalizedItems,
      });
      res.status(201).json({ order });
    } catch (err) {
      if (err instanceof OrderConflictError) {
        res.status(409).json({
          error: err.message,
          code: err.code,
          itemId: err.itemId,
          itemName: err.itemName,
          availableStock: err.availableStock,
        });
        return;
      }
      if (err instanceof OrderNotFoundError) {
        res.status(404).json({ error: err.message });
        return;
      }
      console.error('POST /api/orders error:', err);
      res.status(500).json({ error: 'Failed to submit order.' });
    }
  });

  app.patch('/api/orders/:id/status', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid order ID.' });
      return;
    }

    const nextStatus = req.body?.status;
    if (!ALLOWED_ORDER_STATUSES.includes(nextStatus)) {
      res.status(400).json({
        error: `Status must be one of: ${ALLOWED_ORDER_STATUSES.join(', ')}.`,
      });
      return;
    }

    try {
      const updated = updateOrderStatus(id, nextStatus);
      if (!updated) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }
      res.json({ order: updated });
    } catch (err) {
      console.error('PATCH /api/orders/:id/status error:', err);
      res.status(500).json({ error: 'Failed to update order status.' });
    }
  });

  const distDir = path.resolve(process.cwd(), 'dist');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(distDir);

  if (isProd) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  return app;
}

const port = Number(process.env.PORT || 3000);
createApp()
  .then((app) => {
    app.listen(port, '0.0.0.0', () => {
      console.log(`Warung Che Siti server listening on http://0.0.0.0:${port}`);
    });
  })
  .catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
