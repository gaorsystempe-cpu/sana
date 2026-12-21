import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import jsQR from 'jsqr';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  CheckCircle2,
  Phone,
  QrCode,
  RefreshCw,
  ScanLine,
  Upload,
  User,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  HERO_IMAGE,
  IMG_EDITORIAL_MATCHA_POUR,
  IMG_PANCAKES,
} from '../data/menuData';
import { SanaLogo } from './SanaLogo';
import { ThemeToggle } from './ThemeToggle';

export interface VerifiedMesaSession {
  tableNumber: number;
  customerName: string;
  customerPhone: string;
}

interface MesaCheckinViewProps {
  initialTableNumber?: number;
  initialQrCode?: string;
  onVerified: (session: VerifiedMesaSession) => void;
  onBackToPortal: () => void;
}

const HERO_SLIDES = [
  { src: HERO_IMAGE, label: 'Brunch recién hecho' },
  { src: IMG_EDITORIAL_MATCHA_POUR, label: 'Matcha ceremonial de Uji' },
  { src: IMG_PANCAKES, label: 'Fit Pancakes Pistacho' },
];

function parseTableQrPayload(raw: string): number | null {
  const text = raw.trim();
  if (!text) return null;

  try {
    const parsedUrl = new URL(text);
    const mesa = parsedUrl.searchParams.get('mesa');
    if (mesa) {
      const tableNum = parseInt(mesa, 10);
      if (!Number.isNaN(tableNum) && tableNum > 0) return tableNum;
    }
  } catch {
    // Continue checking relative / shorthand formats
  }

  const mesaQueryMatch = text.match(/mesa=(\d+)/i);
  if (mesaQueryMatch) {
    const tableNum = parseInt(mesaQueryMatch[1], 10);
    if (!Number.isNaN(tableNum) && tableNum > 0) return tableNum;
  }

  const shortMatch = text.match(/^(?:M|MESA)\s*[-:]?\s*(\d+)(?:\s*[-:]\s*[A-Za-z0-9]+)?$/i);
  if (shortMatch) {
    const tableNum = parseInt(shortMatch[1], 10);
    if (!Number.isNaN(tableNum) && tableNum > 0) return tableNum;
  }

  return null;
}

