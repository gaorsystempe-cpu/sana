import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Bike, CheckCircle2, ChefHat, Clock, Flame, LogOut, QrCode, Store } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { Order } from '../types';
import { ThemeToggle } from './ThemeToggle';

interface KitchenViewProps {
  onExitToPortal: () => void;
}

export const KitchenView: React.FC<KitchenViewProps> = ({ onExitToPortal }) => {
  const { state, staffSession, logoutStaff, updateOrder } = useStore();
  const [tab, setTab] = useState<'activos' | 'listos' | 'historial'>('activos');
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const orders = useMemo(() => {
    if (tab === 'activos') {
      return state.orders
        .filter((o) => o.status === 'pendiente' || o.status === 'preparando')
        .sort((a, b) => a.createdAt - b.createdAt);
    }
    if (tab === 'listos') {
      return state.orders.filter((o) => o.status === 'listo');
    }
    return state.orders.filter((o) => o.status === 'entregado').slice(0, 20);
  }, [state.orders, tab]);

  const activeCount = state.orders.filter((o) => o.status === 'pendiente' || o.status === 'preparando').length;
  const readyCount = state.orders.filter((o) => o.status === 'listo').length;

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
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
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
                Cocina KDS
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="hidden sm:inline text-xs text-[#5A5E59] dark:text-[#A99F91]">{staffSession?.name || 'Cocina'}</span>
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

      <main className="mx-auto max-w-7xl px-4 sm:px-6 py-6 space-y-6">
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setTab('activos')}
            className={`min-h-[42px] rounded-xl px-4 py-2 text-xs font-bold transition whitespace-nowrap ${
              tab === 'activos'
                ? 'bg-[#C07F38] text-white dark:bg-[#D8A468] dark:text-[#12100E]'
                : 'border border-[#E2E0D9] bg-[#FFFFFF] text-[#525651] dark:border-[#302A24] dark:bg-[#1B1815] dark:text-[#A99F91]'
            }`}
          >
            En Cola / Preparando ({activeCount})
          </button>
          <button
            onClick={() => setTab('listos')}
            className={`min-h-[42px] rounded-xl px-4 py-2 text-xs font-bold transition whitespace-nowrap ${
              tab === 'listos'
                ? 'bg-[#3D6B35] text-white dark:bg-[#74A86B] dark:text-[#12100E]'
                : 'border border-[#E2E0D9] bg-[#FFFFFF] text-[#525651] dark:border-[#302A24] dark:bg-[#1B1815] dark:text-[#A99F91]'
            }`}
          >
            Listos ({readyCount})
          </button>
          <button
            onClick={() => setTab('historial')}
            className={`min-h-[42px] rounded-xl px-4 py-2 text-xs font-bold transition whitespace-nowrap ${
              tab === 'historial'
                ? 'bg-[#161916] text-[#F1F0EC] dark:bg-[#F5EFE4] dark:text-[#12100E]'
                : 'border border-[#E2E0D9] bg-[#FFFFFF] text-[#525651] dark:border-[#302A24] dark:bg-[#1B1815] dark:text-[#A99F91]'
            }`}
          >
            Entregados
          </button>
        </div>

        {orders.length === 0 ? (
          <div className="rounded-2xl border border-[#E2E0D9] bg-[#FFFFFF] dark:border-[#302A24] dark:bg-[#1B1815] p-12 text-center">
            <ChefHat className="w-10 h-10 text-[#8E8273] mx-auto mb-3" />
            <p className="font-display text-lg font-semibold">Sin comandas en esta vista</p>
            <p className="text-sm text-[#5A5E59] dark:text-[#A99F91] mt-1">
              Los pedidos de mesas QR, delivery y POS aparecerán aquí al instante.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-start">
            {orders.map((order) => {
              const elapsed = formatElapsed(order.createdAt);
              const isPreparing = order.status === 'preparando';
              const isLate = elapsed.mins >= 10 && tab === 'activos';

              return (
                <motion.div
                  key={order.id}
                  layout
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className={`flex flex-col rounded-2xl border overflow-hidden ${
                    isLate
                      ? 'border-rose-500/60 bg-rose-50 dark:bg-[#231616]'
                      : isPreparing
                      ? 'border-[#C07F38] bg-[#FAF4EA] dark:border-[#D8A468]/60 dark:bg-[#211C16]'
                      : 'border-[#E2E0D9] bg-[#FFFFFF] dark:border-[#302A24] dark:bg-[#1B1815]'
                  }`}
                >
                  <div className="flex items-center justify-between border-b border-[#E2E0D9] dark:border-[#302A24] px-4 py-3 bg-[#E8E6E0]/50 dark:bg-black/25">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-base font-bold">{order.code}</span>
                        <span className="text-xs text-[#5A5E59] dark:text-[#A99F91]">
                          · {isPreparing ? 'Preparando' : order.status === 'pendiente' ? 'Nuevo' : order.status}
                        </span>
                      </div>
                      <div className="mt-0.5">{renderOriginBadge(order)}</div>
                    </div>

                    <div className={`text-right font-mono text-xs font-semibold ${isLate ? 'text-rose-600 dark:text-rose-400' : 'text-[#525651] dark:text-[#A99F91]'}`}>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        {elapsed.text}
                      </span>
                      {isLate && <p className="text-[10px] text-rose-600 dark:text-rose-400">Prioridad</p>}
                    </div>
                  </div>

                  <div className="p-4 space-y-3 flex-1">
                    {order.items.map((item) => (
                      <div key={item.cartId} className="border-b border-[#E2E0D9]/60 dark:border-[#302A24]/60 pb-2.5 last:border-none last:pb-0">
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

                  {tab === 'activos' && (
                    <div className="border-t border-[#E2E0D9] dark:border-[#302A24] p-3 bg-[#F7F6F2] dark:bg-black/20 flex gap-2">
                      {order.status === 'pendiente' && (
                        <button
                          onClick={() => updateOrder(order.id, { status: 'preparando' })}
                          className="flex-1 min-h-[44px] flex items-center justify-center gap-2 rounded-xl bg-[#C07F38] text-xs font-bold text-white hover:opacity-90 dark:bg-[#D8A468] dark:text-[#12100E] transition"
                        >
                          <Flame className="w-4 h-4" />
                          Iniciar Preparación
                        </button>
                      )}
                      <button
                        onClick={() => updateOrder(order.id, { status: 'listo' })}
                        className="flex-1 min-h-[44px] flex items-center justify-center gap-2 rounded-xl bg-[#3D6B35] text-xs font-bold text-white hover:bg-[#2F5528] dark:bg-[#74A86B] dark:text-[#12100E] transition"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        Marcar Listo
                      </button>
                    </div>
                  )}

                  {tab === 'listos' && (
                    <div className="border-t border-[#E2E0D9] dark:border-[#302A24] p-3 bg-[#F7F6F2] dark:bg-black/20">
                      <button
                        onClick={() => updateOrder(order.id, { status: 'entregado' })}
                        className="w-full min-h-[44px] rounded-xl border border-[#3D6B35]/40 bg-[#3D6B35]/12 text-xs font-bold text-[#3D6B35] dark:border-[#74A86B]/40 dark:bg-[#74A86B]/15 dark:text-[#74A86B] transition"
                      >
                        Confirmar Entregado
                      </button>
                    </div>
                  )}
                </motion.div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
};
