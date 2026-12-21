import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  Bell,
  BellOff,
  Bike,
  CheckCircle2,
  ChefHat,
  Clock,
  LogOut,
  QrCode,
  Store,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { Order } from '../types';
import { playKitchenBell, unlockKitchenAudio } from '../utils/kitchenAudio';
import { ThemeToggle } from './ThemeToggle';

interface KitchenViewProps {
  onExitToPortal: () => void;
}

const KITCHEN_SOUND_KEY = 'sana_kitchen_sound_muted_v2';

export const KitchenView: React.FC<KitchenViewProps> = ({ onExitToPortal }) => {
  const { state, staffSession, logoutStaff, updateOrder } = useStore();
  const [tab, setTab] = useState<'recibido' | 'listo'>('recibido');
  const [now, setNow] = useState(Date.now());
  const [muted, setMuted] = useState<boolean>(false);
  const [alertOrderCode, setAlertOrderCode] = useState<string | null>(null);

  const seenIncomingIdsRef = useRef<Set<string> | null>(null);
  const alertTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Unlock Web Audio on first user interaction inside Kitchen KDS
  useEffect(() => {
    const handleUnlock = () => unlockKitchenAudio();
    handleUnlock();
    window.addEventListener('pointerdown', handleUnlock, { passive: true });
    window.addEventListener('touchstart', handleUnlock, { passive: true });
    window.addEventListener('click', handleUnlock, { passive: true });
    window.addEventListener('keydown', handleUnlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleUnlock);
      window.removeEventListener('touchstart', handleUnlock);
      window.removeEventListener('click', handleUnlock);
      window.removeEventListener('keydown', handleUnlock);
    };
  }, []);

  // Play bell chime whenever a brand new order arrives in "Recibido"
  useEffect(() => {
    const incoming = state.orders.filter(
      (o) => o.status === 'pendiente' || o.status === 'preparando',
    );

    if (seenIncomingIdsRef.current === null) {
      seenIncomingIdsRef.current = new Set(incoming.map((o) => o.id));
      return;
    }

    const brandNew = incoming.filter((o) => !seenIncomingIdsRef.current!.has(o.id));
    incoming.forEach((o) => seenIncomingIdsRef.current!.add(o.id));

    if (brandNew.length > 0) {
      if (!muted) {
        playKitchenBell();
      }
      setAlertOrderCode(brandNew[0].code);
      if (alertTimerRef.current) window.clearTimeout(alertTimerRef.current);
      alertTimerRef.current = window.setTimeout(() => setAlertOrderCode(null), 4500);
    }
  }, [state.orders, muted]);

  useEffect(() => {
    return () => {
      if (alertTimerRef.current) window.clearTimeout(alertTimerRef.current);
    };
  }, []);

  const toggleSound = () => {
    setMuted((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(KITCHEN_SOUND_KEY, next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      if (!next) {
        unlockKitchenAudio();
        playKitchenBell();
      }
      return next;
    });
  };

  const receivedOrders = useMemo(
    () =>
      state.orders
        .filter((o) => o.status === 'pendiente' || o.status === 'preparando')
        .sort((a, b) => a.createdAt - b.createdAt),
    [state.orders],
  );

  const readyOrders = useMemo(
    () =>
      state.orders
        .filter((o) => o.status === 'listo')
        .sort((a, b) => b.updatedAt - a.updatedAt),
    [state.orders],
  );

  const visibleOrders = tab === 'recibido' ? receivedOrders : readyOrders;

  const formatElapsed = (createdAt: number) => {
    const diff = Math.max(0, Math.floor((now - createdAt) / 1000));
    const mins = Math.floor(diff / 60);
    const secs = diff % 60;
    return {
      text: `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`,
      mins,
    };
  };

  const renderOriginBadge = (order: Order) => {
    if (order.type === 'delivery') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C07F38] dark:text-[#D8A468]">
          <Bike className="w-3.5 h-3.5" />
          Delivery · {order.customerName}
        </span>
      );
    }
    if (order.type === 'pos') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 dark:text-sky-300">
          <Store className="w-3.5 h-3.5" />
          Caja POS · {order.customerName}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3D6B35] dark:text-[#74A86B]">
        <QrCode className="w-3.5 h-3.5" />
        Mesa {String(order.tableNumber).padStart(2, '0')}
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-[#F1F0EC] text-[#161916] dark:bg-[#12100E] dark:text-[#F5EFE4] transition-colors duration-200">
      <header className="sticky top-0 z-30 h-14 border-b border-[#E2E0D9] bg-[#F1F0EC]/95 dark:border-[#302A24] dark:bg-[#12100E]/95 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <button
              onClick={onExitToPortal}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#525651] hover:bg-[#E8E6E0] dark:text-[#A99F91] dark:hover:bg-[#1E1A17]"
              aria-label="Volver al portal"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2">
              <ChefHat className="w-5 h-5 text-[#C07F38] dark:text-[#D8A468]" />
              <span className="font-display text-lg font-bold whitespace-nowrap">
                Cocina
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5">
            <button
              type="button"
              onClick={toggleSound}
              className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition whitespace-nowrap ${
                muted
                  ? 'border-[#E2E0D9] bg-[#FFFFFF] text-[#5A5E59] dark:border-[#302A24] dark:bg-[#1B1815] dark:text-[#A99F91]'
                  : 'border-[#3D6B35]/35 bg-[#3D6B35]/10 text-[#3D6B35] dark:border-[#74A86B]/35 dark:bg-[#74A86B]/15 dark:text-[#8BC082]'
              }`}
              title={muted ? 'Activar alerta sonora' : 'Silenciar alerta sonora'}
            >
              {muted ? <BellOff className="w-3.5 h-3.5" /> : <Bell className="w-3.5 h-3.5" />}
              <span className="text-[11px] sm:text-xs">{muted ? 'Silencio' : 'Sonido'}</span>
            </button>
            <span className="hidden md:inline text-xs text-[#5A5E59] dark:text-[#A99F91]">
              {staffSession?.name || 'Cocina'}
            </span>
            <ThemeToggle compact />
            <button
              onClick={() => {
                logoutStaff();
                onExitToPortal();
              }}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[#E2E0D9] bg-[#FFFFFF] px-3 py-2 text-xs font-semibold hover:bg-[#E8E6E0] dark:border-[#302A24] dark:bg-[#1B1815] dark:hover:bg-[#29241F] transition whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              Salir
            </button>
          </div>
        </div>
      </header>

      {/* Incoming New Order Alert Toast */}
      <AnimatePresence>
        {alertOrderCode && (
          <motion.div
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            className="fixed top-16 left-1/2 -translate-x-1/2 z-40 inline-flex items-center gap-2 rounded-2xl bg-[#3D6B35] px-4 py-2.5 text-sm font-bold text-white shadow-xl dark:bg-[#74A86B] dark:text-[#12100E]"
          >
            <Bell className="w-4 h-4 animate-bounce" />
            <span>¡Nuevo pedido recibido! {alertOrderCode}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <main className="mx-auto max-w-7xl px-4 sm:px-6 py-6 space-y-6">
        {/* Exactly 2 simple stages — full-width thumb-friendly on mobile & tablet */}
        <div className="grid grid-cols-2 sm:inline-flex items-center gap-2 sm:gap-2.5 w-full sm:w-auto">
          <button
            onClick={() => setTab('recibido')}
            className={`min-h-[48px] rounded-xl px-4 sm:px-5 py-2 text-xs sm:text-sm font-bold transition whitespace-nowrap ${
              tab === 'recibido'
                ? 'bg-[#C07F38] text-white shadow-sm dark:bg-[#D8A468] dark:text-[#12100E]'
                : 'border border-[#E2E0D9] bg-[#FFFFFF] text-[#525651] hover:bg-[#E8E6E0] dark:border-[#302A24] dark:bg-[#1B1815] dark:text-[#A99F91]'
            }`}
          >
            1. Recibido ({receivedOrders.length})
          </button>
          <button
            onClick={() => setTab('listo')}
            className={`min-h-[48px] rounded-xl px-4 sm:px-5 py-2 text-xs sm:text-sm font-bold transition whitespace-nowrap ${
              tab === 'listo'
                ? 'bg-[#3D6B35] text-white shadow-sm dark:bg-[#74A86B] dark:text-[#12100E]'
                : 'border border-[#E2E0D9] bg-[#FFFFFF] text-[#525651] hover:bg-[#E8E6E0] dark:border-[#302A24] dark:bg-[#1B1815] dark:text-[#A99F91]'
            }`}
          >
            2. Listo para llevar ({readyOrders.length})
          </button>
        </div>

        {visibleOrders.length === 0 ? (
          <div className="rounded-2xl border border-[#E2E0D9] bg-[#FFFFFF] dark:border-[#302A24] dark:bg-[#1B1815] p-12 text-center">
            <ChefHat className="w-10 h-10 text-[#8E8273] mx-auto mb-3" />
            <p className="font-display text-lg font-semibold">
              {tab === 'recibido' ? 'Sin pedidos nuevos' : 'Nada listo por llevar'}
            </p>
            <p className="text-sm text-[#5A5E59] dark:text-[#A99F91] mt-1">
              Los pedidos de mesas y delivery sonarán y aparecerán aquí al instante.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 items-start">
            {visibleOrders.map((order) => {
              const elapsed = formatElapsed(order.createdAt);
              const isLate = elapsed.mins >= 10 && tab === 'recibido';
              const isReady = tab === 'listo';

              return (
                <motion.div
                  key={order.id}
                  layout
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className={`flex flex-col rounded-2xl border overflow-hidden shadow-sm ${
                    isLate
                      ? 'border-rose-500/60 bg-rose-50 dark:bg-[#231616]'
                      : isReady
                      ? 'border-[#3D6B35]/40 bg-[#F4F8F2] dark:border-[#74A86B]/40 dark:bg-[#192218]'
                      : 'border-[#E2E0D9] bg-[#FFFFFF] dark:border-[#302A24] dark:bg-[#1B1815]'
                  }`}
                >
                  <div className="flex items-center justify-between border-b border-[#E2E0D9] dark:border-[#302A24] px-4 py-3 bg-[#E8E6E0]/50 dark:bg-black/25">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-base font-bold">{order.code}</span>
                        <span
                          className={`text-xs font-semibold ${
                            isReady
                              ? 'text-[#3D6B35] dark:text-[#8BC082]'
                              : 'text-[#C07F38] dark:text-[#D8A468]'
                          }`}
                        >
                          · {isReady ? 'Listo para llevar' : 'Recibido'}
                        </span>
                      </div>
                      <div className="mt-0.5">{renderOriginBadge(order)}</div>
                    </div>

                    <div
                      className={`text-right font-mono text-xs font-semibold ${
                        isLate
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-[#525651] dark:text-[#A99F91]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        {elapsed.text}
                      </span>
                      {isLate && (
                        <p className="text-[10px] text-rose-600 dark:text-rose-400">Prioridad</p>
                      )}
                    </div>
                  </div>

                  <div className="p-4 space-y-3 flex-1">
                    {order.items.map((item) => (
                      <div
                        key={item.cartId}
                        className="border-b border-[#E2E0D9]/60 dark:border-[#302A24]/60 pb-2.5 last:border-none last:pb-0"
                      >
                        <div className="flex items-baseline gap-2">
                          <span className="font-mono text-base font-bold text-[#3D6B35] dark:text-[#74A86B] shrink-0">
                            {item.quantity}x
                          </span>
                          <span className="font-display text-sm font-bold">
                            {item.name}
                            {item.baseChoice ? ` — ${item.baseChoice}` : ''}
                          </span>
                        </div>
                        {item.extras.length > 0 && (
                          <p className="mt-1 pl-6 text-xs font-semibold text-[#C07F38] dark:text-[#D8A468]">
                            {item.extras.map((e) => e.label).join(' · ')}
                          </p>
                        )}
                        {item.notes && (
                          <p className="mt-1 pl-6 text-xs font-medium text-rose-600 dark:text-rose-300">
                            Nota: {item.notes}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="border-t border-[#E2E0D9] dark:border-[#302A24] p-3 bg-[#F7F6F2] dark:bg-black/20">
                    {tab === 'recibido' ? (
                      <button
                        onClick={() => updateOrder(order.id, { status: 'listo' })}
                        className="w-full min-h-[50px] flex items-center justify-center gap-2 rounded-xl bg-[#3D6B35] text-sm font-bold text-white hover:bg-[#2F5528] dark:bg-[#74A86B] dark:text-[#12100E] transition"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        {order.type === 'delivery'
                          ? 'Listo para despacho'
                          : 'Preparado para llevar a mesa'}
                      </button>
                    ) : (
                      <button
                        onClick={() => updateOrder(order.id, { status: 'entregado' })}
                        className="w-full min-h-[48px] rounded-xl border border-[#3D6B35]/40 bg-[#3D6B35]/12 text-xs sm:text-sm font-bold text-[#3D6B35] hover:bg-[#3D6B35] hover:text-white dark:border-[#74A86B]/40 dark:bg-[#74A86B]/15 dark:text-[#8BC082] dark:hover:bg-[#74A86B] dark:hover:text-[#12100E] transition"
                      >
                        {order.type === 'delivery' ? 'Despachado ✓' : 'Entregado en mesa ✓'}
                      </button>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
};
