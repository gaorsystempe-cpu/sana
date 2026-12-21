import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { DEFAULT_BUSINESS_SETTINGS, INITIAL_STAFF, INITIAL_STORE, syncMenuImages } from '../data/menuData';
import type {
  AppStoreState,
  BusinessSettings,
  MenuItem,
  Order,
  OrderStatus,
  PaymentMethod,
  StaffUser,
  TableStatus,
  UserRole,
} from '../types';

const STORAGE_KEY = 'pronto_pwa_store_v1';
const AUTH_KEY = 'pronto_staff_session_v1';

export interface StaffSession {
  id: string;
  name: string;
  role: Exclude<UserRole, 'cliente'>;
  avatarColor: string;
}

interface CreateOrderInput {
  type: Order['type'];
  tableNumber?: number;
  customerName?: string;
  customerPhone?: string;
  deliveryInfo?: Order['deliveryInfo'];
  items: Order['items'];
  subtotal: number;
  discountPercent?: number;
  total: number;
  status?: OrderStatus;
  paymentStatus?: 'pendiente' | 'pagado';
  paymentMethod?: PaymentMethod;
  paymentCode?: string;
  paidAmount?: number;
  changeAmount?: number;
  waiterName?: string;
}

interface StoreContextValue {
  state: AppStoreState;
  staffSession: StaffSession | null;
  loginWithPin: (pin: string, requiredRole?: Exclude<UserRole, 'cliente'>) => Promise<{ ok: boolean; user?: StaffSession; error?: string }>;
  logoutStaff: () => void;
  createOrder: (input: CreateOrderInput) => Promise<Order>;
  updateOrder: (
    id: string,
    patch: Partial<Pick<Order, 'status' | 'paymentStatus' | 'paymentMethod' | 'paymentCode' | 'paidAmount' | 'changeAmount' | 'items' | 'subtotal' | 'discountPercent' | 'total'>>
  ) => Promise<void>;
  updateTableStatus: (tableNumber: number, status: TableStatus, currentOrderId?: string | null) => Promise<void>;
  verifyTableQrCode: (tableNumber: number, code: string) => Promise<{ ok: boolean; error?: string }>;
  regenerateTableQrCode: (tableNumber: number) => Promise<string | null>;
  toggleMenuAvailability: (id: string) => Promise<void>;
  updateMenuItem: (id: string, patch: Partial<MenuItem>) => Promise<void>;
  addMenuItem: (item: Omit<MenuItem, 'id' | 'available'>) => Promise<void>;
  addStaffMember: (member: Omit<StaffUser, 'id' | 'active'>) => Promise<void>;
  toggleStaffActive: (id: string) => Promise<void>;
  updateSettings: (patch: Partial<BusinessSettings>) => Promise<void>;
  resetDemoData: () => Promise<void>;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AppStoreState>(() => {
    const seedCodes = new Map(INITIAL_STORE.tables.map((t) => [t.number, t.qrCode]));
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as AppStoreState;
        if (parsed && Array.isArray(parsed.tables)) {
          return {
            ...parsed,
            menu: Array.isArray(parsed.menu) ? syncMenuImages(parsed.menu) : INITIAL_STORE.menu,
            staff:
              Array.isArray(parsed.staff) && parsed.staff.length > 0
                ? parsed.staff
                : INITIAL_STAFF,
            settings: {
              ...DEFAULT_BUSINESS_SETTINGS,
              ...(parsed.settings || {}),
            },
            tables: parsed.tables.map((t) => ({
              ...t,
              qrCode: t.qrCode || seedCodes.get(t.number) || String(1000 + t.number * 111),
            })),
          };
        }
      }
    } catch {
      // ignore storage errors
    }
    return INITIAL_STORE;
  });

  const [staffSession, setStaffSession] = useState<StaffSession | null>(() => {
    try {
      const saved = localStorage.getItem(AUTH_KEY);
      if (saved) return JSON.parse(saved) as StaffSession;
    } catch {
      // ignore
    }
    return null;
  });

  const persistLocal = useCallback((next: AppStoreState) => {
    setState(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore quota
    }
  }, []);

  useEffect(() => {
    let active = true;

    fetch('/api/state')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: AppStoreState | null) => {
        if (active && data && Array.isArray(data.menu)) {
          persistLocal({
            ...data,
            menu: syncMenuImages(data.menu),
            staff: Array.isArray(data.staff) && data.staff.length > 0 ? data.staff : INITIAL_STAFF,
          });
        }
      })
      .catch(() => {
        // Offline fallback already loaded from localStorage
      });

    let es: EventSource | null = null;
    try {
      es = new EventSource('/api/stream');
      es.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data);
          if (parsed?.type === 'state' && parsed.state) {
            persistLocal({
              ...parsed.state,
              menu: Array.isArray(parsed.state.menu) ? syncMenuImages(parsed.state.menu) : INITIAL_STORE.menu,
            });
          }
        } catch {
          // ignore malformed heartbeat
        }
      };
    } catch {
      // EventSource not supported or offline
    }

    return () => {
      active = false;
      es?.close();
    };
  }, [persistLocal]);

  const loginWithPin = useCallback(
    async (pin: string, requiredRole?: Exclude<UserRole, 'cliente'>) => {
      const normalizedPin = String(pin || '').trim();
      const verifyLocal = () => {
        const staffPool = state.staff.length > 0 ? state.staff : INITIAL_STAFF;
        const matched = staffPool.find(
          (s) =>
            s.active &&
            String(s.pin).trim() === normalizedPin &&
            (!requiredRole || s.role === requiredRole || s.role === 'admin'),
        );
        if (!matched) {
          return { ok: false, error: 'PIN incorrecto o sin permiso para este rol' };
        }
        const session: StaffSession = {
          id: matched.id,
          name: matched.name,
          role: matched.role,
          avatarColor: matched.avatarColor,
        };
        setStaffSession(session);
        try {
          localStorage.setItem(AUTH_KEY, JSON.stringify(session));
        } catch {
          // ignore storage errors
        }
        return { ok: true, user: session };
      };

      try {
        const res = await fetch('/api/auth/pin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pin: normalizedPin, role: requiredRole }),
        });
        const contentType = res.headers.get('content-type') || '';
        const isJson = contentType.includes('application/json');

        if (res.ok && isJson) {
          const data = await res.json();
          if (data?.user?.id && data?.user?.role) {
            setStaffSession(data.user);
            try {
              localStorage.setItem(AUTH_KEY, JSON.stringify(data.user));
            } catch {
              // ignore storage errors
            }
            return { ok: true, user: data.user as StaffSession };
          }
        }

        // Only treat an explicit JSON 401 from our real backend as an invalid PIN.
        // For 404/405/500/HTML responses (e.g. static hosting like Vercel or proxy outage),
        // fall back seamlessly to local staff verification.
        if (res.status === 401 && isJson) {
          const errData = await res.json().catch(() => ({}));
          return { ok: false, error: errData.error || 'PIN incorrecto o sin permiso para este rol' };
        }

        return verifyLocal();
      } catch {
        return verifyLocal();
      }
    },
    [state.staff]
  );

  const logoutStaff = useCallback(() => {
    setStaffSession(null);
    localStorage.removeItem(AUTH_KEY);
  }, []);

  const createOrder = useCallback(
    async (input: CreateOrderInput): Promise<Order> => {
      const now = Date.now();
      const prefix = input.type === 'delivery' ? 'D' : input.type === 'pos' ? 'V' : 'P';
      const maxForPrefix = state.orders.reduce((max, o) => {
        const m = o.code.match(new RegExp(`^${prefix}-(\\d+)$`));
        return m ? Math.max(max, Number(m[1])) : max;
      }, prefix === 'D' ? 200 : 105);
      const optimistic: Order = {
        id: `ord-${now}-${Math.random().toString(36).slice(2, 6)}`,
        code: `${prefix}-${maxForPrefix + 1}`,
        type: input.type,
        tableNumber: input.tableNumber,
        customerName: input.customerName || (input.tableNumber ? `Mesa ${String(input.tableNumber).padStart(2, '0')}` : 'Cliente'),
        customerPhone: input.customerPhone,
        deliveryInfo: input.deliveryInfo,
        items: input.items,
        subtotal: input.subtotal,
        discountPercent: input.discountPercent ?? 0,
        total: input.total,
        status: input.status ?? 'pendiente',
        paymentStatus: input.paymentStatus ?? 'pendiente',
        paymentMethod: input.paymentMethod ?? 'pendiente',
        paymentCode: input.paymentCode,
        paidAmount: input.paidAmount,
        changeAmount: input.changeAmount,
        waiterName: input.waiterName,
        createdAt: now,
        updatedAt: now,
      };

      try {
        const res = await fetch('/api/orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
        });
        if (res.ok) {
          const created = (await res.json()) as Order;
          return created;
        }
      } catch {
        // Offline fallback
      }

      persistLocal({
        ...state,
        orders: [optimistic, ...state.orders],
        tables:
          optimistic.type === 'mesa' && optimistic.tableNumber
            ? state.tables.map((t) =>
                t.number === optimistic.tableNumber
                  ? {
                      ...t,
                      status: optimistic.paymentStatus === 'pagado' ? 'libre' : 'ocupada',
                      currentOrderId: optimistic.paymentStatus === 'pagado' ? undefined : optimistic.id,
                      lastActivityAt: now,
                    }
                  : t
              )
            : state.tables,
        updatedAt: now,
      });
      return optimistic;
    },
    [state, persistLocal]
  );

  const updateOrder = useCallback(
    async (
      id: string,
      patch: Partial<Pick<Order, 'status' | 'paymentStatus' | 'paymentMethod' | 'paymentCode' | 'paidAmount' | 'changeAmount' | 'items' | 'subtotal' | 'discountPercent' | 'total'>>
    ) => {
      try {
        await fetch(`/api/orders/${id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(patch),
        });
      } catch {
        // Offline fallback
      }

      const now = Date.now();
      const target = state.orders.find((o) => o.id === id);
      const updatedOrders = state.orders.map((o) => (o.id === id ? { ...o, ...patch, updatedAt: now } : o));
      let updatedTables = state.tables;
      if (target?.type === 'mesa' && target.tableNumber && (patch.paymentStatus === 'pagado' || patch.status === 'cancelado')) {
        const nextUnpaid = updatedOrders.find(
          (o) =>
            o.id !== id &&
            o.type === 'mesa' &&
            o.tableNumber === target.tableNumber &&
            o.paymentStatus === 'pendiente' &&
            o.status !== 'cancelado'
        );
        updatedTables = state.tables.map((t) =>
          t.number === target.tableNumber
            ? nextUnpaid
              ? { ...t, status: 'ocupada', currentOrderId: nextUnpaid.id, lastActivityAt: now }
              : { ...t, status: 'libre', currentOrderId: undefined, lastActivityAt: now }
            : t
        );
      }
      persistLocal({ ...state, orders: updatedOrders, tables: updatedTables, updatedAt: now });
    },
    [state, persistLocal]
  );

  const updateTableStatus = useCallback(
    async (tableNumber: number, status: TableStatus, currentOrderId?: string | null) => {
      try {
        await fetch(`/api/tables/${tableNumber}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status, currentOrderId }),
        });
      } catch {
        // Offline fallback
      }

      const now = Date.now();
      persistLocal({
        ...state,
        tables: state.tables.map((t) =>
          t.number === tableNumber
            ? {
                ...t,
                status,
                ...(currentOrderId !== undefined ? { currentOrderId: currentOrderId || undefined } : {}),
                lastActivityAt: now,
              }
            : t
        ),
        updatedAt: now,
      });
    },
    [state, persistLocal]
  );

  const verifyTableQrCode = useCallback(
    async (tableNumber: number, code: string): Promise<{ ok: boolean; error?: string }> => {
      const normalized = code.trim().toUpperCase();
      if (!normalized || normalized.length < 4) {
        return { ok: false, error: 'Ingresa un código de 4 dígitos para continuar.' };
      }

      const demoAllowAny = true;

      try {
        const res = await fetch('/api/tables/verify-qr', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ tableNumber, code: normalized }),
        });
        if (res.ok) {
          return { ok: true };
        }
        const err = await res.json().catch(() => ({}));
        return { ok: false, error: err.error || 'Código incorrecto para esta mesa.' };
      } catch {
        // Offline fallback against synced table QR codes
        const table = state.tables.find((t) => t.number === tableNumber);
        if (!table) return { ok: false, error: 'Mesa no encontrada.' };
        const expected = String(table.qrCode || '').trim().toUpperCase();
        if (demoAllowAny || normalized === expected) return { ok: true };
        return { ok: false, error: 'Código incorrecto para esta mesa.' };
      }
    },
    [state.tables]
  );

  const regenerateTableQrCode = useCallback(
    async (tableNumber: number): Promise<string | null> => {
      try {
        const res = await fetch(`/api/tables/${tableNumber}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ regenerateQrCode: true }),
        });
        if (res.ok) {
          const updated = await res.json();
          if (updated?.qrCode) return String(updated.qrCode);
        }
      } catch {
        // offline fallback
      }
      const nextCode = String(Math.floor(1000 + Math.random() * 9000));
      persistLocal({
        ...state,
        tables: state.tables.map((t) =>
          t.number === tableNumber ? { ...t, qrCode: nextCode, lastActivityAt: Date.now() } : t
        ),
        updatedAt: Date.now(),
      });
      return nextCode;
    },
    [state, persistLocal]
  );

  const toggleMenuAvailability = useCallback(
    async (id: string) => {
      const item = state.menu.find((m) => m.id === id);
      if (!item) return;
      const nextAvailable = !item.available;
      try {
        await fetch(`/api/menu/${id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ available: nextAvailable }),
        });
      } catch {
        // offline
      }
      persistLocal({
        ...state,
        menu: state.menu.map((m) => (m.id === id ? { ...m, available: nextAvailable } : m)),
        updatedAt: Date.now(),
      });
    },
    [state, persistLocal]
  );

  const updateMenuItem = useCallback(
    async (id: string, patch: Partial<MenuItem>) => {
      try {
        await fetch(`/api/menu/${id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(patch),
        });
      } catch {
        // offline
      }
      persistLocal({
        ...state,
        menu: state.menu.map((m) => (m.id === id ? { ...m, ...patch } : m)),
        updatedAt: Date.now(),
      });
    },
    [state, persistLocal]
  );

  const addMenuItem = useCallback(
    async (item: Omit<MenuItem, 'id' | 'available'>) => {
      const created: MenuItem = { ...item, id: `item-${Date.now()}`, available: true };
      try {
        await fetch('/api/menu', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(created),
        });
      } catch {
        // offline
      }
      persistLocal({
        ...state,
        menu: [created, ...state.menu],
        updatedAt: Date.now(),
      });
    },
    [state, persistLocal]
  );

  const addStaffMember = useCallback(
    async (member: Omit<StaffUser, 'id' | 'active'>) => {
      const created: StaffUser = { ...member, id: `st-${Date.now()}`, active: true };
      try {
        await fetch('/api/staff', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(created),
        });
      } catch {
        // offline
      }
      persistLocal({
        ...state,
        staff: [...state.staff, created],
        updatedAt: Date.now(),
      });
    },
    [state, persistLocal]
  );

  const toggleStaffActive = useCallback(
    async (id: string) => {
      const member = state.staff.find((s) => s.id === id);
      if (!member) return;
      const nextActive = !member.active;
      try {
        await fetch(`/api/staff/${id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ active: nextActive }),
        });
      } catch {
        // offline
      }
      persistLocal({
        ...state,
        staff: state.staff.map((s) => (s.id === id ? { ...s, active: nextActive } : s)),
        updatedAt: Date.now(),
      });
    },
    [state, persistLocal]
  );

  const updateSettings = useCallback(
    async (patch: Partial<BusinessSettings>) => {
      const nextSettings: BusinessSettings = {
        ...DEFAULT_BUSINESS_SETTINGS,
        ...(state.settings || {}),
        ...patch,
      };
      try {
        await fetch('/api/settings', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(nextSettings),
        });
      } catch {
        // offline fallback
      }
      persistLocal({
        ...state,
        settings: nextSettings,
        updatedAt: Date.now(),
      });
    },
    [state, persistLocal]
  );

  const resetDemoData = useCallback(async () => {
    try {
      await fetch('/api/reset-demo', { method: 'POST' });
    } catch {
      // offline
    }
    persistLocal(INITIAL_STORE);
  }, [persistLocal]);

  return (
    <StoreContext.Provider
      value={{
        state,
        staffSession,
        loginWithPin,
        logoutStaff,
        createOrder,
        updateOrder,
        updateTableStatus,
        verifyTableQrCode,
        regenerateTableQrCode,
        toggleMenuAvailability,
        updateMenuItem,
        addMenuItem,
        addStaffMember,
        toggleStaffActive,
        updateSettings,
        resetDemoData,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
