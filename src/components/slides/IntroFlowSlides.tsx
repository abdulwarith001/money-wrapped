import confetti from 'canvas-confetti';
import { AnimatePresence, motion } from 'framer-motion';
import { Check } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { soundEngine } from '../../lib/audio/soundEngine';
import { formatDateRange, formatMoney } from '../../lib/utils/format';
import type { WrappedAnalytics } from '../../types/statement';
import { AnimatedNumber } from '../AnimatedNumber';

const ease = [0.22, 1, 0.36, 1] as const;

function FlowingRibbon({ color, variant = 1 }: { color: string; variant?: 1 | 2 }) {
  const path =
    variant === 1
      ? 'M -40 480 C 80 340, 160 560, 260 360 C 340 200, 390 290, 460 120'
      : 'M -40 160 C 90 280, 180 80, 290 260 C 360 370, 400 280, 460 440';

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 400 600"
      fill="none"
      className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.13]"
      preserveAspectRatio="none"
    >
      <motion.path
        d={path}
        stroke={color}
        strokeWidth="56"
        strokeLinecap="round"
        initial={{ pathLength: 0, opacity: 0.35 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 1.25, ease }}
      />
    </svg>
  );
}

function SlideTopMeta({ analytics }: { analytics: WrappedAnalytics }) {
  const { statement } = analytics;
  const bank = statement.bank;
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease }}
      className="relative z-10 flex items-center gap-2 text-xs font-semibold text-neutral-500"
    >
      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: bank.accent }} />
      <span className="text-neutral-900">{bank.name}</span>
      <span>·</span>
      <span>{formatDateRange(statement.periodStart, statement.periodEnd)}</span>
    </motion.div>
  );
}

/**
 * Slide 1 — Punchy Opener ("Your 2026, unwrapped.")
 * Tight, immediate hook: gets you straight into the story without 20 seconds of text preamble.
 */
export function IntroCoverSlide({ analytics }: { analytics: WrappedAnalytics }) {
  const { statement } = analytics;
  const bank = statement.bank;
  const endYear = statement.periodEnd.getFullYear();

  return (
    <div
      style={{
        background: `linear-gradient(168deg, ${bank.accentSoft} 0%, #FAF9F6 62%)`,
      }}
      className="relative flex h-full flex-col overflow-hidden px-7 pt-16 pb-10 text-[#111318]"
    >
      <FlowingRibbon color={bank.accent} variant={1} />
      <SlideTopMeta analytics={analytics} />

      <div className="relative z-10 my-auto space-y-6">
        <div className="text-[56px] leading-[0.98] font-extrabold tracking-[-0.035em] text-[#111318]">
          <motion.div
            initial={{ opacity: 0, y: 26 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1, ease }}
          >
            Your {endYear},
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 26 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.45, ease }}
            className="font-editorial font-normal italic"
            style={{ color: bank.accent }}
          >
            unwrapped.
          </motion.div>
        </div>

        <div className="max-w-[275px] space-y-2 text-[17px] leading-snug text-neutral-500">
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 1.05, ease }}
          >
            We read every {bank.shortName} alert — every credit, debit, and impulse transfer.
          </motion.p>
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 1.8, ease }}
            className="font-semibold text-[#111318]"
          >
            Zero judgment (mostly).
          </motion.p>
        </div>
      </div>
    </div>
  );
}

/**
 * Slide 2 — The Alert Pulse (Giant rolling alert counter + animated pulse rings + daily pace)
 */
export function IntroAlertsSlide({ analytics }: { analytics: WrappedAnalytics }) {
  const bank = analytics.statement.bank;
  const alertsPerActiveDay = (
    analytics.totalTransactions / Math.max(1, analytics.activeDays)
  ).toFixed(1);

  return (
    <div className="relative flex h-full flex-col overflow-hidden bg-[#FAF9F6] px-7 pt-16 pb-10 text-[#111318]">
      {/* Subtle expanding radar pulse rings behind the big number */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"
      >
        {[0, 1, 2].map((ring) => (
          <motion.div
            key={ring}
            initial={{ scale: 0.4, opacity: 0.28 }}
            animate={{ scale: 2.1, opacity: 0 }}
            transition={{
              duration: 2.6,
              delay: ring * 0.85,
              repeat: Infinity,
              ease: 'easeOut',
            }}
            style={{ borderColor: bank.accent }}
            className="absolute -top-24 -left-24 h-48 w-48 rounded-full border-2"
          />
        ))}
      </div>

      <SlideTopMeta analytics={analytics} />

      <div className="relative z-10 my-auto space-y-4">
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1, ease }}
          className="text-xs font-bold tracking-widest text-neutral-400 uppercase"
        >
          Your phone didn&apos;t rest
        </motion.p>

        <motion.div
          initial={{ opacity: 0, scale: 0.88, y: 14 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.35, ease }}
          style={{ color: bank.accent }}
          className="text-[84px] leading-none font-extrabold tracking-[-0.045em]"
        >
          <AnimatedNumber
            value={analytics.totalTransactions}
            durationMs={1200}
            formatter={(v) => Math.round(v).toLocaleString()}
          />
        </motion.div>

        <motion.p
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 1.2, ease }}
          className="text-[22px] leading-snug font-semibold text-[#111318]"
        >
          bank alerts across{' '}
          <span className="underline decoration-2 underline-offset-4">
            {analytics.activeDays} active days
          </span>
          .
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 1.9, ease }}
          className="flex flex-wrap items-center gap-2 pt-2 text-xs font-semibold"
        >
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-emerald-700">
            {analytics.creditCount.toLocaleString()} in
          </span>
          <span className="rounded-full bg-rose-50 px-3 py-1 text-rose-600">
            {analytics.debitCount.toLocaleString()} out
          </span>
          <span className="rounded-full bg-neutral-100 px-3 py-1 text-neutral-600">
            ~{alertsPerActiveDay} / active day
          </span>
        </motion.div>
      </div>
    </div>
  );
}

