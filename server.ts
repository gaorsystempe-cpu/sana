import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { DEFAULT_BUSINESS_SETTINGS, INITIAL_STAFF, INITIAL_STORE, syncMenuImages } from './src/data/menuData.ts';
import type { AppStoreState, BusinessSettings, Order, OrderStatus, PaymentMethod, TableStatus } from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.join(__dirname, '.data');
const STORE_FILE = path.join(DATA_DIR, 'pronto-store.json');

function generateQrCode(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

function ensureTableQrCodes(data: AppStoreState): AppStoreState {
  const seedCodes = new Map(INITIAL_STORE.tables.map((t) => [t.number, t.qrCode]));
  return {
    ...data,
    menu: Array.isArray(data.menu) ? syncMenuImages(data.menu) : structuredClone(INITIAL_STORE.menu),
    staff: Array.isArray(data.staff) && data.staff.length > 0 ? data.staff : structuredClone(INITIAL_STAFF),
    settings: {
      ...DEFAULT_BUSINESS_SETTINGS,
      ...(data.settings || {}),
    },
    tables: data.tables.map((t) => ({
      ...t,
      qrCode: t.qrCode || seedCodes.get(t.number) || generateQrCode(),
    })),
  };
}

function loadStore(): AppStoreState {
  try {
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as AppStoreState;
      if (parsed && Array.isArray(parsed.menu) && Array.isArray(parsed.tables) && Array.isArray(parsed.orders)) {
        return ensureTableQrCodes(parsed);
      }
    }
  } catch (err) {
    console.warn('Could not read store file, using initial seed:', err);
  }
  return ensureTableQrCodes(structuredClone(INITIAL_STORE));
}

let store: AppStoreState = loadStore();
const sseClients = new Set<express.Response>();

