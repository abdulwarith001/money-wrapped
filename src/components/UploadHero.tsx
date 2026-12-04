import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, Check, Copy, Lock, MessageCircle, Upload } from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { soundEngine } from '../lib/audio/soundEngine';

interface UploadHeroProps {
  isLoading: boolean;
  error: { message: string; details?: string; diagnostics?: string } | null;
  onFileSelect: (file: File) => void;
  onDismissError: () => void;
}

const ease = [0.22, 1, 0.36, 1] as const;

const MONTHS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

// Initial normalized bar heights (0.2..1.0) for the 12-month rhythm visualizer
const INITIAL_BARS = [0.42, 0.58, 0.36, 0.74, 0.52, 0.84, 0.48, 0.66, 0.44, 0.96, 0.62, 0.78];

// Deterministic barcode bar widths for the decorative receipt footer
const BARCODE_WIDTHS = [3, 1, 2, 1, 4, 2, 1, 3, 1, 2, 3, 1, 1, 4, 2, 1, 2, 3, 1, 2, 1, 3, 2, 1, 4, 1, 2];

export function UploadHero({
  isLoading,
  error,
  onFileSelect,
  onDismissError,
}: UploadHeroProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [copiedDiag, setCopiedDiag] = useState(false);
  const [bars, setBars] = useState<number[]>(INITIAL_BARS);
  const dragDepth = useRef(0);

  // Subtle living 12-month rhythm pulse (respects prefers-reduced-motion)
  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const timer = window.setInterval(() => {
      setBars((prev) =>
        prev.map((h) => {
          const delta = (Math.random() - 0.5) * 0.28;
          return Math.max(0.22, Math.min(1, Number((h + delta).toFixed(2))));
        }),
      );
    }, 1400);

    return () => window.clearInterval(timer);
  }, []);

  const handleDragEnter = (e: DragEvent) => {
    e.preventDefault();
    dragDepth.current += 1;
    setIsDragging(true);
  };

  const handleDragOver = (e: DragEvent) => {
    e.preventDefault();
  };

  const handleDragLeave = (e: DragEvent) => {
    e.preventDefault();
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setIsDragging(false);
  };

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    dragDepth.current = 0;
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      soundEngine.playTap();
      onFileSelect(file);
    }
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      soundEngine.playTap();
      onFileSelect(file);
    }
    e.target.value = '';
  };

  const openPicker = () => {
    if (isLoading) return;
    soundEngine.playTap();
    inputRef.current?.click();
  };

  return (
    <div
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="relative flex min-h-screen flex-col overflow-hidden bg-[#F5F3EE] text-[#111318]"
    >
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.csv,.xlsx,.xls"
        onChange={handleInputChange}
        className="hidden"
      />

      {/* Full-Window Drag-and-Drop Overlay */}
      <AnimatePresence>
        {isDragging && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#F5F3EE]/92 p-6 backdrop-blur-md"
          >
            <div className="flex flex-col items-center rounded-[32px] border-2 border-dashed border-[#111318] bg-white px-12 py-14 text-center shadow-2xl">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#111318] text-[#D9FF2E]">
                <Upload className="h-7 w-7" />
              </div>
              <p className="mt-5 text-2xl font-bold tracking-tight text-[#111318]">
                Drop to unwrap your 2026
              </p>
              <p className="mt-1.5 text-sm text-neutral-500">
                Processed 100% locally in your browser
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top Bar */}
      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-7 sm:px-10">
        <div className="flex items-baseline gap-2.5 select-none">
          <span className="font-logo text-[22px] leading-none font-bold tracking-[-0.03em] text-[#111318]">
            moneywrapped<span className="text-emerald-600">.</span>
          </span>
          <span className="font-stamp text-[11px] font-bold text-neutral-400">2026</span>
        </div>

        <div className="inline-flex items-center gap-1.5 font-stamp text-[11px] font-bold tracking-wider text-neutral-500 uppercase">
          <Lock className="h-3.5 w-3.5 text-emerald-600" />
          <span>100% On-Device</span>
        </div>
      </header>

      {/* Main 2-Column Hero */}
      <main className="relative z-10 mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 items-center gap-12 px-6 pt-4 pb-16 sm:px-10 lg:grid-cols-12 lg:gap-12">
        {/* Left Column */}
        <div className="lg:col-span-6">
          <motion.h1
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease }}
            className="text-[54px] leading-[0.95] font-extrabold tracking-[-0.045em] text-[#111318] sm:text-[74px]"
          >
            Your year
            <br />
            in money.
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.1, ease }}
            className="mt-6 max-w-md text-[16px] leading-relaxed text-neutral-500 sm:text-[17px]"
          >
            Upload a bank statement. We replay your 2026 as a story: quizzes, top circle, Money Age, and a card to share.
          </motion.p>

          {/* Iconic Bordered Pill Upload Bar */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.18, ease }}
            className="mt-8 max-w-[470px]"
          >
            <button
              type="button"
              disabled={isLoading}
              onClick={openPicker}
              className="group flex w-full cursor-pointer items-center justify-between gap-3 rounded-full border-2 border-[#111318] bg-white p-1.5 pl-5 text-left transition-all hover:shadow-[4px_4px_0px_#111318] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:cursor-wait disabled:opacity-75"
            >
              <span className="font-stamp truncate text-xs text-neutral-400 sm:text-sm">
                {isLoading ? 'Reading your statement…' : 'Drop PDF, CSV, or Excel…'}
              </span>

              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#111318] px-5 py-3 text-xs font-bold text-[#D9FF2E] transition-colors group-hover:bg-neutral-900 sm:text-sm">
                {isLoading ? (
                  <>
                    <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#D9FF2E]/30 border-t-[#D9FF2E]" />
                    <span>Reading…</span>
                  </>
                ) : (
                  <span>Unwrap 2026 →</span>
                )}
              </span>
            </button>
          </motion.div>

          {/* Honest Error Alert */}
          {error && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-4 flex max-w-[470px] items-start gap-3 rounded-2xl border border-red-200 bg-red-50/95 p-3.5 text-left text-xs text-red-900"
              role="alert"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <div className="flex-1">
                <p className="font-bold">{error.message}</p>
                {error.details && <p className="mt-0.5 text-red-700">{error.details}</p>}
                {error.diagnostics && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <a
                      href={`https://wa.me/2348147801152?text=${encodeURIComponent(
                        `Hi! My bank statement didn't parse on Money Wrapped. Here is the anonymized layout (no personal data):\n\n${error.diagnostics}`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#111318] px-3 py-1 text-[11px] font-bold text-[#D9FF2E] transition-opacity hover:opacity-90"
                    >
                      <MessageCircle className="h-3 w-3" />
                      <span>Send layout on WhatsApp</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(error.diagnostics ?? '');
                        setCopiedDiag(true);
                        window.setTimeout(() => setCopiedDiag(false), 2000);
                      }}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-red-300 bg-white px-2.5 py-1 text-[11px] font-bold text-red-800 transition-colors hover:bg-red-100"
                    >
                      {copiedDiag ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-600" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          <span>Copy layout</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={onDismissError}
                className="cursor-pointer font-bold text-red-700 underline underline-offset-2"
              >
                Dismiss
              </button>
            </motion.div>
          )}

          {/* Secondary Utility Link */}
          <div className="mt-5 flex items-center gap-5">
            <button
              type="button"
              onClick={() => setShowGuide((s) => !s)}
              className="font-stamp cursor-pointer text-[11px] font-bold tracking-wider text-[#111318] uppercase underline decoration-1 underline-offset-4 transition-opacity hover:opacity-70"
            >
              {showGuide ? 'Hide export guide ↑' : 'How to export →'}
            </button>
          </div>

          <AnimatePresence>
            {showGuide && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.22, ease }}
                className="overflow-hidden"
              >
                <div className="mt-3 max-w-[470px] space-y-2 rounded-2xl border border-black/10 bg-white p-4 text-xs leading-relaxed text-neutral-600">
                  <p>
                    <strong className="text-emerald-700">OPay:</strong> Transactions → Download → pick range → export <strong>PDF</strong> or <strong>Excel</strong>.
                  </p>
                  <p>
                    <strong className="text-[#40196D]">Kuda:</strong> More → Statement of Account → pick period → download <strong>PDF</strong> or <strong>CSV</strong>.
                  </p>
                  <p>
                    <strong className="text-[#A6161B]">UBA:</strong> Request <strong>PDF</strong> via Leo or UBA Mobile — password-locked PDFs unlock right in-browser.
                  </p>
                  <p>
                    <strong className="text-[#5024C4]">PalmPay:</strong> Me → Statement → select date range → download <strong>PDF</strong>.
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Supported Banks Strip */}
          <div className="mt-8 flex max-w-[470px] flex-wrap items-center gap-x-4 gap-y-2 border-t border-dashed border-black/15 pt-5 text-xs text-neutral-500">
            <span className="text-neutral-400">Verified PDFs:</span>
            <span className="inline-flex items-center gap-1.5 font-bold text-[#111318]">
              <span className="h-2 w-2 rounded-full bg-[#00B87C]" />
              OPay
            </span>
            <span className="inline-flex items-center gap-1.5 font-bold text-[#111318]">
              <span className="h-2 w-2 rounded-full bg-[#40196D]" />
              Kuda
            </span>
            <span className="inline-flex items-center gap-1.5 font-bold text-[#111318]">
              <span className="h-2 w-2 rounded-full bg-[#D61F26]" />
              UBA
            </span>
            <span className="inline-flex items-center gap-1.5 font-bold text-[#111318]">
              <span className="h-2 w-2 rounded-full bg-[#6C3CE9]" />
              PalmPay
            </span>
            <span className="text-neutral-400">+ any CSV / XLSX / PDF</span>
          </div>
        </div>

        {/* Right Column — Tilted Statement Receipt + 12-Month Rhythm Bars + 2026 Sticker */}
        <div className="flex items-center justify-center lg:col-span-6 lg:justify-end">
          <div
            onClick={openPicker}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                openPicker();
              }
            }}
            aria-label="Upload bank statement"
            className="group relative cursor-pointer select-none"
          >
            {/* Tilted Editorial Statement Receipt */}
            <motion.div
              initial={{ opacity: 0, y: 20, rotate: -3 }}
              animate={{ opacity: 1, y: 0, rotate: -2 }}
              whileHover={{ rotate: 0, y: -4 }}
              transition={{ duration: 0.55, ease }}
              className="relative w-[312px] rounded-2xl border-2 border-[#111318] bg-white p-6 shadow-[8px_8px_0px_#111318] sm:w-[360px] sm:p-7"
            >
              {/* Receipt Header */}
              <div className="flex items-start justify-between pr-12">
                <div>
                  <p className="font-stamp text-[10px] font-bold tracking-[0.2em] text-neutral-400 uppercase">
                    Annual Statement
                  </p>
                  <p className="font-logo mt-0.5 text-lg font-bold tracking-tight text-[#111318]">
                    moneywrapped<span className="text-emerald-600">.</span>
                  </p>
                </div>
              </div>

              <div className="my-4 border-t border-dashed border-black/15" />

              {/* 12-Month Cashflow Rhythm Bars */}
              <div>
                <div className="mb-3 flex items-center justify-between font-stamp text-[10px] font-bold tracking-[0.16em] text-neutral-400 uppercase">
                  <span>12-Month Rhythm</span>
                  <span className="text-emerald-600">JAN – DEC</span>
                </div>

                <div className="flex h-32 items-end gap-1.5 border-b border-[#111318]/15 pb-2 sm:gap-2">
                  {(() => {
                    const maxVal = Math.max(...bars);
                    return bars.map((val, idx) => {
                      const isPeak = val === maxVal;
                      const isHigh = !isPeak && val >= 0.72;
                      return (
                        <div key={idx} className="flex h-full flex-1 flex-col items-center justify-end">
                          <motion.div
                            animate={{ scaleY: val }}
                            transition={{ duration: 0.85, ease }}
                            style={{ originY: 1 }}
                            className={`h-full w-full rounded-t-md ${
                              isPeak
                                ? 'bg-[#10B981]'
                                : isHigh
                                  ? 'bg-[#111318]'
                                  : 'bg-[#E4E2DB]'
                            }`}
                          />
                        </div>
                      );
                    });
                  })()}
                </div>

                {/* Month Initials */}
                <div className="mt-1.5 flex gap-1.5 sm:gap-2">
                  {MONTHS.map((m, i) => (
                    <span
                      key={i}
                      className="font-stamp flex-1 text-center text-[9px] font-bold text-neutral-400"
                    >
                      {m}
                    </span>
                  ))}
                </div>
              </div>

              <div className="my-4 border-t border-dashed border-black/15" />

              {/* Factual Product Spec Rows */}
              <div className="space-y-2 font-stamp text-[11px]">
                <div className="flex items-center justify-between">
                  <span className="text-neutral-400 uppercase">Accepts</span>
                  <span className="font-bold text-[#111318]">PDF · CSV · XLSX</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-neutral-400 uppercase">Format</span>
                  <span className="font-bold text-[#111318]">10 SLIDES + AUDIO</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-neutral-400 uppercase">Privacy</span>
                  <span className="font-bold text-emerald-700">100% ON-DEVICE</span>
                </div>
              </div>

              <div className="my-4 border-t border-dashed border-black/15" />

              {/* Decorative Receipt Barcode */}
              <div className="flex flex-col items-center">
                <div className="flex h-8 w-full items-stretch justify-between gap-[2px] opacity-85">
                  {BARCODE_WIDTHS.map((w, i) => (
                    <span
                      key={i}
                      style={{ flexGrow: w }}
                      className={i % 2 === 0 ? 'rounded-[1px] bg-[#111318]' : 'bg-transparent'}
                    />
                  ))}
                </div>
                <p className="font-stamp mt-2 text-[9px] tracking-[0.24em] text-neutral-400 uppercase">
                  Drop statement to unwrap
                </p>
              </div>
            </motion.div>

            {/* Tilted Acid-Lime 2026 Sticker */}
            <motion.div
              initial={{ opacity: 0, scale: 0.8, rotate: 14 }}
              animate={{ opacity: 1, scale: 1, rotate: 7 }}
              whileHover={{ rotate: 3, scale: 1.05 }}
              transition={{ type: 'spring', stiffness: 300, damping: 20, delay: 0.15 }}
              className="absolute -top-5 -right-3 flex h-20 w-24 items-center justify-center rounded-2xl border-2 border-[#111318] bg-[#D9FF2E] text-[26px] font-black tracking-tight text-[#111318] shadow-[4px_4px_0px_#111318] sm:-top-6 sm:-right-5 sm:h-24 sm:w-28 sm:text-[32px]"
            >
              2026
            </motion.div>
          </div>
        </div>
      </main>
    </div>
  );
}
