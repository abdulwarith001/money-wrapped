import confetti from 'canvas-confetti';
import { AnimatePresence, motion } from 'framer-motion';
import { toPng } from 'html-to-image';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  Clock,
  Download,
  Eye,
  EyeOff,
  Fingerprint,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { trackEvent } from '../../lib/analytics/telemetry';
import { soundEngine } from '../../lib/audio/soundEngine';
import { formatFullDate, formatHour, formatMoney } from '../../lib/utils/format';
import type { WrappedAnalytics } from '../../types/statement';

const ease = [0.22, 1, 0.36, 1] as const;

function SoftRibbon({ color }: { color: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 400 600"
      fill="none"
      className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.12]"
      preserveAspectRatio="none"
    >
      <motion.path
        d="M -40 460 C 90 310, 170 530, 270 340 C 345 195, 390 270, 460 110"
        stroke={color}
        strokeWidth="54"
        strokeLinecap="round"
        initial={{ pathLength: 0, opacity: 0.4 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 1.4, ease }}
      />
    </svg>
  );
}

interface PeaksSlideProps {
  analytics: WrappedAnalytics;
  hideAmounts: boolean;
}

/**
 * Slide 8 — Your Two Loudest Alerts
 * Distinct visual signature: Phone push-notification cards dropping in from top one by one.
 */
export function LoudestAlertsSlide({ analytics, hideAmounts }: PeaksSlideProps) {
  const sym = analytics.statement.currencySymbol;
  const bank = analytics.statement.bank;

  return (
    <div className="relative flex h-full flex-col justify-between overflow-hidden bg-gradient-to-b from-[#ECFEFF] via-[#F6FEFF] to-[#FAF9F6] px-7 pt-16 pb-10 text-[#111318]">
      {/* Headline */}
      <div className="relative z-10 pt-2">
        <motion.h2
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1, ease }}
          className="text-[34px] leading-[1.06] font-bold tracking-[-0.03em] text-[#111318]"
        >
          Your two loudest alerts.
        </motion.h2>
      </div>

      {/* Push-Notification Alert Drops */}
      <div className="relative z-10 my-auto space-y-4 py-4">
        {/* Credit Push Alert */}
        <motion.div
          initial={{ opacity: 0, y: -28, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 320, damping: 24, delay: 0.45 }}
          className="rounded-3xl bg-white/98 p-5 shadow-md shadow-cyan-950/[0.05] ring-1 ring-black/6"
        >
          <div className="flex items-center justify-between text-[11px] font-bold">
            <span className="inline-flex items-center gap-1.5 text-emerald-700">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-100">
                <ArrowDownLeft className="h-3 w-3" />
              </span>
              {bank.shortName} · Credit Alert
            </span>
            {analytics.largestCredit && (
              <span className="font-medium text-neutral-400">
                {formatFullDate(analytics.largestCredit.date)}
              </span>
            )}
          </div>
          {analytics.largestCredit ? (
            <>
              <p className="mt-2.5 text-[32px] leading-none font-extrabold tracking-tight tabular-nums text-emerald-700">
                +{formatMoney(analytics.largestCredit.amount, sym, { hide: hideAmounts })}
              </p>
              <p className="mt-1.5 truncate text-xs font-semibold text-neutral-600">
                From {analytics.largestCredit.counterparty}
              </p>
            </>
          ) : (
            <p className="mt-2 text-sm text-neutral-400">No credits in this statement.</p>
          )}
        </motion.div>

        {/* Debit Push Alert */}
        <motion.div
          initial={{ opacity: 0, y: -28, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 320, damping: 24, delay: 1.05 }}
          className="rounded-3xl bg-white/98 p-5 shadow-md shadow-cyan-950/[0.05] ring-1 ring-black/6"
        >
          <div className="flex items-center justify-between text-[11px] font-bold">
            <span className="inline-flex items-center gap-1.5 text-rose-600">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-rose-100">
                <ArrowUpRight className="h-3 w-3" />
              </span>
              {bank.shortName} · Debit Alert
            </span>
            {analytics.largestDebit && (
              <span className="font-medium text-neutral-400">
                {formatFullDate(analytics.largestDebit.date)}
              </span>
            )}
          </div>
          {analytics.largestDebit ? (
            <>
              <p className="mt-2.5 text-[32px] leading-none font-extrabold tracking-tight tabular-nums text-rose-600">
                -{formatMoney(analytics.largestDebit.amount, sym, { hide: hideAmounts })}
              </p>
              <p className="mt-1.5 truncate text-xs font-semibold text-neutral-600">
                To {analytics.largestDebit.counterparty}
              </p>
            </>
          ) : (
            <p className="mt-2 text-sm text-neutral-400">No debits in this statement.</p>
          )}
        </motion.div>
      </div>

      {/* Peak Hour or Average Debit Strip */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.45, delay: 1.6 }}
        className="relative z-10 flex items-center justify-between border-t border-black/8 pt-3.5 text-xs text-neutral-500"
      >
        {analytics.timeOfDay.hasTimeData && analytics.timeOfDay.peakHour !== null ? (
          <>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Clock className="h-3.5 w-3.5 text-cyan-700" />
              Most active around{' '}
              <strong className="text-[#111318]">{formatHour(analytics.timeOfDay.peakHour)}</strong>
            </span>
            <span className="font-semibold text-cyan-700">
              {Math.round(analytics.timeOfDay.nightOwlPercent)}% late night
            </span>
          </>
        ) : (
          <span>
            Average debit:{' '}
            <strong className="text-[#111318] tabular-nums">
              {formatMoney(analytics.averageDebit, sym, { hide: hideAmounts })}
            </strong>
          </span>
        )}
      </motion.div>
    </div>
  );
}

