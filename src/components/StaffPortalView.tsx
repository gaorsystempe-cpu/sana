import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  ChefHat,
  Delete,
  Lock,
  Monitor,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { UserRole } from '../types';
import { SanaLogo } from './SanaLogo';
import { ThemeToggle } from './ThemeToggle';

interface StaffPortalViewProps {
  onSuccessRoute: (role: Exclude<UserRole, 'cliente'>) => void;
  onBackToPublic: () => void;
}

export const StaffPortalView: React.FC<StaffPortalViewProps> = ({
  onSuccessRoute,
  onBackToPublic,
}) => {
  const { staffSession, loginWithPin, logoutStaff } = useStore();
  const [selectedRole, setSelectedRole] = useState<Exclude<UserRole, 'cliente'> | null>(null);
  const [pinValue, setPinValue] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const roles = [
    {
      id: 'mesero' as const,
      title: 'Meseros',
      desc: 'Salón y comandas',
      pinHint: '1111',
      icon: UserCheck,
      iconColor: 'text-[#3D6B35] bg-[#3D6B35]/12 dark:text-[#74A86B] dark:bg-[#74A86B]/15',
    },
    {
      id: 'cocina' as const,
      title: 'Cocina KDS',
      desc: 'Monitor de preparación',
      pinHint: '2222',
      icon: ChefHat,
      iconColor: 'text-[#C07F38] bg-[#C07F38]/12 dark:text-[#D8A468] dark:bg-[#D8A468]/15',
    },
    {
      id: 'admin' as const,
      title: 'POS & Admin',
      desc: 'Caja Odoo, QR y gestión',
      pinHint: '0000',
      icon: Monitor,
      iconColor: 'text-[#161916] bg-[#E8E6E0] dark:text-[#F5EFE4] dark:bg-[#29241F]',
    },
  ];

  const submitPin = async (pin: string, roleOverride?: Exclude<UserRole, 'cliente'>) => {
    setLoading(true);
    setErrorMsg('');
    const targetRole = roleOverride ?? selectedRole ?? undefined;
    const res = await loginWithPin(pin, targetRole);
    setLoading(false);
    if (res.ok && res.user) {
      const dest = targetRole || res.user.role;
      setPinValue('');
      onSuccessRoute(dest);
    } else {
      setErrorMsg(res.error || 'PIN incorrecto');
      setTimeout(() => setPinValue(''), 300);
    }
  };

  const handleDigit = (d: string) => {
    if (loading || pinValue.length >= 4) return;
    const next = pinValue + d;
    setPinValue(next);
    setErrorMsg('');
    if (next.length === 4) {
      void submitPin(next);
    }
  };

  return (
    <div className="min-h-screen bg-[#F1F0EC] text-[#161916] dark:bg-[#12100E] dark:text-[#F5EFE4] flex flex-col transition-colors duration-200">
      {/* Header */}
      <header className="mx-auto w-full max-w-5xl flex items-center justify-between gap-4 px-5 py-5">
        <button
          onClick={onBackToPublic}
          className="min-h-[40px] inline-flex items-center gap-2 rounded-xl border border-[#E2E0D9] bg-[#FFFFFF] px-3.5 text-xs font-semibold text-[#161916] hover:bg-[#E8E6E0] dark:border-[#302A24] dark:bg-[#1B1815] dark:text-[#F5EFE4] dark:hover:bg-[#29241F] transition"
        >
          <ArrowLeft className="w-4 h-4" />
          Volver al Portal
        </button>

        <div className="flex items-center gap-3">
          <SanaLogo size="sm" tone="auto" />
          <ThemeToggle compact />
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-4xl px-5 py-6 flex flex-col justify-center">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center"
        >
          {/* Left: Role Profiles & Active Session */}
          <div className="space-y-5">
            <div>
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3D6B35] dark:text-[#74A86B]">
                <Lock className="w-3.5 h-3.5" />
                Acceso exclusivo para personal
              </p>
              <h1 className="mt-2 font-display text-3xl font-bold [text-wrap:balance]">
                Ingreso Operativo por Rol
              </h1>
              <p className="mt-2 text-sm text-[#5A5E59] dark:text-[#A99F91]">
                Selecciona tu área o ingresa directamente tu PIN de 4 dígitos.
              </p>
            </div>

            {staffSession && (
              <div className="flex items-center justify-between rounded-2xl border border-[#3D6B35]/30 bg-[#3D6B35]/10 dark:border-[#74A86B]/30 dark:bg-[#74A86B]/10 p-4">
                <div className="flex items-center gap-3">
                  <ShieldCheck className="w-5 h-5 text-[#3D6B35] dark:text-[#74A86B]" />
                  <div>
                    <p className="text-sm font-bold">{staffSession.name}</p>
                    <p className="text-xs text-[#3D6B35] dark:text-[#74A86B] capitalize">
                      Sesión activa: {staffSession.role}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => onSuccessRoute(staffSession.role)}
                    className="min-h-[38px] rounded-xl bg-[#3D6B35] px-3 text-xs font-bold text-white dark:bg-[#74A86B] dark:text-[#12100E]"
                  >
                    Entrar
                  </button>
                  <button
                    onClick={logoutStaff}
                    className="min-h-[38px] rounded-xl border border-[#E2E0D9] dark:border-[#302A24] px-3 text-xs hover:bg-[#E8E6E0] dark:hover:bg-[#29241F]"
                  >
                    Salir
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-3">
              {roles.map((r) => {
                const Icon = r.icon;
                const isSelected = selectedRole === r.id;
                return (
                  <button
                    key={r.id}
                    onClick={() => {
                      setSelectedRole(isSelected ? null : r.id);
                      setErrorMsg('');
                    }}
                    className={`w-full flex items-center justify-between rounded-2xl border bg-[#FFFFFF] dark:bg-[#1B1815] p-4 text-left transition ${
                      isSelected
                        ? 'border-[#3D6B35] ring-2 ring-[#3D6B35]/30 dark:border-[#74A86B] dark:ring-[#74A86B]/30'
                        : 'border-[#E2E0D9] hover:border-[#BFA98A] dark:border-[#302A24] dark:hover:border-[#4A4138]'
                    }`}
                  >
                    <div className="flex items-center gap-3.5">
                      <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${r.iconColor}`}>
                        <Icon className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="font-display text-base font-bold">{r.title}</p>
                        <p className="text-xs text-[#5A5E59] dark:text-[#A99F91]">{r.desc}</p>
                      </div>
                    </div>
                    <span className="font-mono text-xs text-[#5A5E59] dark:text-[#A99F91]">PIN {r.pinHint}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: PIN Pad */}
          <div className="rounded-3xl border border-[#E2E0D9] bg-[#FFFFFF] dark:border-[#302A24] dark:bg-[#1B1815] p-6 shadow-xl shadow-[#161916]/5 dark:shadow-black/40 max-w-sm w-full mx-auto">
            <div className="text-center">
              <p className="font-display text-lg font-bold">
                {selectedRole
                  ? `PIN para ${roles.find((r) => r.id === selectedRole)?.title}`
                  : 'Ingresa tu PIN'}
              </p>
              <p className="text-xs text-[#5A5E59] dark:text-[#A99F91] mt-0.5">
                Acceso automático según tu rol
              </p>
            </div>

            <div className="mt-6 flex justify-center gap-4">
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className={`h-4 w-4 rounded-full border transition-all ${
                    i < pinValue.length
                      ? 'scale-110 border-[#3D6B35] bg-[#3D6B35] dark:border-[#74A86B] dark:bg-[#74A86B]'
                      : 'border-[#CFC2AC] bg-[#F1F0EC] dark:border-[#3A332B] dark:bg-[#12100E]'
                  }`}
                />
              ))}
            </div>

            {errorMsg ? (
              <p className="mt-3 text-center text-xs font-medium text-rose-600 dark:text-rose-400">{errorMsg}</p>
            ) : (
              <div className="mt-3 flex justify-center gap-3 text-[11px] font-medium">
                <button
                  type="button"
                  onClick={() => void submitPin('1111', 'mesero')}
                  className="text-[#3D6B35] dark:text-[#74A86B] hover:underline"
                >
                  Demo Mesero
                </button>
                <span className="text-[#CFC2AC] dark:text-[#3A332B]">·</span>
                <button
                  type="button"
                  onClick={() => void submitPin('2222', 'cocina')}
                  className="text-[#C07F38] dark:text-[#D8A468] hover:underline"
                >
                  Demo Cocina
                </button>
                <span className="text-[#CFC2AC] dark:text-[#3A332B]">·</span>
                <button
                  type="button"
                  onClick={() => void submitPin('0000', 'admin')}
                  className="text-[#161916] dark:text-[#F5EFE4] hover:underline"
                >
                  Demo Admin
                </button>
              </div>
            )}

            <div className="mt-5 grid grid-cols-3 gap-2.5">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                <button
                  key={digit}
                  onClick={() => handleDigit(digit)}
                  className="h-14 rounded-xl border border-[#E2E0D9] bg-[#F1F0EC] font-mono text-xl font-semibold hover:bg-[#E8E6E0] dark:border-[#302A24] dark:bg-[#141210] dark:hover:bg-[#25211D] active:scale-95 transition"
                >
                  {digit}
                </button>
              ))}
              <button
                onClick={() => {
                  setPinValue('');
                  setErrorMsg('');
                }}
                className="h-14 rounded-xl border border-[#E2E0D9] bg-[#F7F6F2] text-xs font-medium text-[#5A5E59] hover:bg-[#E8E6E0] dark:border-[#302A24] dark:bg-[#141210] dark:text-[#A99F91] dark:hover:bg-[#25211D] transition"
              >
                Limpiar
              </button>
              <button
                onClick={() => handleDigit('0')}
                className="h-14 rounded-xl border border-[#E2E0D9] bg-[#F1F0EC] font-mono text-xl font-semibold hover:bg-[#E8E6E0] dark:border-[#302A24] dark:bg-[#141210] dark:hover:bg-[#25211D] active:scale-95 transition"
              >
                0
              </button>
              <button
                onClick={() => setPinValue((prev) => prev.slice(0, -1))}
                className="h-14 flex items-center justify-center rounded-xl border border-[#E2E0D9] bg-[#F7F6F2] text-[#5A5E59] hover:bg-[#E8E6E0] dark:border-[#302A24] dark:bg-[#141210] dark:text-[#A99F91] dark:hover:bg-[#25211D] active:scale-95 transition"
                aria-label="Borrar dígito"
              >
                <Delete className="w-5 h-5" />
              </button>
            </div>
          </div>
        </motion.div>
      </main>
    </div>
  );
};
