import React, { useState } from 'react';
import { Download, RefreshCw, Share, WifiOff, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const PWAInstallButton: React.FC<{ variant?: 'default' | 'glass' }> = ({
  variant = 'default',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const handleRefreshApp = async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        await reg?.update();
      }
    } catch {
      // Ignore update errors and proceed to reload
    }
    window.location.reload();
  };

  if (isInstalled) {
    return (
      <button
        type="button"
        onClick={() => void handleRefreshApp()}
        aria-label="Actualizar página"
        title="Actualizar página"
        className={
          variant === 'glass'
            ? 'min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-full border border-white/25 bg-black/35 px-3 text-xs font-semibold text-[#FAF5EC] backdrop-blur-md hover:bg-black/50 transition active:scale-95 shrink-0'
            : 'min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl border border-[#E2E0D9] bg-[#FFFFFF] px-2.5 text-xs font-semibold text-[#161916] hover:bg-[#E8E6E0] dark:border-[#302A24] dark:bg-[#1E1A17] dark:text-[#F5EFE4] dark:hover:bg-[#29241F] transition active:scale-95 shrink-0'
        }
      >
        <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
      </button>
    );
  }

  if (isInstallable) {
    return (
      <button
        onClick={install}
        className={
          variant === 'glass'
            ? 'min-h-[40px] flex items-center gap-1.5 rounded-full border border-white/25 bg-black/35 px-3.5 py-2 text-xs font-semibold text-[#FAF5EC] backdrop-blur-md hover:bg-black/50 transition active:scale-95 whitespace-nowrap shrink-0'
            : 'min-h-[40px] flex items-center gap-2 rounded-xl bg-[#3D6B35] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#2F5528] dark:bg-[#74A86B] dark:text-[#12100E] dark:hover:bg-[#84B87B] transition active:scale-95 whitespace-nowrap shrink-0'
        }
      >
        <Download className="w-3.5 h-3.5" />
        Instalar
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          onClick={() => setShowIOSGuide(true)}
          className={
            variant === 'glass'
              ? 'min-h-[40px] flex items-center gap-1.5 rounded-full border border-white/25 bg-black/35 px-3.5 py-2 text-xs font-semibold text-[#FAF5EC] backdrop-blur-md hover:bg-black/50 transition whitespace-nowrap shrink-0'
              : 'min-h-[40px] flex items-center gap-1.5 rounded-xl border border-[#E2E0D9] bg-[#FFFFFF] px-3 py-2 text-xs font-semibold text-[#161916] hover:bg-[#E8E6E0] dark:border-[#302A24] dark:bg-[#1E1A17] dark:text-[#F5EFE4] dark:hover:bg-[#29241F] transition whitespace-nowrap shrink-0'
          }
        >
          <Download className="w-3.5 h-3.5" />
          Instalar
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-4">
            <div className="w-full max-w-sm rounded-2xl border border-[#E2E0D9] bg-[#FFFFFF] p-6 text-[#161916] dark:border-[#302A24] dark:bg-[#1B1815] dark:text-[#F5EFE4] shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-semibold">Instalar Sana en iOS</h3>
                <button
                  onClick={() => setShowIOSGuide(false)}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#5A5E59] hover:bg-[#E8E6E0] dark:text-[#A99F91] dark:hover:bg-[#29241F]"
                  aria-label="Cerrar"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="mt-4 space-y-3 text-sm text-[#525651] dark:text-[#B9B0A2]">
                <li className="flex items-center gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#3D6B35]/15 text-xs font-semibold text-[#3D6B35] dark:bg-[#74A86B]/20 dark:text-[#74A86B]">
                    1
                  </span>
                  <span>
                    Toca el botón <strong className="text-[#161916] dark:text-white inline-flex items-center gap-1"><Share className="w-3.5 h-3.5" /> Compartir</strong> en Safari.
                  </span>
                </li>
                <li className="flex items-center gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#3D6B35]/15 text-xs font-semibold text-[#3D6B35] dark:bg-[#74A86B]/20 dark:text-[#74A86B]">
                    2
                  </span>
                  <span>
                    Desliza hacia abajo y selecciona <strong className="text-[#161916] dark:text-white">Agregar a inicio</strong>.
                  </span>
                </li>
              </ol>
              <button
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full min-h-[44px] rounded-xl bg-[#3D6B35] py-2.5 text-sm font-semibold text-white hover:bg-[#2F5528] dark:bg-[#74A86B] dark:text-[#12100E] transition"
              >
                Entendido
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 sm:bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500 px-3 py-2 text-xs font-semibold text-neutral-950 shadow-lg">
      <WifiOff className="w-3.5 h-3.5" />
      Modo sin conexión — Usando caché local
    </div>
  );
};
