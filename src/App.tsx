import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CatalogView } from './components/CatalogView';
import { KitchenView } from './components/KitchenView';
import { OfflineIndicator } from './components/PWAComponents';
import { PortalView, PublicPortalDestination } from './components/PortalView';
import { PosAdminView } from './components/PosAdminView';
import { SanaIntroSplash } from './components/SanaIntroSplash';
import { StaffPortalView } from './components/StaffPortalView';
import { WaiterView } from './components/WaiterView';
import { StoreProvider, useStore } from './context/StoreContext';
import { ThemeProvider } from './context/ThemeContext';

type AppRoute =
  | { view: 'portal' }
  | { view: 'staff-portal' }
  | { view: 'catalog'; mode: 'mesa' | 'delivery'; tableNumber?: number; tableCode?: string }
  | { view: 'mesero' }
  | { view: 'cocina' }
  | { view: 'admin' };

function getInitialRoute(): AppRoute {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    const mesaParam = params.get('mesa');
    if (mesaParam) {
      const tableNum = parseInt(mesaParam, 10);
      const codeParam = params.get('codigo') || params.get('code') || undefined;
      if (!Number.isNaN(tableNum) && tableNum > 0) {
        return {
          view: 'catalog',
          mode: 'mesa',
          tableNumber: tableNum,
          tableCode: codeParam?.trim().toUpperCase(),
        };
      }
    }
    if (params.get('catalogo') === '1') {
      return { view: 'catalog', mode: 'mesa' };
    }
    if (params.get('delivery') === '1') {
      return { view: 'catalog', mode: 'delivery' };
    }
    if (params.get('staff') === '1' || window.location.pathname === '/staff') {
      return { view: 'staff-portal' };
    }
  }
  return { view: 'portal' };
}

function shouldShowInitialIntro(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return params.get('staff') !== '1' && window.location.pathname !== '/staff';
}

function AppContent() {
  const { staffSession } = useStore();
  const [route, setRoute] = useState<AppRoute>(getInitialRoute);
  const [showIntro, setShowIntro] = useState<boolean>(shouldShowInitialIntro);

  const handleIntroComplete = useCallback(() => {
    setShowIntro(false);
  }, []);

  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.delete('mesa');
    url.searchParams.delete('codigo');
    url.searchParams.delete('code');
    url.searchParams.delete('catalogo');
    url.searchParams.delete('delivery');
    url.searchParams.delete('staff');

    if (route.view === 'catalog' && route.mode === 'mesa' && route.tableNumber) {
      url.searchParams.set('mesa', String(route.tableNumber));
      if (route.tableCode) {
        url.searchParams.set('codigo', route.tableCode);
      }
    } else if (route.view === 'catalog' && route.mode === 'mesa') {
      url.searchParams.set('catalogo', '1');
    } else if (route.view === 'catalog' && route.mode === 'delivery') {
      url.searchParams.set('delivery', '1');
    } else if (route.view === 'staff-portal' || route.view === 'mesero' || route.view === 'cocina' || route.view === 'admin') {
      url.searchParams.set('staff', '1');
    }
    window.history.replaceState({}, '', url.toString());
  }, [route]);

  const handlePublicPortalNavigate = (dest: PublicPortalDestination) => {
    if (dest.view === 'catalog') {
      setRoute({
        view: 'catalog',
        mode: dest.mode,
        tableNumber: dest.mode === 'mesa' ? dest.tableNumber : undefined,
      });
    } else if (dest.view === 'staff-portal') {
      setRoute({ view: 'staff-portal' });
    }
  };

  // Role guard for staff routes
  const effectiveRoute: AppRoute = (() => {
    if (route.view === 'mesero' || route.view === 'cocina' || route.view === 'admin') {
      if (!staffSession) return { view: 'staff-portal' };
      if (staffSession.role !== 'admin' && staffSession.role !== route.view) {
        return { view: 'staff-portal' };
      }
    }
    return route;
  })();

  const routeKey =
    effectiveRoute.view === 'catalog'
      ? `catalog-${effectiveRoute.mode}-${effectiveRoute.tableNumber ?? 'd'}`
      : effectiveRoute.view;

  return (
    <>
      <AnimatePresence>
        {showIntro && <SanaIntroSplash key="sana-intro" onComplete={handleIntroComplete} />}
      </AnimatePresence>

      <AnimatePresence mode="wait">
        <motion.div
          key={routeKey}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          className={
            effectiveRoute.view === 'portal'
              ? 'min-h-[100dvh] lg:h-[100dvh] lg:overflow-hidden'
              : 'min-h-[100dvh]'
          }
        >
          {effectiveRoute.view === 'portal' && (
            <PortalView
              onNavigate={handlePublicPortalNavigate}
              onReplayIntro={() => setShowIntro(true)}
            />
          )}

          {effectiveRoute.view === 'staff-portal' && (
            <StaffPortalView
              onSuccessRoute={(role) => setRoute({ view: role })}
              onBackToPublic={() => setRoute({ view: 'portal' })}
            />
          )}

          {effectiveRoute.view === 'catalog' && (
            <CatalogView
              mode={effectiveRoute.mode}
              tableNumber={effectiveRoute.tableNumber}
              tableCode={effectiveRoute.tableCode}
              onExitToPortal={() => setRoute({ view: 'portal' })}
            />
          )}

          {effectiveRoute.view === 'mesero' && (
            <WaiterView onExitToPortal={() => setRoute({ view: 'staff-portal' })} />
          )}

          {effectiveRoute.view === 'cocina' && (
            <KitchenView onExitToPortal={() => setRoute({ view: 'staff-portal' })} />
          )}

          {effectiveRoute.view === 'admin' && (
            <PosAdminView
              onExitToPortal={() => setRoute({ view: 'staff-portal' })}
              onOpenTableClient={(tableNumber, tableCode) =>
                setRoute({ view: 'catalog', mode: 'mesa', tableNumber, tableCode })
              }
            />
          )}
        </motion.div>
      </AnimatePresence>
      <OfflineIndicator />
    </>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <StoreProvider>
        <AppContent />
      </StoreProvider>
    </ThemeProvider>
  );
}
