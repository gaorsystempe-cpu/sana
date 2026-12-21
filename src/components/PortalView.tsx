import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Bike, Lock, Play, QrCode } from 'lucide-react';
import {
  HERO_IMAGE,
  IMG_COFFEE,
  IMG_EDITORIAL_HERO_VERTICAL,
  IMG_EDITORIAL_MATCHA_POUR,
  IMG_PANCAKES,
  IMG_SANDWICH,
} from '../data/menuData';
import { PWAInstallButton } from './PWAComponents';
import { SanaLogo } from './SanaLogo';
import { ThemeToggle } from './ThemeToggle';

export type PublicPortalDestination =
  | { view: 'catalog'; mode: 'mesa'; tableNumber?: number }
  | { view: 'catalog'; mode: 'delivery' }
  | { view: 'staff-portal' };

interface PortalViewProps {
  onNavigate: (dest: PublicPortalDestination) => void;
  onReplayIntro?: () => void;
}

interface GallerySlide {
  id: string;
  index: string;
  title: string;
  note: string;
  mobileImage: string;
  desktopImage: string;
  objectPosition: string;
}

const PORTAL_GALLERY: GallerySlide[] = [
  {
    id: 'brunch',
    index: '01',
    title: 'Brunch Sana',
    note: 'Matcha de Uji, pancakes de pistacho y flat white',
    mobileImage: IMG_EDITORIAL_HERO_VERTICAL,
    desktopImage: HERO_IMAGE,
    objectPosition: 'object-[50%_36%]',
  },
  {
    id: 'matcha',
    index: '02',
    title: 'Strawberry Matcha',
    note: 'Primera cosecha ceremonial con fresa natural',
    mobileImage: IMG_EDITORIAL_MATCHA_POUR,
    desktopImage: IMG_EDITORIAL_MATCHA_POUR,
    objectPosition: 'object-[50%_40%]',
  },
  {
    id: 'pancakes',
    index: '03',
    title: 'Fit Pancakes Pistacho',
    note: 'Sin gluten · 30 g de proteína limpia',
    mobileImage: IMG_PANCAKES,
    desktopImage: IMG_PANCAKES,
    objectPosition: 'object-center',
  },
  {
    id: 'coffee',
    index: '04',
    title: 'Café de Villa Rica',
    note: 'Finca La Despreciada · 1,650 m.s.n.m',
    mobileImage: IMG_COFFEE,
    desktopImage: IMG_COFFEE,
    objectPosition: 'object-center',
  },
];

const SLIDE_INTERVAL_MS = 5200;

