import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  BellRing,
  Bike,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Copy,
  MapPin,
  MessageCircle,
  Minus,
  Plus,
  QrCode,
  Receipt,
  Search,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Store,
  Trash2,
  X,
} from 'lucide-react';
import { DEFAULT_BUSINESS_SETTINGS, MILK_EXTRAS } from '../data/menuData';
import { useStore } from '../context/StoreContext';
import type { CartItem, MenuExtraOption, MenuItem, Order, PaymentMethod } from '../types';
import { FoodImage } from './FoodImage';
import { MesaCheckinView, type VerifiedMesaSession } from './MesaCheckinView';
import { PWAInstallButton } from './PWAComponents';
import { SanaLogo } from './SanaLogo';
import { ThemeToggle } from './ThemeToggle';

const MESA_SESSION_KEY = 'sana_verified_mesa_session_v1';

interface CatalogViewProps {
  mode: 'mesa' | 'delivery';
  tableNumber?: number;
  tableCode?: string;
  onExitToPortal: () => void;
}

const CATEGORIES = [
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

export const CatalogView: React.FC<CatalogViewProps> = ({
  mode,
  tableNumber,
  tableCode,
  onExitToPortal,
}) => {
  const { state, createOrder, updateTableStatus } = useStore();
  const [selectedCategory, setSelectedCategory] = useState('Todos');
  const [searchQuery, setSearchQuery] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [activeItem, setActiveItem] = useState<MenuItem | null>(null);
  const [showCartSheet, setShowCartSheet] = useState(false);
  const [checkoutStep, setCheckoutStep] = useState<'cart' | 'details' | 'review'>('cart');
  const [showOrderStatusSheet, setShowOrderStatusSheet] = useState(false);
  const [lastPlacedOrderId, setLastPlacedOrderId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [verifiedMesaSession, setVerifiedMesaSession] = useState<VerifiedMesaSession | null>(() => {
    if (mode !== 'mesa') return null;
    try {
      const saved = sessionStorage.getItem(MESA_SESSION_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as VerifiedMesaSession;
        if (parsed?.tableNumber && parsed?.customerName && parsed?.customerPhone) {
          if (!tableNumber || parsed.tableNumber === tableNumber) {
            return parsed;
          }
        }
      }
    } catch {
      // ignore sessionStorage errors
    }
    return null;
  });

  const [selectedLocalTable, setSelectedLocalTable] = useState<number | 'barra'>(
    verifiedMesaSession?.tableNumber ?? tableNumber ?? 'barra'
  );

  useEffect(() => {
    if (verifiedMesaSession) {
      setSelectedLocalTable(verifiedMesaSession.tableNumber);
    } else if (tableNumber) {
      setSelectedLocalTable(tableNumber);
    }
  }, [tableNumber, verifiedMesaSession]);

  const [customQty, setCustomQty] = useState(1);
  const [customBase, setCustomBase] = useState<'Pancakes' | 'Waffles'>('Pancakes');
  const [customExtras, setCustomExtras] = useState<MenuExtraOption[]>([]);
  const [customNotes, setCustomNotes] = useState('');

  const [customerName, setCustomerName] = useState(verifiedMesaSession?.customerName || '');
  const [phone, setPhone] = useState(verifiedMesaSession?.customerPhone || '');
  const [district, setDistrict] = useState('');
  const [address, setAddress] = useState('');
  const [reference, setReference] = useState('');
  const [deliveryPayment, setDeliveryPayment] = useState<PaymentMethod>('yape_plin');
  const [deliveryWallet, setDeliveryWallet] = useState<'yape' | 'plin'>('yape');
  const [copiedPaymentNumber, setCopiedPaymentNumber] = useState(false);
  const [lastDeliveryWallet, setLastDeliveryWallet] = useState<'yape' | 'plin'>('yape');
  const [submitting, setSubmitting] = useState(false);

  const businessSettings = state.settings || DEFAULT_BUSINESS_SETTINGS;

  const formatWhatsappPhone = (raw: string) => {
    const digits = raw.replace(/\D/g, '');
    if (!digits) return '';
    return digits.length === 9 ? `51${digits}` : digits;
  };

  const getWalletDetails = (wallet: 'yape' | 'plin') => ({
    label: wallet === 'yape' ? 'Yape' : 'Plin',
    number: wallet === 'yape' ? businessSettings.yapeNumber : businessSettings.plinNumber,
    holder: businessSettings.accountHolder || businessSettings.businessName,
  });

  const handleCopyPaymentNumber = async (num: string) => {
    const clean = num.trim();
    if (!clean) return;
    try {
      await navigator.clipboard.writeText(clean);
    } catch {
      // Fallback for older browsers/webviews
      const input = document.createElement('input');
      input.value = clean;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
    }
    setCopiedPaymentNumber(true);
    showToast('Número copiado para pagar');
    window.setTimeout(() => setCopiedPaymentNumber(false), 2400);
  };

  const buildOrderWhatsappUrl = (order: Order, wallet: 'yape' | 'plin') => {
    const targetPhone = formatWhatsappPhone(businessSettings.whatsappPhone);
    const itemsLines = order.items.map((item) => {
      const unit = item.unitPrice + item.extras.reduce((s, e) => s + e.price, 0);
      const extrasText = item.extras.length > 0 ? ` (${item.extras.map((e) => e.label).join(', ')})` : '';
      const baseText = item.baseChoice ? ` - ${item.baseChoice}` : '';
      const notesText = item.notes ? `\n   Nota: ${item.notes}` : '';
      return `• ${item.quantity}x ${item.name}${baseText}${extrasText} — S/ ${(unit * item.quantity).toFixed(2)}${notesText}`;
    });

    const walletInfo = getWalletDetails(wallet);
    const paymentLine =
      order.paymentMethod === 'efectivo'
        ? 'Efectivo contra entrega'
        : `${walletInfo.label} (${walletInfo.number})`;

    const lines = [
      `Hola *${businessSettings.businessName}*, quiero confirmar mi pedido *Delivery*`,
      '',
      `*Pedido:* ${order.code}`,
      `*Cliente:* ${order.deliveryInfo?.customerName || order.customerName || '-'}`,
      `*Celular:* ${order.deliveryInfo?.phone || order.customerPhone || '-'}`,
      `*Dirección:* ${order.deliveryInfo?.address || '-'}`,
      order.deliveryInfo?.reference ? `*Referencia:* ${order.deliveryInfo.reference}` : null,
      '',
      '*Detalle:*',
      ...itemsLines,
      '',
      `*Total a pagar:* S/ ${order.total.toFixed(2)}`,
      `*Método de pago:* ${paymentLine}`,
      '',
      order.paymentMethod === 'efectivo'
        ? 'Pagaré en efectivo al recibir mi pedido.'
        : 'En breve envío captura del pago.',
    ].filter((line): line is string => line !== null);

    return `https://wa.me/${targetPhone}?text=${encodeURIComponent(lines.join('\n'))}`;
  };

  const handleMesaVerified = (session: VerifiedMesaSession) => {
    setVerifiedMesaSession(session);
    setSelectedLocalTable(session.tableNumber);
    setCustomerName(session.customerName);
    setPhone(session.customerPhone);
    try {
      sessionStorage.setItem(MESA_SESSION_KEY, JSON.stringify(session));
    } catch {
      // ignore sessionStorage errors
    }
  };

  const featuredItems = useMemo(() => state.menu.filter((m) => m.featured && m.available), [state.menu]);
  const [heroIdx, setHeroIdx] = useState(0);

  useEffect(() => {
    if (featuredItems.length <= 1) return;
    const timer = setInterval(() => {
      setHeroIdx((prev) => (prev + 1) % featuredItems.length);
    }, 5500);
    return () => clearInterval(timer);
  }, [featuredItems.length]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3200);
  };

  const activeTableNum = typeof selectedLocalTable === 'number' ? selectedLocalTable : undefined;
  const currentTable = activeTableNum ? state.tables.find((t) => t.number === activeTableNum) : undefined;

  const trackedOrder: Order | undefined = useMemo(() => {
    if (lastPlacedOrderId) {
      return state.orders.find((o) => o.id === lastPlacedOrderId);
    }
    if (mode === 'mesa' && activeTableNum) {
      if (currentTable?.currentOrderId) {
        return state.orders.find((o) => o.id === currentTable.currentOrderId);
      }
      return state.orders.find(
        (o) =>
          o.type === 'mesa' &&
          o.tableNumber === activeTableNum &&
          o.paymentStatus === 'pendiente' &&
          o.status !== 'cancelado'
      );
    }
    return undefined;
  }, [mode, activeTableNum, currentTable, state.orders, lastPlacedOrderId]);

  const tableUnpaidOrders = useMemo(() => {
    if (mode !== 'mesa' || !activeTableNum) return [];
    return state.orders.filter(
      (o) =>
        o.type === 'mesa' &&
        o.tableNumber === activeTableNum &&
        o.paymentStatus === 'pendiente' &&
        o.status !== 'cancelado'
    );
  }, [mode, activeTableNum, state.orders]);

  const tableUnpaidTotal = useMemo(
    () => tableUnpaidOrders.reduce((sum, o) => sum + o.total, 0),
    [tableUnpaidOrders]
  );

  const isBillRequested = currentTable?.status === 'cuenta_pedida';

  const filteredMenu = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.menu.filter((item) => {
      if (!item.available) return false;
      const matchesCat = selectedCategory === 'Todos' || item.category === selectedCategory;
      const matchesQuery =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [state.menu, selectedCategory, searchQuery]);

  const openItemModal = (item: MenuItem) => {
    setActiveItem(item);
    setCustomQty(1);
    setCustomBase('Pancakes');
    setCustomExtras([]);
    setCustomNotes('');
  };

  const quickAddItem = (item: MenuItem, e: React.MouseEvent) => {
    e.stopPropagation();
    if (item.allowBaseChoice || item.allowMilkOptions) {
      openItemModal(item);
      return;
    }
    const cartEntry: CartItem = {
      cartId: `${item.id}-${Date.now()}`,
      menuItemId: item.id,
      name: item.name,
      unitPrice: item.price,
      quantity: 1,
      extras: [],
      category: item.category,
    };
    setCart((prev) => [...prev, cartEntry]);
    showToast(`${item.name} agregado`);
  };

  const confirmCustomItem = () => {
    if (!activeItem) return;
    const cartEntry: CartItem = {
      cartId: `${activeItem.id}-${Date.now()}`,
      menuItemId: activeItem.id,
      name: activeItem.name,
      unitPrice: activeItem.price,
      quantity: customQty,
      baseChoice: activeItem.allowBaseChoice ? customBase : undefined,
      extras: customExtras,
      notes: customNotes.trim() || undefined,
      category: activeItem.category,
    };
    setCart((prev) => [...prev, cartEntry]);
    setActiveItem(null);
    showToast(`${activeItem.name} agregado al carrito`);
  };

  const cartCount = cart.reduce((acc, item) => acc + item.quantity, 0);
  const cartTotal = cart.reduce((acc, item) => {
    const extrasSum = item.extras.reduce((eAcc, ex) => eAcc + ex.price, 0);
    return acc + (item.unitPrice + extrasSum) * item.quantity;
  }, 0);

  const updateCartQty = (cartId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => (c.cartId === cartId ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0)
    );
  };

  const openCartDrawer = () => {
    setCheckoutStep('cart');
    setShowCartSheet(true);
  };

  const handleSubmitOrder = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (cart.length === 0 || submitting) return;

    if (mode === 'delivery') {
      if (!customerName.trim() || phone.replace(/\D/g, '').length < 7 || !address.trim() || !district.trim()) {
        showToast('Completa tu nombre, celular, calle y distrito');
        return;
      }
      if (checkoutStep !== 'review') {
        setCheckoutStep('review');
        return;
      }
    }

    const isMesaOrder = mode === 'mesa' && typeof selectedLocalTable === 'number';

    if (isMesaOrder && (!customerName.trim() || phone.replace(/\D/g, '').length < 7)) {
      showToast('Completa tu nombre y teléfono para enviar el pedido');
      return;
    }

    setSubmitting(true);
    try {
      const created = await createOrder({
        type: mode === 'delivery' ? 'delivery' : isMesaOrder ? 'mesa' : 'pos',
        tableNumber: isMesaOrder ? selectedLocalTable : undefined,
        customerName:
          mode === 'delivery'
            ? customerName.trim()
            : isMesaOrder
            ? `${customerName.trim()} (Mesa ${String(selectedLocalTable).padStart(2, '0')})`
            : customerName.trim() || 'Pedido en Local (Barra)',
        customerPhone: mode === 'mesa' ? phone.trim() : undefined,
        deliveryInfo:
          mode === 'delivery'
            ? {
                customerName: customerName.trim(),
                phone: phone.trim(),
                address: `${address.trim()} — ${district.trim()}`,
                reference: reference.trim() || undefined,
              }
            : undefined,
        items: cart,
        subtotal: cartTotal,
        discountPercent: 0,
        total: cartTotal,
        status: 'pendiente',
        paymentStatus: 'pendiente',
        paymentMethod: mode === 'delivery' ? deliveryPayment : 'pendiente',
      });
      if (mode === 'delivery') {
        setLastDeliveryWallet(deliveryWallet);
      }
      setCart([]);
      setShowCartSheet(false);
      setCheckoutStep('cart');
      setLastPlacedOrderId(created.id);
      setShowOrderStatusSheet(true);
      showToast(
        mode === 'delivery'
          ? `Pedido ${created.code} listo — envíalo por WhatsApp`
          : `Pedido ${created.code} confirmado`,
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCallWaiter = async () => {
    if (!activeTableNum) return;
    await updateTableStatus(activeTableNum, 'llamando');
    showToast(`Mesero notificado para Mesa ${String(activeTableNum).padStart(2, '0')}`);
  };

  const handleRequestBill = async () => {
    if (!activeTableNum) return;
    await updateTableStatus(activeTableNum, 'cuenta_pedida');
    showToast(`Cuenta solicitada para Mesa ${String(activeTableNum).padStart(2, '0')}`);
  };

  const activeHero = featuredItems[heroIdx] || featuredItems[0];

  const statusSteps: { key: 'recibido' | 'listo'; label: string }[] = [
    { key: 'recibido', label: 'Recibido en cocina' },
    {
      key: 'listo',
      label: mode === 'delivery' ? 'Listo para despacho' : 'Preparado para llevar a mesa',
    },
  ];

  const getOrderStageLabel = (status: Order['status']) => {
    if (status === 'listo') return mode === 'delivery' ? 'Listo para despacho' : 'Listo para llevar';
    if (status === 'entregado') return mode === 'delivery' ? 'Entregado' : 'En tu mesa';
    return 'Recibido';
  };

  const getOrderStageIndex = (status: Order['status']) => {
    if (status === 'listo' || status === 'entregado') return 1;
    return 0;
  };

  // Require QR/code verification + name & phone before opening the table catalog
  if (mode === 'mesa' && !verifiedMesaSession) {
    return (
      <MesaCheckinView
        initialTableNumber={tableNumber}
        initialQrCode={tableCode}
        onVerified={handleMesaVerified}
        onBackToPortal={onExitToPortal}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F1F0EC] text-[#161916] dark:bg-[#12100E] dark:text-[#F5EFE4] pb-24 transition-colors duration-200">
      {/* Compact Sticky Top Bar */}
      <header className="sticky top-0 z-30 h-14 border-b border-black/[0.06] bg-[#F1F0EC]/92 dark:border-[#302A24] dark:bg-[#12100E]/92 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={onExitToPortal}
              className="min-h-[40px] min-w-[40px] -ml-1.5 flex items-center justify-center rounded-xl text-[#525651] hover:bg-[#E8E6E0] hover:text-[#161916] dark:text-[#A99F91] dark:hover:bg-[#1E1A17] dark:hover:text-[#F5EFE4] transition"
              aria-label="Volver al portal"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <SanaLogo size="sm" tone="auto" />
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0 min-w-0">
            {mode === 'mesa' ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3D6B35] dark:text-[#74A86B] whitespace-nowrap truncate">
                <QrCode className="w-3.5 h-3.5 shrink-0" />
                <span>{activeTableNum ? `Mesa ${String(activeTableNum).padStart(2, '0')}` : 'En Local'}</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#A66A29] dark:text-[#D8A468] whitespace-nowrap truncate">
                <Bike className="w-3.5 h-3.5 shrink-0" />
                <span>Delivery</span>
              </span>
            )}
            <ThemeToggle compact />
            <div className="hidden sm:block">
              <PWAInstallButton />
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 sm:px-6 pt-4">
        {/* Context Banner */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-transparent bg-white shadow-[0_2px_14px_rgba(22,25,22,0.05)] dark:border-[#302A24] dark:bg-[#1B1815] dark:shadow-none px-4 py-3">
          <div className="flex items-center gap-3 min-w-0">
            {mode === 'mesa' ? (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#3D6B35]/10 text-[#3D6B35] dark:bg-[#74A86B]/15 dark:text-[#74A86B]">
                <Store className="w-5 h-5" />
              </div>
            ) : (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#C07F38]/12 text-[#A66A29] dark:bg-[#D8A468]/15 dark:text-[#D8A468]">
                <Bike className="w-5 h-5" />
              </div>
            )}
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#161916] dark:text-[#F5EFE4] truncate">
                {mode === 'mesa'
                  ? activeTableNum
                    ? `${currentTable?.name || `Mesa ${activeTableNum}`} · ${currentTable?.zone || 'Salón'}`
                    : 'Pedido en Local'
                  : 'Pedido por Delivery'}
              </p>
              <p className="text-xs text-[#5A5E59] dark:text-[#A99F91] truncate">
                {trackedOrder
                  ? `Pedido ${trackedOrder.code} · ${getOrderStageLabel(trackedOrder.status)}${isBillRequested ? ' · Cuenta pedida' : ''}`
                  : mode === 'mesa' && verifiedMesaSession
                  ? `${verifiedMesaSession.customerName} · ${verifiedMesaSession.customerPhone}`
                  : '1. Selecciona tus productos  ·  2. Completa tu dirección en el carrito'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {trackedOrder && (
              <button
                onClick={() => setShowOrderStatusSheet(true)}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[#3D6B35]/30 bg-[#3D6B35]/10 px-3 py-2 text-xs font-semibold text-[#3D6B35] dark:border-[#74A86B]/30 dark:bg-[#74A86B]/15 dark:text-[#74A86B] transition whitespace-nowrap"
              >
                <Clock className="w-3.5 h-3.5" />
                Ver Estado
              </button>
            )}
            {mode === 'mesa' && activeTableNum && (
              <>
                <button
                  onClick={handleCallWaiter}
                  className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[#E2E0D9] bg-[#F7F6F2] px-3 py-2 text-xs font-medium hover:bg-[#E8E6E0] dark:border-[#302A24] dark:bg-[#231F1B] dark:hover:bg-[#2C2621] transition whitespace-nowrap"
                >
                  <BellRing className="w-3.5 h-3.5 text-[#C07F38] dark:text-[#D8A468]" />
                  Mesero
                </button>
                <button
                  onClick={handleRequestBill}
                  disabled={isBillRequested}
                  className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition whitespace-nowrap ${
                    isBillRequested
                      ? 'border border-sky-500/40 bg-sky-500/12 text-sky-700 dark:text-sky-300'
                      : tableUnpaidOrders.length > 0
                      ? 'bg-[#3D6B35] text-white hover:bg-[#2F5528] dark:bg-[#74A86B] dark:text-[#12100E]'
                      : 'border border-[#E2E0D9] bg-[#F7F6F2] hover:bg-[#E8E6E0] dark:border-[#302A24] dark:bg-[#231F1B] dark:hover:bg-[#2C2621]'
                  }`}
                >
                  <Receipt className="w-3.5 h-3.5" />
                  {isBillRequested ? 'Cuenta pedida' : 'Pedir cuenta'}
                </button>
              </>
            )}
          </div>
        </div>

        {/* Featured Spotlight Banner (uses intentional dark photo scrim for readability) */}
        {activeHero && !searchQuery && selectedCategory === 'Todos' && (
          <section className="relative mb-6 overflow-hidden rounded-3xl border border-[#E2E0D9] dark:border-[#302A24] bg-[#1B1815]">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeHero.id}
                initial={{ opacity: 0.4, scale: 1.03 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0.4 }}
                transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                className="relative h-64 sm:h-80 w-full"
              >
                <FoodImage
                  src={activeHero.image}
                  alt={activeHero.name}
                  category={activeHero.category}
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#100E0C]/92 via-[#100E0C]/35 to-transparent" />
                <div className="absolute inset-0 bg-gradient-to-r from-[#100E0C]/72 via-[#100E0C]/20 to-transparent" />

                <div className="absolute inset-x-0 bottom-0 p-5 sm:p-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div className="max-w-xl">
                    <p className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#B3E0AA] drop-shadow-sm">
                      <Sparkles className="w-4 h-4" />
                      Destacado · {activeHero.category}
                    </p>
                    <h2 className="mt-1 font-display text-2xl sm:text-4xl font-extrabold text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)] [text-wrap:balance]">
                      {activeHero.name}
                    </h2>
                    <p className="mt-1.5 text-sm sm:text-[15px] font-medium text-[#F5EFE4]/95 line-clamp-2 drop-shadow-sm">
                      {activeHero.description}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono text-2xl font-extrabold text-white drop-shadow-sm">
                      S/ {activeHero.price.toFixed(2)}
                    </span>
                    <button
                      onClick={() => openItemModal(activeHero)}
                      className="min-h-[46px] inline-flex items-center gap-2 rounded-xl bg-[#74A86B] px-5 py-2.5 text-sm font-extrabold text-[#12100E] hover:bg-[#84B87B] active:scale-95 transition whitespace-nowrap shadow-lg"
                    >
                      Ordenar
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>

            <div className="absolute top-4 right-4 flex gap-1.5">
              {featuredItems.map((item, idx) => (
                <button
                  key={item.id}
                  onClick={() => setHeroIdx(idx)}
                  aria-label={`Ver ${item.name}`}
                  className={`h-2 rounded-full transition-all ${
                    idx === heroIdx ? 'w-7 bg-[#8BC082]' : 'w-2.5 bg-white/55 hover:bg-white/80'
                  }`}
                />
              ))}
            </div>
          </section>
        )}

        {/* Search + Category Segmented Filter Bar */}
        <div className="space-y-3 mb-6">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#5A5E59] dark:text-[#A99F91]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar matcha, fit pancakes, focaccia, pizza..."
              className="w-full h-12 rounded-xl border border-black/[0.08] bg-white pl-10 pr-10 text-sm sm:text-[15px] font-medium text-[#161916] shadow-[0_1px_8px_rgba(22,25,22,0.04)] placeholder:text-[#6B6F6A] focus:border-[#3D6B35] focus:shadow-[0_2px_12px_rgba(61,107,53,0.12)] dark:border-[#302A24] dark:bg-[#1B1815] dark:text-[#FAF5EC] dark:placeholder:text-[#8E8376] dark:focus:border-[#74A86B] dark:shadow-none focus:outline-none transition"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-[#5A5E59] hover:text-[#161916] dark:text-[#A99F91] dark:hover:text-white"
                aria-label="Limpiar búsqueda"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {CATEGORIES.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`min-h-[42px] shrink-0 rounded-xl px-4 py-2 text-[13px] font-bold transition whitespace-nowrap ${
                    active
                      ? 'bg-[#161916] text-white shadow-[0_4px_12px_rgba(22,25,22,0.18)] dark:bg-[#F5EFE4] dark:text-[#12100E] dark:shadow-sm'
                      : 'border border-black/[0.07] bg-white text-[#3F433E] shadow-[0_1px_4px_rgba(22,25,22,0.04)] hover:bg-[#E8E6E0] hover:text-[#161916] dark:border-[#302A24] dark:bg-[#1B1815] dark:text-[#CFC5B8] dark:shadow-none dark:hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        {/* Los Favoritos Rail (shown after selecting Local or Delivery) */}
        {featuredItems.length > 0 && selectedCategory === 'Todos' && !searchQuery && (
          <section className="mb-7">
            <div className="flex items-center justify-between mb-3.5">
              <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#161916] dark:text-[#FAF5EC]">
                Los favoritos de Sana
              </h2>
              <span className="text-xs sm:text-sm font-semibold text-[#525651] dark:text-[#CFC5B8]">
                Más pedidos
              </span>
            </div>
            <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2 snap-x">
              {featuredItems.map((item) => (
                <button
                  key={`fav-${item.id}`}
                  onClick={() => openItemModal(item)}
                  className="group w-64 sm:w-72 shrink-0 snap-start overflow-hidden rounded-2xl border border-black/[0.06] bg-white shadow-[0_4px_18px_rgba(22,25,22,0.08)] hover:shadow-[0_12px_28px_rgba(22,25,22,0.14)] hover:-translate-y-0.5 dark:border-[#302A24] dark:bg-[#1B1815] dark:shadow-none dark:hover:border-[#74A86B] text-left transition-all duration-200"
                >
                  <div className="relative h-44 sm:h-48 w-full overflow-hidden bg-[#E8E6E0] dark:bg-[#26211D]">
                    <FoodImage
                      src={item.image}
                      alt={item.name}
                      category={item.category}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                  <div className="p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wide text-[#3D6B35] dark:text-[#8BC082] truncate">
                        {item.category}
                      </span>
                      <span className="font-mono text-sm sm:text-base font-extrabold text-[#161916] dark:text-[#FAF5EC] shrink-0">
                        S/ {item.price.toFixed(2)}
                      </span>
                    </div>
                    <p className="mt-1 font-display text-base sm:text-[17px] font-extrabold text-[#161916] dark:text-[#FAF5EC] truncate">
                      {item.name}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Menu Grid */}
        {filteredMenu.length === 0 ? (
          <div className="rounded-2xl border border-transparent bg-white shadow-[0_2px_14px_rgba(22,25,22,0.06)] dark:border-[#302A24] dark:bg-[#1B1815] dark:shadow-none p-10 text-center">
            <p className="font-display text-lg font-semibold">Sin coincidencias en la carta</p>
            <p className="mt-1 text-sm text-[#5A5E59] dark:text-[#A99F91]">
              Prueba buscando otro ingrediente o cambia de categoría.
            </p>
            <button
              onClick={() => {
                setSelectedCategory('Todos');
                setSearchQuery('');
              }}
              className="mt-4 min-h-[44px] rounded-xl bg-[#161916] text-white hover:bg-[#3D6B35] dark:bg-[#29241F] dark:text-[#F5EFE4] px-4 py-2 text-xs font-semibold transition"
            >
              Ver toda la carta
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredMenu.map((item) => (
              <motion.article
                key={item.id}
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25 }}
                onClick={() => openItemModal(item)}
                className="group flex flex-col cursor-pointer overflow-hidden rounded-2xl border border-black/[0.06] bg-white shadow-[0_4px_18px_rgba(22,25,22,0.07)] hover:shadow-[0_14px_32px_rgba(22,25,22,0.13)] hover:-translate-y-0.5 dark:border-[#302A24] dark:bg-[#1B1815] dark:shadow-none dark:hover:border-[#74A86B] transition-all duration-200"
              >
                <div className="relative h-52 sm:h-56 w-full shrink-0 overflow-hidden bg-[#E8E6E0] dark:bg-[#26211D]">
                  <FoodImage
                    src={item.image}
                    alt={item.name}
                    category={item.category}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  {item.badge && (
                    <span className="absolute bottom-3 left-3 rounded-lg bg-black/68 px-2.5 py-1 text-xs font-bold text-white backdrop-blur-md shadow-sm">
                      {item.badge}
                    </span>
                  )}
                </div>

                <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide text-[#3D6B35] dark:text-[#8BC082] truncate">
                      {item.category}
                    </p>
                    <h3 className="mt-1 font-display text-lg sm:text-[19px] font-extrabold leading-snug text-[#161916] dark:text-[#FAF5EC] line-clamp-2">
                      {item.name}
                    </h3>
                    <p className="mt-1.5 text-[13px] sm:text-sm font-medium text-[#3F433E] dark:text-[#D5CBC0] line-clamp-2 leading-relaxed">
                      {item.description}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-3 pt-3 border-t border-black/[0.06] dark:border-[#2C2621]">
                    <span className="font-mono text-lg sm:text-xl font-extrabold tracking-tight text-[#161916] dark:text-[#FAF5EC]">
                      S/ {item.price.toFixed(2)}
                    </span>
                    <button
                      onClick={(e) => quickAddItem(item, e)}
                      className="min-h-[42px] inline-flex items-center justify-center rounded-xl bg-[#3D6B35] text-white shadow-[0_4px_12px_rgba(61,107,53,0.28)] hover:bg-[#2F5528] dark:bg-[#74A86B] dark:text-[#12100E] dark:shadow-none dark:hover:bg-[#84B87B] active:scale-95 transition px-4 gap-1.5 text-xs sm:text-sm font-extrabold"
                      aria-label={`Agregar ${item.name}`}
                    >
                      <Plus className="w-4 h-4 stroke-[2.75]" />
                      <span>Agregar</span>
                    </button>
                  </div>
                </div>
              </motion.article>
            ))}
          </div>
        )}
      </main>

      {/* Sticky Bottom Cart CTA Bar */}
      <AnimatePresence>
        {cartCount > 0 && (
          <motion.div
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="fixed bottom-0 inset-x-0 z-40 p-3 pb-safe bg-gradient-to-t from-[#F1F0EC] via-[#F1F0EC]/95 to-transparent dark:from-[#12100E] dark:via-[#12100E]/95"
          >
            <div className="mx-auto max-w-2xl">
              <button
                onClick={openCartDrawer}
                className="w-full min-h-[52px] flex items-center justify-between rounded-2xl bg-[#3D6B35] px-5 py-3 text-white shadow-xl shadow-[#161916]/15 hover:bg-[#2F5528] dark:bg-[#74A86B] dark:text-[#12100E] dark:hover:bg-[#84B87B] active:scale-[0.99] transition"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-black/15 font-mono text-xs font-bold">
                    {cartCount}
                  </div>
                  <span className="text-sm font-bold">
                    {mode === 'delivery'
                      ? 'Ver carrito · Continuar envío'
                      : activeTableNum
                      ? `Ver pedido · Mesa ${String(activeTableNum).padStart(2, '0')}`
                      : 'Ver pedido · Elegir mesa o barra'}
                  </span>
                </div>
                <span className="font-mono text-base font-bold">S/ {cartTotal.toFixed(2)}</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Toast Notification */}
      <AnimatePresence>
        {toastMsg && (
          <motion.div
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            className="fixed top-16 left-1/2 z-50 -translate-x-1/2 rounded-xl border border-[#3D6B35]/30 bg-[#FFFFFF] px-4 py-2.5 text-xs font-semibold text-[#3D6B35] dark:border-[#74A86B]/30 dark:bg-[#1B1815] dark:text-[#74A86B] shadow-2xl whitespace-nowrap"
          >
            {toastMsg}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Item Customization Bottom Sheet / Modal */}
      <AnimatePresence>
        {activeItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4"
            onClick={() => setActiveItem(null)}
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 320 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-t-3xl sm:rounded-3xl border border-[#E2E0D9] bg-[#FFFFFF] dark:border-[#302A24] dark:bg-[#1B1815] overflow-hidden shadow-2xl max-h-[90vh] flex flex-col"
            >
              <div className="relative h-60 sm:h-64 w-full shrink-0 bg-[#E8E6E0] dark:bg-[#26211D]">
                <FoodImage
                  src={activeItem.image}
                  alt={activeItem.name}
                  category={activeItem.category}
                  className="h-full w-full object-cover"
                />
                <button
                  onClick={() => setActiveItem(null)}
                  className="absolute top-3 right-3 min-h-[42px] min-w-[42px] flex items-center justify-center rounded-full bg-black/68 text-white backdrop-blur-md hover:bg-black/85 transition shadow-md"
                  aria-label="Cerrar detalle"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-5">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wide text-[#3D6B35] dark:text-[#8BC082]">
                    {activeItem.section} · {activeItem.category}
                  </p>
                  <div className="mt-1 flex items-start justify-between gap-3">
                    <h3 className="font-display text-2xl font-extrabold leading-tight text-[#161916] dark:text-[#FAF5EC]">
                      {activeItem.name}
                    </h3>
                    <span className="font-mono text-xl font-extrabold text-[#161916] dark:text-[#FAF5EC] shrink-0">
                      S/ {activeItem.price.toFixed(2)}
                    </span>
                  </div>
                  <p className="mt-2 text-sm sm:text-[15px] font-medium text-[#3F433E] dark:text-[#D5CBC0] leading-relaxed">
                    {activeItem.description}
                  </p>
                </div>

                {activeItem.allowBaseChoice && (
                  <div>
                    <p className="text-xs font-semibold text-[#525651] dark:text-[#A99F91] mb-2">
                      Elige la presentación
                    </p>
                    <div className="grid grid-cols-2 gap-2.5">
                      {(['Pancakes', 'Waffles'] as const).map((choice) => (
                        <button
                          key={choice}
                          onClick={() => setCustomBase(choice)}
                          className={`min-h-[44px] rounded-xl border text-sm font-semibold transition ${
                            customBase === choice
                              ? 'border-[#3D6B35] bg-[#3D6B35]/12 text-[#3D6B35] dark:border-[#74A86B] dark:bg-[#74A86B]/15 dark:text-[#74A86B]'
                              : 'border-[#E2E0D9] bg-[#F7F6F2] text-[#525651] dark:border-[#302A24] dark:bg-[#141210] dark:text-[#A99F91]'
                          }`}
                        >
                          {choice}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {activeItem.allowMilkOptions && (
                  <div>
                    <p className="text-xs font-semibold text-[#525651] dark:text-[#A99F91] mb-2">
                      Opciones de leche (Opcional)
                    </p>
                    <div className="space-y-2">
                      {MILK_EXTRAS.map((extra) => {
                        const checked = customExtras.some((e) => e.id === extra.id);
                        return (
                          <button
                            key={extra.id}
                            onClick={() =>
                              setCustomExtras((prev) =>
                                checked ? prev.filter((e) => e.id !== extra.id) : [extra]
                              )
                            }
                            className={`w-full min-h-[44px] flex items-center justify-between rounded-xl border px-3.5 text-sm transition ${
                              checked
                                ? 'border-[#3D6B35] bg-[#3D6B35]/12 font-semibold dark:border-[#74A86B] dark:bg-[#74A86B]/15'
                                : 'border-[#E2E0D9] bg-[#F7F6F2] dark:border-[#302A24] dark:bg-[#141210]'
                            }`}
                          >
                            <span>{extra.label}</span>
                            <span className="font-mono text-xs text-[#3D6B35] dark:text-[#74A86B]">
                              + S/ {extra.price.toFixed(2)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-[#525651] dark:text-[#A99F91] mb-2">
                    Notas para cocina / barista
                  </label>
                  <input
                    type="text"
                    value={customNotes}
                    onChange={(e) => setCustomNotes(e.target.value)}
                    placeholder="Ej. Sin nueces, poco hielo, bien tostado..."
                    className="w-full h-11 rounded-xl border border-[#E2E0D9] bg-[#F7F6F2] px-3.5 text-sm placeholder:text-[#8E8273] focus:border-[#3D6B35] dark:border-[#302A24] dark:bg-[#141210] dark:placeholder:text-[#786F64] dark:focus:border-[#74A86B] focus:outline-none"
                  />
                </div>
              </div>

              <div className="border-t border-[#E2E0D9] dark:border-[#302A24] p-4 flex items-center gap-3 bg-[#F7F6F2] dark:bg-[#161311]">
                <div className="flex items-center rounded-xl border border-[#E2E0D9] bg-[#FFFFFF] dark:border-[#302A24] dark:bg-[#1B1815]">
                  <button
                    onClick={() => setCustomQty((q) => Math.max(1, q - 1))}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center"
                    aria-label="Disminuir cantidad"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-7 text-center font-mono text-sm font-bold">{customQty}</span>
                  <button
                    onClick={() => setCustomQty((q) => q + 1)}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center"
                    aria-label="Aumentar cantidad"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <button
                  onClick={confirmCustomItem}
                  className="flex-1 min-h-[44px] flex items-center justify-between rounded-xl bg-[#3D6B35] px-4 text-sm font-bold text-white hover:bg-[#2F5528] dark:bg-[#74A86B] dark:text-[#12100E] dark:hover:bg-[#84B87B] active:scale-[0.98] transition"
                >
                  <span>Agregar</span>
                  <span className="font-mono">
                    S/ {((activeItem.price + customExtras.reduce((s, e) => s + e.price, 0)) * customQty).toFixed(2)}
                  </span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 2-Step Cart & Shipping/Table Checkout Sheet */}
      <AnimatePresence>
        {showCartSheet && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4"
            onClick={() => setShowCartSheet(false)}
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 320 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl border border-[#E2E0D9] bg-[#FFFFFF] dark:border-[#302A24] dark:bg-[#1B1815] shadow-2xl max-h-[90vh] flex flex-col"
            >
              <div className="w-10 h-1.5 bg-[#E2E0D9] dark:bg-[#302A24] rounded-full mx-auto mt-3 sm:hidden" />

              <div className="flex items-center justify-between border-b border-[#E2E0D9] dark:border-[#302A24] px-5 py-4">
                <div className="flex items-center gap-2.5">
                  {checkoutStep !== 'cart' ? (
                    <button
                      type="button"
                      onClick={() => setCheckoutStep(checkoutStep === 'review' ? 'details' : 'cart')}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl bg-[#E8E6E0] dark:bg-[#29241F]"
                      aria-label="Volver al paso anterior"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                  ) : (
                    <ShoppingBag className="w-5 h-5 text-[#3D6B35] dark:text-[#74A86B]" />
                  )}
                  <div>
                    <h3 className="font-display text-lg font-bold">
                      {checkoutStep === 'cart'
                        ? 'Tu Carrito'
                        : checkoutStep === 'review'
                        ? 'Revisar Pedido y Pago'
                        : mode === 'delivery'
                        ? 'Datos de Envío'
                        : 'Confirmar Ubicación en Local'}
                    </h3>
                    <p className="text-[11px] text-[#5A5E59] dark:text-[#A99F91]">
                      {mode === 'delivery'
                        ? checkoutStep === 'cart'
                          ? `Paso 1 de 3 · ${cartCount} productos seleccionados`
                          : checkoutStep === 'details'
                          ? 'Paso 2 de 3 · Tu dirección y método de pago'
                          : 'Paso 3 de 3 · Revisa tus datos y realiza tu pago'
                        : checkoutStep === 'cart'
                        ? `Paso 1 de 2 · ${cartCount} productos seleccionados`
                        : 'Paso 2 de 2 · Indica tu mesa o recoge en barra'}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setShowCartSheet(false)}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#5A5E59] hover:bg-[#E8E6E0] dark:text-[#A99F91] dark:hover:bg-[#29241F]"
                  aria-label="Cerrar carrito"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {checkoutStep === 'cart' ? (
                <div className="flex-1 overflow-y-auto p-5 space-y-4">
                  {cart.length === 0 ? (
                    <div className="py-10 text-center text-[#5A5E59] dark:text-[#A99F91] text-sm">
                      Tu carrito está vacío.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {cart.map((item) => {
                        const unit = item.unitPrice + item.extras.reduce((s, e) => s + e.price, 0);
                        return (
                          <div
                            key={item.cartId}
                            className="flex items-start justify-between gap-3 rounded-2xl border border-[#E2E0D9] bg-[#F7F6F2] dark:border-[#302A24] dark:bg-[#141210] p-3.5"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="font-display text-sm font-bold">
                                {item.name}
                                {item.baseChoice ? ` (${item.baseChoice})` : ''}
                              </p>
                              {item.extras.length > 0 && (
                                <p className="text-xs text-[#3D6B35] dark:text-[#74A86B] mt-0.5">
                                  {item.extras.map((e) => e.label).join(', ')}
                                </p>
                              )}
                              {item.notes && (
                                <p className="text-xs text-[#5A5E59] dark:text-[#A99F91] mt-0.5">Nota: {item.notes}</p>
                              )}
                              <p className="font-mono text-xs font-semibold mt-1">
                                S/ {(unit * item.quantity).toFixed(2)}
                              </p>
                            </div>

                            <div className="flex items-center gap-1 rounded-xl border border-[#E2E0D9] bg-[#FFFFFF] dark:border-[#302A24] dark:bg-[#1B1815]">
                              <button
                                type="button"
                                onClick={() => updateCartQty(item.cartId, -1)}
                                className="min-h-[38px] min-w-[38px] flex items-center justify-center"
                                aria-label="Quitar uno"
                              >
                                {item.quantity === 1 ? (
                                  <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                                ) : (
                                  <Minus className="w-3.5 h-3.5" />
                                )}
                              </button>
                              <span className="w-5 text-center font-mono text-xs font-bold">{item.quantity}</span>
                              <button
                                type="button"
                                onClick={() => updateCartQty(item.cartId, 1)}
                                className="min-h-[38px] min-w-[38px] flex items-center justify-center"
                                aria-label="Agregar uno"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="border-t border-[#E2E0D9] dark:border-[#302A24] pt-4 space-y-3">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-[#5A5E59] dark:text-[#A99F91]">Subtotal</span>
                      <span className="font-mono text-lg font-bold">S/ {cartTotal.toFixed(2)}</span>
                    </div>
                    <button
                      type="button"
                      disabled={cart.length === 0}
                      onClick={() => setCheckoutStep('details')}
                      className="w-full min-h-[48px] flex items-center justify-center gap-2 rounded-xl bg-[#3D6B35] py-3 text-sm font-bold text-white hover:bg-[#2F5528] dark:bg-[#74A86B] dark:text-[#12100E] dark:hover:bg-[#84B87B] active:scale-[0.99] transition disabled:opacity-40"
                    >
                      {mode === 'delivery' ? 'Continuar con Datos de Envío' : 'Confirmar Pedido en Mesa'}
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ) : checkoutStep === 'review' && mode === 'delivery' ? (
                <div className="flex-1 overflow-y-auto p-5 space-y-4">
                  {/* Verification Banner */}
                  <div className="rounded-xl border border-[#C07F38]/35 bg-[#C07F38]/10 px-3.5 py-2.5 text-xs text-[#7D4F19] dark:border-[#D8A468]/35 dark:bg-[#D8A468]/12 dark:text-[#F0CFA3]">
                    <strong>Revisa bien tus datos</strong> antes de confirmar. Al finalizar podrás abrir WhatsApp para enviar tu pedido y la captura del pago.
                  </div>

                  {/* Customer & Address Summary */}
                  <div className="rounded-2xl border border-[#E2E0D9] bg-[#F7F6F2] dark:border-[#302A24] dark:bg-[#141210] p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold uppercase tracking-wider text-[#5A5E59] dark:text-[#A99F91]">
                        Tus datos de entrega
                      </p>
                      <button
                        type="button"
                        onClick={() => setCheckoutStep('details')}
                        className="text-xs font-semibold text-[#3D6B35] underline underline-offset-2 dark:text-[#8BC082]"
                      >
                        Editar
                      </button>
                    </div>
                    <div className="space-y-1 text-sm">
                      <p className="font-semibold text-[#161916] dark:text-[#F5EFE4]">{customerName}</p>
                      <p className="text-xs text-[#525651] dark:text-[#A99F91]">Celular: {phone}</p>
                      <p className="text-xs text-[#161916] dark:text-[#F5EFE4]">
                        Calle / Dirección: <span className="font-semibold">{address}</span>
                      </p>
                      <p className="text-xs text-[#161916] dark:text-[#F5EFE4]">
                        Distrito: <span className="font-semibold">{district}</span>
                      </p>
                      {reference.trim() && (
                        <p className="text-xs text-[#525651] dark:text-[#A99F91]">
                          Referencia: {reference}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Order Items Summary */}
                  <div className="rounded-2xl border border-[#E2E0D9] bg-[#FFFFFF] dark:border-[#302A24] dark:bg-[#181512] p-4 space-y-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#5A5E59] dark:text-[#A99F91]">
                      Resumen del pedido ({cartCount})
                    </p>
                    <div className="space-y-1.5">
                      {cart.map((item) => {
                        const unit = item.unitPrice + item.extras.reduce((s, e) => s + e.price, 0);
                        return (
                          <div key={item.cartId} className="flex justify-between gap-2 text-xs">
                            <span className="text-[#161916] dark:text-[#F5EFE4]">
                              {item.quantity}x {item.name}
                              {item.baseChoice ? ` (${item.baseChoice})` : ''}
                            </span>
                            <span className="font-mono font-semibold shrink-0">
                              S/ {(unit * item.quantity).toFixed(2)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                    <div className="flex items-center justify-between border-t border-[#E2E0D9] dark:border-[#302A24] pt-2.5 text-sm font-bold">
                      <span>Total a pagar</span>
                      <span className="font-mono text-base text-[#3D6B35] dark:text-[#8BC082]">
                        S/ {cartTotal.toFixed(2)}
                      </span>
                    </div>
                  </div>

                  {/* Payment Instructions Card */}
                  {deliveryPayment === 'yape_plin' ? (
                    (() => {
                      const walletInfo = getWalletDetails(deliveryWallet);
                      const isYape = deliveryWallet === 'yape';
                      return (
                        <div
                          className={`rounded-2xl border p-4 space-y-3 ${
                            isYape
                              ? 'border-purple-500/35 bg-purple-500/[0.07] dark:border-purple-400/30 dark:bg-purple-500/12'
                              : 'border-cyan-500/35 bg-cyan-500/[0.07] dark:border-cyan-400/30 dark:bg-cyan-500/12'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <Smartphone
                                className={`w-4 h-4 ${
                                  isYape
                                    ? 'text-purple-700 dark:text-purple-300'
                                    : 'text-cyan-700 dark:text-cyan-300'
                                }`}
                              />
                              <span className="text-sm font-bold text-[#161916] dark:text-[#F5EFE4]">
                                Pagar con {walletInfo.label}
                              </span>
                            </div>
                            <span className="text-[11px] font-semibold text-[#525651] dark:text-[#B9B0A2]">
                              S/ {cartTotal.toFixed(2)}
                            </span>
                          </div>

                          <div className="flex items-center justify-between gap-3 rounded-xl bg-white/90 dark:bg-[#141210]/90 border border-black/[0.06] dark:border-white/10 px-3.5 py-2.5">
                            <div className="min-w-0">
                              <p className="text-[11px] text-[#5A5E59] dark:text-[#A99F91] truncate">
                                Titular: {walletInfo.holder}
                              </p>
                              <p className="font-mono text-lg font-extrabold tracking-wide text-[#161916] dark:text-[#F5EFE4]">
                                {walletInfo.number}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => void handleCopyPaymentNumber(walletInfo.number)}
                              className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-xl px-3 text-xs font-bold text-white transition active:scale-95 shrink-0 ${
                                copiedPaymentNumber
                                  ? 'bg-[#3D6B35] dark:bg-[#74A86B] dark:text-[#12100E]'
                                  : isYape
                                  ? 'bg-purple-700 hover:bg-purple-800'
                                  : 'bg-cyan-700 hover:bg-cyan-800'
                              }`}
                            >
                              {copiedPaymentNumber ? (
                                <>
                                  <Check className="w-3.5 h-3.5" />
                                  Copiado
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5" />
                                  Copiar
                                </>
                              )}
                            </button>
                          </div>

                          <p className="text-xs leading-relaxed text-[#525651] dark:text-[#CFC5B8]">
                            Realiza el {walletInfo.label} y al confirmar te llevaremos a nuestro WhatsApp con tu pedido para que envíes la captura del pago.
                          </p>
                        </div>
                      );
                    })()
                  ) : (
                    <div className="rounded-2xl border border-[#3D6B35]/30 bg-[#3D6B35]/[0.08] p-4 text-xs text-[#161916] dark:border-[#74A86B]/30 dark:bg-[#74A86B]/12 dark:text-[#F5EFE4]">
                      <strong>Pago en efectivo:</strong> pagarás <strong>S/ {cartTotal.toFixed(2)}</strong> al recibir tu pedido en casa.
                    </div>
                  )}

                  <div className="border-t border-[#E2E0D9] dark:border-[#302A24] pt-4 space-y-2.5">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleSubmitOrder()}
                      className="w-full min-h-[50px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#25D366] py-3 text-sm font-extrabold text-[#0B2214] shadow-sm hover:brightness-95 active:scale-[0.99] transition disabled:opacity-50"
                    >
                      <MessageCircle className="w-4 h-4" />
                      {submitting
                        ? 'Confirmando pedido...'
                        : `Confirmar y continuar a WhatsApp · S/ ${cartTotal.toFixed(2)}`}
                    </button>
                    <button
                      type="button"
                      onClick={() => setCheckoutStep('details')}
                      className="w-full min-h-[40px] rounded-xl border border-[#E2E0D9] bg-[#F7F6F2] text-xs font-semibold text-[#525651] hover:bg-[#E8E6E0] dark:border-[#302A24] dark:bg-[#141210] dark:text-[#A99F91]"
                    >
                      Volver a corregir mis datos
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmitOrder} className="flex-1 overflow-y-auto p-5 space-y-4">
                  <div className="flex items-center justify-between rounded-xl border border-[#E2E0D9] bg-[#F7F6F2] dark:border-[#302A24] dark:bg-[#141210] px-3.5 py-2.5 text-xs">
                    <span className="text-[#5A5E59] dark:text-[#A99F91]">{cartCount} productos en tu orden</span>
                    <span className="font-mono font-bold text-[#3D6B35] dark:text-[#74A86B]">
                      Total S/ {cartTotal.toFixed(2)}
                    </span>
                  </div>

                  {mode === 'delivery' ? (
                    <div className="space-y-3">
                      <div className="flex items-center gap-2 text-xs font-semibold text-[#C07F38] dark:text-[#D8A468]">
                        <MapPin className="w-4 h-4" />
                        ¿A dónde enviamos tu pedido?
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-[#525651] dark:text-[#A99F91] mb-1">
                            Nombre completo *
                          </label>
                          <input
                            type="text"
                            required
                            value={customerName}
                            onChange={(e) => setCustomerName(e.target.value)}
                            placeholder="Tu nombre y apellido"
                            className="w-full h-11 rounded-xl border border-[#E2E0D9] bg-[#F7F6F2] px-3.5 text-sm placeholder:text-[#8E8273] focus:border-[#3D6B35] dark:border-[#302A24] dark:bg-[#141210] dark:placeholder:text-[#786F64] dark:focus:border-[#74A86B] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[#525651] dark:text-[#A99F91] mb-1">
                            Celular / WhatsApp *
                          </label>
                          <input
                            type="tel"
                            inputMode="tel"
                            required
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="Ej. 987 654 321"
                            className="w-full h-11 rounded-xl border border-[#E2E0D9] bg-[#F7F6F2] px-3.5 text-sm placeholder:text-[#8E8273] focus:border-[#3D6B35] dark:border-[#302A24] dark:bg-[#141210] dark:placeholder:text-[#786F64] dark:focus:border-[#74A86B] focus:outline-none"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#525651] dark:text-[#A99F91] mb-1">
                          Calle / Dirección exacta *
                        </label>
                        <input
                          type="text"
                          required
                          value={address}
                          onChange={(e) => setAddress(e.target.value)}
                          placeholder="Ej. Av. / Jr. / Calle y número"
                          className="w-full h-11 rounded-xl border border-[#E2E0D9] bg-[#F7F6F2] px-3.5 text-sm placeholder:text-[#8E8273] focus:border-[#3D6B35] dark:border-[#302A24] dark:bg-[#141210] dark:placeholder:text-[#786F64] dark:focus:border-[#74A86B] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#525651] dark:text-[#A99F91] mb-1">
                          Distrito *
                        </label>
                        <input
                          type="text"
                          required
                          value={district}
                          onChange={(e) => setDistrict(e.target.value)}
                          placeholder="Escribe tu distrito"
                          className="w-full h-11 rounded-xl border border-[#E2E0D9] bg-[#F7F6F2] px-3.5 text-sm placeholder:text-[#8E8273] focus:border-[#3D6B35] dark:border-[#302A24] dark:bg-[#141210] dark:placeholder:text-[#786F64] dark:focus:border-[#74A86B] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#525651] dark:text-[#A99F91] mb-1">
                          Referencia (opcional)
                        </label>
                        <input
                          type="text"
                          value={reference}
                          onChange={(e) => setReference(e.target.value)}
                          placeholder="Dpto, piso, timbre, color de casa..."
                          className="w-full h-11 rounded-xl border border-[#E2E0D9] bg-[#F7F6F2] px-3.5 text-sm placeholder:text-[#8E8273] focus:border-[#3D6B35] dark:border-[#302A24] dark:bg-[#141210] dark:placeholder:text-[#786F64] dark:focus:border-[#74A86B] focus:outline-none"
                        />
                      </div>

                      <div>
                        <p className="text-xs font-semibold text-[#525651] dark:text-[#A99F91] mb-2">
                          ¿Cómo deseas pagar?
                        </p>
                        <div className="grid grid-cols-3 gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setDeliveryPayment('yape_plin');
                              setDeliveryWallet('yape');
                            }}
                            className={`min-h-[44px] rounded-xl border text-xs font-bold transition ${
                              deliveryPayment === 'yape_plin' && deliveryWallet === 'yape'
                                ? 'border-purple-600 bg-purple-600/12 text-purple-700 dark:border-purple-400 dark:bg-purple-500/20 dark:text-purple-200'
                                : 'border-[#E2E0D9] bg-[#F7F6F2] dark:border-[#302A24] dark:bg-[#141210]'
                            }`}
                          >
                            Yape
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeliveryPayment('yape_plin');
                              setDeliveryWallet('plin');
                            }}
                            className={`min-h-[44px] rounded-xl border text-xs font-bold transition ${
                              deliveryPayment === 'yape_plin' && deliveryWallet === 'plin'
                                ? 'border-cyan-600 bg-cyan-600/12 text-cyan-700 dark:border-cyan-400 dark:bg-cyan-500/20 dark:text-cyan-200'
                                : 'border-[#E2E0D9] bg-[#F7F6F2] dark:border-[#302A24] dark:bg-[#141210]'
                            }`}
                          >
                            Plin
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeliveryPayment('efectivo')}
                            className={`min-h-[44px] rounded-xl border text-xs font-bold transition ${
                              deliveryPayment === 'efectivo'
                                ? 'border-[#3D6B35] bg-[#3D6B35]/12 text-[#3D6B35] dark:border-[#74A86B] dark:bg-[#74A86B]/15 dark:text-[#74A86B]'
                                : 'border-[#E2E0D9] bg-[#F7F6F2] dark:border-[#302A24] dark:bg-[#141210]'
                            }`}
                          >
                            Efectivo
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="rounded-2xl bg-[#3D6B35]/10 px-4 py-3.5 dark:bg-[#74A86B]/15 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <CheckCircle2 className="w-5 h-5 text-[#3D6B35] dark:text-[#74A86B] shrink-0" />
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-[#161916] dark:text-[#F5EFE4] truncate">
                              {currentTable?.name || `Mesa ${String(selectedLocalTable).padStart(2, '0')}`} · {currentTable?.zone || 'Salón'}
                            </p>
                            <p className="text-xs text-[#3D6B35] dark:text-[#74A86B]">
                              Mesa verificada con código QR
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setShowCartSheet(false);
                            setVerifiedMesaSession(null);
                            try {
                              sessionStorage.removeItem(MESA_SESSION_KEY);
                            } catch {
                              // ignore
                            }
                          }}
                          className="text-xs font-semibold text-[#525651] underline underline-offset-2 hover:text-[#161916] dark:text-[#A99F91] dark:hover:text-[#F5EFE4] whitespace-nowrap shrink-0"
                        >
                          Cambiar mesa
                        </button>
                      </div>

                      <div className="space-y-3">
                        <div>
                          <label className="block text-xs font-semibold text-[#525651] dark:text-[#A99F91] mb-1">
                            Nombre *
                          </label>
                          <input
                            type="text"
                            required
                            value={customerName}
                            onChange={(e) => setCustomerName(e.target.value)}
                            placeholder="Tu nombre"
                            className="w-full h-11 rounded-xl border border-[#E2E0D9] bg-[#F7F6F2] px-3.5 text-sm text-[#161916] focus:border-[#3D6B35] dark:border-[#302A24] dark:bg-[#141210] dark:text-[#F5EFE4] dark:focus:border-[#74A86B] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#525651] dark:text-[#A99F91] mb-1">
                            Teléfono / WhatsApp *
                          </label>
                          <input
                            type="tel"
                            inputMode="tel"
                            required
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="Ej. 987 654 321"
                            className="w-full h-11 rounded-xl border border-[#E2E0D9] bg-[#F7F6F2] px-3.5 text-sm text-[#161916] focus:border-[#3D6B35] dark:border-[#302A24] dark:bg-[#141210] dark:text-[#F5EFE4] dark:focus:border-[#74A86B] focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="border-t border-[#E2E0D9] dark:border-[#302A24] pt-4">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#3D6B35] py-3 text-sm font-bold text-white hover:bg-[#2F5528] dark:bg-[#74A86B] dark:text-[#12100E] dark:hover:bg-[#84B87B] active:scale-[0.99] transition disabled:opacity-50"
                    >
                      {submitting
                        ? 'Enviando pedido...'
                        : mode === 'delivery'
                        ? (
                          <>
                            <span>Revisar pedido y datos de pago</span>
                            <ChevronRight className="w-4 h-4" />
                          </>
                        )
                        : typeof selectedLocalTable === 'number'
                        ? `Enviar a Cocina · Mesa ${String(selectedLocalTable).padStart(2, '0')}`
                        : `Confirmar Pedido en Local · S/ ${cartTotal.toFixed(2)}`}
                    </button>
                  </div>
                </form>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Live Order Tracker Sheet */}
      <AnimatePresence>
        {showOrderStatusSheet && trackedOrder && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4"
            onClick={() => setShowOrderStatusSheet(false)}
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-t-3xl sm:rounded-3xl border border-[#E2E0D9] bg-[#FFFFFF] dark:border-[#302A24] dark:bg-[#1B1815] p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-[#3D6B35] dark:text-[#74A86B]">
                    {trackedOrder.type === 'delivery'
                      ? 'Seguimiento Delivery'
                      : trackedOrder.tableNumber
                      ? `Mesa ${String(trackedOrder.tableNumber).padStart(2, '0')}`
                      : 'Pedido en Local'}
                  </p>
                  <h3 className="font-display text-xl font-bold mt-0.5">
                    Pedido <span className="font-mono">{trackedOrder.code}</span>
                  </h3>
                </div>
                <button
                  onClick={() => setShowOrderStatusSheet(false)}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#5A5E59] hover:bg-[#E8E6E0] dark:text-[#A99F91] dark:hover:bg-[#29241F]"
                  aria-label="Cerrar seguimiento"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="mt-6 space-y-3">
                {statusSteps.map((step, idx) => {
                  const currentIdx = getOrderStageIndex(trackedOrder.status);
                  const reached = idx <= currentIdx;
                  return (
                    <div key={step.key} className="flex items-center gap-3">
                      <div
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${
                          reached
                            ? 'border-[#3D6B35] bg-[#3D6B35] text-white dark:border-[#74A86B] dark:bg-[#74A86B] dark:text-[#12100E]'
                            : 'border-[#E2E0D9] bg-[#F7F6F2] text-[#8E8273] dark:border-[#302A24] dark:bg-[#141210] dark:text-[#786F64]'
                        }`}
                      >
                        {reached ? <CheckCircle2 className="w-4 h-4" /> : idx + 1}
                      </div>
                      <span className={`text-sm font-medium ${reached ? '' : 'text-[#8E8273] dark:text-[#786F64]'}`}>
                        {step.label}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="mt-6 border-t border-[#E2E0D9] dark:border-[#302A24] pt-4 space-y-1.5">
                {trackedOrder.items.map((item) => (
                  <div key={item.cartId} className="flex justify-between text-xs text-[#525651] dark:text-[#A99F91]">
                    <span>
                      {item.quantity}x {item.name}
                      {item.baseChoice ? ` (${item.baseChoice})` : ''}
                    </span>
                    <span className="font-mono">
                      S/ {((item.unitPrice + item.extras.reduce((s, e) => s + e.price, 0)) * item.quantity).toFixed(2)}
                    </span>
                  </div>
                ))}
                <div className="flex justify-between pt-2 text-sm font-bold">
                  <span>{tableUnpaidOrders.length > 1 ? `Total mesa (${tableUnpaidOrders.length} pedidos)` : 'Total'}</span>
                  <span className="font-mono">
                    S/ {(tableUnpaidOrders.length > 1 ? tableUnpaidTotal : trackedOrder.total).toFixed(2)}
                  </span>
                </div>
              </div>

              {trackedOrder.type === 'delivery' && (
                <div className="mt-5 space-y-3">
                  {trackedOrder.deliveryInfo && (
                    <div className="rounded-xl border border-[#E2E0D9] bg-[#F7F6F2] dark:border-[#302A24] dark:bg-[#141210] p-3 text-xs space-y-0.5">
                      <p className="font-semibold text-[#161916] dark:text-[#F5EFE4]">
                        Envío a: {trackedOrder.deliveryInfo.address}
                      </p>
                      {trackedOrder.deliveryInfo.reference && (
                        <p className="text-[#5A5E59] dark:text-[#A99F91]">
                          Ref: {trackedOrder.deliveryInfo.reference}
                        </p>
                      )}
                    </div>
                  )}

                  {trackedOrder.paymentMethod === 'yape_plin' && (() => {
                    const walletInfo = getWalletDetails(lastDeliveryWallet);
                    const isYape = lastDeliveryWallet === 'yape';
                    return (
                      <div
                        className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-2 ${
                          isYape
                            ? 'border-purple-500/30 bg-purple-500/[0.07] dark:border-purple-400/30 dark:bg-purple-500/12'
                            : 'border-cyan-500/30 bg-cyan-500/[0.07] dark:border-cyan-400/30 dark:bg-cyan-500/12'
                        }`}
                      >
                        <div className="min-w-0">
                          <p
                            className={`text-[11px] font-semibold ${
                              isYape
                                ? 'text-purple-800 dark:text-purple-200'
                                : 'text-cyan-800 dark:text-cyan-200'
                            }`}
                          >
                            {walletInfo.label} · {walletInfo.holder}
                          </p>
                          <p className="font-mono text-base font-extrabold text-[#161916] dark:text-[#F5EFE4]">
                            {walletInfo.number}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleCopyPaymentNumber(walletInfo.number)}
                          className={`min-h-[36px] inline-flex items-center gap-1 rounded-lg px-3 text-xs font-bold text-white transition shrink-0 ${
                            copiedPaymentNumber
                              ? 'bg-[#3D6B35] dark:bg-[#74A86B] dark:text-[#12100E]'
                              : isYape
                              ? 'bg-purple-700 hover:bg-purple-800'
                              : 'bg-cyan-700 hover:bg-cyan-800'
                          }`}
                        >
                          {copiedPaymentNumber ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          {copiedPaymentNumber ? 'Copiado' : 'Copiar'}
                        </button>
                      </div>
                    );
                  })()}

                  <a
                    href={buildOrderWhatsappUrl(trackedOrder, lastDeliveryWallet)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full min-h-[50px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 text-sm font-extrabold text-[#0B2214] shadow-md hover:brightness-95 active:scale-[0.99] transition"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Enviar pedido por WhatsApp
                  </a>
                  <p className="text-center text-[11px] text-[#5A5E59] dark:text-[#A99F91]">
                    {trackedOrder.paymentMethod === 'efectivo'
                      ? 'Se abrirá WhatsApp con tu resumen para confirmar la entrega.'
                      : 'Envía el mensaje por WhatsApp y adjunta la captura de tu pago.'}
                  </p>
                </div>
              )}

              {mode === 'mesa' && activeTableNum && trackedOrder.paymentStatus === 'pendiente' && (
                <div className="mt-5 space-y-2">
                  {isBillRequested ? (
                    <div className="rounded-xl border border-sky-500/40 bg-sky-500/10 px-4 py-3 text-center text-xs font-semibold text-sky-700 dark:text-sky-300">
                      Cuenta enviada a caja · En breve se acercan a tu mesa.
                    </div>
                  ) : (
                    <button
                      onClick={async () => {
                        await handleRequestBill();
                      }}
                      className="w-full min-h-[48px] flex items-center justify-center gap-2 rounded-xl bg-[#3D6B35] text-sm font-bold text-white hover:bg-[#2F5528] dark:bg-[#74A86B] dark:text-[#12100E] transition"
                    >
                      <Receipt className="w-4 h-4" />
                      Pedir cuenta · S/ {(tableUnpaidOrders.length > 1 ? tableUnpaidTotal : trackedOrder.total).toFixed(2)}
                    </button>
                  )}
                  <button
                    onClick={() => setShowOrderStatusSheet(false)}
                    className="w-full min-h-[42px] rounded-xl border border-[#E2E0D9] bg-[#F7F6F2] text-xs font-semibold text-[#161916] hover:bg-[#E8E6E0] dark:border-[#302A24] dark:bg-[#141210] dark:text-[#F5EFE4] transition"
                  >
                    Seguir pidiendo más
                  </button>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
