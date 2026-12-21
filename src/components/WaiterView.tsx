import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  BellRing,
  CheckCircle2,
  ChefHat,
  LogOut,
  Plus,
  Receipt,
  Search,
  Utensils,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { CartItem, MenuItem, TableInfo } from '../types';
import { ThemeToggle } from './ThemeToggle';

interface WaiterViewProps {
  onExitToPortal: () => void;
}

export const WaiterView: React.FC<WaiterViewProps> = ({ onExitToPortal }) => {
  const { state, staffSession, logoutStaff, createOrder, updateOrder, updateTableStatus } = useStore();
  const [zoneFilter, setZoneFilter] = useState<'Todas' | 'Salón' | 'Terraza' | 'Barra'>('Todas');
  const [selectedTable, setSelectedTable] = useState<TableInfo | null>(null);
  const [showOrderModal, setShowOrderModal] = useState(false);
  const [searchMenu, setSearchMenu] = useState('');
  const [draftCart, setDraftCart] = useState<CartItem[]>([]);

  const filteredTables = useMemo(
    () => state.tables.filter((t) => zoneFilter === 'Todas' || t.zone === zoneFilter),
    [state.tables, zoneFilter]
  );

  const readyOrders = useMemo(
    () => state.orders.filter((o) => o.status === 'listo' && o.type === 'mesa'),
    [state.orders]
  );

  const getTableOrder = (table: TableInfo) => {
    if (table.currentOrderId) {
      return state.orders.find((o) => o.id === table.currentOrderId);
    }
    return state.orders.find(
      (o) => o.type === 'mesa' && o.tableNumber === table.number && o.paymentStatus === 'pendiente' && o.status !== 'cancelado'
    );
  };

  const addDraftItem = (item: MenuItem) => {
    setDraftCart((prev) => {
      const existing = prev.find((c) => c.menuItemId === item.id);
      if (existing) {
        return prev.map((c) => (c.menuItemId === item.id ? { ...c, quantity: c.quantity + 1 } : c));
      }
      return [
        ...prev,
        {
          cartId: `${item.id}-${Date.now()}`,
          menuItemId: item.id,
          name: item.name,
          unitPrice: item.price,
          quantity: 1,
          extras: [],
          category: item.category,
        },
      ];
    });
  };

  const draftTotal = draftCart.reduce((s, c) => s + c.unitPrice * c.quantity, 0);

  const handleSendWaiterOrder = async () => {
    if (!selectedTable || draftCart.length === 0) return;
    await createOrder({
      type: 'mesa',
      tableNumber: selectedTable.number,
      customerName: selectedTable.name,
      items: draftCart,
      subtotal: draftTotal,
      discountPercent: 0,
      total: draftTotal,
      status: 'pendiente',
      paymentStatus: 'pendiente',
      paymentMethod: 'pendiente',
      waiterName: staffSession?.name || 'Mesero',
    });
    setDraftCart([]);
    setShowOrderModal(false);
    setSelectedTable(null);
  };

  const filteredMenu = useMemo(() => {
    const q = searchMenu.trim().toLowerCase();
    return state.menu.filter(
      (m) => m.available && (!q || m.name.toLowerCase().includes(q) || m.category.toLowerCase().includes(q))
    );
  }, [state.menu, searchMenu]);

  const activeOrderForSelected = selectedTable ? getTableOrder(selectedTable) : undefined;

  return (
    <div className="min-h-screen bg-[#F1F0EC] text-[#161916] dark:bg-[#12100E] dark:text-[#F5EFE4] transition-colors duration-200">
      <header className="sticky top-0 z-30 h-14 border-b border-[#E2E0D9] bg-[#F1F0EC]/90 dark:border-[#302A24] dark:bg-[#12100E]/90 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-2 sm:gap-4 px-3 sm:px-6">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              onClick={onExitToPortal}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#525651] hover:bg-[#E8E6E0] dark:text-[#A99F91] dark:hover:bg-[#1E1A17] shrink-0"
              aria-label="Volver al portal"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <span className="font-display text-base sm:text-lg font-bold whitespace-nowrap truncate">
              Salón · Meseros
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="hidden sm:inline text-xs text-[#5A5E59] dark:text-[#A99F91]">
              {staffSession?.name || 'Mesero'}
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

      <main className="mx-auto max-w-7xl px-4 sm:px-6 py-6 space-y-6">
        {readyOrders.length > 0 && (
          <section className="rounded-2xl border border-[#3D6B35]/30 bg-[#3D6B35]/10 dark:border-[#74A86B]/30 dark:bg-[#74A86B]/10 p-4">
            <div className="flex items-center gap-2 text-[#3D6B35] dark:text-[#74A86B] font-display text-sm font-bold mb-3">
              <ChefHat className="w-4 h-4" />
              Platos listos en cocina para entregar ({readyOrders.length})
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
              {readyOrders.map((ord) => (
                <div
                  key={ord.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E0D9] bg-[#FFFFFF] dark:border-[#302A24] dark:bg-[#1B1815] p-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold">
                      Mesa {String(ord.tableNumber).padStart(2, '0')} · <span className="font-mono text-[#3D6B35] dark:text-[#74A86B]">{ord.code}</span>
                    </p>
                    <p className="text-xs text-[#5A5E59] dark:text-[#A99F91] truncate">
                      {ord.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')}
                    </p>
                  </div>
                  <button
                    onClick={() => updateOrder(ord.id, { status: 'entregado' })}
                    className="min-h-[40px] shrink-0 rounded-xl bg-[#3D6B35] px-3 py-2 text-xs font-bold text-white hover:bg-[#2F5528] dark:bg-[#74A86B] dark:text-[#12100E] transition whitespace-nowrap"
                  >
                    Entregado
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            {(['Todas', 'Salón', 'Terraza', 'Barra'] as const).map((zone) => (
              <button
                key={zone}
                onClick={() => setZoneFilter(zone)}
                className={`min-h-[40px] rounded-xl px-4 py-2 text-xs font-semibold transition whitespace-nowrap ${
                  zoneFilter === zone
                    ? 'bg-[#161916] text-[#F1F0EC] dark:bg-[#F5EFE4] dark:text-[#12100E]'
                    : 'border border-[#E2E0D9] bg-[#FFFFFF] text-[#525651] dark:border-[#302A24] dark:bg-[#1B1815] dark:text-[#A99F91]'
                }`}
              >
                {zone}
              </button>
            ))}
          </div>
          <p className="text-xs text-[#5A5E59] dark:text-[#A99F91]">
            Toca cualquier mesa para tomar pedido o gestionar la cuenta
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
          {filteredTables.map((table) => {
            const ord = getTableOrder(table);
            const isCalling = table.status === 'llamando';
            const isBill = table.status === 'cuenta_pedida';
            const isReady = ord?.status === 'listo';

            let borderStyle = 'border-[#E2E0D9] bg-[#FFFFFF] dark:border-[#302A24] dark:bg-[#1B1815]';
            let statusText = 'Disponible';
            let statusColor = 'text-[#3D6B35] dark:text-[#74A86B]';

            if (isCalling) {
              borderStyle = 'border-[#C07F38] bg-[#C07F38]/10 dark:border-[#D8A468] dark:bg-[#D8A468]/10';
              statusText = 'Llama al mesero';
              statusColor = 'text-[#C07F38] dark:text-[#D8A468]';
            } else if (isBill) {
              borderStyle = 'border-sky-600/60 bg-sky-500/10 dark:border-sky-400/60';
              statusText = 'Pide la cuenta';
              statusColor = 'text-sky-700 dark:text-sky-300';
            } else if (isReady) {
              borderStyle = 'border-[#3D6B35] bg-[#3D6B35]/10 dark:border-[#74A86B] dark:bg-[#74A86B]/10';
              statusText = 'Listo en cocina';
              statusColor = 'text-[#3D6B35] dark:text-[#74A86B]';
            } else if (table.status === 'ocupada' || ord) {
              borderStyle = 'border-[#BFA98A] bg-[#F7F6F2] dark:border-[#4A4138] dark:bg-[#231F1B]';
              statusText =
                ord?.status === 'entregado'
                  ? 'En mesa'
                  : ord?.status === 'listo'
                  ? 'Listo para llevar'
                  : ord
                  ? 'Recibido en cocina'
                  : 'Ocupada';
              statusColor = 'text-[#161916] dark:text-[#F5EFE4]';
            }

            return (
              <motion.button
                key={table.number}
                whileTap={{ scale: 0.97 }}
                onClick={() => setSelectedTable(table)}
                className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition min-h-[144px] ${borderStyle}`}
              >
                <div className="flex w-full items-center justify-between">
                  <span className="text-xs font-medium text-[#5A5E59] dark:text-[#A99F91]">
                    {table.zone} · {table.seats}p
                  </span>
                  {isCalling ? (
                    <BellRing className="w-4 h-4 text-[#C07F38] dark:text-[#D8A468]" />
                  ) : isBill ? (
                    <Receipt className="w-4 h-4 text-sky-600 dark:text-sky-300" />
                  ) : (
                    <Utensils className="w-4 h-4 text-[#5A5E59] dark:text-[#A99F91]" />
                  )}
                </div>

                <div className="my-2">
                  <h3 className="font-display text-lg font-bold">{table.name}</h3>
                  <p className={`text-xs font-semibold mt-0.5 ${statusColor}`}>{statusText}</p>
                </div>

                <div className="flex items-center justify-between border-t border-[#E2E0D9] dark:border-[#302A24] pt-2 text-xs">
                  <span className="font-mono text-[#525651] dark:text-[#A99F91]">
                    {ord ? `S/ ${ord.total.toFixed(2)}` : 'Sin consumo'}
                  </span>
                  <span className="text-[#3D6B35] dark:text-[#74A86B] font-semibold">Gestionar</span>
                </div>
              </motion.button>
            );
          })}
        </div>
      </main>

      <AnimatePresence>
        {selectedTable && !showOrderModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4"
            onClick={() => setSelectedTable(null)}
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-t-3xl sm:rounded-3xl border border-[#E2E0D9] bg-[#FFFFFF] dark:border-[#302A24] dark:bg-[#1B1815] p-6 shadow-2xl space-y-5"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-[#5A5E59] dark:text-[#A99F91]">
                    {selectedTable.zone} · {selectedTable.seats} personas
                  </p>
                  <h3 className="font-display text-xl font-bold">{selectedTable.name}</h3>
                </div>
                <button
                  onClick={() => setSelectedTable(null)}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-[#E8E6E0] dark:hover:bg-[#29241F]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {activeOrderForSelected ? (
                <div className="rounded-2xl border border-[#E2E0D9] bg-[#F7F6F2] dark:border-[#302A24] dark:bg-[#141210] p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-bold text-[#3D6B35] dark:text-[#74A86B]">{activeOrderForSelected.code}</span>
                    <span className="font-medium">Estado: {activeOrderForSelected.status}</span>
                  </div>
                  <div className="divide-y divide-[#E2E0D9] dark:divide-[#302A24]">
                    {activeOrderForSelected.items.map((it) => (
                      <div key={it.cartId} className="py-1.5 flex justify-between text-xs">
                        <span>
                          {it.quantity}x {it.name}
                          {it.baseChoice ? ` (${it.baseChoice})` : ''}
                        </span>
                        <span className="font-mono">
                          S/ {((it.unitPrice + it.extras.reduce((s, e) => s + e.price, 0)) * it.quantity).toFixed(2)}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="flex justify-between pt-2 border-t border-[#E2E0D9] dark:border-[#302A24] text-sm font-bold">
                    <span>Total acumulado</span>
                    <span className="font-mono">S/ {activeOrderForSelected.total.toFixed(2)}</span>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-[#5A5E59] dark:text-[#A99F91]">Esta mesa no tiene pedidos activos aún.</p>
              )}

              <div className="grid grid-cols-1 gap-2.5">
                {activeOrderForSelected && activeOrderForSelected.status !== 'entregado' && (
                  <button
                    onClick={async () => {
                      const nextStatus = activeOrderForSelected.status === 'listo' ? 'entregado' : 'listo';
                      await updateOrder(activeOrderForSelected.id, { status: nextStatus });
                      setSelectedTable(null);
                    }}
                    className="min-h-[46px] flex items-center justify-center gap-2 rounded-xl bg-[#3D6B35] text-sm font-bold text-white hover:bg-[#2F5528] dark:bg-[#74A86B] dark:text-[#12100E] transition"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {activeOrderForSelected.status === 'listo' ? 'Ya se llevó a mesa' : 'Listo para llevar a mesa'}
                  </button>
                )}

                {activeOrderForSelected && activeOrderForSelected.paymentStatus === 'pendiente' && (
                  selectedTable.status === 'cuenta_pedida' ? (
                    <div className="min-h-[44px] flex items-center justify-center gap-2 rounded-xl border border-sky-500/40 bg-sky-500/10 px-4 text-xs font-semibold text-sky-700 dark:text-sky-300">
                      <Receipt className="w-4 h-4" />
                      Cuenta enviada al POS · Esperando cobro
                    </div>
                  ) : (
                    <button
                      onClick={async () => {
                        await updateTableStatus(selectedTable.number, 'cuenta_pedida');
                        setSelectedTable(null);
                      }}
                      className="min-h-[46px] flex items-center justify-center gap-2 rounded-xl border border-[#C07F38]/40 bg-[#C07F38]/12 text-sm font-bold text-[#C07F38] hover:bg-[#C07F38] hover:text-white dark:border-[#D8A468]/40 dark:bg-[#D8A468]/15 dark:text-[#D8A468] dark:hover:bg-[#D8A468] dark:hover:text-[#12100E] transition"
                    >
                      <Receipt className="w-4 h-4" />
                      Pedir Cuenta para POS
                    </button>
                  )
                )}

                <button
                  onClick={() => {
                    setDraftCart([]);
                    setSearchMenu('');
                    setShowOrderModal(true);
                  }}
                  className={`min-h-[44px] flex items-center justify-center gap-2 rounded-xl text-xs font-bold transition ${
                    activeOrderForSelected
                      ? 'border border-[#E2E0D9] bg-[#F7F6F2] text-[#161916] hover:bg-[#E8E6E0] dark:border-[#302A24] dark:bg-[#141210] dark:text-[#F5EFE4] dark:hover:bg-[#25211D]'
                      : 'bg-[#3D6B35] text-sm text-white hover:bg-[#2F5528] dark:bg-[#74A86B] dark:text-[#12100E]'
                  }`}
                >
                  <Plus className="w-4 h-4" />
                  Tomar Nuevo Pedido
                </button>

                {selectedTable.status === 'llamando' && (
                  <button
                    onClick={async () => {
                      await updateTableStatus(
                        selectedTable.number,
                        activeOrderForSelected ? 'ocupada' : 'libre',
                        activeOrderForSelected ? activeOrderForSelected.id : null
                      );
                      setSelectedTable(null);
                    }}
                    className="min-h-[42px] rounded-xl border border-[#E2E0D9] bg-[#F7F6F2] text-xs font-semibold text-[#5A5E59] hover:bg-[#E8E6E0] dark:border-[#302A24] dark:bg-[#141210] dark:text-[#A99F91] transition"
                  >
                    Llamado atendido
                  </button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {selectedTable && showOrderModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4"
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              className="w-full max-w-2xl rounded-t-3xl sm:rounded-3xl border border-[#E2E0D9] bg-[#FFFFFF] dark:border-[#302A24] dark:bg-[#1B1815] shadow-2xl max-h-[92dvh] flex flex-col"
            >
              <div className="flex items-center justify-between border-b border-[#E2E0D9] dark:border-[#302A24] px-5 py-4">
                <div>
                  <h3 className="font-display text-lg font-bold">
                    Nuevo pedido · {selectedTable.name}
                  </h3>
                  <p className="text-xs text-[#5A5E59] dark:text-[#A99F91]">Se enviará directo a Cocina KDS</p>
                </div>
                <button
                  onClick={() => setShowOrderModal(false)}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-[#E8E6E0] dark:hover:bg-[#29241F]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-4 border-b border-[#E2E0D9] dark:border-[#302A24]">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#5A5E59] dark:text-[#A99F91]" />
                  <input
                    type="text"
                    value={searchMenu}
                    onChange={(e) => setSearchMenu(e.target.value)}
                    placeholder="Buscar producto..."
                    className="w-full h-10 rounded-xl border border-[#E2E0D9] bg-[#F7F6F2] pl-9 pr-3 text-sm focus:outline-none focus:border-[#3D6B35] dark:border-[#302A24] dark:bg-[#141210] dark:focus:border-[#74A86B]"
                  />
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {filteredMenu.map((item) => {
                  const inDraft = draftCart.find((c) => c.menuItemId === item.id);
                  return (
                    <button
                      key={item.id}
                      onClick={() => addDraftItem(item)}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#E2E0D9] bg-[#F7F6F2] p-3 text-left hover:border-[#3D6B35] dark:border-[#302A24] dark:bg-[#141210] dark:hover:border-[#74A86B] transition"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">{item.name}</p>
                        <p className="text-[11px] text-[#5A5E59] dark:text-[#A99F91]">{item.category}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {inDraft && (
                          <span className="rounded-md bg-[#3D6B35] px-2 py-0.5 font-mono text-xs font-bold text-white dark:bg-[#74A86B] dark:text-[#12100E]">
                            {inDraft.quantity}
                          </span>
                        )}
                        <span className="font-mono text-xs font-bold text-[#3D6B35] dark:text-[#74A86B]">
                          S/ {item.price}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="border-t border-[#E2E0D9] dark:border-[#302A24] p-4 flex items-center justify-between gap-4 bg-[#F7F6F2] dark:bg-[#161311]">
                <div>
                  <p className="text-xs text-[#5A5E59] dark:text-[#A99F91]">
                    {draftCart.reduce((s, c) => s + c.quantity, 0)} ítems
                  </p>
                  <p className="font-mono text-lg font-bold">S/ {draftTotal.toFixed(2)}</p>
                </div>
                <button
                  disabled={draftCart.length === 0}
                  onClick={handleSendWaiterOrder}
                  className="min-h-[44px] rounded-xl bg-[#3D6B35] px-6 text-sm font-bold text-white hover:bg-[#2F5528] dark:bg-[#74A86B] dark:text-[#12100E] disabled:opacity-40 transition"
                >
                  Enviar a Cocina
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