function saveAndBroadcast() {
  store.updatedAt = Date.now();
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(STORE_FILE, JSON.stringify(store, null, 2), 'utf-8');
  } catch (err) {
    console.warn('Failed to write store file:', err);
  }

  const payload = `data: ${JSON.stringify({ type: 'state', state: store })}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(payload);
    } catch {
      sseClients.delete(res);
    }
  }
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, updatedAt: store.updatedAt });
  });

  app.get('/api/state', (_req, res) => {
    res.json(store);
  });

  app.get('/api/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    res.write(`data: ${JSON.stringify({ type: 'state', state: store })}\n\n`);
    sseClients.add(res);

    const keepAlive = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(keepAlive);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(keepAlive);
      sseClients.delete(res);
    });
  });

  app.post('/api/auth/pin', (req, res) => {
    const { pin, role } = req.body as { pin?: string; role?: string };
    const normalizedPin = String(pin ?? '').trim();
    const staffPool = Array.isArray(store.staff) && store.staff.length > 0 ? store.staff : INITIAL_STAFF;
    const matched = staffPool.find(
      (s) =>
        s.active &&
        String(s.pin).trim() === normalizedPin &&
        (!role || s.role === role || s.role === 'admin')
    );
    if (!matched) {
      res.status(401).json({ error: 'PIN incorrecto o sin permiso para este rol' });
      return;
    }
    res.json({
      user: {
        id: matched.id,
        name: matched.name,
        role: matched.role,
        avatarColor: matched.avatarColor,
      },
    });
  });

  app.post('/api/orders', (req, res) => {
    const body = req.body as Partial<Order>;
    if (!body || !Array.isArray(body.items) || body.items.length === 0) {
      res.status(400).json({ error: 'El pedido debe contener al menos un producto' });
      return;
    }

    const now = Date.now();
    const prefix = body.type === 'delivery' ? 'D' : body.type === 'pos' ? 'V' : 'P';
    const maxForPrefix = store.orders.reduce((max, o) => {
      const m = o.code.match(new RegExp(`^${prefix}-(\\d+)$`));
      return m ? Math.max(max, Number(m[1])) : max;
    }, prefix === 'D' ? 200 : 105);
    const orderNum = maxForPrefix + 1;
    const newOrder: Order = {
      id: `ord-${now}-${Math.random().toString(36).slice(2, 6)}`,
      code: `${prefix}-${orderNum}`,
      type: body.type || 'mesa',
      tableNumber: body.tableNumber,
      customerName: body.customerName || (body.tableNumber ? `Mesa ${String(body.tableNumber).padStart(2, '0')}` : 'Cliente'),
      customerPhone: body.customerPhone ? String(body.customerPhone).trim() : undefined,
      deliveryInfo: body.deliveryInfo,
      items: body.items,
      subtotal: Number(body.subtotal || 0),
      discountPercent: Number(body.discountPercent || 0),
      total: Number(body.total || 0),
      status: body.status || 'pendiente',
      paymentStatus: body.paymentStatus || 'pendiente',
      paymentMethod: body.paymentMethod || 'pendiente',
      paymentCode: body.paymentCode ? String(body.paymentCode).trim().toUpperCase().slice(0, 8) : undefined,
      paidAmount: body.paidAmount,
      changeAmount: body.changeAmount,
      waiterName: body.waiterName,
      createdAt: now,
      updatedAt: now,
    };

    store.orders = [newOrder, ...store.orders];

    if (newOrder.type === 'mesa' && newOrder.tableNumber) {
      store.tables = store.tables.map((t) =>
        t.number === newOrder.tableNumber
          ? {
              ...t,
              status: newOrder.paymentStatus === 'pagado' ? 'libre' : 'ocupada',
              currentOrderId: newOrder.paymentStatus === 'pagado' ? undefined : newOrder.id,
              lastActivityAt: now,
            }
          : t
      );
    }

    saveAndBroadcast();
    res.status(201).json(newOrder);
  });

  app.patch('/api/orders/:id', (req, res) => {
    const { id } = req.params;
    const patch = req.body as {
      status?: OrderStatus;
      paymentStatus?: 'pendiente' | 'pagado';
      paymentMethod?: PaymentMethod;
      paymentCode?: string;
      paidAmount?: number;
      changeAmount?: number;
      items?: Order['items'];
      subtotal?: number;
      discountPercent?: number;
      total?: number;
    };

    const idx = store.orders.findIndex((o) => o.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Pedido no encontrado' });
      return;
    }

    const now = Date.now();
    const updated: Order = {
      ...store.orders[idx],
      ...patch,
      paymentCode:
        patch.paymentCode !== undefined
          ? String(patch.paymentCode).trim().toUpperCase().slice(0, 8) || undefined
          : store.orders[idx].paymentCode,
      updatedAt: now,
    };

    store.orders[idx] = updated;

    if (updated.type === 'mesa' && updated.tableNumber) {
      if (updated.paymentStatus === 'pagado' || updated.status === 'cancelado') {
        const nextUnpaid = store.orders.find(
          (o) =>
            o.id !== updated.id &&
            o.type === 'mesa' &&
            o.tableNumber === updated.tableNumber &&
            o.paymentStatus === 'pendiente' &&
            o.status !== 'cancelado'
        );
        store.tables = store.tables.map((t) =>
          t.number === updated.tableNumber
            ? nextUnpaid
              ? { ...t, status: 'ocupada', currentOrderId: nextUnpaid.id, lastActivityAt: now }
              : { ...t, status: 'libre', currentOrderId: undefined, lastActivityAt: now }
            : t
        );
      }
    }

    saveAndBroadcast();
    res.json(updated);
  });

  const DEMO_ALLOW_ANY_QR_CODE = true;

  app.post('/api/tables/verify-qr', (req, res) => {
    const { tableNumber, code } = req.body as { tableNumber?: number; code?: string };
    const table = store.tables.find((t) => t.number === Number(tableNumber));
    if (!table) {
      res.status(404).json({ ok: false, error: 'Mesa no encontrada' });
      return;
    }
    const normalized = String(code || '').trim().toUpperCase();
    const expected = String(table.qrCode || '').trim().toUpperCase();
    if (!normalized || normalized.length < 4) {
      res.status(400).json({ ok: false, error: 'Ingresa un código de 4 dígitos.' });
      return;
    }
    if (!DEMO_ALLOW_ANY_QR_CODE && normalized !== expected) {
      res.status(403).json({ ok: false, error: 'Código incorrecto para esta mesa' });
      return;
    }
    res.json({ ok: true, table, demoAccepted: DEMO_ALLOW_ANY_QR_CODE && normalized !== expected });
  });

  app.patch('/api/tables/:number', (req, res) => {
    const tableNum = Number(req.params.number);
    const { status, currentOrderId, qrCode, regenerateQrCode } = req.body as {
      status?: TableStatus;
      currentOrderId?: string | null;
      qrCode?: string;
      regenerateQrCode?: boolean;
    };

    const idx = store.tables.findIndex((t) => t.number === tableNum);
    if (idx === -1) {
      res.status(404).json({ error: 'Mesa no encontrada' });
      return;
    }

    let nextQr = store.tables[idx].qrCode;
    if (regenerateQrCode) {
      do {
        nextQr = generateQrCode();
      } while (nextQr === store.tables[idx].qrCode);
    } else if (typeof qrCode === 'string' && qrCode.trim().length >= 4) {
      nextQr = qrCode.trim().slice(0, 8);
    }

    store.tables[idx] = {
      ...store.tables[idx],
      ...(status ? { status } : {}),
      ...(currentOrderId !== undefined ? { currentOrderId: currentOrderId || undefined } : {}),
      qrCode: nextQr,
      lastActivityAt: Date.now(),
    };

    saveAndBroadcast();
    res.json(store.tables[idx]);
  });

  app.post('/api/menu', (req, res) => {
    const item = req.body;
    const newItem = {
      ...item,
      id: item.id || `item-${Date.now()}`,
      available: item.available ?? true,
    };
    store.menu = [newItem, ...store.menu];
    saveAndBroadcast();
    res.status(201).json(newItem);
  });

  app.patch('/api/menu/:id', (req, res) => {
    const { id } = req.params;
    const idx = store.menu.findIndex((m) => m.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Producto no encontrado' });
      return;
    }
    store.menu[idx] = { ...store.menu[idx], ...req.body };
    saveAndBroadcast();
    res.json(store.menu[idx]);
  });

  app.post('/api/staff', (req, res) => {
    const member = req.body;
    const newMember = {
      ...member,
      id: `st-${Date.now()}`,
      active: true,
    };
    store.staff = [...store.staff, newMember];
    saveAndBroadcast();
    res.status(201).json(newMember);
  });

  app.patch('/api/staff/:id', (req, res) => {
    const { id } = req.params;
    const idx = store.staff.findIndex((s) => s.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Usuario no encontrado' });
      return;
    }
    store.staff[idx] = { ...store.staff[idx], ...req.body };
    saveAndBroadcast();
    res.json(store.staff[idx]);
  });

  app.patch('/api/settings', (req, res) => {
    const patch = req.body as Partial<BusinessSettings>;
    const current = store.settings || DEFAULT_BUSINESS_SETTINGS;
    store.settings = {
      businessName: typeof patch.businessName === 'string' && patch.businessName.trim() ? patch.businessName.trim() : current.businessName,
      whatsappPhone: typeof patch.whatsappPhone === 'string' ? patch.whatsappPhone.replace(/\D/g, '') : current.whatsappPhone,
      yapeNumber: typeof patch.yapeNumber === 'string' ? patch.yapeNumber.replace(/\D/g, '') : current.yapeNumber,
      plinNumber: typeof patch.plinNumber === 'string' ? patch.plinNumber.replace(/\D/g, '') : current.plinNumber,
      accountHolder: typeof patch.accountHolder === 'string' && patch.accountHolder.trim() ? patch.accountHolder.trim() : current.accountHolder,
    };
    saveAndBroadcast();
    res.json(store.settings);
  });

  app.post('/api/reset-demo', (_req, res) => {
    store = structuredClone(INITIAL_STORE);
    saveAndBroadcast();
    res.json(store);
  });

  const httpServer = http.createServer(app);
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.join(__dirname, 'dist'));

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: hmrDisabled ? false : { server: httpServer },
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Sana Café & Brunch server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
