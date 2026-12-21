import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Volume2, VolumeX } from 'lucide-react';
import {
  HERO_IMAGE,
  IMG_EDITORIAL_HERO_VERTICAL,
  IMG_EDITORIAL_MATCHA_POUR,
  IMG_PANCAKES,
} from '../data/menuData';
import { ZenSoundEngine } from '../utils/zenAudio';
import { SanaLogo } from './SanaLogo';

const SOUND_MUTE_STORAGE_KEY = 'sana_intro_sound_muted_v2';

interface SanaIntroSplashProps {
  onComplete: () => void;
}

interface IntroChapter {
  index: string;
  word: string;
  detail: string;
  origin: string;
  mobileImage: string;
  desktopImage: string;
  objectPosition: string;
}

const CHAPTERS: IntroChapter[] = [
  {
    index: '01',
    word: 'Saludable',
    detail: 'Proteína limpia, masa madre y cero azúcares añadidos.',
    origin: 'Fit Pancakes · 30 g de proteína',
    mobileImage: IMG_PANCAKES,
    desktopImage: IMG_PANCAKES,
    objectPosition: 'object-center',
  },
  {
    index: '02',
    word: 'Natural',
    detail: 'Matcha ceremonial de Uji y café de especialidad de Villa Rica.',
    origin: 'Matcha Sora · Primera cosecha',
    mobileImage: IMG_EDITORIAL_MATCHA_POUR,
    desktopImage: IMG_EDITORIAL_MATCHA_POUR,
    objectPosition: 'object-[50%_38%]',
  },
  {
    index: '03',
    word: 'Delicioso',
    detail: 'Preparado al momento para disfrutar, compartir y volver.',
    origin: 'Sana · Café & Brunch',
    mobileImage: IMG_EDITORIAL_HERO_VERTICAL,
    desktopImage: HERO_IMAGE,
    objectPosition: 'object-[50%_34%]',
  },
];

const CHAPTER_DURATION_MS = 2700;