export interface CashflowQuizOption {
  id: string;
  label: string;
  text: string;
  isCorrect: boolean;
}

function formatCleanEdge(value: number, symbol: string): string {
  if (value >= 1_000_000_000) {
    const n = value / 1_000_000_000;
    return `${symbol}${Number.isInteger(n) ? n : n.toFixed(1)}B`;
  }
  if (value >= 1_000_000) {
    const n = value / 1_000_000;
    return `${symbol}${Number.isInteger(n) ? n : n.toFixed(1)}M`;
  }
  if (value >= 1_000) {
    const n = value / 1_000;
    return `${symbol}${Number.isInteger(n) ? n : n.toFixed(0)}K`;
  }
  return `${symbol}${Math.round(value).toLocaleString()}`;
}

function niceStep(value: number): number {
  if (value >= 50_000_000) return 10_000_000;
  if (value >= 15_000_000) return 5_000_000;
  if (value >= 6_000_000) return 2_000_000;
  if (value >= 2_000_000) return 1_000_000;
  if (value >= 600_000) return 250_000;
  if (value >= 200_000) return 100_000;
  if (value >= 60_000) return 25_000;
  if (value >= 15_000) return 5_000;
  if (value >= 3_000) return 1_000;
  if (value >= 800) return 250;
  if (value >= 200) return 100;
  if (value >= 50) return 25;
  return 10;
}

export function buildCashflowQuizOptions(totalInflow: number, symbol: string): CashflowQuizOption[] {
  const val = Math.max(20, totalInflow);
  const step = niceStep(val);
  const base = Math.max(step, Math.floor(val / step) * step);

  const slot = Math.round(val) % 3;
  let t1: number;
  let t2: number;
  let t3: number;

  if (slot === 0) {
    t1 = Math.max(step, base);
    t2 = t1 + step * 2;
    t3 = t2 + step * 2;
  } else if (slot === 1) {
    t2 = Math.max(step * 2, base);
    t1 = Math.max(step, t2 - step * 2);
    t3 = t2 + step * 2;
  } else {
    t3 = Math.max(step * 3, base);
    t2 = Math.max(step * 2, t3 - step * 2);
    t1 = Math.max(step, t2 - step * 2);
  }

  if (t2 <= t1) t2 = t1 + step;
  if (t3 <= t2) t3 = t2 + step;

  return [
    {
      id: 'b0',
      label: 'A',
      text: `Under ${formatCleanEdge(t1, symbol)}`,
      isCorrect: val < t1,
    },
    {
      id: 'b1',
      label: 'B',
      text: `${formatCleanEdge(t1, symbol)} – ${formatCleanEdge(t2, symbol)}`,
      isCorrect: val >= t1 && val < t2,
    },
    {
      id: 'b2',
      label: 'C',
      text: `${formatCleanEdge(t2, symbol)} – ${formatCleanEdge(t3, symbol)}`,
      isCorrect: val >= t2 && val < t3,
    },
    {
      id: 'b3',
      label: 'D',
      text: `Over ${formatCleanEdge(t3, symbol)}`,
      isCorrect: val >= t3,
    },
  ];
}

interface CashflowQuizSlideProps {
  analytics: WrappedAnalytics;
  hideAmounts: boolean;
}

/**
 * Slide 3 — Interactive Cashflow Quiz -> Suspense Beat -> Celebratory Reveal
 */