/**
 * Slide 9 — "Your Money Age" (3-Beat Roulette Suspense Drop)
 */
export function MoneyAgeSlide({ analytics }: { analytics: WrappedAnalytics }) {
  const { moneyAge } = analytics;
  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const [phase, setPhase] = useState<'intro' | 'roulette' | 'reveal'>(
    prefersReduced ? 'reveal' : 'intro'
  );
  const [spinAge, setSpinAge] = useState(24);

  useEffect(() => {
    if (prefersReduced) return;

    const tRoulette = window.setTimeout(() => {
      setPhase('roulette');
    }, 1850);

    const tReveal = window.setTimeout(() => {
      soundEngine.playRevealChord();
      setPhase('reveal');
      confetti({
        particleCount: 44,
        spread: 68,
        origin: { y: 0.5 },
        colors: ['#4F46E5', '#818CF8', '#10B981', '#F59E0B'],
      });
    }, 3850);

    return () => {
      window.clearTimeout(tRoulette);
      window.clearTimeout(tReveal);
    };
  }, [prefersReduced]);

  useEffect(() => {
    if (phase !== 'roulette') return;
    const sequence = [19, 54, 26, 48, 21, 61, 33, 45, 23, 52, 29, 41, 36, 58, 27];
    let step = 0;
    let timerId = 0;

    const tick = () => {
      const nextVal = sequence[step % sequence.length];
      setSpinAge(nextVal === moneyAge.age ? nextVal + 2 : nextVal);
      soundEngine.playTick(Math.min(0.95, step / 14));
      step++;
      const nextDelay = Math.min(230, 75 + step * 11);
      timerId = window.setTimeout(tick, nextDelay);
    };

    tick();
    return () => window.clearTimeout(timerId);
  }, [phase, moneyAge.age]);

  return (
    <div className="relative flex h-full flex-col justify-between overflow-hidden bg-gradient-to-b from-[#EEF2FF] via-[#F7F8FF] to-[#FAF9F6] px-7 pt-16 pb-10 text-[#111318]">
      <SoftRibbon color="#4F46E5" />

      <AnimatePresence mode="wait">
        {phase === 'intro' && (
          <motion.div
            key="age-intro"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20, scale: 0.96 }}
            transition={{ duration: 0.35, ease }}
            className="relative z-10 my-auto space-y-4"
          >
            <motion.h2
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.08, ease }}
              className="text-[36px] leading-[1.08] font-bold tracking-[-0.03em] text-[#111318]"
            >
              They say age is just a number…
            </motion.h2>
            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.75, ease }}
              className="text-lg font-medium text-neutral-500"
            >
              Until you read a bank statement.
            </motion.p>
          </motion.div>
        )}

        {phase === 'roulette' && (
          <motion.div
            key="age-roulette"
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.08 }}
            transition={{ duration: 0.25, ease }}
            className="relative z-10 my-auto flex flex-col items-start space-y-4"
          >
            <p className="text-xs font-bold tracking-widest text-indigo-600 uppercase">
              Reading your habits…
            </p>
            <div className="flex items-baseline gap-3">
              <span className="font-display-num text-[112px] leading-none font-extrabold tracking-[-0.05em] text-indigo-600/35 blur-[1px]">
                {spinAge}
              </span>
              <span className="text-lg font-semibold text-neutral-300">yrs</span>
            </div>
            <p className="text-sm font-medium text-neutral-500">Your Money Age is…</p>
          </motion.div>
        )}

        {phase === 'reveal' && (
          <motion.div
            key="age-reveal"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.42, ease }}
            className="relative z-10 flex h-full flex-col justify-between"
          >
            <div className="pt-2">
              <p className="text-xs font-bold tracking-widest text-indigo-600 uppercase">
                Your Money Age
              </p>
            </div>

            <div className="my-auto py-2">
              <motion.div
                initial={{ scale: 1.25, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 320, damping: 20 }}
                className="flex items-baseline gap-3"
              >
                <span className="font-display-num text-[116px] leading-none font-extrabold tracking-[-0.05em] text-indigo-600">
                  {moneyAge.age}
                </span>
                <span className="text-lg font-semibold text-neutral-400">yrs</span>
              </motion.div>

              <motion.p
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.42, delay: 0.3, ease }}
                className="font-editorial mt-2 text-[28px] leading-tight italic text-[#111318]"
              >
                {moneyAge.label}
              </motion.p>

              <motion.p
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.42, delay: 0.5, ease }}
                className="mt-2.5 text-[15px] leading-relaxed text-neutral-600"
              >
                {moneyAge.quip}
              </motion.p>
            </div>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, delay: 0.75, ease }}
              className="space-y-2 border-t border-black/8 pt-4"
            >
              <p className="text-[10px] font-bold tracking-wider text-neutral-400 uppercase">
                What gave it away
              </p>
              <div className="space-y-1.5">
                {moneyAge.reasons.map((reason) => (
                  <p key={reason} className="text-xs font-semibold text-[#111318]">
                    · {reason}
                  </p>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

interface FinaleShareSlideProps {
  analytics: WrappedAnalytics;
  hideAmounts: boolean;
  onToggleHideAmounts: () => void;
}

/**
 * Slide 10 — Interactive Hold-to-Unwrap Finale -> Full-Bleed Editorial Share Poster
 */
export function PersonaShareSlide({
  analytics,
  hideAmounts,
  onToggleHideAmounts,
}: FinaleShareSlideProps) {
  const posterRef = useRef<HTMLDivElement>(null);
  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const [revealed, setRevealed] = useState(prefersReduced);
  const [holdProgress, setHoldProgress] = useState(0);
  const [isHolding, setIsHolding] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloaded, setDownloaded] = useState(false);

  const holdRafRef = useRef<number | null>(null);
  const lastTickRef = useRef(0);

  const bank = analytics.statement.bank;
  const sym = analytics.statement.currencySymbol;
  const { archetype } = analytics;
  const endYear = analytics.statement.periodEnd.getFullYear();

  const themes = [
    {
      id: 'bank',
      name: bank.shortName,
      bg: `linear-gradient(170deg, ${bank.accentSoft} 0%, #FAF9F6 65%)`,
      accent: bank.accent,
    },
    {
      id: 'mint',
      name: 'Mint',
      bg: 'linear-gradient(170deg, #E6F9F1 0%, #FAF9F6 65%)',
      accent: '#059669',
    },
    {
      id: 'violet',
      name: 'Violet',
      bg: 'linear-gradient(170deg, #F3EEFF 0%, #FAF9F6 65%)',
      accent: '#6D28D9',
    },
    {
      id: 'coral',
      name: 'Coral',
      bg: 'linear-gradient(170deg, #FFF0F1 0%, #FAF9F6 65%)',
      accent: '#E11D48',
    },
  ];

  const [themeId, setThemeId] = useState(themes[0].id);
  const activeTheme = themes.find((t) => t.id === themeId) ?? themes[0];

  const triggerReveal = () => {
    if (holdRafRef.current !== null) cancelAnimationFrame(holdRafRef.current);
    setIsHolding(false);
    setHoldProgress(1);
    setRevealed(true);
    soundEngine.playRevealChord();
    if (!prefersReduced) {
      confetti({
        particleCount: 64,
        spread: 80,
        origin: { y: 0.52 },
        colors: [bank.accent, '#059669', '#7C3AED', '#F59E0B'],
      });
    }
  };

  const startHold = () => {
    if (revealed) return;
    setIsHolding(true);
    const startTime = performance.now();
    const duration = 850;
    lastTickRef.current = 0;

    const frame = (now: number) => {
      const p = Math.min(1, (now - startTime) / duration);
      setHoldProgress(p);
      if (now - lastTickRef.current > 110) {
        soundEngine.playTick(p);
        lastTickRef.current = now;
      }
      if (p >= 1) {
        triggerReveal();
        return;
      }
      holdRafRef.current = requestAnimationFrame(frame);
    };

    holdRafRef.current = requestAnimationFrame(frame);
  };

  const cancelHold = () => {
    if (revealed) return;
    setIsHolding(false);
    if (holdRafRef.current !== null) {
      cancelAnimationFrame(holdRafRef.current);
      holdRafRef.current = null;
    }
    setHoldProgress(0);
  };

  useEffect(() => {
    return () => {
      if (holdRafRef.current !== null) cancelAnimationFrame(holdRafRef.current);
    };
  }, []);

  const handleDownload = async () => {
    if (!posterRef.current || downloading) return;
    soundEngine.playTap();
    setDownloading(true);
    try {
      if (document.fonts?.ready) {
        await document.fonts.ready;
      }
      const dataUrl = await toPng(posterRef.current, {
        pixelRatio: 3,
        cacheBust: true,
      });
      const link = document.createElement('a');
      link.download = `money-wrapped-${bank.id}-${endYear}.png`;
      link.href = dataUrl;
      link.click();
      trackEvent('poster_saved', {
        bank: bank.id,
        theme: activeTheme.id,
        hideAmounts,
      });
      setDownloaded(true);
      soundEngine.playQuizCorrect();
      setTimeout(() => setDownloaded(false), 2600);
    } finally {
      setDownloading(false);
    }
  };

  const topRecipientName = analytics.topRecipients[0]?.name ?? '—';
  const shortRecipient =
    topRecipientName.length > 22 ? `${topRecipientName.slice(0, 21).trimEnd()}…` : topRecipientName;

  const statRows = [
    {
      label: 'Money Age',
      value: `${analytics.moneyAge.age} yrs`,
    },
    {
      label: 'Moved In',
      value: formatMoney(analytics.totalInflow, sym, { compact: true, hide: hideAmounts }),
    },
    {
      label: 'Moved Out',
      value: formatMoney(analytics.totalOutflow, sym, { compact: true, hide: hideAmounts }),
    },
    {
      label: '#1 Sent To',
      value: shortRecipient,
    },
    {
      label: 'Top Category',
      value: analytics.categories[0]?.label ?? '—',
    },
    {
      label: 'Biggest Month',
      value: analytics.peakSpendMonth?.fullLabel ?? '—',
    },
  ];

  const ringRadius = 46;
  const ringCircumference = 2 * Math.PI * ringRadius;

  return (
    <div
      style={{ background: revealed ? activeTheme.bg : '#FAF9F6' }}
      className="relative flex h-full flex-col justify-between overflow-hidden text-[#111318] transition-colors duration-700"
      onClick={(e) => e.stopPropagation()}
    >
      <AnimatePresence mode="wait">
        {!revealed ? (
          <motion.div
            key="hold-unwrap"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 1.06 }}
            transition={{ duration: 0.35, ease }}
            className="relative flex h-full flex-col items-center justify-between px-7 pt-20 pb-12 text-center"
          >
            <div className="space-y-2">
              <p className="text-xs font-bold tracking-widest text-neutral-400 uppercase">
                Final Reveal
              </p>
              <h2 className="text-[34px] leading-[1.08] font-bold tracking-[-0.03em] text-[#111318]">
                Ready to meet your Money Persona?
              </h2>
            </div>

            {/* Interactive Press & Hold Charging Ring */}
            <div className="my-auto flex flex-col items-center gap-5">
              <motion.button
                type="button"
                onPointerDown={startHold}
                onPointerUp={cancelHold}
                onPointerLeave={cancelHold}
                onPointerCancel={cancelHold}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    triggerReveal();
                  }
                }}
                animate={{ scale: isHolding ? 0.94 : 1 }}
                transition={{ duration: 0.15 }}
                aria-label="Press and hold to unwrap your Money Persona"
                className="relative flex h-32 w-32 select-none items-center justify-center rounded-full bg-white shadow-lg ring-1 ring-black/6 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900"
              >
                <svg className="absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 112 112">
                  <circle
                    cx="56"
                    cy="56"
                    r={ringRadius}
                    fill="none"
                    stroke="rgba(17,19,24,0.08)"
                    strokeWidth="5"
                  />
                  <circle
                    cx="56"
                    cy="56"
                    r={ringRadius}
                    fill="none"
                    stroke={bank.accent}
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringCircumference * (1 - holdProgress)}
                  />
                </svg>

                <Fingerprint
                  className="h-10 w-10 transition-transform duration-150"
                  style={{
                    color: isHolding ? bank.accent : '#111318',
                    transform: isHolding ? 'scale(1.1)' : 'scale(1)',
                  }}
                />
              </motion.button>

              <p className="text-xs font-semibold text-neutral-500">
                {isHolding ? 'Keep holding…' : 'Press & hold to unwrap'}
              </p>
            </div>

            <button
              type="button"
              onClick={triggerReveal}
              className="text-xs font-semibold text-neutral-400 transition-colors hover:text-[#111318]"
            >
              or tap to reveal →
            </button>
          </motion.div>
        ) : (
          <motion.div
            key="poster"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.45, ease }}
            className="flex h-full flex-col justify-between"
          >
            {/* Full-Bleed Exportable Poster Area */}
            <div
              ref={posterRef}
              style={{ background: activeTheme.bg }}
              className="relative flex flex-1 flex-col justify-between overflow-hidden px-7 pt-16 pb-6"
            >
              <SoftRibbon color={activeTheme.accent} />

              <div className="relative z-10 flex items-center gap-2 whitespace-nowrap text-xs font-semibold text-neutral-500">
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: activeTheme.accent }}
                />
                <span className="text-[#111318]">{bank.name}</span>
                <span>·</span>
                <span>{endYear} Wrapped</span>
              </div>

              <div className="relative z-10 my-auto py-3">
                <p
                  style={{ color: activeTheme.accent }}
                  className="text-[11px] font-bold tracking-widest uppercase"
                >
                  Your Money Persona
                </p>
                <h2 className="mt-1.5 text-[36px] leading-[1.04] font-extrabold tracking-[-0.03em] text-[#111318]">
                  {archetype.title}
                </h2>
                <p
                  className="font-editorial mt-1.5 text-[21px] leading-snug italic"
                  style={{ color: activeTheme.accent }}
                >
                  {archetype.subtitle}
                </p>

                <div className="mt-5 divide-y divide-black/8 border-y border-black/8">
                  {statRows.map((row) => (
                    <div
                      key={row.label}
                      className="flex items-baseline justify-between gap-3 py-2"
                    >
                      <span className="shrink-0 whitespace-nowrap text-xs font-medium text-neutral-500">
                        {row.label}
                      </span>
                      <span className="shrink-0 whitespace-nowrap text-right text-sm font-bold tracking-tight tabular-nums text-[#111318]">
                        {row.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Single Quiet Action Bar (outside exported PNG) */}
            <div className="relative z-20 flex items-center justify-between gap-3 border-t border-black/6 bg-white/80 px-6 py-4 backdrop-blur-md">
              <div className="flex items-center gap-2">
                {themes.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playTap();
                      setThemeId(t.id);
                    }}
                    aria-label={`Use ${t.name} theme`}
                    className={`h-5 w-5 rounded-full border-2 transition-transform ${
                      themeId === t.id ? 'scale-115 border-[#111318]' : 'border-white shadow-xs'
                    }`}
                    style={{ backgroundColor: t.accent }}
                  />
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playTap();
                    onToggleHideAmounts();
                  }}
                  aria-label={hideAmounts ? 'Show exact amounts' : 'Hide exact amounts'}
                  title={hideAmounts ? 'Show exact amounts' : 'Hide exact amounts'}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-neutral-600 shadow-2xs ring-1 ring-black/8 transition-colors hover:text-[#111318]"
                >
                  {hideAmounts ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                </button>

                <button
                  type="button"
                  onClick={handleDownload}
                  disabled={downloading}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#111318] px-4 text-xs font-bold text-white shadow-sm transition-colors hover:bg-neutral-800 disabled:opacity-60"
                >
                  {downloaded ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Download className="h-3.5 w-3.5" />
                  )}
                  {downloaded ? 'Saved!' : downloading ? 'Saving…' : 'Save Card'}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
