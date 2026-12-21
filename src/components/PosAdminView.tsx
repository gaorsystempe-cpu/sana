import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { QRCodeSVG } from 'qrcode.react';
import {
  ArrowLeft,
  Banknote,
  BarChart3,
  Bike,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Delete,
  ExternalLink,
  LogOut,
  Monitor,
  Plus,
  Printer,
  QrCode,
  Receipt,
  RotateCcw,
  Search,
  Smartphone,
  Store,
  Trash2,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { CartItem, MenuItem, Order, PaymentMethod, TableInfo, UserRole } from '../types';
import { FoodImage } from './FoodImage';
import { SanaLogo } from './SanaLogo';
import { ThemeToggle } from './ThemeToggle';

interface PosAdminViewProps {
  onExitToPortal: () => void;
  onOpenTableClient: (tableNumber?: number, tableCode?: string) => void;
}

type AdminTab = 'pos' | 'mesas' | 'catalogo' | 'equipo' | 'reportes';
type NumpadMode = 'qty' | 'disc' | 'price';

function formatPaymentMethod(method: PaymentMethod): string {
  if (method === 'yape_plin') return 'Yape / Plin';
  if (method === 'efectivo') return 'Efectivo';
  if (method === 'tarjeta') return 'Tarjeta';
  return 'Por definir';
}

const POS_CATEGORIES = [
  'Todos',
  'Fit Frappés',
  'Matcha',
  'Smoothies',
  'Iced & Refrescos',
  'Café de Especialidad',
  'Infusiones',
  'Pancakes & Waffles',
  'Sandwiches',
  'Toasts',
  'Bowls',
  'Pizzas Fit',
];

export const PosAdminView: React.FC<PosAdminViewProps> = ({ onExitToPortal, onOpenTableClient }) => {
  const {
    state,
    staffSession,
    logoutStaff,
    createOrder,
    updateOrder,
    updateTableStatus,
    toggleMenuAvailability,
    updateMenuItem,
    addMenuItem,
    addStaffMember,
    toggleStaffActive,
    resetDemoData,
  } = useStore();

  const [activeTab, setActiveTab] = useState<AdminTab>('pos');

  // === ODOO POS STATE ===
  const [posCategory, setPosCategory] = useState('Todos');
  const [posSearch, setPosSearch] = useState('');
  const [posCart, setPosCart] = useState<CartItem[]>([]);
  const [selectedLineId, setSelectedLineId] = useState<string | null>(null);
  const [numpadMode, setNumpadMode] = useState<NumpadMode>('qty');
  const [numpadBuffer, setNumpadBuffer] = useState('');
  const [posDiscount, setPosDiscount] = useState(0);
  const [posTargetTable, setPosTargetTable] = useState<number | 'barra'>('barra');
  const [loadedOrderId, setLoadedOrderId] = useState<string | null>(null);
  const [posRightMode, setPosRightMode] = useState<'cola' | 'carta'>('cola');
  const [posQueueFilter, setPosQueueFilter] = useState<'todos' | 'local' | 'delivery'>('todos');

  // Payment Screen & Receipt Modal
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('efectivo');
  const [cashTendered, setCashTendered] = useState<string>('');
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);

  // === MESAS & GENERAL QR MODAL ===
  const [qrModalTarget, setQrModalTarget] = useState<{ type: 'general' } | { type: 'table'; table: TableInfo } | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  // === CATALOG MODAL ===
  const [showNewProductModal, setShowNewProductModal] = useState(false);
  const [newProdName, setNewProdName] = useState('');
  const [newProdCat, setNewProdCat] = useState('Fit Frappés');
  const [newProdSection, setNewProdSection] = useState<MenuItem['section']>('Bebidas Frías');
  const [newProdPrice, setNewProdPrice] = useState('18');
  const [newProdDesc, setNewProdDesc] = useState('');

  // === STAFF MODAL ===
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffRole, setNewStaffRole] = useState<Exclude<UserRole, 'cliente'>>('mesero');
  const [newStaffPin, setNewStaffPin] = useState('');

  const billRequestedTables = useMemo(() => {
    const set = new Set<number>();
    state.tables.forEach((t) => {
      if (t.status === 'cuenta_pedida') set.add(t.number);
    });
    return set;
  }, [state.tables]);

  const pendingQueueOrders = useMemo(() => {
    return state.orders
      .filter((o) => o.paymentStatus === 'pendiente' && o.status !== 'cancelado')
      .sort((a, b) => {
        const aBill = a.type === 'mesa' && a.tableNumber && billRequestedTables.has(a.tableNumber) ? 0 : 1;
        const bBill = b.type === 'mesa' && b.tableNumber && billRequestedTables.has(b.tableNumber) ? 0 : 1;
        if (aBill !== bBill) return aBill - bBill;
        return a.createdAt - b.createdAt;
      });
  }, [state.orders, billRequestedTables]);

  const localQueueCount = useMemo(
    () => pendingQueueOrders.filter((o) => o.type === 'mesa' || o.type === 'pos').length,
    [pendingQueueOrders]
  );

  const deliveryQueueCount = useMemo(
    () => pendingQueueOrders.filter((o) => o.type === 'delivery').length,
    [pendingQueueOrders]
  );

  const filteredQueueOrders = useMemo(() => {
    if (posQueueFilter === 'local') return pendingQueueOrders.filter((o) => o.type === 'mesa' || o.type === 'pos');
    if (posQueueFilter === 'delivery') return pendingQueueOrders.filter((o) => o.type === 'delivery');
    return pendingQueueOrders;
  }, [pendingQueueOrders, posQueueFilter]);

  const paidOrdersHistory = useMemo(
    () =>
      state.orders
        .filter((o) => o.paymentStatus === 'pagado' && o.status !== 'cancelado')
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .slice(0, 20),
    [state.orders]
  );

  const loadedOrder = useMemo(
    () => state.orders.find((o) => o.id === loadedOrderId) || null,
    [state.orders, loadedOrderId]
  );

  const loadedTableBillRequested = Boolean(
    loadedOrder?.type === 'mesa' && loadedOrder.tableNumber && billRequestedTables.has(loadedOrder.tableNumber)
  );

  const posFilteredMenu = useMemo(() => {
    const q = posSearch.trim().toLowerCase();
    return state.menu.filter(
      (m) =>
        m.available &&
        (posCategory === 'Todos' || m.category === posCategory) &&
        (!q || m.name.toLowerCase().includes(q) || m.category.toLowerCase().includes(q))
    );
  }, [state.menu, posCategory, posSearch]);

  const posSubtotal = posCart.reduce((acc, item) => {
    const extrasSum = item.extras.reduce((s, e) => s + e.price, 0);
    return acc + (item.unitPrice + extrasSum) * item.quantity;
  }, 0);

  const posTotal = Math.max(0, posSubtotal * (1 - posDiscount / 100));

  const handleLoadOrderIntoPos = (ord: Order) => {
    setNumpadBuffer('');
    setLoadedOrderId(ord.id);
    setPosTargetTable(ord.tableNumber ?? 'barra');
    setPosCart(ord.items);
    setPosDiscount(ord.discountPercent || 0);
    setSelectedLineId(ord.items[0]?.cartId || null);
  };

  const handleStartFreshSale = () => {
    setNumpadBuffer('');
    setLoadedOrderId(null);
    setPosTargetTable('barra');
    setPosCart([]);
    setPosDiscount(0);
    setSelectedLineId(null);
    setPosRightMode('carta');
  };

  const handleLoadTableIntoPos = (val: number | 'barra') => {
    setPosTargetTable(val);
    setNumpadBuffer('');
    if (val === 'barra') {
      setLoadedOrderId(null);
      setPosCart([]);
      setPosDiscount(0);
      return;
    }
    const openOrder = state.orders.find(
      (o) => o.type === 'mesa' && o.tableNumber === val && o.paymentStatus === 'pendiente' && o.status !== 'cancelado'
    );
    if (openOrder) {
      setLoadedOrderId(openOrder.id);
      setPosCart(openOrder.items);
      setPosDiscount(openOrder.discountPercent || 0);
      setSelectedLineId(openOrder.items[0]?.cartId || null);
    } else {
      setLoadedOrderId(null);
      setPosCart([]);
      setPosDiscount(0);
    }
  };

  const addPosProduct = (item: MenuItem) => {
    setNumpadBuffer('');
    setPosCart((prev) => {
      const existing = prev.find((c) => c.menuItemId === item.id && c.extras.length === 0 && !c.baseChoice);
      if (existing) {
        setSelectedLineId(existing.cartId);
        return prev.map((c) => (c.cartId === existing.cartId ? { ...c, quantity: c.quantity + 1 } : c));
      }
      const line: CartItem = {
        cartId: `${item.id}-${Date.now()}`,
        menuItemId: item.id,
        name: item.name,
        unitPrice: item.price,
        quantity: 1,
        extras: [],
        category: item.category,
      };
      setSelectedLineId(line.cartId);
      return [...prev, line];
    });
  };

  const handleNumpadInput = (key: string) => {
    if (key === 'clear') {
      setNumpadBuffer('');
      if (numpadMode === 'disc') setPosDiscount(0);
      return;
    }
    if (key === 'backspace') {
      const next = numpadBuffer.slice(0, -1);
      setNumpadBuffer(next);
      applyNumpadValue(next);
      return;
    }
    const next = numpadBuffer + key;
    setNumpadBuffer(next);
    applyNumpadValue(next);
  };

  const applyNumpadValue = (raw: string) => {
    const val = parseFloat(raw);
    if (Number.isNaN(val)) return;

    if (numpadMode === 'disc') {
      setPosDiscount(Math.min(100, Math.max(0, val)));
      return;
    }
    if (!selectedLineId) return;

    if (numpadMode === 'qty') {
      const qty = Math.max(0, Math.floor(val));
      if (qty === 0) {
        setPosCart((prev) => prev.filter((c) => c.cartId !== selectedLineId));
        setSelectedLineId(null);
      } else {
        setPosCart((prev) => prev.map((c) => (c.cartId === selectedLineId ? { ...c, quantity: qty } : c)));
      }
    } else if (numpadMode === 'price') {
      setPosCart((prev) => prev.map((c) => (c.cartId === selectedLineId ? { ...c, unitPrice: Math.max(0, val) } : c)));
    }
  };

  const handleSendPosToKitchen = async () => {
    if (posCart.length === 0) return;
    if (loadedOrderId) {
      await updateOrder(loadedOrderId, {
        items: posCart,
        subtotal: posSubtotal,
        discountPercent: posDiscount,
        total: posTotal,
      });
    } else {
      const created = await createOrder({
        type: posTargetTable === 'barra' ? 'pos' : 'mesa',
        tableNumber: posTargetTable === 'barra' ? undefined : posTargetTable,
        customerName: posTargetTable === 'barra' ? 'Venta Barra' : `Mesa ${String(posTargetTable).padStart(2, '0')}`,
        items: posCart,
        subtotal: posSubtotal,
        discountPercent: posDiscount,
        total: posTotal,
        status: 'pendiente',
        paymentStatus: 'pendiente',
        paymentMethod: 'pendiente',
        waiterName: staffSession?.name || 'Cajero',
      });
      setLoadedOrderId(created.id);
    }
    setPosCart([]);
    setLoadedOrderId(null);
    setPosTargetTable('barra');
    setPosDiscount(0);
  };

  const openPaymentScreen = () => {
    if (posCart.length === 0) return;
    const requestedMethod = loadedOrder?.paymentMethod;
    const initialMethod: PaymentMethod =
      requestedMethod === 'efectivo' || requestedMethod === 'yape_plin' || requestedMethod === 'tarjeta'
        ? requestedMethod
        : 'efectivo';
    setPaymentMethod(initialMethod);
    setCashTendered(posTotal.toFixed(2));
    setShowPaymentModal(true);
  };

  const tenderedNum = parseFloat(cashTendered) || 0;
  const changeDue = paymentMethod === 'efectivo' ? Math.max(0, tenderedNum - posTotal) : 0;

  const handleValidatePayment = async () => {
    if (posCart.length === 0) return;
    if (paymentMethod === 'efectivo' && tenderedNum < posTotal) return;

    let finalOrder: Order;
    if (loadedOrderId) {
      const existing = state.orders.find((o) => o.id === loadedOrderId);
      const nextStatus: Order['status'] =
        existing && (existing.status === 'pendiente' || existing.status === 'preparando' || existing.status === 'listo')
          ? existing.status
          : 'entregado';
      await updateOrder(loadedOrderId, {
        items: posCart,
        subtotal: posSubtotal,
        discountPercent: posDiscount,
        total: posTotal,
        paymentStatus: 'pagado',
        paymentMethod,
        paidAmount: paymentMethod === 'efectivo' ? tenderedNum : posTotal,
        changeAmount: changeDue,
        status: nextStatus,
      });
      finalOrder = {
        ...(existing as Order),
        items: posCart,
        subtotal: posSubtotal,
        discountPercent: posDiscount,
        total: posTotal,
        paymentStatus: 'pagado',
        paymentMethod,
        paidAmount: paymentMethod === 'efectivo' ? tenderedNum : posTotal,
        changeAmount: changeDue,
        status: nextStatus,
      };
    } else {
      finalOrder = await createOrder({
        type: posTargetTable === 'barra' ? 'pos' : 'mesa',
        tableNumber: posTargetTable === 'barra' ? undefined : posTargetTable,
        customerName: posTargetTable === 'barra' ? 'Cliente Mostrador' : `Mesa ${String(posTargetTable).padStart(2, '0')}`,
        items: posCart,
        subtotal: posSubtotal,
        discountPercent: posDiscount,
        total: posTotal,
        status: 'entregado',
        paymentStatus: 'pagado',
        paymentMethod,
        paidAmount: paymentMethod === 'efectivo' ? tenderedNum : posTotal,
        changeAmount: changeDue,
        waiterName: staffSession?.name || 'Admin POS',
      });
    }

    setShowPaymentModal(false);
    setReceiptOrder(finalOrder);
    setPosCart([]);
    setLoadedOrderId(null);
    setPosTargetTable('barra');
    setPosDiscount(0);
  };

  // === REPORTS METRICS ===
  const metrics = useMemo(() => {
    const paidOrders = state.orders.filter((o) => o.paymentStatus === 'pagado' && o.status !== 'cancelado');
    const totalSales = paidOrders.reduce((s, o) => s + o.total, 0);
    const avgTicket = paidOrders.length ? totalSales / paidOrders.length : 0;
    const activeOrdersCount = state.orders.filter((o) => o.status !== 'entregado' && o.status !== 'cancelado').length;

    const byPayment: Record<string, number> = {
      efectivo: 0,
      yape_plin: 0,
      tarjeta: 0,
    };
    paidOrders.forEach((o) => {
      if (o.paymentMethod in byPayment) {
        byPayment[o.paymentMethod] += o.total;
      }
    });

    const itemCounts = new Map<string, { name: string; qty: number; rev: number }>();
    state.orders
      .filter((o) => o.status !== 'cancelado')
      .forEach((o) => {
        o.items.forEach((it) => {
          const prev = itemCounts.get(it.name) || { name: it.name, qty: 0, rev: 0 };
          prev.qty += it.quantity;
          prev.rev += it.unitPrice * it.quantity;
          itemCounts.set(it.name, prev);
        });
      });

    const topItems = Array.from(itemCounts.values())
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 6);

    return {
      totalSales,
      paidCount: paidOrders.length,
      avgTicket,
      activeOrdersCount,
      byPayment,
      topItems,
    };
  }, [state.orders]);

  const navTabs: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'pos', label: 'POS Caja', icon: Monitor },
    { id: 'mesas', label: 'Mesas & QR', icon: QrCode },
    { id: 'catalogo', label: 'Catálogo', icon: UtensilsCrossed },
    { id: 'equipo', label: 'Roles & PIN', icon: Users },
    { id: 'reportes', label: 'Reportes', icon: BarChart3 },
  ];

  const generalCatalogUrl = `${window.location.origin}/?catalogo=1`;
  const qrUrlForModal = qrModalTarget
    ? qrModalTarget.type === 'general'
      ? generalCatalogUrl
      : `${window.location.origin}/?mesa=${qrModalTarget.table.number}`
    : '';

  const handleCopyQrUrl = (customUrl?: string) => {
    const urlToCopy = customUrl || qrUrlForModal;
    if (!urlToCopy) return;
    navigator.clipboard?.writeText(urlToCopy);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2000);
  };

  return (
    <div className="min-h-screen bg-[#F1F0EC] text-[#161916] dark:bg-[#12100E] dark:text-[#F5EFE4] flex flex-col transition-colors duration-200">
      {/* Top Odoo-inspired Header Bar */}
      <header className="sticky top-0 z-30 border-b border-[#E2E0D9] bg-[#F1F0EC]/95 dark:border-[#302A24] dark:bg-[#12100E]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 py-2.5">
          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={onExitToPortal}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#525651] hover:bg-[#E8E6E0] dark:text-[#A99F91] dark:hover:bg-[#1E1A17] transition"
              aria-label="Volver al portal"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2">
              <SanaLogo size="sm" tone="auto" />
              <span className="text-xs font-medium text-[#5A5E59] dark:text-[#A99F91] whitespace-nowrap">
                · POS &amp; Admin
              </span>
            </div>
          </div>

          <nav className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {navTabs.map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setActiveTab(t.id)}
                  className={`min-h-[40px] flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#3D6B35] text-white dark:bg-[#74A86B] dark:text-[#12100E]'
                      : 'text-[#525651] hover:bg-[#E8E6E0] hover:text-[#161916] dark:text-[#A99F91] dark:hover:bg-[#1E1A17] dark:hover:text-[#F5EFE4]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {t.label}
                  {t.id === 'pos' && pendingQueueOrders.length > 0 && (
                    <span
                      className={`ml-0.5 font-mono tabular-nums text-[11px] font-bold ${
                        active ? 'text-white/90 dark:text-[#12100E]/90' : 'text-[#C07F38] dark:text-[#D8A468]'
                      }`}
                    >
                      ({pendingQueueOrders.length})
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden lg:inline text-xs text-[#5A5E59] dark:text-[#A99F91] whitespace-nowrap">
              {staffSession?.name || 'Admin'}
            </span>
            <ThemeToggle compact />
            <button
              onClick={() => {
                logoutStaff();
                onExitToPortal();
              }}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[#E2E0D9] bg-[#FFFFFF] px-3 text-xs font-semibold text-[#161916] hover:bg-[#E8E6E0] dark:border-[#302A24] dark:bg-[#1B1815] dark:text-[#F5EFE4] dark:hover:bg-[#29241F] transition whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Salir</span>
            </button>
          </div>
        </div>
      </header>

      {/* === TAB 1: ODOO-STYLE POS === */}
      {activeTab === 'pos' && (
        <div className="flex-1 mx-auto w-full max-w-[1440px] flex flex-col lg:flex-row overflow-hidden">
          {/* Left Pane: Order Ticket + Odoo Numpad */}
          <section className="w-full lg:w-[410px] shrink-0 border-b lg:border-b-0 lg:border-r border-[#E2E0D9] bg-[#FFFFFF] dark:border-[#302A24] dark:bg-[#181512] flex flex-col">
            {/* Table / Order Selector */}
            <div className="p-3 border-b border-[#E2E0D9] dark:border-[#302A24] flex items-center gap-2">
              <select
                value={posTargetTable}
                onChange={(e) => {
                  const val = e.target.value;
                  handleLoadTableIntoPos(val === 'barra' ? 'barra' : Number(val));
                }}
                className="flex-1 h-10 rounded-xl border border-[#E2E0D9] bg-[#F7F6F2] px-3 text-xs font-semibold text-[#161916] focus:outline-none focus:border-[#3D6B35] dark:border-[#302A24] dark:bg-[#12100E] dark:text-[#F5EFE4] dark:focus:border-[#74A86B]"
              >
                <option value="barra">Mostrador / Venta Directa</option>
                {state.tables.map((t) => {
                  const hasOrder = state.orders.some(
                    (o) => o.type === 'mesa' && o.tableNumber === t.number && o.paymentStatus === 'pendiente' && o.status !== 'cancelado'
                  );
                  return (
                    <option key={t.number} value={t.number}>
                      {t.name} ({t.zone}){hasOrder ? ' — Cuenta abierta' : ''}
                    </option>
                  );
                })}
              </select>
              {posCart.length > 0 && (
                <button
                  onClick={handleStartFreshSale}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-[#E2E0D9] text-[#5A5E59] hover:text-rose-600 hover:border-rose-500/40 dark:border-[#302A24] dark:text-[#A99F91] dark:hover:text-rose-400 transition"
                  title="Vaciar ticket / Nueva venta"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Active Queued Order Banner (Local QR / Barra / Delivery) */}
            {loadedOrder && (
              <div className="px-3.5 py-2.5 border-b border-[#E2E0D9] bg-[#F7F6F2] dark:border-[#302A24] dark:bg-[#141210] flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-bold flex-wrap">
                    {loadedOrder.type === 'delivery' ? (
                      <Bike className="w-3.5 h-3.5 text-[#C07F38] dark:text-[#D8A468] shrink-0" />
                    ) : loadedOrder.type === 'mesa' ? (
                      <QrCode className="w-3.5 h-3.5 text-[#3D6B35] dark:text-[#74A86B] shrink-0" />
                    ) : (
                      <Store className="w-3.5 h-3.5 text-[#3D6B35] dark:text-[#74A86B] shrink-0" />
                    )}
                    <span className="font-mono tabular-nums">{loadedOrder.code}</span>
                    <span className="truncate">· {loadedOrder.customerName}</span>
                    {loadedTableBillRequested && (
                      <span className="text-[11px] font-bold text-sky-700 dark:text-sky-300">
                        · Cuenta pedida
                      </span>
                    )}
                  </div>
                  {loadedOrder.deliveryInfo && (
                    <p className="text-[11px] text-[#5A5E59] dark:text-[#A99F91] truncate mt-0.5">
                      {loadedOrder.deliveryInfo.address} · {loadedOrder.deliveryInfo.phone}
                    </p>
                  )}
                  <p className="text-[11px] text-[#5A5E59] dark:text-[#A99F91] mt-0.5">
                    Estado: <span className="capitalize font-medium">{loadedOrder.status}</span>
                    {loadedOrder.paymentMethod !== 'pendiente' && (
                      <> · Solicitó: <span className="font-semibold text-[#C07F38] dark:text-[#D8A468]">{formatPaymentMethod(loadedOrder.paymentMethod)}</span></>
                    )}
                  </p>
                </div>
                <button
                  onClick={handleStartFreshSale}
                  className="text-[11px] font-semibold text-[#5A5E59] hover:text-[#161916] dark:text-[#A99F91] dark:hover:text-[#F5EFE4] shrink-0"
                >
                  Nueva
                </button>
              </div>
            )}

            {/* Ticket Lines */}
            <div className="flex-1 min-h-[180px] max-h-[300px] lg:max-h-none overflow-y-auto divide-y divide-[#E2E0D9]/60 dark:divide-[#302A24]/70">
              {posCart.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full p-8 text-center text-[#5A5E59] dark:text-[#A99F91]">
                  <Monitor className="w-8 h-8 mb-2 opacity-50" />
                  <p className="text-xs font-medium">
                    Selecciona un pedido en cola para cobrar o agrega productos desde Carta POS
                  </p>
                </div>
              ) : (
                posCart.map((line) => {
                  const selected = line.cartId === selectedLineId;
                  const unitWithExtras = line.unitPrice + line.extras.reduce((s, e) => s + e.price, 0);
                  return (
                    <button
                      key={line.cartId}
                      onClick={() => {
                        setSelectedLineId(line.cartId);
                        setNumpadBuffer('');
                      }}
                      className={`w-full px-4 py-3 text-left transition flex items-start justify-between gap-3 ${
                        selected
                          ? 'bg-[#3D6B35]/12 dark:bg-[#74A86B]/15'
                          : 'hover:bg-[#F7F6F2] dark:hover:bg-[#1E1A17]'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">
                          <span className="font-mono tabular-nums text-[#3D6B35] dark:text-[#74A86B] mr-2">
                            {line.quantity}x
                          </span>
                          {line.name}
                        </p>
                        <p className="text-[11px] text-[#5A5E59] dark:text-[#A99F91]">
                          S/ {unitWithExtras.toFixed(2)} c/u
                          {line.baseChoice ? ` · ${line.baseChoice}` : ''}
                          {line.extras.length > 0 ? ` · ${line.extras.map((e) => e.label).join(', ')}` : ''}
                        </p>
                      </div>
                      <span className="font-mono tabular-nums text-sm font-bold shrink-0">
                        S/ {(unitWithExtras * line.quantity).toFixed(2)}
                      </span>
                    </button>
                  );
                })
              )}
            </div>

            {/* Totals Summary */}
            <div className="border-t border-[#E2E0D9] bg-[#F7F6F2] px-4 py-3 space-y-1 dark:border-[#302A24] dark:bg-[#141210]">
              <div className="flex justify-between text-xs text-[#5A5E59] dark:text-[#A99F91]">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">S/ {posSubtotal.toFixed(2)}</span>
              </div>
              {posDiscount > 0 && (
                <div className="flex justify-between text-xs text-[#C07F38] dark:text-[#D8A468]">
                  <span>Descuento ({posDiscount}%)</span>
                  <span className="font-mono tabular-nums">- S/ {(posSubtotal - posTotal).toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between items-baseline pt-1">
                <span className="font-display text-sm font-bold">Total a Pagar</span>
                <span className="font-mono tabular-nums text-2xl font-bold text-[#3D6B35] dark:text-[#74A86B]">
                  S/ {posTotal.toFixed(2)}
                </span>
              </div>
            </div>

            {/* Odoo Numpad + Action Buttons */}
            <div className="border-t border-[#E2E0D9] bg-[#F1F0EC] p-3 space-y-2.5 dark:border-[#302A24] dark:bg-[#12100E]">
              <div className="grid grid-cols-4 gap-1.5">
                {['1', '2', '3'].map((d) => (
                  <button
                    key={d}
                    onClick={() => handleNumpadInput(d)}
                    className="h-11 rounded-xl border border-[#E2E0D9] bg-[#FFFFFF] font-mono tabular-nums text-base font-semibold text-[#161916] hover:bg-[#E8E6E0] dark:border-[#302A24] dark:bg-[#1E1A17] dark:text-[#F5EFE4] dark:hover:bg-[#29241F] active:scale-95 transition"
                  >
                    {d}
                  </button>
                ))}
                <button
                  onClick={() => {
                    setNumpadMode('qty');
                    setNumpadBuffer('');
                  }}
                  className={`h-11 rounded-xl border text-xs font-semibold transition ${
                    numpadMode === 'qty'
                      ? 'border-[#3D6B35] bg-[#3D6B35]/15 text-[#3D6B35] dark:border-[#74A86B] dark:bg-[#74A86B]/20 dark:text-[#74A86B]'
                      : 'border-[#E2E0D9] bg-[#FFFFFF] text-[#525651] dark:border-[#302A24] dark:bg-[#1E1A17] dark:text-[#A99F91]'
                  }`}
                >
                  Cant
                </button>

                {['4', '5', '6'].map((d) => (
                  <button
                    key={d}
                    onClick={() => handleNumpadInput(d)}
                    className="h-11 rounded-xl border border-[#E2E0D9] bg-[#FFFFFF] font-mono tabular-nums text-base font-semibold text-[#161916] hover:bg-[#E8E6E0] dark:border-[#302A24] dark:bg-[#1E1A17] dark:text-[#F5EFE4] dark:hover:bg-[#29241F] active:scale-95 transition"
                  >
                    {d}
                  </button>
                ))}
                <button
                  onClick={() => {
                    setNumpadMode('disc');
                    setNumpadBuffer('');
                  }}
                  className={`h-11 rounded-xl border text-xs font-semibold transition ${
                    numpadMode === 'disc'
                      ? 'border-[#3D6B35] bg-[#3D6B35]/15 text-[#3D6B35] dark:border-[#74A86B] dark:bg-[#74A86B]/20 dark:text-[#74A86B]'
                      : 'border-[#E2E0D9] bg-[#FFFFFF] text-[#525651] dark:border-[#302A24] dark:bg-[#1E1A17] dark:text-[#A99F91]'
                  }`}
                >
                  % Desc
                </button>

                {['7', '8', '9'].map((d) => (
                  <button
                    key={d}
                    onClick={() => handleNumpadInput(d)}
                    className="h-11 rounded-xl border border-[#E2E0D9] bg-[#FFFFFF] font-mono tabular-nums text-base font-semibold text-[#161916] hover:bg-[#E8E6E0] dark:border-[#302A24] dark:bg-[#1E1A17] dark:text-[#F5EFE4] dark:hover:bg-[#29241F] active:scale-95 transition"
                  >
                    {d}
                  </button>
                ))}
                <button
                  onClick={() => {
                    setNumpadMode('price');
                    setNumpadBuffer('');
                  }}
                  className={`h-11 rounded-xl border text-xs font-semibold transition ${
                    numpadMode === 'price'
                      ? 'border-[#3D6B35] bg-[#3D6B35]/15 text-[#3D6B35] dark:border-[#74A86B] dark:bg-[#74A86B]/20 dark:text-[#74A86B]'
                      : 'border-[#E2E0D9] bg-[#FFFFFF] text-[#525651] dark:border-[#302A24] dark:bg-[#1E1A17] dark:text-[#A99F91]'
                  }`}
                >
                  Precio
                </button>

                <button
                  onClick={() => handleNumpadInput('clear')}
                  className="h-11 rounded-xl border border-[#E2E0D9] bg-[#FFFFFF] text-xs font-semibold text-[#5A5E59] hover:bg-[#E8E6E0] hover:text-[#161916] dark:border-[#302A24] dark:bg-[#1E1A17] dark:text-[#A99F91] dark:hover:bg-[#29241F] dark:hover:text-[#F5EFE4] transition"
                >
                  C
                </button>
                <button
                  onClick={() => handleNumpadInput('0')}
                  className="h-11 rounded-xl border border-[#E2E0D9] bg-[#FFFFFF] font-mono tabular-nums text-base font-semibold text-[#161916] hover:bg-[#E8E6E0] dark:border-[#302A24] dark:bg-[#1E1A17] dark:text-[#F5EFE4] dark:hover:bg-[#29241F] transition"
                >
                  0
                </button>
                <button
                  onClick={() => handleNumpadInput('.')}
                  className="h-11 rounded-xl border border-[#E2E0D9] bg-[#FFFFFF] font-mono tabular-nums text-base font-semibold text-[#161916] hover:bg-[#E8E6E0] dark:border-[#302A24] dark:bg-[#1E1A17] dark:text-[#F5EFE4] dark:hover:bg-[#29241F] transition"
                >
                  .
                </button>
                <button
                  onClick={() => handleNumpadInput('backspace')}
                  className="h-11 flex items-center justify-center rounded-xl border border-[#E2E0D9] bg-[#FFFFFF] text-[#525651] hover:bg-[#E8E6E0] hover:text-[#161916] dark:border-[#302A24] dark:bg-[#1E1A17] dark:text-[#A99F91] dark:hover:bg-[#29241F] dark:hover:text-[#F5EFE4] transition"
                  aria-label="Borrar"
                >
                  <Delete className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  disabled={posCart.length === 0}
                  onClick={handleSendPosToKitchen}
                  className="min-h-[48px] rounded-xl border border-[#E2E0D9] bg-[#FFFFFF] text-xs font-bold text-[#161916] hover:bg-[#E8E6E0] dark:border-[#302A24] dark:bg-[#1B1815] dark:text-[#F5EFE4] dark:hover:bg-[#29241F] disabled:opacity-40 transition"
                >
                  {loadedOrderId ? 'Guardar Cambios' : 'Enviar a Cocina'}
                </button>
                <button
                  disabled={posCart.length === 0}
                  onClick={openPaymentScreen}
                  className="min-h-[48px] rounded-xl bg-[#3D6B35] text-sm font-bold text-white hover:bg-[#2F5528] dark:bg-[#74A86B] dark:text-[#12100E] dark:hover:bg-[#84B87B] disabled:opacity-40 transition"
                >
                  Cobrar
                </button>
              </div>
            </div>
          </section>

          {/* Right Pane: Single Unified POS Workspace (Pedidos por Cobrar | Carta POS) */}
          <section className="flex-1 flex flex-col p-4 overflow-y-auto space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex rounded-xl border border-[#E2E0D9] bg-[#F7F6F2] p-1 dark:border-[#302A24] dark:bg-[#141210]">
                <button
                  onClick={() => setPosRightMode('cola')}
                  className={`min-h-[38px] inline-flex items-center gap-2 rounded-lg px-4 text-xs font-bold transition whitespace-nowrap ${
                    posRightMode === 'cola'
                      ? 'bg-[#3D6B35] text-white dark:bg-[#74A86B] dark:text-[#12100E]'
                      : 'text-[#525651] hover:text-[#161916] dark:text-[#A99F91] dark:hover:text-[#F5EFE4]'
                  }`}
                >
                  <Receipt className="w-3.5 h-3.5" />
                  Pedidos por Cobrar ({pendingQueueOrders.length})
                </button>
                <button
                  onClick={() => setPosRightMode('carta')}
                  className={`min-h-[38px] inline-flex items-center gap-2 rounded-lg px-4 text-xs font-bold transition whitespace-nowrap ${
                    posRightMode === 'carta'
                      ? 'bg-[#3D6B35] text-white dark:bg-[#74A86B] dark:text-[#12100E]'
                      : 'text-[#525651] hover:text-[#161916] dark:text-[#A99F91] dark:hover:text-[#F5EFE4]'
                  }`}
                >
                  <UtensilsCrossed className="w-3.5 h-3.5" />
                  Carta POS
                </button>
              </div>

              {posRightMode === 'cola' ? (
                <div className="flex items-center gap-1.5 flex-wrap">
                  {[
                    { id: 'todos' as const, label: `Todos (${pendingQueueOrders.length})` },
                    { id: 'local' as const, label: `Local (${localQueueCount})` },
                    { id: 'delivery' as const, label: `Delivery (${deliveryQueueCount})` },
                  ].map((f) => (
                    <button
                      key={f.id}
                      onClick={() => setPosQueueFilter(f.id)}
                      className={`min-h-[36px] rounded-xl px-3 text-xs font-semibold transition whitespace-nowrap ${
                        posQueueFilter === f.id
                          ? 'bg-[#161916] text-[#F1F0EC] dark:bg-[#F5EFE4] dark:text-[#12100E]'
                          : 'border border-[#E2E0D9] bg-[#FFFFFF] text-[#525651] hover:bg-[#E8E6E0] dark:border-[#302A24] dark:bg-[#1B1815] dark:text-[#A99F91] dark:hover:bg-[#29241F]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                  <button
                    onClick={handleStartFreshSale}
                    className="min-h-[36px] inline-flex items-center gap-1 rounded-xl border border-[#3D6B35]/40 bg-[#3D6B35]/10 px-3 text-xs font-bold text-[#3D6B35] hover:bg-[#3D6B35] hover:text-white dark:border-[#74A86B]/40 dark:bg-[#74A86B]/15 dark:text-[#74A86B] transition whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Venta Directa
                  </button>
                </div>
              ) : (
                <div className="relative flex-1 min-w-[220px] max-w-md">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#5A5E59] dark:text-[#A99F91]" />
                  <input
                    type="text"
                    value={posSearch}
                    onChange={(e) => setPosSearch(e.target.value)}
                    placeholder="Buscar producto en POS..."
                    className="w-full h-10 rounded-xl border border-[#E2E0D9] bg-[#FFFFFF] pl-10 pr-4 text-sm text-[#161916] placeholder:text-[#8E8273] focus:outline-none focus:border-[#3D6B35] dark:border-[#302A24] dark:bg-[#1B1815] dark:text-[#F5EFE4] dark:placeholder:text-[#786F63] dark:focus:border-[#74A86B]"
                  />
                </div>
              )}
            </div>

            {posRightMode === 'cola' ? (
              filteredQueueOrders.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center rounded-2xl border border-[#E2E0D9] bg-[#FFFFFF] dark:border-[#302A24] dark:bg-[#1B1815] p-12 text-center">
                  <CheckCircle2 className="w-10 h-10 text-[#3D6B35] dark:text-[#74A86B] mb-3" />
                  <p className="font-display text-base font-bold">No hay pedidos pendientes por cobrar</p>
                  <p className="text-xs text-[#5A5E59] dark:text-[#A99F91] mt-1 max-w-sm">
                    Cuando un cliente pida en mesa QR o por Delivery, o el mozo solicite cuenta, aparecerá aquí listo para cobrar.
                  </p>
                  <button
                    onClick={handleStartFreshSale}
                    className="mt-4 min-h-[42px] inline-flex items-center gap-2 rounded-xl bg-[#3D6B35] px-4 text-xs font-bold text-white hover:bg-[#2F5528] dark:bg-[#74A86B] dark:text-[#12100E] transition"
                  >
                    <Plus className="w-4 h-4" />
                    Crear Venta en Mostrador
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                  {filteredQueueOrders.map((ord) => {
                    const isActive = loadedOrderId === ord.id;
                    const isDelivery = ord.type === 'delivery';
                    const isMesa = ord.type === 'mesa';
                    const isBillRequested = isMesa && ord.tableNumber ? billRequestedTables.has(ord.tableNumber) : false;

                    return (
                      <button
                        key={ord.id}
                        onClick={() => handleLoadOrderIntoPos(ord)}
                        className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition ${
                          isActive
                            ? 'border-[#3D6B35] bg-[#3D6B35]/10 ring-2 ring-[#3D6B35]/25 dark:border-[#74A86B] dark:bg-[#74A86B]/12 dark:ring-[#74A86B]/25'
                            : isBillRequested
                            ? 'border-sky-600/60 bg-sky-500/8 hover:border-sky-600 dark:border-sky-400/50 dark:bg-sky-500/10'
                            : 'border-[#E2E0D9] bg-[#FFFFFF] hover:border-[#BFA98A] dark:border-[#302A24] dark:bg-[#1B1815] dark:hover:border-[#4A4138]'
                        }`}
                      >
                        <div className="space-y-2.5 w-full">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="font-mono tabular-nums text-xs font-bold">{ord.code}</span>
                              {isBillRequested && (
                                <span className="text-[11px] font-bold text-sky-700 dark:text-sky-300">
                                  · Cuenta pedida
                                </span>
                              )}
                            </div>
                            <span
                              className={`text-[11px] font-semibold capitalize ${
                                ord.status === 'entregado' || ord.status === 'listo'
                                  ? 'text-[#3D6B35] dark:text-[#74A86B]'
                                  : 'text-[#C07F38] dark:text-[#D8A468]'
                              }`}
                            >
                              {ord.status}
                            </span>
                          </div>

                          <div>
                            <p className="inline-flex items-center gap-1.5 text-sm font-bold">
                              {isDelivery ? (
                                <Bike className="w-4 h-4 text-[#C07F38] dark:text-[#D8A468] shrink-0" />
                              ) : isMesa ? (
                                <QrCode className="w-4 h-4 text-[#3D6B35] dark:text-[#74A86B] shrink-0" />
                              ) : (
                                <Store className="w-4 h-4 text-[#3D6B35] dark:text-[#74A86B] shrink-0" />
                              )}
                              <span>{isDelivery ? `Delivery · ${ord.customerName}` : ord.customerName}</span>
                            </p>
                            {ord.deliveryInfo ? (
                              <p className="text-[11px] text-[#5A5E59] dark:text-[#A99F91] truncate mt-0.5">
                                {ord.deliveryInfo.address} · {ord.deliveryInfo.phone}
                              </p>
                            ) : ord.customerPhone ? (
                              <p className="text-[11px] text-[#5A5E59] dark:text-[#A99F91] truncate mt-0.5">
                                Tel. {ord.customerPhone}
                              </p>
                            ) : null}
                          </div>

                          <p className="text-xs text-[#525651] dark:text-[#C4B9AA] line-clamp-2">
                            {ord.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')}
                          </p>
                        </div>

                        <div className="mt-3 pt-2.5 border-t border-[#E2E0D9]/70 dark:border-[#302A24]/70 flex items-center justify-between gap-2 w-full">
                          <div>
                            <span className="font-mono tabular-nums text-base font-bold text-[#3D6B35] dark:text-[#74A86B]">
                              S/ {ord.total.toFixed(2)}
                            </span>
                            {ord.paymentMethod !== 'pendiente' && (
                              <p className="text-[11px] text-[#5A5E59] dark:text-[#A99F91]">
                                Pide {formatPaymentMethod(ord.paymentMethod)}
                              </p>
                            )}
                          </div>
                          <span className="text-xs font-semibold text-[#525651] dark:text-[#A99F91]">
                            {isActive ? 'En ticket · Listo para cobrar' : 'Cargar en ticket →'}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )
            ) : (
              <>
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-2">
                  {POS_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setPosCategory(cat)}
                      className={`min-h-[38px] shrink-0 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition whitespace-nowrap ${
                        posCategory === cat
                          ? 'bg-[#161916] text-[#F1F0EC] dark:bg-[#F5EFE4] dark:text-[#12100E]'
                          : 'border border-[#E2E0D9] bg-[#FFFFFF] text-[#525651] hover:bg-[#E8E6E0] dark:border-[#302A24] dark:bg-[#1B1815] dark:text-[#A99F91] dark:hover:bg-[#29241F]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
                  {posFilteredMenu.map((item) => (
                    <button
                      key={item.id}
                      onClick={() => addPosProduct(item)}
                      className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-[#E2E0D9] bg-[#FFFFFF] text-left hover:border-[#3D6B35] dark:border-[#302A24] dark:bg-[#1B1815] dark:hover:border-[#74A86B] active:scale-[0.98] transition"
                    >
                      <div className="relative h-24 w-full bg-[#E8E6E0] dark:bg-[#231F1B] overflow-hidden">
                        <FoodImage
                          src={item.image}
                          alt={item.name}
                          category={item.category}
                          className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        <span className="absolute bottom-1.5 right-1.5 rounded-lg bg-[#161916]/85 px-2 py-0.5 font-mono tabular-nums text-xs font-bold text-[#F1F0EC] backdrop-blur-sm dark:bg-[#12100E]/90 dark:text-[#74A86B]">
                          S/ {item.price}
                        </span>
                      </div>
                      <div className="p-2.5">
                        <p className="text-xs font-semibold line-clamp-2 leading-snug">{item.name}</p>
                        <p className="mt-1 text-[11px] text-[#5A5E59] dark:text-[#A99F91] truncate">{item.category}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </>
            )}
          </section>
        </div>
      )}

      {/* === TAB 3: MESAS & QR GENERATOR === */}
      {activeTab === 'mesas' && (
        <main className="mx-auto w-full max-w-7xl px-4 sm:px-6 py-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold">Códigos QR · Catálogo General y Mesas</h2>
              <p className="text-xs text-[#5A5E59] dark:text-[#A99F91]">
                Usa el QR general para mostrador/redes o los QR individuales (/?mesa=N) para cada mesa
              </p>
            </div>
          </div>

          {/* General Catalog QR Card */}
          <div className="rounded-2xl border border-[#3D6B35]/35 bg-[#FFFFFF] dark:border-[#74A86B]/35 dark:bg-[#1B1815] p-5 flex flex-col sm:flex-row items-center justify-between gap-5">
            <div className="flex flex-col sm:flex-row items-center gap-5 text-center sm:text-left">
              <div className="rounded-xl border border-[#E2E0D9]/60 bg-white p-3 shrink-0">
                <QRCodeSVG value={generalCatalogUrl} size={116} level="H" />
              </div>
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#3D6B35] dark:text-[#74A86B]">
                  QR Principal · Carta Digital
                </span>
                <h3 className="font-display text-lg font-bold">Catálogo General Sana</h3>
                <p className="text-xs text-[#5A5E59] dark:text-[#A99F91] max-w-md">
                  Ideal para el cartel de caja, mostrador o redes sociales. Abre toda la carta para pedir en Barra, elegir mesa o cambiar a Delivery.
                </p>
                <p className="font-mono text-[11px] text-[#5A5E59] dark:text-[#A99F91] break-all">
                  {generalCatalogUrl}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap sm:flex-col gap-2 w-full sm:w-44 shrink-0">
              <button
                onClick={() => setQrModalTarget({ type: 'general' })}
                className="flex-1 min-h-[40px] rounded-xl bg-[#3D6B35] px-4 text-xs font-bold text-white hover:bg-[#2F5528] dark:bg-[#74A86B] dark:text-[#12100E] transition"
              >
                Ampliar / Print
              </button>
              <button
                onClick={() => onOpenTableClient()}
                className="flex-1 min-h-[40px] flex items-center justify-center gap-1.5 rounded-xl border border-[#E2E0D9] bg-[#F7F6F2] px-4 text-xs font-semibold text-[#161916] hover:bg-[#E8E6E0] dark:border-[#302A24] dark:bg-[#141210] dark:text-[#F5EFE4] dark:hover:bg-[#29241F] transition"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Probar
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            {state.tables.map((table) => {
              const tableUrl = `${window.location.origin}/?mesa=${table.number}`;
              return (
                <div
                  key={table.number}
                  className="flex flex-col justify-between rounded-2xl border border-[#E2E0D9] bg-[#FFFFFF] dark:border-[#302A24] dark:bg-[#1B1815] p-4 space-y-3.5"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-display text-base font-bold">{table.name}</h3>
                      <p className="text-[11px] text-[#5A5E59] dark:text-[#A99F91]">
                        {table.zone} · {table.seats} asientos
                      </p>
                    </div>
                    <span
                      className={`text-[11px] font-semibold ${
                        table.status === 'libre'
                          ? 'text-[#3D6B35] dark:text-[#74A86B]'
                          : 'text-[#C07F38] dark:text-[#D8A468]'
                      }`}
                    >
                      {table.status === 'libre' ? 'Libre' : 'Activa'}
                    </span>
                  </div>

                  <div className="flex justify-center rounded-xl border border-[#E2E0D9]/60 bg-white p-3">
                    <QRCodeSVG value={tableUrl} size={120} level="M" />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => setQrModalTarget({ type: 'table', table })}
                      className="min-h-[38px] rounded-xl border border-[#E2E0D9] bg-[#F7F6F2] text-xs font-semibold text-[#161916] hover:bg-[#E8E6E0] dark:border-[#302A24] dark:bg-[#141210] dark:text-[#F5EFE4] dark:hover:bg-[#29241F] transition"
                    >
                      Ampliar / Print
                    </button>
                    <button
                      onClick={() => onOpenTableClient(table.number)}
                      className="min-h-[38px] flex items-center justify-center gap-1 rounded-xl bg-[#3D6B35]/12 text-xs font-semibold text-[#3D6B35] hover:bg-[#3D6B35] hover:text-white dark:bg-[#74A86B]/15 dark:text-[#74A86B] dark:hover:bg-[#74A86B] dark:hover:text-[#12100E] transition"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Probar
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </main>
      )}

      {/* === TAB 4: CATÁLOGO EDITOR === */}
      {activeTab === 'catalogo' && (
        <main className="mx-auto w-full max-w-7xl px-4 sm:px-6 py-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold">Gestión de Carta ({state.menu.length} ítems)</h2>
              <p className="text-xs text-[#5A5E59] dark:text-[#A99F91]">Edita precios en vivo o pausa productos agotados</p>
            </div>
            <button
              onClick={() => setShowNewProductModal(true)}
              className="min-h-[42px] inline-flex items-center gap-2 rounded-xl bg-[#3D6B35] px-4 text-xs font-bold text-white hover:bg-[#2F5528] dark:bg-[#74A86B] dark:text-[#12100E] dark:hover:bg-[#84B87B] transition"
            >
              <Plus className="w-4 h-4" />
              Nuevo Producto
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {state.menu.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-[#E2E0D9] bg-[#FFFFFF] dark:border-[#302A24] dark:bg-[#1B1815] p-3.5"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-medium text-[#3D6B35] dark:text-[#74A86B] truncate">{item.category}</p>
                  <p className="font-display text-sm font-semibold truncate">{item.name}</p>
                  <div className="mt-2 flex items-center gap-2">
                    <span className="text-xs text-[#5A5E59] dark:text-[#A99F91]">S/</span>
                    <input
                      type="number"
                      min="1"
                      step="0.5"
                      value={item.price}
                      onChange={(e) => updateMenuItem(item.id, { price: Number(e.target.value) || 0 })}
                      className="w-20 h-8 rounded-lg border border-[#E2E0D9] bg-[#F7F6F2] px-2 font-mono tabular-nums text-xs text-[#161916] focus:outline-none focus:border-[#3D6B35] dark:border-[#302A24] dark:bg-[#141210] dark:text-[#F5EFE4] dark:focus:border-[#74A86B]"
                    />
                  </div>
                </div>

                <button
                  onClick={() => toggleMenuAvailability(item.id)}
                  className={`min-h-[38px] rounded-xl px-3 text-xs font-semibold transition shrink-0 ${
                    item.available
                      ? 'bg-[#3D6B35]/12 text-[#3D6B35] hover:bg-[#3D6B35]/20 dark:bg-[#74A86B]/15 dark:text-[#74A86B] dark:hover:bg-[#74A86B]/25'
                      : 'bg-rose-500/12 text-rose-700 hover:bg-rose-500/20 dark:bg-rose-500/15 dark:text-rose-300 dark:hover:bg-rose-500/25'
                  }`}
                >
                  {item.available ? 'Activo' : 'Agotado'}
                </button>
              </div>
            ))}
          </div>
        </main>
      )}

      {/* === TAB 5: EQUIPO & ROLES === */}
      {activeTab === 'equipo' && (
        <main className="mx-auto w-full max-w-5xl px-4 sm:px-6 py-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold">Control de Acceso por Roles</h2>
              <p className="text-xs text-[#5A5E59] dark:text-[#A99F91]">
                Administra meseros, personal de cocina y administradores con PIN
              </p>
            </div>
            <button
              onClick={resetDemoData}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[#E2E0D9] bg-[#FFFFFF] px-3 text-xs font-semibold text-[#525651] hover:bg-[#E8E6E0] dark:border-[#302A24] dark:bg-[#1B1815] dark:text-[#A99F91] dark:hover:bg-[#29241F] transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Restaurar Demo
            </button>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!newStaffName.trim() || newStaffPin.length !== 4) return;
              await addStaffMember({
                name: newStaffName.trim(),
                role: newStaffRole,
                pin: newStaffPin,
                avatarColor: newStaffRole === 'admin' ? '#C07F38' : newStaffRole === 'cocina' ? '#B98344' : '#3D6B35',
              });
              setNewStaffName('');
              setNewStaffPin('');
            }}
            className="grid grid-cols-1 sm:grid-cols-4 gap-3 rounded-2xl border border-[#E2E0D9] bg-[#FFFFFF] dark:border-[#302A24] dark:bg-[#1B1815] p-4"
          >
            <input
              type="text"
              required
              value={newStaffName}
              onChange={(e) => setNewStaffName(e.target.value)}
              placeholder="Nombre del colaborador"
              className="h-11 rounded-xl border border-[#E2E0D9] bg-[#F7F6F2] px-3.5 text-sm text-[#161916] placeholder:text-[#8E8273] focus:outline-none focus:border-[#3D6B35] dark:border-[#302A24] dark:bg-[#141210] dark:text-[#F5EFE4] dark:placeholder:text-[#786F63] dark:focus:border-[#74A86B]"
            />
            <select
              value={newStaffRole}
              onChange={(e) => setNewStaffRole(e.target.value as Exclude<UserRole, 'cliente'>)}
              className="h-11 rounded-xl border border-[#E2E0D9] bg-[#F7F6F2] px-3 text-sm text-[#161916] focus:outline-none focus:border-[#3D6B35] dark:border-[#302A24] dark:bg-[#141210] dark:text-[#F5EFE4] dark:focus:border-[#74A86B]"
            >
              <option value="mesero">Mesero (Salón)</option>
              <option value="cocina">Cocina (KDS)</option>
              <option value="admin">Administrador / POS</option>
            </select>
            <input
              type="text"
              required
              maxLength={4}
              pattern="\d{4}"
              value={newStaffPin}
              onChange={(e) => setNewStaffPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder="PIN (4 dígitos)"
              className="h-11 rounded-xl border border-[#E2E0D9] bg-[#F7F6F2] px-3.5 font-mono tabular-nums text-sm text-[#161916] placeholder:text-[#8E8273] focus:outline-none focus:border-[#3D6B35] dark:border-[#302A24] dark:bg-[#141210] dark:text-[#F5EFE4] dark:placeholder:text-[#786F63] dark:focus:border-[#74A86B]"
            />
            <button
              type="submit"
              className="h-11 rounded-xl bg-[#3D6B35] text-sm font-bold text-white hover:bg-[#2F5528] dark:bg-[#74A86B] dark:text-[#12100E] dark:hover:bg-[#84B87B] transition"
            >
              Agregar Usuario
            </button>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {state.staff.map((member) => (
              <div
                key={member.id}
                className="flex items-center justify-between rounded-2xl border border-[#E2E0D9] bg-[#FFFFFF] dark:border-[#302A24] dark:bg-[#1B1815] p-4"
              >
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-10 w-10 items-center justify-center rounded-xl font-display text-sm font-bold text-white"
                    style={{ backgroundColor: member.avatarColor }}
                  >
                    {member.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <p className="font-display text-sm font-bold">{member.name}</p>
                    <p className="text-xs text-[#5A5E59] dark:text-[#A99F91]">
                      Rol: <span className="capitalize text-[#161916] dark:text-[#F5EFE4]">{member.role}</span> · PIN:{' '}
                      <span className="font-mono tabular-nums text-[#3D6B35] dark:text-[#74A86B] font-semibold">
                        {member.pin}
                      </span>
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => toggleStaffActive(member.id)}
                  className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold transition ${
                    member.active
                      ? 'bg-[#3D6B35]/12 text-[#3D6B35] dark:bg-[#74A86B]/15 dark:text-[#74A86B]'
                      : 'bg-[#E8E6E0] text-[#5A5E59] dark:bg-[#231F1B] dark:text-[#A99F91]'
                  }`}
                >
                  {member.active ? 'Habilitado' : 'Inactivo'}
                </button>
              </div>
            ))}
          </div>
        </main>
      )}

      {/* === TAB 6: REPORTES === */}
      {activeTab === 'reportes' && (
        <main className="mx-auto w-full max-w-7xl px-4 sm:px-6 py-6 space-y-6">
          <div>
            <h2 className="font-display text-xl font-bold">Resumen de Ventas &amp; Operación</h2>
            <p className="text-xs text-[#5A5E59] dark:text-[#A99F91]">
              Métricas en tiempo real basadas en pedidos cobrados
            </p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-[#E2E0D9] bg-[#FFFFFF] dark:border-[#302A24] dark:bg-[#1B1815] p-5">
              <p className="text-xs text-[#5A5E59] dark:text-[#A99F91]">Ventas Cobradas</p>
              <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#3D6B35] dark:text-[#74A86B]">
                S/ {metrics.totalSales.toFixed(2)}
              </p>
            </div>
            <div className="rounded-2xl border border-[#E2E0D9] bg-[#FFFFFF] dark:border-[#302A24] dark:bg-[#1B1815] p-5">
              <p className="text-xs text-[#5A5E59] dark:text-[#A99F91]">Tickets Pagados</p>
              <p className="mt-2 font-mono tabular-nums text-2xl font-bold">{metrics.paidCount}</p>
            </div>
            <div className="rounded-2xl border border-[#E2E0D9] bg-[#FFFFFF] dark:border-[#302A24] dark:bg-[#1B1815] p-5">
              <p className="text-xs text-[#5A5E59] dark:text-[#A99F91]">Ticket Promedio</p>
              <p className="mt-2 font-mono tabular-nums text-2xl font-bold">S/ {metrics.avgTicket.toFixed(2)}</p>
            </div>
            <div className="rounded-2xl border border-[#E2E0D9] bg-[#FFFFFF] dark:border-[#302A24] dark:bg-[#1B1815] p-5">
              <p className="text-xs text-[#5A5E59] dark:text-[#A99F91]">Pedidos en Curso</p>
              <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#C07F38] dark:text-[#D8A468]">
                {metrics.activeOrdersCount}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-2xl border border-[#E2E0D9] bg-[#FFFFFF] dark:border-[#302A24] dark:bg-[#1B1815] p-5 space-y-4">
              <h3 className="font-display text-base font-semibold">Ingresos por Método de Pago</h3>
              <div className="space-y-3">
                {[
                  { label: 'Yape / Plin', value: metrics.byPayment.yape_plin, color: 'bg-[#3D6B35] dark:bg-[#74A86B]' },
                  { label: 'Efectivo', value: metrics.byPayment.efectivo, color: 'bg-[#C07F38] dark:bg-[#D8A468]' },
                  { label: 'Tarjeta', value: metrics.byPayment.tarjeta, color: 'bg-sky-600 dark:bg-sky-400' },
                ].map((row) => {
                  const pct = metrics.totalSales > 0 ? Math.round((row.value / metrics.totalSales) * 100) : 0;
                  return (
                    <div key={row.label} className="space-y-1.5">
                      <div className="flex justify-between text-xs">
                        <span className="text-[#525651] dark:text-[#A99F91]">{row.label}</span>
                        <span className="font-mono tabular-nums font-bold">
                          S/ {row.value.toFixed(2)} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-[#E8E6E0] dark:bg-[#231F1B] overflow-hidden">
                        <div className={`h-full rounded-full ${row.color}`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl border border-[#E2E0D9] bg-[#FFFFFF] dark:border-[#302A24] dark:bg-[#1B1815] p-5 space-y-4">
              <h3 className="font-display text-base font-semibold">Productos Más Solicitados</h3>
              <div className="divide-y divide-[#E2E0D9]/60 dark:divide-[#302A24]/70">
                {metrics.topItems.map((item) => (
                  <div key={item.name} className="py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-semibold">{item.name}</p>
                      <p className="text-[#5A5E59] dark:text-[#A99F91]">{item.qty} unidades</p>
                    </div>
                    <span className="font-mono tabular-nums font-bold text-[#3D6B35] dark:text-[#74A86B]">
                      S/ {item.rev.toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E2E0D9] bg-[#FFFFFF] dark:border-[#302A24] dark:bg-[#1B1815] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E2E0D9] dark:border-[#302A24]">
              <h3 className="font-display text-base font-semibold">Historial de Tickets Cobrados</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E0D9] bg-[#F7F6F2] text-[11px] font-semibold text-[#5A5E59] dark:border-[#302A24] dark:bg-[#141210] dark:text-[#A99F91]">
                    <th className="py-3 px-4">Código</th>
                    <th className="py-3 px-4">Canal / Cliente</th>
                    <th className="py-3 px-4">Detalle</th>
                    <th className="py-3 px-4">Método</th>
                    <th className="py-3 px-4 text-right">Total</th>
                    <th className="py-3 px-4 text-right">Comprobante</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E0D9]/60 dark:divide-[#302A24]/70 text-xs">
                  {paidOrdersHistory.map((ord) => (
                    <tr key={ord.id} className="hover:bg-[#F7F6F2] dark:hover:bg-[#231F1B]/60">
                      <td className="py-2.5 px-4 font-mono tabular-nums font-bold">{ord.code}</td>
                      <td className="py-2.5 px-4 font-semibold">
                        {ord.type === 'delivery' ? `Delivery · ${ord.customerName}` : ord.customerName}
                      </td>
                      <td className="py-2.5 px-4 text-[#525651] dark:text-[#C4B9AA] max-w-xs truncate">
                        {ord.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')}
                      </td>
                      <td className="py-2.5 px-4">{formatPaymentMethod(ord.paymentMethod)}</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums font-bold text-[#3D6B35] dark:text-[#74A86B]">
                        S/ {ord.total.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <button
                          onClick={() => setReceiptOrder(ord)}
                          className="min-h-[32px] rounded-lg border border-[#E2E0D9] bg-[#F7F6F2] px-2.5 text-xs font-medium hover:bg-[#E8E6E0] dark:border-[#302A24] dark:bg-[#141210] dark:hover:bg-[#29241F] transition"
                        >
                          Ticket
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </main>
      )}

      {/* === ODOO PAYMENT MODAL === */}
      <AnimatePresence>
        {showPaymentModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          >
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              className="w-full max-w-md rounded-3xl border border-[#E2E0D9] bg-[#FFFFFF] dark:border-[#302A24] dark:bg-[#1B1815] p-6 shadow-2xl space-y-5"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display text-xl font-bold">Cobrar en POS</h3>
                  <p className="text-xs text-[#5A5E59] dark:text-[#A99F91]">
                    {loadedOrder
                      ? `${loadedOrder.code} · ${loadedOrder.type === 'delivery' ? 'Delivery' : 'Local'} · ${loadedOrder.customerName}`
                      : posTargetTable === 'barra'
                      ? 'Venta directa en caja'
                      : `Mesa ${String(posTargetTable).padStart(2, '0')}`}
                  </p>
                </div>
                <button
                  onClick={() => setShowPaymentModal(false)}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#5A5E59] hover:bg-[#E8E6E0] dark:text-[#A99F91] dark:hover:bg-[#29241F] transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="rounded-2xl border border-[#E2E0D9] bg-[#F7F6F2] dark:border-[#302A24] dark:bg-[#141210] p-4 text-center">
                <p className="text-xs text-[#5A5E59] dark:text-[#A99F91]">Total a cobrar</p>
                <p className="mt-1 font-mono tabular-nums text-3xl font-bold text-[#3D6B35] dark:text-[#74A86B]">
                  S/ {posTotal.toFixed(2)}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                {[
                  { id: 'efectivo' as const, label: 'Efectivo', icon: Banknote },
                  { id: 'yape_plin' as const, label: 'Yape / Plin', icon: Smartphone },
                  { id: 'tarjeta' as const, label: 'Tarjeta', icon: CreditCard },
                ].map((m) => {
                  const Icon = m.icon;
                  return (
                    <button
                      key={m.id}
                      onClick={() => setPaymentMethod(m.id)}
                      className={`min-h-[64px] flex flex-col items-center justify-center gap-1.5 rounded-2xl border text-xs font-semibold transition ${
                        paymentMethod === m.id
                          ? 'border-[#3D6B35] bg-[#3D6B35]/12 text-[#3D6B35] dark:border-[#74A86B] dark:bg-[#74A86B]/15 dark:text-[#74A86B]'
                          : 'border-[#E2E0D9] bg-[#F7F6F2] text-[#525651] hover:bg-[#E8E6E0] dark:border-[#302A24] dark:bg-[#141210] dark:text-[#A99F91] dark:hover:bg-[#231F1B]'
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                      {m.label}
                    </button>
                  );
                })}
              </div>

              {paymentMethod === 'efectivo' && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-[#525651] dark:text-[#A99F91] mb-1.5">
                      Monto recibido (S/)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      value={cashTendered}
                      onChange={(e) => setCashTendered(e.target.value)}
                      className="w-full h-12 rounded-xl border border-[#E2E0D9] bg-[#F7F6F2] px-4 font-mono tabular-nums text-lg font-bold text-[#161916] focus:outline-none focus:border-[#3D6B35] dark:border-[#302A24] dark:bg-[#141210] dark:text-[#F5EFE4] dark:focus:border-[#74A86B]"
                    />
                  </div>
                  <div className="flex gap-2">
                    {[posTotal, 20, 50, 100].map((amt, i) => (
                      <button
                        key={i}
                        onClick={() => setCashTendered(amt.toFixed(2))}
                        className="flex-1 min-h-[38px] rounded-xl border border-[#E2E0D9] bg-[#F7F6F2] font-mono tabular-nums text-xs font-semibold text-[#161916] hover:bg-[#E8E6E0] dark:border-[#302A24] dark:bg-[#141210] dark:text-[#F5EFE4] dark:hover:bg-[#231F1B] transition"
                      >
                        {i === 0 ? 'Exacto' : `S/ ${amt}`}
                      </button>
                    ))}
                  </div>
                  <div className="flex justify-between rounded-xl border border-[#E2E0D9] bg-[#F7F6F2] dark:border-[#302A24] dark:bg-[#141210] px-4 py-3 text-sm">
                    <span className="text-[#525651] dark:text-[#A99F91]">Vuelto</span>
                    <span className="font-mono tabular-nums font-bold text-[#C07F38] dark:text-[#D8A468]">
                      S/ {changeDue.toFixed(2)}
                    </span>
                  </div>
                </div>
              )}

              <button
                disabled={paymentMethod === 'efectivo' && tenderedNum < posTotal}
                onClick={handleValidatePayment}
                className="w-full min-h-[48px] flex items-center justify-center gap-2 rounded-xl bg-[#3D6B35] text-sm font-bold text-white hover:bg-[#2F5528] dark:bg-[#74A86B] dark:text-[#12100E] dark:hover:bg-[#84B87B] disabled:opacity-40 transition"
              >
                <CheckCircle2 className="w-5 h-5" />
                Validar Venta e Imprimir Ticket
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* === THERMAL RECEIPT MODAL === */}
      <AnimatePresence>
        {receiptOrder && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
            onClick={() => setReceiptOrder(null)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-2xl bg-white text-neutral-900 p-6 shadow-2xl space-y-4"
            >
              <div className="text-center border-b border-dashed border-neutral-300 pb-4 flex flex-col items-center">
                <SanaLogo size="md" tone="dark" />
                <p className="mt-1 text-xs text-neutral-500">Café &amp; Brunch · Saludable · Natural · Delicioso</p>
                <p className="mt-2 font-mono tabular-nums text-xs font-bold">TICKET {receiptOrder.code}</p>
                <p className="text-[11px] text-neutral-500">
                  {new Date(receiptOrder.createdAt).toLocaleString('es-PE')}
                </p>
              </div>

              <div className="space-y-2 text-xs border-b border-dashed border-neutral-300 pb-4">
                {receiptOrder.items.map((item) => {
                  const unit = item.unitPrice + item.extras.reduce((s, e) => s + e.price, 0);
                  return (
                    <div key={item.cartId} className="flex justify-between gap-2">
                      <span>
                        {item.quantity}x {item.name}
                        {item.baseChoice ? ` (${item.baseChoice})` : ''}
                      </span>
                      <span className="font-mono tabular-nums font-semibold">S/ {(unit * item.quantity).toFixed(2)}</span>
                    </div>
                  );
                })}
              </div>

              <div className="space-y-1 text-xs">
                <div className="flex justify-between font-bold text-base">
                  <span>TOTAL</span>
                  <span className="font-mono tabular-nums">S/ {receiptOrder.total.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-neutral-600">
                  <span>Método</span>
                  <span className="font-medium">{formatPaymentMethod(receiptOrder.paymentMethod)}</span>
                </div>
                {receiptOrder.changeAmount !== undefined && receiptOrder.changeAmount > 0 && (
                  <div className="flex justify-between text-neutral-600">
                    <span>Vuelto</span>
                    <span className="font-mono tabular-nums">S/ {receiptOrder.changeAmount.toFixed(2)}</span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2">
                <button
                  onClick={() => window.print()}
                  className="min-h-[42px] flex items-center justify-center gap-1.5 rounded-xl bg-neutral-900 text-xs font-semibold text-white hover:bg-neutral-800"
                >
                  <Printer className="w-4 h-4" />
                  Imprimir
                </button>
                <button
                  onClick={() => setReceiptOrder(null)}
                  className="min-h-[42px] rounded-xl border border-neutral-300 text-xs font-semibold text-neutral-800 hover:bg-neutral-100"
                >
                  Cerrar
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* === QR TABLE / GENERAL CATALOG MODAL === */}
      <AnimatePresence>
        {qrModalTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
            onClick={() => setQrModalTarget(null)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-3xl border border-[#E2E0D9] bg-[#FFFFFF] dark:border-[#302A24] dark:bg-[#1B1815] p-6 text-center shadow-2xl space-y-5"
            >
              <div className="flex items-center justify-between text-left">
                <div>
                  <h3 className="font-display text-xl font-bold">
                    {qrModalTarget.type === 'general' ? 'Catálogo General' : qrModalTarget.table.name}
                  </h3>
                  <p className="text-xs text-[#5A5E59] dark:text-[#A99F91]">
                    {qrModalTarget.type === 'general'
                      ? 'Carta digital completa para mostrador o redes'
                      : `${qrModalTarget.table.zone} · QR individual de mesa`}
                  </p>
                </div>
                <button
                  onClick={() => setQrModalTarget(null)}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#5A5E59] hover:bg-[#E8E6E0] dark:text-[#A99F91] dark:hover:bg-[#29241F] transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="mx-auto w-full max-w-[280px] rounded-2xl bg-[#EAE2D3] text-neutral-900 p-5 shadow-inner text-left">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-[11px] font-bold tracking-widest uppercase text-neutral-700">
                      {qrModalTarget.type === 'general' ? 'CARTA' : 'MESA'}
                    </p>
                    <p className="font-display text-3xl font-bold leading-none mt-0.5 tabular-nums">
                      {qrModalTarget.type === 'general'
                        ? 'DIGITAL'
                        : String(qrModalTarget.table.number).padStart(2, '0')}
                    </p>
                  </div>
                  <SanaLogo size="md" showWordmark={false} tone="dark" />
                </div>

                <div className="my-4 flex justify-center rounded-xl bg-white p-3">
                  <QRCodeSVG value={qrUrlForModal} size={170} level="H" />
                </div>

                <p className="font-display text-sm font-bold text-neutral-900">Sana</p>
                <p className="text-[11px] text-neutral-700">Café &amp; Brunch</p>
                <p className="text-[10px] text-neutral-600 mt-0.5">Saludable · Natural · Delicioso</p>
                <p className="mt-3 pt-2 border-t border-neutral-900/10 text-[10px] text-center text-neutral-700">
                  Disfruta, comparte y vuelve pronto.
                </p>
              </div>

              <p className="font-mono text-[11px] text-[#5A5E59] dark:text-[#A99F91] break-all">{qrUrlForModal}</p>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  onClick={() => handleCopyQrUrl()}
                  className="min-h-[44px] flex items-center justify-center gap-1.5 rounded-xl border border-[#E2E0D9] bg-[#F7F6F2] text-xs font-semibold text-[#161916] hover:bg-[#E8E6E0] dark:border-[#302A24] dark:bg-[#141210] dark:text-[#F5EFE4] dark:hover:bg-[#231F1B] transition"
                >
                  {copiedUrl ? <Check className="w-4 h-4 text-[#3D6B35] dark:text-[#74A86B]" /> : <Copy className="w-4 h-4" />}
                  {copiedUrl ? 'Copiado' : 'Copiar Link'}
                </button>
                <button
                  onClick={() => window.print()}
                  className="min-h-[44px] flex items-center justify-center gap-1.5 rounded-xl bg-[#3D6B35] text-xs font-bold text-white hover:bg-[#2F5528] dark:bg-[#74A86B] dark:text-[#12100E] dark:hover:bg-[#84B87B] transition"
                >
                  <Printer className="w-4 h-4" />
                  Imprimir QR
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* === NEW PRODUCT MODAL === */}
      <AnimatePresence>
        {showNewProductModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
            onClick={() => setShowNewProductModal(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-3xl border border-[#E2E0D9] bg-[#FFFFFF] dark:border-[#302A24] dark:bg-[#1B1815] p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold">Nuevo Producto en Carta</h3>
                <button
                  onClick={() => setShowNewProductModal(false)}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#5A5E59] hover:bg-[#E8E6E0] dark:text-[#A99F91] dark:hover:bg-[#29241F] transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!newProdName.trim()) return;
                  await addMenuItem({
                    name: newProdName.trim(),
                    category: newProdCat,
                    section: newProdSection,
                    price: Number(newProdPrice) || 15,
                    description: newProdDesc.trim() || 'Preparación especial de la casa.',
                  });
                  setShowNewProductModal(false);
                  setNewProdName('');
                  setNewProdDesc('');
                }}
                className="space-y-3"
              >
                <input
                  type="text"
                  required
                  value={newProdName}
                  onChange={(e) => setNewProdName(e.target.value)}
                  placeholder="Nombre del producto"
                  className="w-full h-11 rounded-xl border border-[#E2E0D9] bg-[#F7F6F2] px-3.5 text-sm text-[#161916] placeholder:text-[#8E8273] focus:outline-none focus:border-[#3D6B35] dark:border-[#302A24] dark:bg-[#141210] dark:text-[#F5EFE4] dark:placeholder:text-[#786F63] dark:focus:border-[#74A86B]"
                />
                <div className="grid grid-cols-2 gap-3">
                  <select
                    value={newProdSection}
                    onChange={(e) => setNewProdSection(e.target.value as MenuItem['section'])}
                    className="h-11 rounded-xl border border-[#E2E0D9] bg-[#F7F6F2] px-3 text-xs text-[#161916] focus:outline-none focus:border-[#3D6B35] dark:border-[#302A24] dark:bg-[#141210] dark:text-[#F5EFE4] dark:focus:border-[#74A86B]"
                  >
                    <option value="Bebidas Frías">Bebidas Frías</option>
                    <option value="Bebidas Calientes">Bebidas Calientes</option>
                    <option value="Cocina & Brunch">Cocina &amp; Brunch</option>
                  </select>
                  <select
                    value={newProdCat}
                    onChange={(e) => setNewProdCat(e.target.value)}
                    className="h-11 rounded-xl border border-[#E2E0D9] bg-[#F7F6F2] px-3 text-xs text-[#161916] focus:outline-none focus:border-[#3D6B35] dark:border-[#302A24] dark:bg-[#141210] dark:text-[#F5EFE4] dark:focus:border-[#74A86B]"
                  >
                    {POS_CATEGORIES.filter((c) => c !== 'Todos').map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  type="number"
                  min="1"
                  step="0.5"
                  required
                  value={newProdPrice}
                  onChange={(e) => setNewProdPrice(e.target.value)}
                  placeholder="Precio (S/)"
                  className="w-full h-11 rounded-xl border border-[#E2E0D9] bg-[#F7F6F2] px-3.5 font-mono tabular-nums text-sm text-[#161916] focus:outline-none focus:border-[#3D6B35] dark:border-[#302A24] dark:bg-[#141210] dark:text-[#F5EFE4] dark:focus:border-[#74A86B]"
                />
                <textarea
                  value={newProdDesc}
                  onChange={(e) => setNewProdDesc(e.target.value)}
                  placeholder="Descripción breve / ingredientes"
                  rows={2}
                  className="w-full rounded-xl border border-[#E2E0D9] bg-[#F7F6F2] p-3 text-sm text-[#161916] placeholder:text-[#8E8273] focus:outline-none focus:border-[#3D6B35] dark:border-[#302A24] dark:bg-[#141210] dark:text-[#F5EFE4] dark:placeholder:text-[#786F63] dark:focus:border-[#74A86B]"
                />
                <button
                  type="submit"
                  className="w-full min-h-[46px] rounded-xl bg-[#3D6B35] text-sm font-bold text-white hover:bg-[#2F5528] dark:bg-[#74A86B] dark:text-[#12100E] dark:hover:bg-[#84B87B] transition"
                >
                  Guardar en Carta
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