export const PortalView: React.FC<PortalViewProps> = ({ onNavigate, onReplayIntro }) => {
  const [slideIdx, setSlideIdx] = useState(0);
  const [slideCycle, setSlideCycle] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSlideIdx((prev) => (prev + 1) % PORTAL_GALLERY.length);
    }, SLIDE_INTERVAL_MS);
    return () => clearTimeout(timer);
  }, [slideIdx, slideCycle]);

  const handleSelectSlide = (idx: number) => {
    setSlideIdx(idx);
    setSlideCycle((c) => c + 1);
  };

  const activeSlide = PORTAL_GALLERY[slideIdx];

  return (
    <div className="relative min-h-[100dvh] w-full lg:h-[100dvh] lg:max-h-[100dvh] lg:overflow-hidden bg-[#F1F0EC] text-[#161916] dark:bg-[#12100E] dark:text-[#F5EFE4] transition-colors duration-200 select-none">
      {/* ============================================================
          MOBILE LAYOUT (< lg): Full-Bleed Editorial Cover + Thumb Sheet
          ============================================================ */}
      <div className="relative flex min-h-[100dvh] w-full flex-col justify-between lg:hidden bg-[#15120F]">
        {/* Full-Bleed Living Dish Photography */}
        <div className="absolute inset-0 overflow-hidden bg-[#1A1612]">
          <AnimatePresence mode="sync">
            <motion.img
              key={activeSlide.id}
              src={activeSlide.mobileImage}
              alt={`${activeSlide.title} — ${activeSlide.note}`}
              referrerPolicy="no-referrer"
              onError={(e) => {
                e.currentTarget.style.opacity = '0';
              }}
              initial={{ opacity: 0, scale: 1.08 }}
              animate={{ opacity: 1, scale: 1.01 }}
              exit={{ opacity: 0 }}
              transition={{
                opacity: { duration: 0.9, ease: [0.16, 1, 0.3, 1] },
                scale: { duration: SLIDE_INTERVAL_MS / 1000 + 1.2, ease: [0.22, 1, 0.36, 1] },
              }}
              className={`absolute inset-0 h-full w-full object-cover ${activeSlide.objectPosition}`}
            />
          </AnimatePresence>

          {/* Measured Top & Bottom Editorial Scrims — Middle stays bright & appetizing */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/62 via-black/22 to-transparent" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[56%] bg-gradient-to-t from-black/82 via-black/38 to-transparent" />
        </div>

        {/* Slim Safe-Area Top Header */}
        <header className="relative z-20 flex items-center justify-between gap-3 px-4 pt-[max(0.85rem,env(safe-area-inset-top))] pb-2 shrink-0">
          <SanaLogo size="md" tone="light" />
          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggle compact variant="glass" />
            <PWAInstallButton variant="glass" />
          </div>
        </header>

        {/* Bottom Thumb-Zone Editorial Narrative + Architectural Action Sheet */}
        <div className="relative z-20 flex flex-col shrink-0">
          {/* Headline & Active Dish Story floating cleanly over rich lower photo scrim */}
          <div className="px-5 pb-3.5 text-[#FAF5EC]">
            <AnimatePresence mode="wait">
              <motion.p
                key={activeSlide.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                className="text-xs font-medium text-[#EFE6D8]/90 truncate"
              >
                <span className="font-mono tabular-nums text-[#E4B87E]">{activeSlide.index}</span>
                <span className="mx-1.5 text-white/40" aria-hidden="true">·</span>
                <span>{activeSlide.title}</span>
              </motion.p>
            </AnimatePresence>

            <h1 className="mt-1 font-display text-[28px] leading-[1.04] font-bold tracking-[-0.03em] text-[#FAF5EC] [text-wrap:balance] drop-shadow-[0_2px_10px_rgba(0,0,0,0.35)]">
              Tu pausa saludable empieza aquí.
            </h1>

            {/* Compact Hairline Dish Switcher */}
            <div className="mt-2.5 grid grid-cols-4 gap-1.5" role="tablist" aria-label="Platos destacados">
              {PORTAL_GALLERY.map((slide, idx) => {
                const isActive = idx === slideIdx;
                return (
                  <button
                    key={slide.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-label={`Ver ${slide.title}`}
                    onClick={() => handleSelectSlide(idx)}
                    className="py-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 rounded-sm"
                  >
                    <div className="h-[2.5px] w-full overflow-hidden rounded-full bg-white/30">
                      {isActive && (
                        <motion.div
                          key={`${slide.id}-${slideCycle}`}
                          initial={{ scaleX: 0 }}
                          animate={{ scaleX: 1 }}
                          transition={{ duration: SLIDE_INTERVAL_MS / 1000, ease: 'linear' }}
                          className="h-full w-full origin-left bg-[#FAF5EC]"
                        />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Warm Architectural Action Sheet (Light/Dark Aware, Zero Nested Boxes) */}
          <div className="rounded-t-[28px] bg-[#F7F6F2]/96 px-4 pt-4 pb-[max(0.65rem,env(safe-area-inset-bottom))] text-[#161916] backdrop-blur-xl shadow-[0_-12px_40px_rgba(0,0,0,0.32)] dark:bg-[#171411]/95 dark:text-[#F5EFE4] border-t border-white/60 dark:border-white/10">
            <div className="flex flex-col gap-2.5">
              {/* Primary Action: Pedir en Local */}
              <motion.button
                type="button"
                whileTap={{ scale: 0.985 }}
                onClick={() => onNavigate({ view: 'catalog', mode: 'mesa' })}
                className="group min-h-[60px] w-full flex items-center justify-between gap-3 rounded-2xl bg-[#3D6B35] px-4 py-3 text-left text-[#FAF5EC] transition hover:bg-[#2F5528] dark:bg-[#74A86B] dark:text-[#12100E] dark:hover:bg-[#82B679] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3D6B35] dark:focus-visible:ring-[#74A86B]"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/14 dark:bg-black/12">
                    <QrCode className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <div className="font-display text-[17px] font-bold leading-tight whitespace-nowrap">
                      Pedir en Local
                    </div>
                    <div className="mt-0.5 text-xs opacity-85 truncate">
                      En mesa con QR o barra
                    </div>
                  </div>
                </div>
                <ArrowRight className="h-5 w-5 shrink-0 transition-transform group-hover:translate-x-0.5" />
              </motion.button>

              {/* Secondary Action: Delivery */}
              <motion.button
                type="button"
                whileTap={{ scale: 0.985 }}
                onClick={() => onNavigate({ view: 'catalog', mode: 'delivery' })}
                className="group min-h-[60px] w-full flex items-center justify-between gap-3 rounded-2xl border border-[#DCD9D0] bg-[#FFFFFF] px-4 py-3 text-left text-[#161916] transition hover:border-[#C07F38]/60 hover:bg-[#ECEAE3] dark:border-[#2E2822] dark:bg-[#211C18] dark:text-[#F5EFE4] dark:hover:border-[#D8A468]/50 dark:hover:bg-[#2A231E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C07F38] dark:focus-visible:ring-[#D8A468]"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#C07F38]/12 text-[#A66A29] dark:bg-[#D8A468]/16 dark:text-[#D8A468]">
                    <Bike className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <div className="font-display text-[17px] font-bold leading-tight whitespace-nowrap">
                      Delivery
                    </div>
                    <div className="mt-0.5 text-xs text-[#5A5E59] dark:text-[#ABA092] truncate">
                      Directo a tu domicilio
                    </div>
                  </div>
                </div>
                <ArrowRight className="h-5 w-5 shrink-0 text-[#C07F38] dark:text-[#D8A468] transition-transform group-hover:translate-x-0.5" />
              </motion.button>
            </div>

            {/* Discreet Mobile Footer */}
            <footer className="mt-2 flex items-center justify-between gap-2 px-1 text-[11px] font-medium text-[#626661] dark:text-[#9D9285]">
              <div className="flex items-center gap-2">
                <span>Sana · Brunch</span>
                {onReplayIntro && (
                  <>
                    <span aria-hidden="true" className="opacity-45">·</span>
                    <button
                      type="button"
                      onClick={onReplayIntro}
                      className="inline-flex items-center gap-1 min-h-[36px] hover:text-[#161916] dark:hover:text-[#F5EFE4] transition-colors whitespace-nowrap"
                    >
                      <Play className="w-2.5 h-2.5" />
                      Ver intro
                    </button>
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={() => onNavigate({ view: 'staff-portal' })}
                className="inline-flex items-center gap-1.5 min-h-[36px] hover:text-[#161916] dark:hover:text-[#F5EFE4] transition-colors whitespace-nowrap"
              >
                <Lock className="w-3 h-3" />
                Acceso Personal
              </button>
            </footer>
          </div>
        </div>
      </div>

      {/* ============================================================
          DESKTOP LAYOUT (>= lg): Asymmetric Editorial Magazine Split
          ============================================================ */}
      <div className="hidden h-full w-full lg:grid lg:grid-cols-12 items-stretch">
        {/* Left Editorial Command Column */}
        <div className="lg:col-span-5 flex flex-col justify-between h-full px-10 xl:px-14 2xl:px-20 py-7">
          {/* Top Bar */}
          <header className="flex items-center justify-between gap-4 shrink-0">
            <SanaLogo size="md" tone="auto" />
            <div className="flex items-center gap-2 shrink-0">
              <ThemeToggle />
              <PWAInstallButton />
            </div>
          </header>

          {/* Main Brand Statement & Ordering Choices */}
          <main className="my-auto py-8 max-w-lg">
            <p className="text-xs xl:text-[13px] font-medium text-[#5A5E59] dark:text-[#A99E90] tracking-[0.01em]">
              <span>Matcha ceremonial de Uji</span>
              <span className="mx-2 opacity-40" aria-hidden="true">·</span>
              <span>Café de Villa Rica</span>
              <span className="mx-2 opacity-40" aria-hidden="true">·</span>
              <span>Masa madre</span>
            </p>

            <h1 className="mt-4 font-display text-[clamp(2.5rem,3.6vw,3.85rem)] font-extrabold leading-[1.01] tracking-[-0.038em] text-[#161916] dark:text-[#F5EFE4] [text-wrap:balance]">
              Comer bien nunca se sintió tan bien.
            </h1>

            <p className="mt-4 max-w-md text-[15px] xl:text-base leading-relaxed text-[#525651] dark:text-[#ACA193]">
              Elige cómo quieres disfrutar hoy nuestra carta saludable: pide directo desde tu mesa o recíbelo recién preparado en casa.
            </p>

            {/* Editorial Action Stack */}
            <div className="mt-9 flex flex-col gap-3.5" aria-label="Modalidad de pedido">
              {/* Pedir en Local */}
              <motion.button
                type="button"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.99 }}
                onClick={() => onNavigate({ view: 'catalog', mode: 'mesa' })}
                className="group flex items-center justify-between gap-4 rounded-2xl bg-[#3D6B35] p-3.5 pr-5 text-left text-[#FAF5EC] transition hover:bg-[#2F5528] shadow-lg shadow-[#3D6B35]/15 dark:bg-[#74A86B] dark:text-[#12100E] dark:hover:bg-[#82B679] dark:shadow-black/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3D6B35] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F1F0EC] dark:focus-visible:ring-[#74A86B] dark:focus-visible:ring-offset-[#12100E]"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-[#2B4328]">
                    <img
                      src={IMG_SANDWICH}
                      alt=""
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        e.currentTarget.style.opacity = '0';
                      }}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 font-display text-xl font-bold leading-tight whitespace-nowrap">
                      <QrCode className="w-4 h-4 shrink-0 opacity-90" />
                      <span>Pedir en Local</span>
                    </div>
                    <p className="mt-0.5 text-xs xl:text-[13px] opacity-85 truncate">
                      Explora la carta digital en mesa o barra
                    </p>
                  </div>
                </div>
                <ArrowRight className="w-5 h-5 shrink-0 transition-transform duration-200 group-hover:translate-x-1" />
              </motion.button>

              {/* Delivery */}
              <motion.button
                type="button"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.99 }}
                onClick={() => onNavigate({ view: 'catalog', mode: 'delivery' })}
                className="group flex items-center justify-between gap-4 rounded-2xl border border-[#DCD9D0] bg-[#FFFFFF] p-3.5 pr-5 text-left text-[#161916] transition hover:border-[#C07F38]/70 dark:border-[#2E2822] dark:bg-[#1B1714] dark:text-[#F5EFE4] dark:hover:border-[#D8A468]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C07F38] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F1F0EC] dark:focus-visible:ring-[#D8A468] dark:focus-visible:ring-offset-[#12100E]"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-[#EAE1D3] dark:bg-[#2A231E]">
                    <img
                      src={IMG_PANCAKES}
                      alt=""
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        e.currentTarget.style.opacity = '0';
                      }}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 font-display text-xl font-bold leading-tight whitespace-nowrap">
                      <Bike className="w-4 h-4 shrink-0 text-[#C07F38] dark:text-[#D8A468]" />
                      <span>Delivery</span>
                    </div>
                    <p className="mt-0.5 text-xs xl:text-[13px] text-[#5A5E59] dark:text-[#ABA092] truncate">
                      Directo a tu puerta, fresco y al momento
                    </p>
                  </div>
                </div>
                <ArrowRight className="w-5 h-5 shrink-0 text-[#C07F38] dark:text-[#D8A468] transition-transform duration-200 group-hover:translate-x-1" />
              </motion.button>
            </div>
          </main>

          {/* Quiet Editorial Footer */}
          <footer className="flex items-center justify-between gap-4 border-t border-[#DFDCD3] pt-4 text-xs text-[#626661] dark:border-[#26211C] dark:text-[#9C9184] shrink-0">
            <div className="flex items-center gap-3">
              <span>Sana · Café &amp; Brunch</span>
              {onReplayIntro && (
                <>
                  <span aria-hidden="true" className="opacity-40">·</span>
                  <button
                    type="button"
                    onClick={onReplayIntro}
                    className="inline-flex items-center gap-1 hover:text-[#161916] dark:hover:text-[#F5EFE4] transition-colors whitespace-nowrap"
                  >
                    <Play className="w-3 h-3" />
                    Ver intro
                  </button>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() => onNavigate({ view: 'staff-portal' })}
              className="inline-flex items-center gap-1.5 hover:text-[#161916] dark:hover:text-[#F5EFE4] transition-colors whitespace-nowrap"
            >
              <Lock className="w-3.5 h-3.5" />
              Acceso Personal
            </button>
          </footer>
        </div>

        {/* Right Full-Height Editorial Photography Showcase */}
        <div className="lg:col-span-7 h-full p-5 xl:p-6">
          <div className="relative h-full w-full overflow-hidden rounded-[28px] bg-[#1A1612] ring-1 ring-black/8 dark:ring-white/10 shadow-2xl shadow-black/15 dark:shadow-black/50">
            <AnimatePresence mode="sync">
              <motion.img
                key={activeSlide.id}
                src={activeSlide.desktopImage}
                alt={`${activeSlide.title} — ${activeSlide.note}`}
                referrerPolicy="no-referrer"
                onError={(e) => {
                  e.currentTarget.style.opacity = '0';
                }}
                initial={{ opacity: 0, scale: 1.07 }}
                animate={{ opacity: 1, scale: 1.01 }}
                exit={{ opacity: 0 }}
                transition={{
                  opacity: { duration: 0.95, ease: [0.16, 1, 0.3, 1] },
                  scale: { duration: SLIDE_INTERVAL_MS / 1000 + 1.4, ease: [0.22, 1, 0.36, 1] },
                }}
                className={`absolute inset-0 h-full w-full object-cover ${activeSlide.objectPosition}`}
              />
            </AnimatePresence>

            {/* Measured Bottom Contrast Scrim */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[44%] bg-gradient-to-t from-black/85 via-black/38 to-transparent" />

            {/* Bottom Caption + Interactive Gallery Selector */}
            <div className="absolute inset-x-0 bottom-0 z-10 flex flex-col gap-5 p-8 xl:p-10 text-[#FAF5EC]">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeSlide.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                  className="max-w-lg"
                >
                  <p className="text-xs font-medium text-[#EFE6D8]/85">
                    <span className="font-mono tabular-nums text-[#E4B87E]">{activeSlide.index}</span>
                    <span className="mx-2 text-white/35" aria-hidden="true">/</span>
                    <span className="font-mono tabular-nums opacity-75">0{PORTAL_GALLERY.length}</span>
                    <span className="mx-2 text-white/35" aria-hidden="true">·</span>
                    <span>Especialidades de la casa</span>
                  </p>
                  <h2 className="mt-1.5 font-display text-3xl xl:text-4xl font-bold tracking-tight leading-tight">
                    {activeSlide.title}
                  </h2>
                  <p className="mt-1.5 text-sm xl:text-[15px] text-[#EFE6D8]/85">
                    {activeSlide.note}
                  </p>
                </motion.div>
              </AnimatePresence>

              {/* Clickable 4-Item Hairline Progress Strip */}
              <div
                className="grid grid-cols-4 gap-3 border-t border-white/15 pt-4"
                role="tablist"
                aria-label="Galería Sana"
              >
                {PORTAL_GALLERY.map((slide, idx) => {
                  const isActive = idx === slideIdx;
                  return (
                    <button
                      key={slide.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => handleSelectSlide(idx)}
                      className="group flex flex-col items-start gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 rounded-sm"
                    >
                      <div className="h-[2px] w-full overflow-hidden rounded-full bg-white/25">
                        {isActive && (
                          <motion.div
                            key={`${slide.id}-${slideCycle}`}
                            initial={{ scaleX: 0 }}
                            animate={{ scaleX: 1 }}
                            transition={{ duration: SLIDE_INTERVAL_MS / 1000, ease: 'linear' }}
                            className="h-full w-full origin-left bg-[#FAF5EC]"
                          />
                        )}
                      </div>
                      <span
                        className={`text-xs transition-colors truncate max-w-full ${
                          isActive
                            ? 'font-semibold text-[#FAF5EC]'
                            : 'font-medium text-[#EFE6D8]/60 group-hover:text-[#FAF5EC]/90'
                        }`}
                      >
                        {slide.title}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