export const SanaIntroSplash: React.FC<SanaIntroSplashProps> = ({ onComplete }) => {
  const [chapterIdx, setChapterIdx] = useState(0);
  const [cycleKey, setCycleKey] = useState(0);
  const [brandBeatDone, setBrandBeatDone] = useState(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [audioReady, setAudioReady] = useState(false);

  const engineRef = useRef<ZenSoundEngine | null>(null);
  const chapterRef = useRef(0);
  const mutedRef = useRef(isMuted);
  const completedRef = useRef(false);

  chapterRef.current = chapterIdx;
  mutedRef.current = isMuted;

  const finishIntro = useCallback(
    (playChime: boolean) => {
      if (completedRef.current) return;
      completedRef.current = true;
      const engine = engineRef.current;
      if (engine && playChime && !mutedRef.current && engine.isRunning()) {
        engine.playEnterChime();
        engine.dispose(true, 1.05);
      } else {
        engine?.dispose(true, 0);
      }
      onComplete();
    },
    [onComplete],
  );

  // Initialize Zen Sound Engine & attempt graceful autoplay
  useEffect(() => {
    const engine = new ZenSoundEngine();
    engineRef.current = engine;

    if (!mutedRef.current) {
      void engine.tryStartAmbient().then((started) => {
        if (started) {
          setAudioReady(true);
          engine.playChapterChime(0);
        }
      });
    }

    const unlockOnGesture = (e: Event) => {
      if (mutedRef.current || engine.isRunning()) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-zen-sound-toggle="true"]')) return;
      void engine.unmuteAndPlay(chapterRef.current).then((started) => {
        if (started) {
          setAudioReady(true);
        }
      });
    };

    window.addEventListener('pointerdown', unlockOnGesture, { passive: true });
    window.addEventListener('touchstart', unlockOnGesture, { passive: true });
    window.addEventListener('click', unlockOnGesture, { passive: true });
    window.addEventListener('keydown', unlockOnGesture, { passive: true });

    return () => {
      window.removeEventListener('pointerdown', unlockOnGesture);
      window.removeEventListener('touchstart', unlockOnGesture);
      window.removeEventListener('click', unlockOnGesture);
      window.removeEventListener('keydown', unlockOnGesture);
      engine.dispose(true);
      engineRef.current = null;
    };
  }, []);

  // Play soft singing-bowl chime when transitioning to a new chapter
  useEffect(() => {
    if (chapterIdx === 0 && cycleKey === 0) return;
    const engine = engineRef.current;
    if (engine && !mutedRef.current && engine.isRunning()) {
      engine.playChapterChime(chapterIdx);
    }
  }, [chapterIdx, cycleKey]);

  const handleToggleSound = useCallback(async () => {
    const engine = engineRef.current;
    if (!engine) return;

    if (!isMuted && audioReady && engine.isRunning()) {
      setIsMuted(true);
      setAudioReady(false);
      engine.mute();
      try {
        window.localStorage.setItem(SOUND_MUTE_STORAGE_KEY, '1');
      } catch {
        // Ignore storage errors
      }
      return;
    }

    setIsMuted(false);
    try {
      window.localStorage.setItem(SOUND_MUTE_STORAGE_KEY, '0');
    } catch {
      // Ignore storage errors
    }
    const started = await engine.unmuteAndPlay(chapterRef.current);
    setAudioReady(started);
  }, [isMuted, audioReady]);

  // Brief opening monogram signature draw before letting the chapter photography lead
  useEffect(() => {
    const beatTimer = setTimeout(() => {
      setBrandBeatDone(true);
    }, 1350);
    return () => clearTimeout(beatTimer);
  }, []);

  // Auto-advance chapters smoothly and exit straight into the portal
  useEffect(() => {
    const timer = setTimeout(() => {
      if (chapterIdx < CHAPTERS.length - 1) {
        setChapterIdx((prev) => prev + 1);
      } else {
        finishIntro(true);
      }
    }, CHAPTER_DURATION_MS);

    return () => clearTimeout(timer);
  }, [chapterIdx, cycleKey, finishIntro]);

  const handleJumpChapter = (idx: number) => {
    setChapterIdx(idx);
    setCycleKey((k) => k + 1);
  };

  const active = CHAPTERS[chapterIdx];
  const isLastChapter = chapterIdx === CHAPTERS.length - 1;

  return (
    <motion.div
      role="dialog"
      aria-label="Bienvenida a Sana Café & Brunch"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, y: -24 }}
      transition={{ duration: 0.72, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-0 z-50 h-[100dvh] w-full overflow-hidden bg-[#100E0C] text-[#F5EFE4] select-none flex flex-col justify-between"
    >
      {/* Full-Bleed Living Editorial Photography Stage with Opening Aperture Reveal */}
      <motion.div
        initial={{ clipPath: 'inset(7% 5% 7% 5% round 32px)', scale: 1.04 }}
        animate={{ clipPath: 'inset(0% 0% 0% 0% round 0px)', scale: 1 }}
        transition={{ duration: 1.25, ease: [0.16, 1, 0.3, 1] }}
        className="absolute inset-0 overflow-hidden bg-[#161310]"
      >
        <AnimatePresence mode="sync">
          <motion.div
            key={active.index}
            initial={{ opacity: 0, scale: 1.09 }}
            animate={{ opacity: 1, scale: 1.01 }}
            exit={{ opacity: 0, scale: 0.99 }}
            transition={{
              opacity: { duration: 0.95, ease: [0.16, 1, 0.3, 1] },
              scale: { duration: CHAPTER_DURATION_MS / 1000 + 1.2, ease: [0.22, 1, 0.36, 1] },
            }}
            className="absolute inset-0"
          >
            {/* Mobile Vertical-Optimized Frame */}
            <img
              src={active.mobileImage}
              alt={`${active.word} — ${active.origin}`}
              referrerPolicy="no-referrer"
              onError={(e) => {
                e.currentTarget.style.opacity = '0';
              }}
              className={`h-full w-full object-cover ${active.objectPosition} lg:hidden`}
            />
            {/* Desktop Widescreen-Optimized Frame */}
            <img
              src={active.desktopImage}
              alt={`${active.word} — ${active.origin}`}
              referrerPolicy="no-referrer"
              onError={(e) => {
                e.currentTarget.style.opacity = '0';
              }}
              className={`hidden h-full w-full object-cover ${active.objectPosition} lg:block`}
            />
          </motion.div>
        </AnimatePresence>

        {/* Measured Editorial Scrim: Upper food breathes, top chrome & lower copy remain crisp */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/55 via-black/10 to-black/88" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[55%] bg-gradient-to-t from-[#0D0B09]/92 via-[#0D0B09]/48 to-transparent" />
      </motion.div>

      {/* Brief Opening Monogram Signature Stroke (Draws once, then clears gracefully) */}
      <AnimatePresence>
        {!brandBeatDone && (
          <motion.div
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 0.96, filter: 'blur(4px)' }}
            transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center bg-[#100E0C]/35"
          >
            <svg
              viewBox="0 0 64 76"
              fill="none"
              className="h-24 w-24 sm:h-28 sm:w-28 drop-shadow-[0_12px_32px_rgba(0,0,0,0.45)]"
              aria-hidden="true"
            >
              <motion.rect
                x="6"
                y="4"
                width="52"
                height="68"
                rx="24"
                stroke="#F5EFE4"
                strokeOpacity="0.92"
                strokeWidth="2.6"
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{ duration: 0.95, ease: [0.16, 1, 0.3, 1] }}
              />
              <motion.path
                d="M44 19C44 12.5 38 9 30.5 9C22.5 9 17 13.8 17 20.5C17 28.5 24.5 32 33 35.8C41.5 39.6 47.5 43.2 47.5 52C47.5 60.2 40.5 66.5 31 66.5C22.5 66.5 16.5 61.8 16 54.5"
                stroke="#F5EFE4"
                strokeWidth="4.6"
                strokeLinecap="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 1.05, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
              />
              <motion.path
                d="M45.5 23.5C43 17 37.5 14 31 14C24.5 14 20.5 17.5 20.5 22.2C20.5 27.5 26 30.2 33.5 33.6C40.8 36.8 44.8 41.2 44.8 48.2C44.8 55.2 39 61 31.2 61C24.5 61 19.8 57.5 18.2 52"
                stroke="#D8A468"
                strokeWidth="2"
                strokeLinecap="round"
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 0.95 }}
                transition={{ duration: 0.95, delay: 0.25, ease: [0.16, 1, 0.3, 1] }}
              />
            </svg>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Minimal Top Bar (Safe-Area Aware) */}
      <header className="relative z-30 mx-auto w-full max-w-7xl flex items-center justify-between gap-3 px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-3 sm:px-8 sm:pt-6">
        <SanaLogo size="md" tone="light" />
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-zen-sound-toggle="true"
            onClick={() => void handleToggleSound()}
            aria-label={isMuted ? 'Activar sonido' : 'Silenciar sonido'}
            className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold backdrop-blur-md transition active:scale-95 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 ${
              isMuted
                ? 'border-white/25 bg-black/30 text-[#E7D8C3]/85 hover:bg-white/15'
                : 'border-[#E4B87E]/50 bg-[#E4B87E]/20 text-[#FAF5EC] hover:bg-[#E4B87E]/30'
            }`}
          >
            {isMuted ? (
              <VolumeX className="w-3.5 h-3.5 text-[#E7D8C3]/75" />
            ) : (
              <Volume2
                className={`w-3.5 h-3.5 text-[#E4B87E] ${audioReady ? 'animate-pulse' : ''}`}
              />
            )}
            <span className="whitespace-nowrap">
              {isMuted ? 'Silencio' : 'Sonido activo'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => finishIntro(false)}
            className="min-h-[40px] rounded-full border border-white/25 bg-black/30 px-4 text-xs font-semibold text-[#F5EFE4] backdrop-blur-md hover:bg-white/15 transition active:scale-95 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
          >
            Saltar
          </button>
        </div>
      </header>

      {/* Bottom Editorial Story & Interactive Chapter Rail */}
      <div className="relative z-30 mx-auto w-full max-w-7xl px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4 sm:px-8 sm:pb-10">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          {/* Poetic Chapter Copy */}
          <div className="max-w-xl">
            <AnimatePresence mode="wait">
              <motion.div
                key={active.index}
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
              >
                <p className="text-xs sm:text-sm font-medium text-[#E7D8C3]/85 tracking-[0.02em]">
                  <span className="font-mono tabular-nums text-[#D8A468]">{active.index}</span>
                  <span className="mx-2 text-white/35" aria-hidden="true">·</span>
                  <span>{active.origin}</span>
                </p>

                <h1 className="mt-2 font-display text-[clamp(2.85rem,11vw,5.25rem)] font-extrabold leading-[0.94] tracking-[-0.04em] text-[#FAF5EC] [text-wrap:balance]">
                  {active.word}
                </h1>

                <p className="mt-3 max-w-md text-[15px] sm:text-base leading-relaxed text-[#EFE6D8]/88 [text-wrap:balance]">
                  {active.detail}
                </p>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Primary Skip / Enter Action */}
          <div className="flex items-center justify-between gap-4 lg:flex-col lg:items-end">
            <button
              type="button"
              onClick={() => finishIntro(true)}
              className={`min-h-[48px] inline-flex items-center gap-2.5 rounded-full px-6 text-sm font-semibold transition active:scale-[0.98] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 ${
                isLastChapter
                  ? 'bg-[#F5EFE4] text-[#171411] hover:bg-white shadow-xl shadow-black/30'
                  : 'border border-white/25 bg-white/10 text-[#F5EFE4] backdrop-blur-md hover:bg-white/20'
              }`}
            >
              <span>Entrar a Sana</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Interactive 3-Chapter Hairline Progress Rail */}
        <nav
          aria-label="Capítulos de bienvenida"
          className="mt-6 grid grid-cols-3 gap-3 sm:gap-5 border-t border-white/15 pt-4"
        >
          {CHAPTERS.map((ch, idx) => {
            const isActive = idx === chapterIdx;
            const isPast = idx < chapterIdx;
            return (
              <button
                key={ch.index}
                type="button"
                onClick={() => handleJumpChapter(idx)}
                className="group flex flex-col items-start gap-2 text-left min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 rounded-sm"
              >
                <div className="relative h-[2px] w-full overflow-hidden rounded-full bg-white/22">
                  {isPast && <div className="h-full w-full bg-[#D8A468]" />}
                  {isActive && (
                    <motion.div
                      key={`${ch.index}-${cycleKey}`}
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{
                        duration: CHAPTER_DURATION_MS / 1000,
                        ease: 'linear',
                      }}
                      className="h-full w-full origin-left bg-[#FAF5EC]"
                    />
                  )}
                </div>
                <span
                  className={`text-xs transition-colors whitespace-nowrap truncate max-w-full ${
                    isActive
                      ? 'font-semibold text-[#FAF5EC]'
                      : 'font-medium text-[#E7D8C3]/60 group-hover:text-[#FAF5EC]/90'
                  }`}
                >
                  <span className="font-mono tabular-nums mr-1.5 opacity-75">{ch.index}</span>
                  {ch.word}
                </span>
              </button>
            );
          })}
        </nav>
      </div>
    </motion.div>
  );
};