export const MesaCheckinView: React.FC<MesaCheckinViewProps> = ({
  initialTableNumber,
  onVerified,
  onBackToPortal,
}) => {
  const { state } = useStore();

  const [step, setStep] = useState<'scan' | 'customer-info'>(() =>
    initialTableNumber ? 'customer-info' : 'scan',
  );
  const [verifiedTableNum, setVerifiedTableNum] = useState<number | null>(
    initialTableNumber ?? null,
  );
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [heroIdx, setHeroIdx] = useState(0);

  // Camera scanner state
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [simulating, setSimulating] = useState(false);
  const [readingImage, setReadingImage] = useState(false);
  const [detectedTable, setDetectedTable] = useState<{ number: number; name: string } | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number>(0);
  const detectTimerRef = useRef<number | null>(null);

  // Cycle appetizing banner photos
  useEffect(() => {
    const t = window.setInterval(() => {
      setHeroIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 4500);
    return () => window.clearInterval(t);
  }, []);

  const stopScanner = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  const completeScanToCustomerStep = useCallback(
    (tableNumber: number) => {
      const table = state.tables.find((t) => t.number === tableNumber);
      stopScanner();
      setCameraError(null);
      setSimulating(false);
      setDetectedTable({
        number: tableNumber,
        name: table?.name || `Mesa ${String(tableNumber).padStart(2, '0')}`,
      });

      if (detectTimerRef.current) {
        window.clearTimeout(detectTimerRef.current);
      }
      detectTimerRef.current = window.setTimeout(() => {
        setDetectedTable(null);
        setVerifiedTableNum(tableNumber);
        setStep('customer-info');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }, 650);
    },
    [state.tables, stopScanner],
  );

  useEffect(() => {
    return () => {
      if (detectTimerRef.current) {
        window.clearTimeout(detectTimerRef.current);
      }
    };
  }, []);

  const handleScannedQr = useCallback(
    (payload: string) => {
      const tableNumber = parseTableQrPayload(payload);
      if (!tableNumber) {
        setCameraError('Este QR no corresponde a una mesa de Sana. Intenta nuevamente.');
        return;
      }

      const tableExists = state.tables.some((t) => t.number === tableNumber);
      if (!tableExists) {
        setCameraError(`No encontramos la mesa ${tableNumber}.`);
        return;
      }

      completeScanToCustomerStep(tableNumber);
    },
    [state.tables, completeScanToCustomerStep],
  );

  const handleSimulateScan = () => {
    if (simulating || detectedTable || readingImage) return;
    const demoTable = state.tables[0];
    if (!demoTable) return;
    setCameraError(null);
    setSimulating(true);
    if (detectTimerRef.current) {
      window.clearTimeout(detectTimerRef.current);
    }
    detectTimerRef.current = window.setTimeout(() => {
      completeScanToCustomerStep(demoTable.number);
    }, 900);
  };

  const handleUploadQrImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setCameraError(null);
    setReadingImage(true);

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const maxSide = 1280;
        const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
        canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          setCameraError('No pudimos leer la imagen. Intenta con otra captura del QR.');
          setReadingImage(false);
          URL.revokeObjectURL(objectUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'attemptBoth',
        });
        setReadingImage(false);
        URL.revokeObjectURL(objectUrl);

        if (!decoded?.data) {
          setCameraError(
            'No detectamos un código QR en esa imagen. Asegúrate de que el QR se vea nítido y completo.',
          );
          return;
        }
        handleScannedQr(decoded.data);
      } catch {
        setReadingImage(false);
        URL.revokeObjectURL(objectUrl);
        setCameraError('Ocurrió un error al analizar la imagen. Prueba con otra foto.');
      }
    };
    img.onerror = () => {
      setReadingImage(false);
      URL.revokeObjectURL(objectUrl);
      setCameraError('No pudimos abrir ese archivo de imagen.');
    };
    img.src = objectUrl;
  };

  // Start live camera scanner whenever on Step 1
  useEffect(() => {
    if (step !== 'scan' || detectedTable) {
      stopScanner();
      return;
    }

    let cancelled = false;
    setCameraError(null);

    const startCamera = async () => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError(
          'Tu navegador no permite abrir la cámara. Escanea el QR de tu mesa directamente con la cámara de tu celular.',
        );
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setCameraActive(true);

        const scanFrame = () => {
          if (cancelled) return;
          const video = videoRef.current;
          const canvas = canvasRef.current;
          if (video && canvas && video.readyState >= video.HAVE_ENOUGH_DATA) {
            const width = video.videoWidth;
            const height = video.videoHeight;
            if (width > 0 && height > 0) {
              canvas.width = width;
              canvas.height = height;
              const ctx = canvas.getContext('2d', { willReadFrequently: true });
              if (ctx) {
                ctx.drawImage(video, 0, 0, width, height);
                const imageData = ctx.getImageData(0, 0, width, height);
                const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
                  inversionAttempts: 'dontInvert',
                });
                if (decoded?.data) {
                  handleScannedQr(decoded.data);
                  return;
                }
              }
            }
          }
          rafRef.current = requestAnimationFrame(scanFrame);
        };

        rafRef.current = requestAnimationFrame(scanFrame);
      } catch {
        if (!cancelled) {
          setCameraError(
            'No pudimos acceder a la cámara. Permite el acceso o escanea el QR de tu mesa directamente con la cámara de tu celular.',
          );
        }
      }
    };

    void startCamera();

    return () => {
      cancelled = true;
      stopScanner();
    };
  }, [step, retryCount, detectedTable, stopScanner, handleScannedQr]);

  const handleConfirmCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifiedTableNum) return;

    const cleanName = customerName.trim();
    const digitsOnly = customerPhone.replace(/\D/g, '');

    if (cleanName.length < 2) {
      setFormError('Escribe tu nombre para llamar tu pedido.');
      return;
    }
    if (digitsOnly.length < 7) {
      setFormError('Ingresa un número de teléfono válido.');
      return;
    }

    setFormError(null);
    onVerified({
      tableNumber: verifiedTableNum,
      customerName: cleanName,
      customerPhone: customerPhone.trim(),
    });
  };

  const verifiedTable = state.tables.find((t) => t.number === verifiedTableNum);
  const activeHero = HERO_SLIDES[heroIdx];

  return (
    <div className="relative min-h-[100dvh] bg-[#F1F0EC] text-[#161916] dark:bg-[#12100E] dark:text-[#F5EFE4] flex flex-col overflow-x-hidden transition-colors duration-200">
      {/* Subtle Ambient Botanical & Warm Color Glow Behind Card */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-24 -left-20 h-72 w-72 rounded-full bg-[#3D6B35]/12 dark:bg-[#74A86B]/14 blur-3xl" />
        <div className="absolute -bottom-24 -right-16 h-80 w-80 rounded-full bg-[#C07F38]/14 dark:bg-[#D8A468]/12 blur-3xl" />
      </div>

      {/* Clean Sticky Header */}
      <header className="sticky top-0 z-30 h-14 border-b border-black/[0.06] bg-[#F1F0EC]/88 dark:border-[#302A24] dark:bg-[#12100E]/88 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-4xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                stopScanner();
                onBackToPortal();
              }}
              className="min-h-[40px] min-w-[40px] -ml-1.5 flex items-center justify-center rounded-xl text-[#525651] hover:bg-[#E8E6E0] hover:text-[#161916] dark:text-[#A99F91] dark:hover:bg-[#1E1A17] dark:hover:text-[#F5EFE4] transition"
              aria-label="Volver al portal"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <SanaLogo size="sm" tone="auto" />
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3D6B35] dark:text-[#74A86B] whitespace-nowrap">
              <QrCode className="w-3.5 h-3.5" />
              <span>En Local</span>
            </span>
            <ThemeToggle compact />
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-4 py-5 sm:px-6 sm:py-8">
        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
          className="overflow-hidden rounded-[28px] bg-white shadow-[0_14px_44px_rgba(22,25,22,0.10)] dark:border dark:border-[#302A24] dark:bg-[#1B1815] dark:shadow-black/40"
        >
          {/* Appetizing Animated Culinary Header Banner */}
          <div className="relative h-36 sm:h-44 w-full overflow-hidden bg-[#1D2B1B]">
            <AnimatePresence mode="sync">
              <motion.img
                key={activeHero.src}
                src={activeHero.src}
                alt={activeHero.label}
                referrerPolicy="no-referrer"
                initial={{ opacity: 0, scale: 1.1 }}
                animate={{ opacity: 1, scale: 1.02 }}
                exit={{ opacity: 0 }}
                transition={{
                  opacity: { duration: 0.85, ease: [0.16, 1, 0.3, 1] },
                  scale: { duration: 5.5, ease: [0.22, 1, 0.36, 1] },
                }}
                onError={(e) => {
                  e.currentTarget.style.opacity = '0';
                }}
                className="absolute inset-0 h-full w-full object-cover object-center"
              />
            </AnimatePresence>

            {/* Vibrant Botanical Warm Scrim */}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#162814]/92 via-[#162814]/42 to-black/15" />

            {/* Live Progress Indicator Top-Right */}
            <div className="absolute top-3.5 right-4 flex items-center gap-1.5">
              {HERO_SLIDES.map((s, idx) => (
                <span
                  key={s.label}
                  className={`h-1.5 rounded-full transition-all duration-500 ${
                    idx === heroIdx ? 'w-5 bg-[#E4B87E]' : 'w-1.5 bg-white/45'
                  }`}
                />
              ))}
            </div>

            {/* Warm Hospitality Copy */}
            <div className="absolute inset-x-0 bottom-0 p-5 text-[#FAF5EC]">
              <p className="text-[11px] font-semibold tracking-wide text-[#E4B87E]">
                {step === 'scan' ? 'Paso 1 de 2 · Escanea tu mesa' : 'Paso 2 de 2 · Ya casi listo'}
                <span className="mx-1.5 opacity-50" aria-hidden="true">·</span>
                <span className="text-[#EFE6D8]/90">{activeHero.label}</span>
              </p>
              <AnimatePresence mode="wait">
                <motion.h1
                  key={step}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.3 }}
                  className="mt-1 font-display text-[23px] sm:text-[26px] font-bold leading-tight tracking-tight [text-wrap:balance]"
                >
                  {step === 'scan'
                    ? 'Escanea el QR de tu mesa'
                    : '¿A nombre de quién preparamos?'}
                </motion.h1>
              </AnimatePresence>
            </div>
          </div>

          {/* Interactive Card Body */}
          <div className="p-5 sm:p-6">
            <AnimatePresence mode="wait">
              {step === 'scan' ? (
                <motion.div
                  key="step-scan"
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 12 }}
                  transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                  className="space-y-4"
                >
                  <p className="text-xs sm:text-[13px] text-[#5A5E59] dark:text-[#A99F91] leading-relaxed">
                    Apunta con tu cámara al código QR de tu mesa para abrir la carta y pedir directo a cocina.
                  </p>

                  <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-[#161916]">
                    <video
                      ref={videoRef}
                      playsInline
                      muted
                      className="h-full w-full object-cover"
                    />
                    <canvas ref={canvasRef} className="hidden" />
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleUploadQrImage}
                      className="hidden"
                      aria-label="Subir imagen de código QR"
                    />

                    {/* Animated Glowing Scan Frame */}
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                      <motion.div
                        animate={
                          simulating
                            ? { scale: [1, 1.05, 1] }
                            : { scale: 1 }
                        }
                        transition={
                          simulating
                            ? { duration: 0.55, repeat: Infinity, ease: 'easeInOut' }
                            : { duration: 0.2 }
                        }
                        className="relative h-48 w-48 rounded-2xl border-2 border-[#74A86B] shadow-[0_0_0_9999px_rgba(0,0,0,0.48)] overflow-hidden"
                      >
                        <motion.div
                          animate={{ y: ['0%', '100%', '0%'] }}
                          transition={{
                            duration: simulating ? 0.65 : 2.2,
                            repeat: Infinity,
                            ease: 'easeInOut',
                          }}
                          className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-transparent via-[#A4DE98] to-transparent shadow-[0_0_12px_#74A86B]"
                        />
                      </motion.div>
                    </div>

                    {!cameraActive && !cameraError && !simulating && !detectedTable && !readingImage && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#161916]/85 text-[#F5EFE4] p-4 text-center">
                        <Camera className="w-7 h-7 text-[#74A86B] mb-2 animate-pulse" />
                        <p className="text-xs font-medium">Activando cámara...</p>
                      </div>
                    )}

                    {(simulating || readingImage) && !detectedTable && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#162814]/65 backdrop-blur-[2px] text-[#FAF5EC] p-4 text-center">
                        <ScanLine className="w-8 h-8 text-[#A4DE98] mb-2 animate-pulse" />
                        <p className="text-sm font-bold">
                          {readingImage ? 'Leyendo imagen QR...' : 'Escaneando mesa de prueba...'}
                        </p>
                      </div>
                    )}

                    {detectedTable && (
                      <motion.div
                        initial={{ opacity: 0, scale: 0.92 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="absolute inset-0 flex flex-col items-center justify-center bg-[#1C3818]/92 backdrop-blur-sm text-[#FAF5EC] p-4 text-center"
                      >
                        <motion.div
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          transition={{ type: 'spring', stiffness: 460, damping: 18 }}
                          className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#74A86B] text-[#12100E] mb-2.5 shadow-lg"
                        >
                          <CheckCircle2 className="w-7 h-7" />
                        </motion.div>
                        <p className="font-display text-lg font-bold">
                          {detectedTable.name} detectada
                        </p>
                        <p className="text-xs text-[#CFE5C9] mt-0.5">
                          Continuando con tu pedido...
                        </p>
                      </motion.div>
                    )}
                  </div>

                  {cameraError ? (
                    <div className="rounded-xl border border-amber-500/35 bg-amber-500/12 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200 leading-relaxed flex items-start justify-between gap-2.5">
                      <span>{cameraError}</span>
                      <button
                        type="button"
                        onClick={() => setRetryCount((c) => c + 1)}
                        className="inline-flex items-center gap-1 shrink-0 font-bold text-[#3D6B35] underline underline-offset-2 dark:text-[#8BC082]"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Reintentar</span>
                      </button>
                    </div>
                  ) : (
                    <p className="text-center text-xs text-[#5A5E59] dark:text-[#A99F91]">
                      Apunta al QR impreso de tu mesa, sube una foto o prueba la simulación.
                    </p>
                  )}

                  {/* Upload QR Image & Demo Scan Actions */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.98 }}
                      disabled={simulating || readingImage || Boolean(detectedTable)}
                      onClick={() => fileInputRef.current?.click()}
                      className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-2xl border border-[#E2E0D9] bg-[#F7F6F2] px-3 py-2.5 text-xs sm:text-[13px] font-semibold text-[#161916] hover:bg-[#EAE8E1] dark:border-[#302A24] dark:bg-[#141210] dark:text-[#F5EFE4] dark:hover:bg-[#231F1B] disabled:opacity-50 transition"
                    >
                      <Upload className="w-4 h-4 text-[#3D6B35] dark:text-[#74A86B] shrink-0" />
                      <span>Subir QR</span>
                    </motion.button>

                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.98 }}
                      disabled={simulating || readingImage || Boolean(detectedTable)}
                      onClick={handleSimulateScan}
                      className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#3D6B35] to-[#275122] px-3 py-2.5 text-xs sm:text-[13px] font-bold text-white shadow-[0_6px_18px_rgba(61,107,53,0.3)] hover:brightness-105 dark:from-[#74A86B] dark:to-[#5C9154] dark:text-[#12100E] disabled:opacity-50 transition"
                    >
                      <ScanLine className="w-4 h-4 shrink-0" />
                      <span>Simular escaneo</span>
                    </motion.button>
                  </div>
                </motion.div>
              ) : (
                <motion.form
                  key="step-customer"
                  onSubmit={handleConfirmCustomer}
                  initial={{ opacity: 0, x: 16 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -12 }}
                  transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                  className="space-y-4"
                >
                  {/* Animated Verified Mesa Celebration Bar */}
                  <motion.div
                    initial={{ scale: 0.94, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                    className="flex items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-[#EBF4E8] to-[#F7F3E8] border border-[#C6DEC0] px-4 py-3 dark:from-[#1B2A19] dark:to-[#241E15] dark:border-[#344B31]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <motion.div
                        initial={{ scale: 0, rotate: -20 }}
                        animate={{ scale: 1, rotate: 0 }}
                        transition={{ type: 'spring', stiffness: 460, damping: 18, delay: 0.08 }}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#3D6B35] text-white dark:bg-[#74A86B] dark:text-[#12100E]"
                      >
                        <CheckCircle2 className="w-5 h-5" />
                      </motion.div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#161916] dark:text-[#F5EFE4] truncate">
                          {verifiedTable?.name || `Mesa ${verifiedTableNum}`} lista para pedir
                        </p>
                        <p className="text-xs font-medium text-[#3D6B35] dark:text-[#8BC082]">
                          {verifiedTable?.zone || 'Salón'} · QR escaneado
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setStep('scan');
                        setVerifiedTableNum(null);
                        setFormError(null);
                      }}
                      className="text-xs font-semibold text-[#525651] underline underline-offset-2 hover:text-[#161916] dark:text-[#A99F91] dark:hover:text-[#F5EFE4] whitespace-nowrap shrink-0"
                    >
                      Cambiar
                    </button>
                  </motion.div>

                  <p className="text-xs sm:text-[13px] text-[#5A5E59] dark:text-[#A99F91]">
                    Solo un último detalle para preparar tu orden con cariño y avisarte al instante.
                  </p>

                  <div className="space-y-3">
                    <div>
                      <label
                        htmlFor="mesa-customer-name"
                        className="block text-xs font-semibold text-[#161916] dark:text-[#F5EFE4] mb-1.5"
                      >
                        Tu nombre *
                      </label>
                      <div className="relative">
                        <User className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#3D6B35] dark:text-[#74A86B]" />
                        <input
                          id="mesa-customer-name"
                          type="text"
                          required
                          value={customerName}
                          onChange={(e) => {
                            setCustomerName(e.target.value);
                            setFormError(null);
                          }}
                          placeholder="Ej. Andrea Torres"
                          autoFocus
                          className="w-full h-12 rounded-2xl border border-[#E2E0D9] bg-[#F7F6F2] pl-10 pr-3.5 text-sm text-[#161916] placeholder:text-[#7A7E79] focus:border-[#3D6B35] focus:bg-white focus:shadow-[0_0_0_3px_rgba(61,107,53,0.12)] dark:border-[#302A24] dark:bg-[#141210] dark:text-[#F5EFE4] dark:focus:border-[#74A86B] focus:outline-none transition"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="mesa-customer-phone"
                        className="block text-xs font-semibold text-[#161916] dark:text-[#F5EFE4] mb-1.5"
                      >
                        Teléfono / WhatsApp *
                      </label>
                      <div className="relative">
                        <Phone className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#C07F38] dark:text-[#D8A468]" />
                        <input
                          id="mesa-customer-phone"
                          type="tel"
                          inputMode="tel"
                          required
                          value={customerPhone}
                          onChange={(e) => {
                            setCustomerPhone(e.target.value);
                            setFormError(null);
                          }}
                          placeholder="Ej. 987 654 321"
                          className="w-full h-12 rounded-2xl border border-[#E2E0D9] bg-[#F7F6F2] pl-10 pr-3.5 text-sm text-[#161916] placeholder:text-[#7A7E79] focus:border-[#C07F38] focus:bg-white focus:shadow-[0_0_0_3px_rgba(192,127,56,0.14)] dark:border-[#302A24] dark:bg-[#141210] dark:text-[#F5EFE4] dark:focus:border-[#D8A468] focus:outline-none transition"
                        />
                      </div>
                    </div>
                  </div>

                  {formError && (
                    <motion.p
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      role="alert"
                      className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300"
                    >
                      {formError}
                    </motion.p>
                  )}

                  <motion.button
                    type="submit"
                    whileTap={{ scale: 0.985 }}
                    className="w-full min-h-[52px] inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#3D6B35] to-[#275122] py-3 text-sm font-bold text-white shadow-[0_8px_22px_rgba(61,107,53,0.34)] hover:brightness-105 dark:from-[#74A86B] dark:to-[#5C9154] dark:text-[#12100E] transition"
                  >
                    <span>¡Ver la carta y pedir!</span>
                    <ArrowRight className="w-4 h-4" />
                  </motion.button>
                </motion.form>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      </main>
    </div>
  );
};