export function CashflowQuizSlide({ analytics, hideAmounts }: CashflowQuizSlideProps) {
  const sym = analytics.statement.currencySymbol;
  const options = useMemo(
    () => buildCashflowQuizOptions(analytics.totalInflow, sym),
    [analytics.totalInflow, sym]
  );

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [phase, setPhase] = useState<'quiz' | 'suspense' | 'reveal'>('quiz');
  const [showOutflow, setShowOutflow] = useState(false);

  const selectedOption = options.find((o) => o.id === selectedId);
  const guessedRight = Boolean(selectedOption?.isCorrect);

  useEffect(() => {
    if (phase !== 'reveal') return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!prefersReduced) {
      confetti({
        particleCount: 44,
        spread: 72,
        origin: { y: 0.52 },
        colors: ['#059669', '#10B981', '#F59E0B', '#6366F1'],
      });
    }
    const t = window.setTimeout(() => setShowOutflow(true), 480);
    return () => window.clearTimeout(t);
  }, [phase]);

  const handleSelectOption = (opt: CashflowQuizOption) => {
    if (selectedId) return;
    setSelectedId(opt.id);

    if (opt.isCorrect) {
      soundEngine.playQuizCorrect();
    } else {
      soundEngine.playQuizMiss();
    }

    window.setTimeout(() => setPhase('suspense'), 380);
    window.setTimeout(() => {
      soundEngine.playRevealChord();
      setPhase('reveal');
    }, 1350);
  };

  const handleSkipQuiz = () => {
    soundEngine.playTap();
    soundEngine.playRevealChord();
    setPhase('reveal');
  };

  const monthCount = Math.max(1, analytics.monthly.length);
  const avgMonthlyInflow = analytics.totalInflow / monthCount;

  const milestoneBadge = (() => {
    const v = analytics.totalInflow;
    if (analytics.statement.currency === 'NGN') {
      if (v >= 100_000_000) return 'Nine-Figure Flow';
      if (v >= 10_000_000) return 'Eight-Figure Flow';
      if (v >= 1_000_000) return 'Seven-Figure Flow';
      if (v >= 100_000) return 'Six-Figure Flow';
      return 'Cashflow Unwrapped';
    }
    if (v >= 1_000_000) return 'Million-Club Flow';
    if (v >= 100_000) return 'Six-Figure Flow';
    if (v >= 10_000) return 'Five-Figure Flow';
    return 'Cashflow Unwrapped';
  })();

  const isPositive = analytics.netFlow >= 0;

  const punchyVerdict =
    analytics.savingsRate >= 25
      ? 'Serious self-control. Quiet wealth energy.'
      : isPositive && analytics.savingsRate < 5
        ? 'Money came in, shook hands, and walked right back out.'
        : isPositive
          ? 'More came in than left — we call that a win.'
          : 'You lived like tomorrow was already funded.';

  return (
    <div
      className={`relative flex h-full flex-col justify-between overflow-hidden px-7 pt-16 pb-10 text-[#111318] transition-colors duration-700 ${
        phase === 'reveal'
          ? 'bg-gradient-to-b from-[#ECFDF5] via-[#F7FCF9] to-[#FAF9F6]'
          : 'bg-[#FAF9F6]'
      }`}
    >
      <FlowingRibbon color={phase === 'reveal' ? '#059669' : '#111318'} variant={2} />

      <AnimatePresence mode="wait">
        {phase === 'quiz' && (
          <motion.div
            key="quiz"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20, scale: 0.96 }}
            transition={{ duration: 0.28, ease }}
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 flex h-full flex-col justify-between"
          >
            <div className="pt-4">
              <motion.h2
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.1, ease }}
                className="text-[34px] leading-[1.06] font-bold tracking-[-0.03em] text-[#111318]"
              >
                Guess how much came into this account.
              </motion.h2>
            </div>

            <div className="my-auto space-y-2.5 py-4">
              {options.map((opt, idx) => {
                const isPicked = selectedId === opt.id;
                const showCorrect = selectedId !== null && opt.isCorrect;
                const showWrong = isPicked && !opt.isCorrect;

                return (
                  <motion.button
                    key={opt.id}
                    type="button"
                    initial={{ opacity: 0, y: 16, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ duration: 0.38, delay: 0.55 + idx * 0.22, ease }}
                    whileTap={{ scale: 0.98 }}
                    disabled={selectedId !== null}
                    onClick={() => handleSelectOption(opt)}
                    className={`flex w-full items-center justify-between rounded-2xl px-4 py-4 text-left transition-all ${
                      showCorrect
                        ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/20'
                        : showWrong
                          ? 'bg-rose-500 text-white'
                          : 'bg-white/95 text-[#111318] shadow-xs ring-1 ring-black/6 hover:bg-[#111318] hover:text-white'
                    }`}
                  >
                    <div className="flex items-center gap-3.5">
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                          showCorrect || showWrong
                            ? 'bg-white/20 text-white'
                            : 'bg-neutral-100 text-neutral-600'
                        }`}
                      >
                        {opt.label}
                      </span>
                      <span className="text-[17px] font-bold tracking-tight tabular-nums">
                        {opt.text}
                      </span>
                    </div>

                    {showCorrect && <Check className="h-4 w-4 shrink-0 stroke-[2.5]" />}
                  </motion.button>
                );
              })}
            </div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.35, delay: 1.55 }}
              className="flex justify-end"
            >
              <button
                type="button"
                onClick={handleSkipQuiz}
                className="text-xs font-semibold text-neutral-400 transition-colors hover:text-neutral-900"
              >
                Skip &amp; expose me →
              </button>
            </motion.div>
          </motion.div>
        )}

        {phase === 'suspense' && (
          <motion.div
            key="suspense"
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.06 }}
            transition={{ duration: 0.3, ease }}
            className="relative z-10 flex h-full flex-col items-start justify-center"
          >
            <p className="text-xs font-bold tracking-widest text-neutral-400 uppercase">
              {guessedRight ? 'Wait a second…' : 'Plot twist…'}
            </p>
            <h2 className="mt-3 text-[42px] leading-[1.04] font-bold tracking-[-0.03em] text-[#111318]">
              {guessedRight ? (
                <>
                  You actually{' '}
                  <span className="font-editorial font-normal italic text-emerald-600">
                    nailed it.
                  </span>
                </>
              ) : (
                <>
                  Not quite.
                  <br />
                  <span className="font-editorial font-normal italic text-rose-500">
                    Brace yourself.
                  </span>
                </>
              )}
            </h2>
          </motion.div>
        )}

        {phase === 'reveal' && (
          <motion.div
            key="reveal"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease }}
            className="relative z-10 flex h-full flex-col justify-between"
          >
            <div className="flex items-center gap-2 pt-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1 text-[11px] font-bold tracking-wide text-white shadow-xs">
                ✦ {milestoneBadge}
              </span>
              {selectedId && guessedRight && (
                <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                  Spot on
                </span>
              )}
            </div>

            <div className="my-auto space-y-6 py-4">
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease }}
              >
                <p className="text-sm font-semibold text-neutral-500">
                  Moved through your account
                </p>
                <div className="mt-1 text-[44px] leading-none font-extrabold tracking-[-0.03em] text-emerald-700">
                  <AnimatedNumber
                    value={analytics.totalInflow}
                    durationMs={1100}
                    formatter={(v) => formatMoney(v, sym, { hide: hideAmounts })}
                  />
                </div>
                <p className="mt-2 text-xs font-medium text-neutral-500">
                  across <strong className="text-neutral-800">{analytics.creditCount.toLocaleString()}</strong> incoming credits
                </p>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={showOutflow ? { opacity: 1, y: 0 } : { opacity: 0, y: 16 }}
                transition={{ duration: 0.4, ease }}
                className="grid grid-cols-2 gap-3"
              >
                <div className="rounded-2xl bg-white/95 p-4 shadow-xs ring-1 ring-black/6">
                  <p className="text-[11px] font-semibold text-rose-600">Money Out</p>
                  <p className="mt-1 text-xl font-bold tracking-tight tabular-nums text-[#111318]">
                    {formatMoney(analytics.totalOutflow, sym, { compact: true, hide: hideAmounts })}
                  </p>
                  <p className="mt-0.5 text-[11px] text-neutral-400">
                    {analytics.debitCount.toLocaleString()} debits
                  </p>
                </div>

                <div className="rounded-2xl bg-white/95 p-4 shadow-xs ring-1 ring-black/6">
                  <p className="text-[11px] font-semibold text-emerald-700">Avg / Month</p>
                  <p className="mt-1 text-xl font-bold tracking-tight tabular-nums text-[#111318]">
                    {formatMoney(avgMonthlyInflow, sym, { compact: true, hide: hideAmounts })}
                  </p>
                  <p className="mt-0.5 text-[11px] text-neutral-400">
                    over {monthCount} {monthCount === 1 ? 'month' : 'months'}
                  </p>
                </div>
              </motion.div>
            </div>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={showOutflow ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
              transition={{ duration: 0.4, delay: 0.2, ease }}
              className="space-y-1.5 border-t border-black/8 pt-4"
            >
              <p className="text-xs font-medium text-neutral-500">
                Net left over:{' '}
                <strong
                  className={`tabular-nums ${
                    isPositive ? 'text-emerald-700' : 'text-rose-600'
                  }`}
                >
                  {analytics.netFlow >= 0 ? '+' : ''}
                  {formatMoney(analytics.netFlow, sym, { hide: hideAmounts })}
                </strong>
              </p>
              <p className="text-sm font-semibold text-[#111318]">{punchyVerdict}</p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
