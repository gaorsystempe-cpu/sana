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
  MessageCircle,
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

function normalizeWhatsappNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  // Default Peruvian country code when user enters a 9-digit mobile number
  if (digits.length === 9 && digits.startsWith('9')) {
    return `51${digits}`;
  }
  return digits;
}

function buildWhatsappTicketText(order: Order): string {
  const dateStr = new Date(order.updatedAt || order.createdAt).toLocaleString('es-PE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  const originLabel =
    order.type === 'delivery'
      ? 'Delivery'
      : order.tableNumber
      ? `Mesa ${String(order.tableNumber).padStart(2, '0')}`
      : 'Mostrador';

  const itemLines = order.items.map((item) => {
    const unit = item.unitPrice + item.extras.reduce((s, e) => s + e.price, 0);
    const extrasText = item.extras.length > 0 ? ` (${item.extras.map((e) => e.label).join(', ')})` : '';
    const baseText = item.baseChoice ? ` - ${item.baseChoice}` : '';
    return `• ${item.quantity}x ${item.name}${baseText}${extrasText}  S/ ${(unit * item.quantity).toFixed(2)}`;
  });

  const paymentLine =
    order.paymentMethod === 'yape_plin' && order.paymentCode
      ? `Yape / Plin (Cód. #${order.paymentCode})`
      : formatPaymentMethod(order.paymentMethod);

  const lines = [
    '*SANA — Café & Brunch*',
    'Saludable · Natural · Delicioso',
    '────────────────────',
    `*Ticket:* ${order.code}`,
    `*Fecha:* ${dateStr}`,
    `*Canal:* ${originLabel}`,
  ];

  if (order.customerName) {
    lines.push(`*Cliente:* ${order.customerName}`);
  }
  if (order.deliveryInfo?.address) {
    lines.push(`*Entrega:* ${order.deliveryInfo.address}`);
  }

  lines.push('────────────────────');
  lines.push(...itemLines);
  lines.push('────────────────────');

  if (order.discountPercent > 0) {
    lines.push(`Subtotal: S/ ${order.subtotal.toFixed(2)}`);
    lines.push(`Descuento: -${order.discountPercent}%`);
  }
  lines.push(`*TOTAL PAGADO: S/ ${order.total.toFixed(2)}*`);
  lines.push(`*Método:* ${paymentLine}`);
  if (order.changeAmount !== undefined && order.changeAmount > 0) {
    lines.push(`Vuelto: S/ ${order.changeAmount.toFixed(2)}`);
  }

  lines.push('');
  lines.push('¡Gracias por tu compra! Que disfrutes tu momento Sana.');
  return lines.join('\n');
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
    updateSettings,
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
  const [posQueueFilter, setPosQueueFilter] = useState<'por_cobrar' | 'abiertas' | 'delivery'>('por_cobrar');
  const [mobilePosPanel, setMobilePosPanel] = useState<'cola' | 'carta' | 'ticket'>('cola');

  // Payment Screen & Receipt Modal
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('efectivo');
  const [cashTendered, setCashTendered] = useState<string>('');
  const [yapePlinCode, setYapePlinCode] = useState<string>('');
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);
  const [receiptWhatsappPhone, setReceiptWhatsappPhone] = useState<string>('');
  const [copiedReceipt, setCopiedReceipt] = useState(false);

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

  // === BUSINESS PAYMENT & WHATSAPP SETTINGS ===
  const [settingsHolder, setSettingsHolder] = useState(state.settings?.accountHolder || 'Sana Café & Brunch');
  const [settingsWhatsapp, setSettingsWhatsapp] = useState(state.settings?.whatsappPhone || '987654321');
  const [settingsYape, setSettingsYape] = useState(state.settings?.yapeNumber || '987654321');
  const [settingsPlin, setSettingsPlin] = useState(state.settings?.plinNumber || '987654321');
  const [savedSettings, setSavedSettings] = useState(false);

  const billRequestedTables = useMemo(() => {
    const set = new Set<number>();
    state.tables.forEach((t) => {
      if (t.status === 'cuenta_pedida') set.add(t.number);
    });
    return set;
  }, [state.tables]);

  // Only mesa orders whose customer/waiter requested the bill appear in "Por cobrar".
  // Delivery and counter POS unpaid orders appear immediately.
  const readyToChargeOrders = useMemo(() => {
    return state.orders
      .filter((o) => {
        if (o.paymentStatus !== 'pendiente' || o.status === 'cancelado') return false;
        if (o.type === 'mesa') {
          return Boolean(o.tableNumber && billRequestedTables.has(o.tableNumber));
        }
        return true;
      })
      .sort((a, b) => a.createdAt - b.createdAt);
  }, [state.orders, billRequestedTables]);

  const openMesaOrders = useMemo(() => {
    return state.orders
      .filter((o) => {
        if (o.paymentStatus !== 'pendiente' || o.status === 'cancelado') return false;
        if (o.type !== 'mesa') return false;
        return !(o.tableNumber && billRequestedTables.has(o.tableNumber));
      })
      .sort((a, b) => a.createdAt - b.createdAt);
  }, [state.orders, billRequestedTables]);

  const deliveryQueueCount = useMemo(
    () => readyToChargeOrders.filter((o) => o.type === 'delivery').length,
    [readyToChargeOrders]
  );

  const filteredQueueOrders = useMemo(() => {
    if (posQueueFilter === 'abiertas') return openMesaOrders;
    if (posQueueFilter === 'delivery') return readyToChargeOrders.filter((o) => o.type === 'delivery');
    return readyToChargeOrders;
  }, [readyToChargeOrders, openMesaOrders, posQueueFilter]);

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
    setMobilePosPanel('ticket');
  };

  const handleStartFreshSale = () => {
    setNumpadBuffer('');
    setLoadedOrderId(null);
    setPosTargetTable('barra');
    setPosCart([]);
    setPosDiscount(0);
    setSelectedLineId(null);
    setPosRightMode('carta');
    setMobilePosPanel('carta');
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
    setYapePlinCode(loadedOrder?.paymentCode || '');
    setShowPaymentModal(true);
  };

  const openReceiptModal = (order: Order) => {
    setReceiptOrder(order);
    setReceiptWhatsappPhone(order.deliveryInfo?.phone || order.customerPhone || '');
    setCopiedReceipt(false);
  };

  const tenderedNum = parseFloat(cashTendered) || 0;
  const changeDue = paymentMethod === 'efectivo' ? Math.max(0, tenderedNum - posTotal) : 0;
  const cleanYapeCode = yapePlinCode.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 4);
  const isPaymentValid =
    paymentMethod === 'efectivo'
      ? tenderedNum >= posTotal
      : paymentMethod === 'yape_plin'
      ? cleanYapeCode.length === 4
      : true;

  const handleValidatePayment = async () => {
    if (posCart.length === 0 || !isPaymentValid) return;

    const paymentCode = paymentMethod === 'yape_plin' ? cleanYapeCode : undefined;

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
        paymentCode,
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
        paymentCode,
        paidAmount: paymentMethod === 'efectivo' ? tenderedNum : posTotal,
        changeAmount: changeDue,
        status: nextStatus,
        updatedAt: Date.now(),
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
        paymentCode,
        paidAmount: paymentMethod === 'efectivo' ? tenderedNum : posTotal,
        changeAmount: changeDue,
        waiterName: staffSession?.name || 'Admin POS',
      });
    }

    setShowPaymentModal(false);
    setYapePlinCode('');
    openReceiptModal(finalOrder);
    setPosCart([]);
    setLoadedOrderId(null);
    setPosTargetTable('barra');
    setPosDiscount(0);
    setMobilePosPanel('cola');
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
    <div className="relative min-h-screen bg-[#F1F0EC] text-[#161916] dark:bg-[#12100E] dark:text-[#F5EFE4] flex flex-col transition-colors duration-200 overflow-x-hidden">
      {/* Subtle Ambient Botanical & Warm Caramel Background Glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-32 right-[10%] h-80 w-80 rounded-full bg-[#3D6B35]/10 dark:bg-[#74A86B]/10 blur-3xl" />
        <div className="absolute bottom-[-80px] left-[28%] h-72 w-72 rounded-full bg-[#C07F38]/12 dark:bg-[#D8A468]/8 blur-3xl" />
      </div>

      {/* Top Editorial Accent Header Bar (1 row on desktop, 2 clean rows on mobile/tablet) */}
      <header className="sticky top-0 z-30 border-b border-black/[0.06] bg-[#F7F6F2]/94 dark:border-[#302A24] dark:bg-[#161310]/94 backdrop-blur-md">
        <div className="h-[3px] w-full bg-gradient-to-r from-[#3D6B35] via-[#C07F38] to-[#3D6B35]" />
        <div className="mx-auto max-w-[1440px] px-3 sm:px-4 py-2 lg:py-2.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2 lg:gap-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <button
                onClick={onExitToPortal}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#525651] hover:bg-[#E8E6E0] dark:text-[#A99F91] dark:hover:bg-[#1E1A17] transition"
                aria-label="Volver al portal"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div className="flex items-center gap-2">
                <SanaLogo size="sm" tone="auto" />
                <span className="text-xs font-semibold text-[#3D6B35] dark:text-[#8BC082] whitespace-nowrap">
                  · POS &amp; Admin
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 lg:hidden">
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

          <nav className="flex items-center gap-1 overflow-x-auto no-scrollbar rounded-2xl bg-[#ECEAE2]/85 p-1 dark:bg-[#1E1A17] w-full lg:w-auto">
            {navTabs.map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setActiveTab(t.id)}
                  className={`min-h-[38px] flex-1 lg:flex-none flex items-center justify-center gap-1.5 rounded-xl px-3 sm:px-3.5 py-1.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-gradient-to-r from-[#3D6B35] to-[#275122] text-white shadow-[0_4px_12px_rgba(61,107,53,0.28)] dark:from-[#74A86B] dark:to-[#5C9154] dark:text-[#12100E]'
                      : 'text-[#525651] hover:bg-white/70 hover:text-[#161916] dark:text-[#A99F91] dark:hover:bg-[#2A241F] dark:hover:text-[#F5EFE4]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {t.label}
                  {t.id === 'pos' && readyToChargeOrders.length > 0 && (
                    <span
                      className={`ml-0.5 inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 font-mono tabular-nums text-[10px] font-bold leading-none ${
                        active
                          ? 'bg-white/22 text-white dark:bg-[#12100E]/20 dark:text-[#12100E]'
                          : 'bg-[#C07F38] text-white dark:bg-[#D8A468] dark:text-[#12100E]'
                      }`}
                    >
                      {readyToChargeOrders.length}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="hidden lg:flex items-center gap-2 shrink-0">
            <span className="text-xs text-[#5A5E59] dark:text-[#A99F91] whitespace-nowrap">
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
              <span>Salir</span>
            </button>
          </div>
        </div>
      </header>

      {/* === TAB 1: RESPONSIVE POS (SIDE-BY-SIDE DESKTOP, SWITCHED PANELS MOBILE/TABLET) === */}
      {activeTab === 'pos' && (
        <div className="relative z-10 flex-1 mx-auto w-full max-w-[1440px] flex flex-col lg:flex-row pb-20 lg:pb-0">
          {/* Left Pane: Warm Editorial Ticket + Tactile Numpad */}
          <section
            className={`${
              mobilePosPanel === 'ticket' ? 'flex' : 'hidden'
            } lg:flex w-full lg:w-[410px] shrink-0 lg:border-r border-black/[0.06] bg-white shadow-[6px_0_28px_rgba(22,25,22,0.04)] dark:border-[#302A24] dark:bg-[#181512] dark:shadow-none flex-col`}
          >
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
                <div className="flex flex-col items-center justify-center h-full p-8 text-center">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#EAF3E7] to-[#FAF2E6] text-[#3D6B35] shadow-sm dark:from-[#1D2B1B] dark:to-[#292116] dark:text-[#8BC082] mb-3">
                    <Receipt className="w-7 h-7" />
                  </div>
                  <p className="font-display text-sm font-bold text-[#161916] dark:text-[#F5EFE4]">
                    Tu ticket está listo
                  </p>
                  <p className="mt-1 text-xs text-[#5A5E59] dark:text-[#A99F91] max-w-[230px]">
                    Elige un pedido de la cola para cobrar o agrega productos desde Carta POS.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setPosRightMode('carta');
                      setMobilePosPanel('carta');
                    }}
                    className="mt-3.5 min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-[#3D6B35]/10 px-3.5 text-xs font-bold text-[#3D6B35] hover:bg-[#3D6B35] hover:text-white dark:bg-[#74A86B]/15 dark:text-[#8BC082] dark:hover:bg-[#74A86B] dark:hover:text-[#12100E] transition"
                  >
                    <UtensilsCrossed className="w-3.5 h-3.5" />
                    Explorar Carta POS
                  </button>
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

            {/* Editorial Deep-Botanical Totals Hero */}
            <div className="mx-3 mt-2 rounded-2xl bg-gradient-to-br from-[#1C3319] via-[#244120] to-[#172814] px-4 py-3 text-[#FAF5EC] shadow-[0_8px_22px_rgba(28,51,25,0.22)]">
              <div className="flex justify-between text-[11px] text-[#CFE1CA]">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">S/ {posSubtotal.toFixed(2)}</span>
              </div>
              {posDiscount > 0 && (
                <div className="flex justify-between text-[11px] text-[#F0C995]">
                  <span>Descuento ({posDiscount}%)</span>
                  <span className="font-mono tabular-nums">- S/ {(posSubtotal - posTotal).toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between items-baseline pt-1 mt-1 border-t border-white/12">
                <span className="font-display text-xs font-bold uppercase tracking-wider text-[#E4B87E]">
                  Total a Cobrar
                </span>
                <span className="font-mono tabular-nums text-[26px] font-extrabold leading-none text-white">
                  S/ {posTotal.toFixed(2)}
                </span>
              </div>
            </div>

            {/* Tactile Numpad + Vibrant Action Buttons */}
            <div className="bg-white p-3 space-y-2.5 dark:bg-[#181512]">
              <div className="grid grid-cols-4 gap-1.5">
                {['1', '2', '3'].map((d) => (
                  <button
                    key={d}
                    onClick={() => handleNumpadInput(d)}
                    className="h-11 rounded-xl bg-[#F4F3EE] font-mono tabular-nums text-base font-bold text-[#161916] hover:bg-[#E7E4DC] dark:bg-[#221E1A] dark:text-[#F5EFE4] dark:hover:bg-[#2E2923] active:scale-95 transition"
                  >
                    {d}
                  </button>
                ))}
                <button
                  onClick={() => {
                    setNumpadMode('qty');
                    setNumpadBuffer('');
                  }}
                  className={`h-11 rounded-xl text-xs font-bold transition ${
                    numpadMode === 'qty'
                      ? 'bg-[#3D6B35] text-white shadow-sm dark:bg-[#74A86B] dark:text-[#12100E]'
                      : 'bg-[#EEF5EC] text-[#2F5528] hover:bg-[#DFECDC] dark:bg-[#1E2A1C] dark:text-[#8BC082]'
                  }`}
                >
                  Cant
                </button>

                {['4', '5', '6'].map((d) => (
                  <button
                    key={d}
                    onClick={() => handleNumpadInput(d)}
                    className="h-11 rounded-xl bg-[#F4F3EE] font-mono tabular-nums text-base font-bold text-[#161916] hover:bg-[#E7E4DC] dark:bg-[#221E1A] dark:text-[#F5EFE4] dark:hover:bg-[#2E2923] active:scale-95 transition"
                  >
                    {d}
                  </button>
                ))}
                <button
                  onClick={() => {
                    setNumpadMode('disc');
                    setNumpadBuffer('');
                  }}
                  className={`h-11 rounded-xl text-xs font-bold transition ${
                    numpadMode === 'disc'
                      ? 'bg-[#C07F38] text-white shadow-sm dark:bg-[#D8A468] dark:text-[#12100E]'
                      : 'bg-[#FBF2E4] text-[#9A6224] hover:bg-[#F5E4CA] dark:bg-[#2A2116] dark:text-[#E2B47D]'
                  }`}
                >
                  % Desc
                </button>

                {['7', '8', '9'].map((d) => (
                  <button
                    key={d}
                    onClick={() => handleNumpadInput(d)}
                    className="h-11 rounded-xl bg-[#F4F3EE] font-mono tabular-nums text-base font-bold text-[#161916] hover:bg-[#E7E4DC] dark:bg-[#221E1A] dark:text-[#F5EFE4] dark:hover:bg-[#2E2923] active:scale-95 transition"
                  >
                    {d}
                  </button>
                ))}
                <button
                  onClick={() => {
                    setNumpadMode('price');
                    setNumpadBuffer('');
                  }}
                  className={`h-11 rounded-xl text-xs font-bold transition ${
                    numpadMode === 'price'
                      ? 'bg-[#161916] text-white shadow-sm dark:bg-[#F5EFE4] dark:text-[#12100E]'
                      : 'bg-[#ECEAE3] text-[#454944] hover:bg-[#DFDCD3] dark:bg-[#282420] dark:text-[#C4B9AA]'
                  }`}
                >
                  Precio
                </button>

                <button
                  onClick={() => handleNumpadInput('clear')}
                  className="h-11 rounded-xl bg-[#FAF0EE] text-xs font-bold text-rose-700 hover:bg-rose-100 dark:bg-[#2A1B1A] dark:text-rose-300 transition"
                >
                  C
                </button>
                <button
                  onClick={() => handleNumpadInput('0')}
                  className="h-11 rounded-xl bg-[#F4F3EE] font-mono tabular-nums text-base font-bold text-[#161916] hover:bg-[#E7E4DC] dark:bg-[#221E1A] dark:text-[#F5EFE4] dark:hover:bg-[#2E2923] transition"
                >
                  0
                </button>
                <button
                  onClick={() => handleNumpadInput('.')}
                  className="h-11 rounded-xl bg-[#F4F3EE] font-mono tabular-nums text-base font-bold text-[#161916] hover:bg-[#E7E4DC] dark:bg-[#221E1A] dark:text-[#F5EFE4] dark:hover:bg-[#2E2923] transition"
                >
                  .
                </button>
                <button
                  onClick={() => handleNumpadInput('backspace')}
                  className="h-11 flex items-center justify-center rounded-xl bg-[#ECEAE3] text-[#525651] hover:bg-[#DFDCD3] hover:text-[#161916] dark:bg-[#282420] dark:text-[#A99F91] dark:hover:bg-[#352F2A] transition"
                  aria-label="Borrar"
                >
                  <Delete className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  disabled={posCart.length === 0}
                  onClick={handleSendPosToKitchen}
                  className="min-h-[48px] rounded-xl border border-[#DFDCD3] bg-[#F7F6F2] text-xs font-bold text-[#161916] hover:bg-[#EAE8E0] dark:border-[#302A24] dark:bg-[#221E1A] dark:text-[#F5EFE4] dark:hover:bg-[#2E2923] disabled:opacity-40 transition"
                >
                  {loadedOrderId ? 'Guardar Cambios' : 'Enviar a Cocina'}
                </button>
                <button
                  disabled={posCart.length === 0}
                  onClick={openPaymentScreen}
                  className="min-h-[48px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#3D6B35] to-[#275122] text-sm font-bold text-white shadow-[0_6px_18px_rgba(61,107,53,0.34)] hover:brightness-105 dark:from-[#74A86B] dark:to-[#5C9154] dark:text-[#12100E] disabled:opacity-40 disabled:shadow-none transition"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Cobrar
                </button>
              </div>
            </div>
          </section>

          {/* Right Pane: Live KPI Pulse + Color-Coded POS Workspace */}
          <section
            className={`${
              mobilePosPanel === 'ticket' ? 'hidden' : 'flex'
            } lg:flex flex-1 flex-col p-3.5 sm:p-5 overflow-y-auto space-y-4`}
          >
            {/* Vibrant Live KPI Pulse Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="flex items-center justify-between gap-3 rounded-2xl bg-gradient-to-br from-[#23411F] via-[#2F5729] to-[#1D351A] px-4 py-3.5 text-[#FAF5EC] shadow-[0_8px_20px_rgba(35,65,31,0.18)]">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-[#C9DEC4]">Ventas cobradas</p>
                  <p className="mt-0.5 font-mono tabular-nums text-xl font-extrabold leading-tight">
                    S/ {metrics.totalSales.toFixed(2)}
                  </p>
                </div>
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/14 text-[#E4B87E]">
                  <BarChart3 className="w-5 h-5" />
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setPosRightMode('cola');
                  setPosQueueFilter('por_cobrar');
                }}
                className={`flex items-center justify-between gap-3 rounded-2xl px-4 py-3.5 text-left transition ${
                  readyToChargeOrders.length > 0
                    ? 'bg-gradient-to-br from-[#0EA5E9] to-[#0284C7] text-white shadow-[0_8px_20px_rgba(14,165,233,0.24)]'
                    : 'bg-white shadow-[0_2px_12px_rgba(22,25,22,0.05)] text-[#161916] dark:bg-[#1B1815] dark:text-[#F5EFE4]'
                }`}
              >
                <div className="min-w-0">
                  <p
                    className={`text-[11px] font-semibold ${
                      readyToChargeOrders.length > 0 ? 'text-sky-100' : 'text-[#5A5E59] dark:text-[#A99F91]'
                    }`}
                  >
                    Por cobrar ahora
                  </p>
                  <p className="mt-0.5 font-mono tabular-nums text-xl font-extrabold leading-tight">
                    {readyToChargeOrders.length}{' '}
                    <span className="text-xs font-semibold opacity-85">
                      {readyToChargeOrders.length === 1 ? 'pedido' : 'pedidos'}
                    </span>
                  </p>
                </div>
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                    readyToChargeOrders.length > 0
                      ? 'bg-white/20 text-white'
                      : 'bg-sky-500/12 text-sky-600 dark:text-sky-400'
                  }`}
                >
                  <Receipt className="w-5 h-5" />
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPosRightMode('cola');
                  setMobilePosPanel('cola');
                  setPosQueueFilter('abiertas');
                }}
                className="flex items-center justify-between gap-3 rounded-2xl bg-gradient-to-br from-[#FFF7EA] to-[#FAECD6] px-4 py-3.5 text-left shadow-[0_2px_12px_rgba(192,127,56,0.12)] hover:shadow-[0_6px_18px_rgba(192,127,56,0.2)] dark:from-[#261E14] dark:to-[#1E1812] dark:border dark:border-[#3D3122] transition"
              >
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-[#9B6323] dark:text-[#E2B47D]">
                    Mesas abiertas
                  </p>
                  <p className="mt-0.5 font-mono tabular-nums text-xl font-extrabold leading-tight text-[#161916] dark:text-[#F5EFE4]">
                    {openMesaOrders.length}{' '}
                    <span className="text-xs font-semibold text-[#7A552A] dark:text-[#C5A47D]">
                      sin cuenta
                    </span>
                  </p>
                </div>
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#C07F38]/16 text-[#A66A29] dark:bg-[#D8A468]/18 dark:text-[#E2B47D]">
                  <Store className="w-5 h-5" />
                </div>
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="hidden lg:inline-flex rounded-2xl bg-white p-1 shadow-[0_2px_10px_rgba(22,25,22,0.05)] dark:bg-[#181512]">
                <button
                  onClick={() => setPosRightMode('cola')}
                  className={`min-h-[38px] inline-flex items-center gap-2 rounded-xl px-4 text-xs font-bold transition whitespace-nowrap ${
                    posRightMode === 'cola'
                      ? 'bg-gradient-to-r from-[#3D6B35] to-[#275122] text-white shadow-sm dark:from-[#74A86B] dark:to-[#5C9154] dark:text-[#12100E]'
                      : 'text-[#525651] hover:text-[#161916] dark:text-[#A99F91] dark:hover:text-[#F5EFE4]'
                  }`}
                >
                  <Receipt className="w-3.5 h-3.5" />
                  Por cobrar ({readyToChargeOrders.length})
                </button>
                <button
                  onClick={() => setPosRightMode('carta')}
                  className={`min-h-[38px] inline-flex items-center gap-2 rounded-xl px-4 text-xs font-bold transition whitespace-nowrap ${
                    posRightMode === 'carta'
                      ? 'bg-gradient-to-r from-[#3D6B35] to-[#275122] text-white shadow-sm dark:from-[#74A86B] dark:to-[#5C9154] dark:text-[#12100E]'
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
                    { id: 'por_cobrar' as const, label: `Por cobrar (${readyToChargeOrders.length})` },
                    { id: 'abiertas' as const, label: `En mesa (${openMesaOrders.length})` },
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
                  <p className="font-display text-base font-bold">
                    {posQueueFilter === 'abiertas'
                      ? 'No hay mesas abiertas sin cuenta'
                      : 'No hay pedidos por cobrar'}
                  </p>
                  <p className="text-xs text-[#5A5E59] dark:text-[#A99F91] mt-1 max-w-sm">
                    {posQueueFilter === 'abiertas'
                      ? 'Los pedidos activos en mesa aparecerán aquí mientras el cliente sigue consumiendo.'
                      : 'Los pedidos de mesa aparecerán aquí apenas el cliente pida la cuenta desde el app, junto con los pedidos Delivery.'}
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
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {filteredQueueOrders.map((ord) => {
                    const isActive = loadedOrderId === ord.id;
                    const isDelivery = ord.type === 'delivery';
                    const isMesa = ord.type === 'mesa';
                    const isBillRequested = isMesa && ord.tableNumber ? billRequestedTables.has(ord.tableNumber) : false;

                    const accentBorder = isActive
                      ? 'border-l-[#3D6B35] ring-2 ring-[#3D6B35]/35 bg-[#F2F8F0] dark:border-l-[#74A86B] dark:ring-[#74A86B]/35 dark:bg-[#192318]'
                      : isBillRequested
                      ? 'border-l-sky-500 bg-white hover:shadow-[0_10px_28px_rgba(14,165,233,0.16)] dark:bg-[#1B1815]'
                      : isDelivery
                      ? 'border-l-[#C07F38] bg-white hover:shadow-[0_10px_28px_rgba(192,127,56,0.16)] dark:bg-[#1B1815]'
                      : 'border-l-[#3D6B35] bg-white hover:shadow-[0_10px_28px_rgba(61,107,53,0.14)] dark:bg-[#1B1815]';

                    return (
                      <motion.button
                        key={ord.id}
                        whileHover={{ y: -2 }}
                        whileTap={{ scale: 0.985 }}
                        onClick={() => handleLoadOrderIntoPos(ord)}
                        className={`flex flex-col justify-between rounded-2xl border-l-4 p-4 text-left shadow-[0_4px_18px_rgba(22,25,22,0.06)] dark:shadow-black/25 transition ${accentBorder}`}
                      >
                        <div className="space-y-3 w-full">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="font-mono tabular-nums text-xs font-extrabold text-[#161916] dark:text-[#F5EFE4]">
                                {ord.code}
                              </span>
                              {isBillRequested && (
                                <span className="rounded-md bg-sky-500/14 px-2 py-0.5 text-[10px] font-bold text-sky-700 dark:bg-sky-500/20 dark:text-sky-300">
                                  Cuenta pedida
                                </span>
                              )}
                            </div>
                            <span
                              className={`text-[11px] font-bold ${
                                ord.status === 'entregado' || ord.status === 'listo'
                                  ? 'text-[#3D6B35] dark:text-[#8BC082]'
                                  : 'text-[#C07F38] dark:text-[#D8A468]'
                              }`}
                            >
                              {ord.status === 'listo'
                                ? 'Listo para llevar'
                                : ord.status === 'entregado'
                                ? 'En mesa'
                                : 'Recibido'}
                            </span>
                          </div>

                          <div className="flex items-start gap-2.5">
                            <div
                              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                                isDelivery
                                  ? 'bg-[#FBF0DF] text-[#B46E22] dark:bg-[#2B2014] dark:text-[#E2B47D]'
                                  : isBillRequested
                                  ? 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300'
                                  : 'bg-[#ECF4EA] text-[#3D6B35] dark:bg-[#1D2B1B] dark:text-[#8BC082]'
                              }`}
                            >
                              {isDelivery ? (
                                <Bike className="w-4 h-4" />
                              ) : isMesa ? (
                                <QrCode className="w-4 h-4" />
                              ) : (
                                <Store className="w-4 h-4" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-[#161916] dark:text-[#F5EFE4] truncate">
                                {isDelivery ? `Delivery · ${ord.customerName}` : ord.customerName}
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
                          </div>

                          <p className="text-xs text-[#525651] dark:text-[#C4B9AA] line-clamp-2 leading-relaxed">
                            {ord.items.map((i) => `${i.quantity}x ${i.name}`).join(' · ')}
                          </p>
                        </div>

                        <div className="mt-3.5 pt-3 border-t border-black/[0.06] dark:border-[#302A24]/70 flex items-center justify-between gap-2 w-full">
                          <div>
                            <span className="font-mono tabular-nums text-lg font-extrabold text-[#275122] dark:text-[#8BC082]">
                              S/ {ord.total.toFixed(2)}
                            </span>
                            {ord.paymentMethod !== 'pendiente' && (
                              <p className="text-[10px] font-semibold text-[#A66A29] dark:text-[#D8A468]">
                                Pide {formatPaymentMethod(ord.paymentMethod)}
                              </p>
                            )}
                          </div>
                          <span
                            className={`rounded-xl px-3 py-1.5 text-[11px] font-bold transition ${
                              isActive
                                ? 'bg-[#3D6B35] text-white dark:bg-[#74A86B] dark:text-[#12100E]'
                                : 'bg-[#F1F0EC] text-[#161916] dark:bg-[#25211D] dark:text-[#F5EFE4]'
                            }`}
                          >
                            {isActive ? 'En ticket ✓' : 'Cobrar →'}
                          </span>
                        </div>
                      </motion.button>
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
                          ? 'bg-gradient-to-r from-[#3D6B35] to-[#275122] text-white shadow-[0_4px_12px_rgba(61,107,53,0.28)] dark:from-[#74A86B] dark:to-[#5C9154] dark:text-[#12100E]'
                          : 'bg-white text-[#525651] shadow-[0_2px_8px_rgba(22,25,22,0.04)] hover:bg-[#FAF9F6] dark:bg-[#1B1815] dark:text-[#A99F91] dark:hover:bg-[#29241F]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-4">
                  {posFilteredMenu.map((item) => (
                    <motion.button
                      key={item.id}
                      whileHover={{ y: -2 }}
                      whileTap={{ scale: 0.97 }}
                      onClick={() => addPosProduct(item)}
                      className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-black/[0.06] bg-white shadow-[0_4px_18px_rgba(22,25,22,0.07)] hover:shadow-[0_12px_28px_rgba(61,107,53,0.18)] text-left dark:border-[#302A24] dark:bg-[#1B1815] dark:hover:border-[#74A86B] transition"
                    >
                      <div className="relative h-36 sm:h-40 w-full bg-[#E8E6E0] dark:bg-[#231F1B] overflow-hidden">
                        <FoodImage
                          src={item.image}
                          alt={item.name}
                          category={item.category}
                          className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/50 to-transparent" />
                        <span className="absolute bottom-2.5 right-2.5 rounded-lg bg-white/95 px-2.5 py-1 font-mono tabular-nums text-sm font-extrabold text-[#1D3E19] shadow-md backdrop-blur-sm dark:bg-[#12100E]/92 dark:text-[#8BC082]">
                          S/ {item.price.toFixed(2)}
                        </span>
                      </div>
                      <div className="p-3.5 flex items-end justify-between gap-2.5 w-full">
                        <div className="min-w-0">
                          <p className="text-[11px] font-bold uppercase tracking-wide text-[#3D6B35] dark:text-[#8BC082] truncate">
                            {item.category}
                          </p>
                          <p className="mt-0.5 text-sm font-extrabold text-[#161916] dark:text-[#FAF5EC] line-clamp-2 leading-snug">
                            {item.name}
                          </p>
                        </div>
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#3D6B35] text-white shadow-sm group-hover:bg-[#2F5528] dark:bg-[#74A86B] dark:text-[#12100E] transition">
                          <Plus className="w-4 h-4 stroke-[2.5]" />
                        </span>
                      </div>
                    </motion.button>
                  ))}
                </div>
              </>
            )}
          </section>

          {/* Mobile & Tablet Sticky Bottom POS Switcher Bar */}
          <div className="lg:hidden fixed inset-x-0 bottom-0 z-30 border-t border-black/[0.08] bg-[#FAF9F6]/95 dark:border-[#302A24] dark:bg-[#181512]/95 backdrop-blur-md px-3 py-2">
            <div className="mx-auto max-w-xl grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobilePosPanel('cola');
                  setPosRightMode('cola');
                }}
                className={`min-h-[48px] flex flex-col items-center justify-center rounded-xl text-[11px] font-bold transition ${
                  mobilePosPanel === 'cola'
                    ? 'bg-gradient-to-r from-[#0EA5E9] to-[#0284C7] text-white shadow-sm'
                    : 'bg-[#ECEAE3] text-[#525651] dark:bg-[#24201B] dark:text-[#A99F91]'
                }`}
              >
                <span className="inline-flex items-center gap-1">
                  <Receipt className="w-3.5 h-3.5" />
                  Por cobrar
                </span>
                <span className="font-mono text-[10px] opacity-90">
                  {readyToChargeOrders.length} {readyToChargeOrders.length === 1 ? 'pedido' : 'pedidos'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobilePosPanel('carta');
                  setPosRightMode('carta');
                }}
                className={`min-h-[48px] flex flex-col items-center justify-center rounded-xl text-[11px] font-bold transition ${
                  mobilePosPanel === 'carta'
                    ? 'bg-gradient-to-r from-[#3D6B35] to-[#275122] text-white shadow-sm dark:from-[#74A86B] dark:to-[#5C9154] dark:text-[#12100E]'
                    : 'bg-[#ECEAE3] text-[#525651] dark:bg-[#24201B] dark:text-[#A99F91]'
                }`}
              >
                <span className="inline-flex items-center gap-1">
                  <UtensilsCrossed className="w-3.5 h-3.5" />
                  Carta POS
                </span>
                <span className="text-[10px] opacity-85">Agregar ítems</span>
              </button>

              <button
                type="button"
                onClick={() => setMobilePosPanel('ticket')}
                className={`min-h-[48px] flex flex-col items-center justify-center rounded-xl text-[11px] font-bold transition ${
                  mobilePosPanel === 'ticket'
                    ? 'bg-[#1C3319] text-[#FAF5EC] shadow-sm dark:bg-[#F5EFE4] dark:text-[#12100E]'
                    : posCart.length > 0
                    ? 'bg-[#ECF4EA] text-[#275122] dark:bg-[#1E2B1C] dark:text-[#8BC082]'
                    : 'bg-[#ECEAE3] text-[#525651] dark:bg-[#24201B] dark:text-[#A99F91]'
                }`}
              >
                <span>Ticket ({posCart.reduce((s, c) => s + c.quantity, 0)})</span>
                <span className="font-mono text-[10px] font-extrabold">
                  S/ {posTotal.toFixed(2)}
                </span>
              </button>
            </div>
          </div>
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
                className="flex items-center gap-3.5 rounded-2xl border border-[#E2E0D9] bg-[#FFFFFF] dark:border-[#302A24] dark:bg-[#1B1815] p-3.5 shadow-sm"
              >
                <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-[#E8E6E0] dark:bg-[#26211D]">
                  <FoodImage
                    src={item.image}
                    alt={item.name}
                    category={item.category}
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-[#3D6B35] dark:text-[#8BC082] truncate">
                    {item.category}
                  </p>
                  <p className="font-display text-[15px] font-extrabold text-[#161916] dark:text-[#FAF5EC] truncate">
                    {item.name}
                  </p>
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <span className="text-xs font-bold text-[#525651] dark:text-[#A99F91]">S/</span>
                    <input
                      type="number"
                      min="1"
                      step="0.5"
                      value={item.price}
                      onChange={(e) => updateMenuItem(item.id, { price: Number(e.target.value) || 0 })}
                      className="w-20 h-9 rounded-lg border border-[#E2E0D9] bg-[#F7F6F2] px-2 font-mono tabular-nums text-sm font-bold text-[#161916] focus:outline-none focus:border-[#3D6B35] dark:border-[#302A24] dark:bg-[#141210] dark:text-[#FAF5EC] dark:focus:border-[#74A86B]"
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
              await updateSettings({
                accountHolder: settingsHolder.trim() || 'Sana Café & Brunch',
                whatsappPhone: settingsWhatsapp.replace(/\D/g, ''),
                yapeNumber: settingsYape.replace(/\D/g, ''),
                plinNumber: settingsPlin.replace(/\D/g, ''),
              });
              setSavedSettings(true);
              window.setTimeout(() => setSavedSettings(false), 2400);
            }}
            className="rounded-2xl border border-[#E2E0D9] bg-[#FFFFFF] dark:border-[#302A24] dark:bg-[#1B1815] p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-500/12 text-purple-700 dark:bg-purple-500/20 dark:text-purple-300">
                  <Smartphone className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-display text-base font-bold">
                    Pagos Delivery (Yape / Plin) y WhatsApp del negocio
                  </h3>
                  <p className="text-xs text-[#5A5E59] dark:text-[#A99F91]">
                    Estos datos se muestran al cliente al confirmar su pedido por delivery.
                  </p>
                </div>
              </div>
              {savedSettings && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#3D6B35]/12 px-3 py-1 text-xs font-bold text-[#3D6B35] dark:bg-[#74A86B]/15 dark:text-[#8BC082]">
                  <Check className="w-3.5 h-3.5" />
                  Guardado
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#525651] dark:text-[#A99F91] mb-1">
                  Titular de la cuenta
                </label>
                <input
                  type="text"
                  value={settingsHolder}
                  onChange={(e) => setSettingsHolder(e.target.value)}
                  placeholder="Nombre del titular"
                  className="w-full h-11 rounded-xl border border-[#E2E0D9] bg-[#F7F6F2] px-3 text-sm text-[#161916] focus:outline-none focus:border-[#3D6B35] dark:border-[#302A24] dark:bg-[#141210] dark:text-[#F5EFE4]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-purple-700 dark:text-purple-300 mb-1">
                  Número Yape
                </label>
                <input
                  type="tel"
                  inputMode="tel"
                  value={settingsYape}
                  onChange={(e) => setSettingsYape(e.target.value)}
                  placeholder="987654321"
                  className="w-full h-11 rounded-xl border border-[#E2E0D9] bg-[#F7F6F2] px-3 font-mono text-sm text-[#161916] focus:outline-none focus:border-purple-600 dark:border-[#302A24] dark:bg-[#141210] dark:text-[#F5EFE4]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-cyan-700 dark:text-cyan-300 mb-1">
                  Número Plin
                </label>
                <input
                  type="tel"
                  inputMode="tel"
                  value={settingsPlin}
                  onChange={(e) => setSettingsPlin(e.target.value)}
                  placeholder="987654321"
                  className="w-full h-11 rounded-xl border border-[#E2E0D9] bg-[#F7F6F2] px-3 font-mono text-sm text-[#161916] focus:outline-none focus:border-cyan-600 dark:border-[#302A24] dark:bg-[#141210] dark:text-[#F5EFE4]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#3D6B35] dark:text-[#8BC082] mb-1">
                  WhatsApp de pedidos
                </label>
                <div className="relative">
                  <MessageCircle className="w-4 h-4 text-[#25D366] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    inputMode="tel"
                    value={settingsWhatsapp}
                    onChange={(e) => setSettingsWhatsapp(e.target.value)}
                    placeholder="987654321"
                    className="w-full h-11 rounded-xl border border-[#E2E0D9] bg-[#F7F6F2] pl-9 pr-3 font-mono text-sm text-[#161916] focus:outline-none focus:border-[#3D6B35] dark:border-[#302A24] dark:bg-[#141210] dark:text-[#F5EFE4]"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="min-h-[42px] rounded-xl bg-[#3D6B35] px-5 text-xs font-bold text-white hover:bg-[#2F5528] dark:bg-[#74A86B] dark:text-[#12100E] transition"
              >
                Guardar datos de pago y WhatsApp
              </button>
            </div>
          </form>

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
                      <td className="py-2.5 px-4">
                        <div className="font-medium">{formatPaymentMethod(ord.paymentMethod)}</div>
                        {ord.paymentMethod === 'yape_plin' && ord.paymentCode && (
                          <div className="font-mono text-[11px] font-bold text-[#6C3285] dark:text-[#C59CE0]">
                            Cód. #{ord.paymentCode}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums font-bold text-[#3D6B35] dark:text-[#74A86B]">
                        S/ {ord.total.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <button
                          onClick={() => openReceiptModal(ord)}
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

              {paymentMethod === 'yape_plin' && (
                <div className="space-y-2.5 rounded-2xl border border-[#7B3F9E]/25 bg-[#F6F1FA] p-4 dark:border-[#B582D6]/30 dark:bg-[#211828]">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="pos-yape-code"
                      className="text-xs font-bold text-[#5C2B78] dark:text-[#D5B2EA]"
                    >
                      Código de operación Yape / Plin *
                    </label>
                    <span className="text-[11px] font-medium text-[#7B5A8E] dark:text-[#B99CCA]">
                      4 dígitos
                    </span>
                  </div>

                  <div className="relative">
                    <div className="grid grid-cols-4 gap-2.5 pointer-events-none">
                      {[0, 1, 2, 3].map((slotIdx) => {
                        const char = cleanYapeCode[slotIdx] || '';
                        const isFocused = cleanYapeCode.length === slotIdx;
                        return (
                          <div
                            key={slotIdx}
                            className={`h-13 flex items-center justify-center rounded-xl border-2 font-mono text-2xl font-bold transition-colors ${
                              char
                                ? 'border-[#6C3285] bg-white text-[#2E133B] shadow-sm dark:border-[#B582D6] dark:bg-[#16101B] dark:text-[#F4ECFA]'
                                : isFocused
                                ? 'border-[#6C3285]/60 bg-white dark:border-[#B582D6]/60 dark:bg-[#16101B]'
                                : 'border-[#DECFE8] bg-white/70 text-[#A896B5] dark:border-[#3A2B45] dark:bg-[#16101B]/70'
                            }`}
                          >
                            {char || '·'}
                          </div>
                        );
                      })}
                    </div>
                    <input
                      id="pos-yape-code"
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      autoFocus
                      value={cleanYapeCode}
                      onChange={(e) =>
                        setYapePlinCode(e.target.value.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 4))
                      }
                      aria-label="Código de operación de 4 dígitos de Yape o Plin"
                      className="absolute inset-0 h-full w-full opacity-0 cursor-text"
                    />
                  </div>

                  <p className="text-center text-[11px] text-[#664A78] dark:text-[#C0A6D0]">
                    Ingresa los 4 dígitos de verificación que muestra el comprobante del cliente.
                  </p>
                </div>
              )}

              <button
                disabled={!isPaymentValid}
                onClick={handleValidatePayment}
                className="w-full min-h-[48px] flex items-center justify-center gap-2 rounded-xl bg-[#3D6B35] text-sm font-bold text-white hover:bg-[#2F5528] dark:bg-[#74A86B] dark:text-[#12100E] dark:hover:bg-[#84B87B] disabled:opacity-40 transition"
              >
                <CheckCircle2 className="w-5 h-5" />
                {paymentMethod === 'yape_plin' && cleanYapeCode.length < 4
                  ? 'Ingresa los 4 dígitos de Yape / Plin'
                  : 'Validar Cobro y Generar Ticket'}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* === HIGH-IMPACT SALES TICKET MODAL (PRINT + WHATSAPP) === */}
      <AnimatePresence>
        {receiptOrder && (() => {
          const ticketText = buildWhatsappTicketText(receiptOrder);
          const waDigits = normalizeWhatsappNumber(receiptWhatsappPhone);
          const waUrl = `https://wa.me/${waDigits}?text=${encodeURIComponent(ticketText)}`;
          const originLabel =
            receiptOrder.type === 'delivery'
              ? 'DELIVERY'
              : receiptOrder.tableNumber
              ? `MESA ${String(receiptOrder.tableNumber).padStart(2, '0')}`
              : 'MOSTRADOR';

          return (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto"
              onClick={() => setReceiptOrder(null)}
            >
              <motion.div
                initial={{ scale: 0.94, y: 12, opacity: 0 }}
                animate={{ scale: 1, y: 0, opacity: 1 }}
                exit={{ scale: 0.94, y: 12, opacity: 0 }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-[390px] my-auto overflow-hidden rounded-[26px] bg-[#FAF9F6] text-[#161916] shadow-2xl"
              >
                {/* Botanical Editorial Ticket Header */}
                <div className="relative bg-gradient-to-br from-[#1C2F1A] via-[#243D21] to-[#172415] px-6 pt-5 pb-6 text-[#FAF5EC]">
                  <button
                    type="button"
                    onClick={() => setReceiptOrder(null)}
                    aria-label="Cerrar ticket"
                    className="absolute top-3.5 right-3.5 h-8 w-8 flex items-center justify-center rounded-full bg-white/10 text-[#FAF5EC]/80 hover:bg-white/20 hover:text-white transition"
                  >
                    <X className="w-4 h-4" />
                  </button>

                  <div className="flex items-center justify-between gap-2 pr-8">
                    <SanaLogo size="md" tone="light" />
                    <span className="rounded-lg bg-[#E4B87E]/20 border border-[#E4B87E]/40 px-2.5 py-1 font-mono text-[11px] font-bold tracking-wider text-[#F0C995]">
                      {originLabel}
                    </span>
                  </div>

                  <p className="mt-2 text-[11px] tracking-wide text-[#CFE1CA]">
                    Café &amp; Brunch · Saludable · Natural · Delicioso
                  </p>

                  <div className="mt-4 flex items-end justify-between gap-3 border-t border-white/12 pt-3">
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-widest text-[#E4B87E]">
                        Comprobante de Venta
                      </p>
                      <p className="font-mono tabular-nums text-lg font-bold leading-tight">
                        {receiptOrder.code}
                      </p>
                    </div>
                    <div className="text-right text-[11px] text-[#DCE8D8]">
                      <p>
                        {new Date(receiptOrder.updatedAt || receiptOrder.createdAt).toLocaleDateString('es-PE', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </p>
                      <p className="font-mono tabular-nums">
                        {new Date(receiptOrder.updatedAt || receiptOrder.createdAt).toLocaleTimeString('es-PE', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Perforated Ticket Cut Divider */}
                <div className="relative h-5 bg-[#FAF9F6] flex items-center">
                  <span className="absolute -left-2.5 h-5 w-5 rounded-full bg-black/75" />
                  <div className="w-full border-t-2 border-dashed border-[#DFDCD3] mx-4" />
                  <span className="absolute -right-2.5 h-5 w-5 rounded-full bg-black/75" />
                </div>

                <div className="px-6 pb-6 space-y-4">
                  {/* Customer Info Row */}
                  <div className="flex items-start justify-between gap-3 rounded-2xl bg-[#F0EEE8] px-3.5 py-2.5 text-xs">
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-[#626661]">
                        Cliente
                      </p>
                      <p className="font-bold text-[#161916] truncate">
                        {receiptOrder.customerName || 'Cliente'}
                      </p>
                      {receiptOrder.deliveryInfo?.address && (
                        <p className="text-[11px] text-[#525651] truncate mt-0.5">
                          {receiptOrder.deliveryInfo.address}
                        </p>
                      )}
                    </div>
                    {(receiptOrder.deliveryInfo?.phone || receiptOrder.customerPhone) && (
                      <div className="text-right shrink-0">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-[#626661]">
                          Teléfono
                        </p>
                        <p className="font-mono text-[11px] font-semibold text-[#161916]">
                          {receiptOrder.deliveryInfo?.phone || receiptOrder.customerPhone}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Itemized Breakdown */}
                  <div className="space-y-2.5 max-h-48 overflow-y-auto pr-1">
                    {receiptOrder.items.map((item) => {
                      const unit = item.unitPrice + item.extras.reduce((s, e) => s + e.price, 0);
                      return (
                        <div key={item.cartId} className="flex items-start justify-between gap-3 text-xs">
                          <div className="min-w-0">
                            <p className="font-semibold text-[#161916] leading-snug">
                              <span className="inline-block min-w-[22px] font-mono font-bold text-[#3D6B35]">
                                {item.quantity}x
                              </span>
                              {item.name}
                              {item.baseChoice ? ` (${item.baseChoice})` : ''}
                            </p>
                            {item.extras.length > 0 && (
                              <p className="pl-[22px] text-[10px] text-[#A66A29]">
                                {item.extras.map((e) => e.label).join(' · ')}
                              </p>
                            )}
                          </div>
                          <span className="font-mono tabular-nums font-bold text-[#161916] shrink-0">
                            S/ {(unit * item.quantity).toFixed(2)}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Total Hero Box */}
                  <div className="rounded-2xl border border-[#CBE0C5] bg-[#F2F7F0] p-4 space-y-2">
                    {receiptOrder.discountPercent > 0 && (
                      <div className="flex justify-between text-xs text-[#525651]">
                        <span>Subtotal ({receiptOrder.discountPercent}% desc.)</span>
                        <span className="font-mono tabular-nums line-through">
                          S/ {receiptOrder.subtotal.toFixed(2)}
                        </span>
                      </div>
                    )}
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#2E5428]">
                        Total Pagado
                      </span>
                      <span className="font-mono tabular-nums text-2xl font-extrabold text-[#1D3E19]">
                        S/ {receiptOrder.total.toFixed(2)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-[#CBE0C5] pt-2 text-xs">
                      <span className="font-medium text-[#525651]">Método de pago</span>
                      <span className="inline-flex items-center gap-1.5 font-bold text-[#161916]">
                        {formatPaymentMethod(receiptOrder.paymentMethod)}
                        {receiptOrder.paymentMethod === 'yape_plin' && receiptOrder.paymentCode && (
                          <span className="rounded-md bg-[#6C3285] px-2 py-0.5 font-mono text-[11px] font-bold text-white tracking-wider">
                            #{receiptOrder.paymentCode}
                          </span>
                        )}
                      </span>
                    </div>

                    {receiptOrder.changeAmount !== undefined && receiptOrder.changeAmount > 0 && (
                      <div className="flex justify-between text-xs text-[#525651]">
                        <span>Vuelto entregado</span>
                        <span className="font-mono tabular-nums font-bold text-[#A66A29]">
                          S/ {receiptOrder.changeAmount.toFixed(2)}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Brand Thank You + Mini Catalog QR */}
                  <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#F0EEE8]/70 px-3.5 py-2.5">
                    <div className="min-w-0">
                      <p className="font-display text-xs font-bold text-[#161916]">
                        ¡Gracias por tu visita!
                      </p>
                      <p className="text-[10px] text-[#5A5E59] leading-snug mt-0.5">
                        Escanea para ver la carta o vuelve pronto por tu brunch favorito.
                      </p>
                    </div>
                    <div className="rounded-lg bg-white p-1.5 shrink-0 shadow-sm">
                      <QRCodeSVG value={generalCatalogUrl} size={46} level="M" />
                    </div>
                  </div>

                  {/* Send Ticket via WhatsApp */}
                  <div className="space-y-2 border-t border-[#E2E0D9] pt-3">
                    <label
                      htmlFor="receipt-wa-phone"
                      className="block text-[11px] font-semibold text-[#525651]"
                    >
                      Enviar ticket por WhatsApp
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="receipt-wa-phone"
                        type="tel"
                        inputMode="tel"
                        value={receiptWhatsappPhone}
                        onChange={(e) => setReceiptWhatsappPhone(e.target.value)}
                        placeholder="Ej. 987 654 321"
                        className="flex-1 min-w-0 h-11 rounded-xl border border-[#DFDCD3] bg-white px-3 font-mono text-xs font-semibold text-[#161916] placeholder:text-[#8E928C] focus:border-[#25D366] focus:outline-none"
                      />
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1EA851] px-4 text-xs font-bold text-white shadow-sm hover:bg-[#199145] transition whitespace-nowrap shrink-0"
                      >
                        <MessageCircle className="w-4 h-4" />
                        <span>Enviar WSP</span>
                      </a>
                    </div>
                  </div>

                  {/* Utility Actions */}
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(ticketText);
                        setCopiedReceipt(true);
                        window.setTimeout(() => setCopiedReceipt(false), 2000);
                      }}
                      className="min-h-[42px] flex items-center justify-center gap-1.5 rounded-xl border border-[#DFDCD3] bg-white text-xs font-semibold text-[#161916] hover:bg-[#F0EEE8] transition"
                    >
                      {copiedReceipt ? <Check className="w-3.5 h-3.5 text-[#3D6B35]" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedReceipt ? 'Copiado' : 'Copiar'}
                    </button>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="min-h-[42px] flex items-center justify-center gap-1.5 rounded-xl bg-[#161916] text-xs font-semibold text-white hover:bg-[#2A2F2A] transition"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      Imprimir
                    </button>
                    <button
                      type="button"
                      onClick={() => setReceiptOrder(null)}
                      className="min-h-[42px] rounded-xl border border-[#DFDCD3] bg-[#F0EEE8] text-xs font-semibold text-[#161916] hover:bg-[#E4E1D9] transition"
                    >
                      Cerrar
                    </button>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          );
        })()}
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
