import confetti from 'canvas-confetti';
import { AnimatePresence, motion } from 'framer-motion';
import { Check } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { soundEngine } from '../../lib/audio/soundEngine';
import { formatMoney } from '../../lib/utils/format';
import type { CounterpartySummary, WrappedAnalytics } from '../../types/statement';
import { AnimatedNumber } from '../AnimatedNumber';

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
        transition={{ duration: 1.5, ease }}
      />
    </svg>
  );
}

interface RecipientQuizOption {
  id: string;
  label: string;
  recipient: CounterpartySummary;
  isCorrect: boolean;
}

function buildRecipientQuizOptions(topRecipients: CounterpartySummary[]): RecipientQuizOption[] {
  const pool = topRecipients.slice(0, 4);
  if (pool.length < 2) return [];

  const winnerName = pool[0].name;
  // Deterministically rotate based on winner's total so #1 isn't always option A
  const seed = Math.round(pool[0].total + pool[0].count * 7);
  const shift = seed % pool.length;
  const ordered = [...pool.slice(shift), ...pool.slice(0, shift)];
  const letters = ['A', 'B', 'C', 'D'];

  return ordered.map((recipient, i) => ({
    id: `rec-${i}`,
    label: letters[i],
    recipient,
    isCorrect: recipient.name === winnerName,
  }));
}

interface TopCircleQuizSlideProps {
  analytics: WrappedAnalytics;
  hideAmounts: boolean;
}

/**
 * Slide 5 — Pop Quiz #2 ("Who got the most money from you?") -> Top Circle Reveal
 */
export function TopCircleQuizSlide({ analytics, hideAmounts }: TopCircleQuizSlideProps) {
  const sym = analytics.statement.currencySymbol;
  const options = useMemo(
    () => buildRecipientQuizOptions(analytics.topRecipients),
    [analytics.topRecipients]
  );

  const hasQuiz = options.length >= 2;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [phase, setPhase] = useState<'quiz' | 'suspense' | 'reveal'>(hasQuiz ? 'quiz' : 'reveal');

  const selectedOption = options.find((o) => o.id === selectedId);
  const guessedRight = Boolean(selectedOption?.isCorrect);
  const winner = analytics.topRecipients[0];
  const runnersUp = analytics.topRecipients.slice(1, 4);

  useEffect(() => {
    if (phase !== 'reveal') return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!prefersReduced) {
      confetti({
        particleCount: 40,
        spread: 68,
        origin: { y: 0.52 },
        colors: ['#7C3AED', '#A855F7', '#EC4899', '#F59E0B'],
      });
    }
  }, [phase]);

  const handleSelectOption = (opt: RecipientQuizOption) => {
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

  return (
    <div
      className={`relative flex h-full flex-col justify-between overflow-hidden px-7 pt-16 pb-10 text-[#111318] transition-colors duration-700 ${
        phase === 'reveal'
          ? 'bg-gradient-to-b from-[#F5F3FF] via-[#FAF8FF] to-[#FAF9F6]'
          : 'bg-[#FAF9F6]'
      }`}
    >
      <SoftRibbon color="#7C3AED" />

      <AnimatePresence mode="wait">
        {phase === 'quiz' && (
          <motion.div
            key="quiz"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20, scale: 0.96 }}
            transition={{ duration: 0.3, ease }}
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 flex h-full flex-col justify-between"
          >
            <div className="pt-4">
              <motion.h2
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.15, ease }}
                className="text-[34px] leading-[1.06] font-bold tracking-[-0.03em] text-[#111318]"
              >
                Who got the most money from you?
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
                    className={`flex w-full items-center justify-between gap-3 rounded-2xl px-4 py-4 text-left transition-all ${
                      showCorrect
                        ? 'bg-violet-600 text-white shadow-lg shadow-violet-600/20'
                        : showWrong
                          ? 'bg-rose-500 text-white'
                          : 'bg-white/95 text-[#111318] shadow-xs ring-1 ring-black/6 hover:bg-[#111318] hover:text-white'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                          showCorrect || showWrong
                            ? 'bg-white/20 text-white'
                            : 'bg-neutral-100 text-neutral-600'
                        }`}
                      >
                        {opt.label}
                      </span>
                      <span className="truncate text-[16px] font-bold tracking-tight">
                        {opt.recipient.name}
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
                Skip &amp; reveal →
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
            transition={{ duration: 0.35, ease }}
            className="relative z-10 flex h-full flex-col items-start justify-center"
          >
            <p className="text-xs font-bold tracking-widest text-neutral-400 uppercase">
              {guessedRight ? 'Speed dial #1…' : 'Plot twist…'}
            </p>
            <h2 className="mt-3 text-[40px] leading-[1.06] font-bold tracking-[-0.03em] text-[#111318]">
              {guessedRight ? (
                <>
                  You already{' '}
                  <span className="font-editorial font-normal italic text-violet-600">
                    knew it.
                  </span>
                </>
              ) : (
                <>
                  Someone else took{' '}
                  <span className="font-editorial font-normal italic text-violet-600">
                    the crown.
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
            transition={{ duration: 0.45, ease }}
            className="relative z-10 flex h-full flex-col justify-between"
          >
            <div className="flex items-center gap-2 pt-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-600 px-3 py-1 text-[11px] font-bold tracking-wide text-white shadow-xs">
                ✦ #1 Most Sent
              </span>
              {selectedId && guessedRight && (
                <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                  Spot on
                </span>
              )}
            </div>

            {winner ? (
              <div className="my-auto space-y-5 py-3">
                {/* #1 VIP Spotlight */}
                <motion.div
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, ease }}
                >
                  <h2 className="line-clamp-2 text-[32px] leading-[1.08] font-extrabold tracking-[-0.03em] text-[#111318]">
                    {winner.name}
                  </h2>
                  <div className="mt-2 text-[38px] leading-none font-extrabold tracking-[-0.03em] text-violet-700">
                    <AnimatedNumber
                      value={winner.total}
                      durationMs={1150}
                      formatter={(v) => formatMoney(v, sym, { hide: hideAmounts })}
                    />
                  </div>
                  <p className="mt-2 text-xs font-medium text-neutral-500">
                    sent across{' '}
                    <strong className="text-neutral-800">
                      {winner.count} {winner.count === 1 ? 'transfer' : 'transfers'}
                    </strong>
                  </p>
                </motion.div>

                {/* #2 - #4 Leaderboard */}
                {runnersUp.length > 0 && (
                  <div className="space-y-2">
                    {runnersUp.map((rec, idx) => (
                      <motion.div
                        key={rec.name}
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.4, delay: 0.45 + idx * 0.14, ease }}
                        className="flex items-center justify-between gap-3 rounded-2xl bg-white/95 px-3.5 py-3 shadow-xs ring-1 ring-black/6"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-violet-50 text-xs font-bold text-violet-700">
                            {idx + 2}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-[#111318]">{rec.name}</p>
                            <p className="text-[11px] text-neutral-400">
                              {rec.count} {rec.count === 1 ? 'alert' : 'alerts'}
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 text-xs font-bold tabular-nums text-[#111318]">
                          {formatMoney(rec.total, sym, { compact: true, hide: hideAmounts })}
                        </span>
                      </motion.div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="my-auto text-sm text-neutral-500">
                Recipient names weren&apos;t labeled in this statement.
              </div>
            )}

            {/* Self-transfer footnote if applicable */}
            <div className="border-t border-black/8 pt-3.5 text-xs text-neutral-500">
              {analytics.selfTransfers.count > 0 ? (
                <span>
                  Excluded{' '}
                  <strong className="text-neutral-800 tabular-nums">
                    {formatMoney(analytics.selfTransfers.total, sym, { compact: true, hide: hideAmounts })}
                  </strong>{' '}
                  moved to your own accounts.
                </span>
              ) : (
                <span>Ranked by total outgoing volume across your statement.</span>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

interface RhythmStreaksSlideProps {
  analytics: WrappedAnalytics;
  hideAmounts: boolean;
}

/**
 * Slide 6 — Your Biggest Spending Month (One clear story: Peak Month + Monthly Chart + Quietest Month)
 */
export function RhythmStreaksSlide({ analytics, hideAmounts }: RhythmStreaksSlideProps) {
  const sym = analytics.statement.currencySymbol;
  const months = analytics.monthly.slice(-8);
  const maxOutflow = Math.max(...months.map((m) => m.outflow), 1);
  const peak = analytics.peakSpendMonth;
  const quietest =
    analytics.monthly.length > 1
      ? analytics.monthly.reduce(
          (low, cur) => (cur.outflow < low.outflow ? cur : low),
          analytics.monthly[0]
        )
      : null;

  const peakShare =
    peak && analytics.totalOutflow > 0
      ? Math.round((peak.outflow / analytics.totalOutflow) * 100)
      : 0;

  return (
    <div className="relative flex h-full flex-col justify-between overflow-hidden bg-gradient-to-b from-[#EFF6FF] via-[#F7FAFF] to-[#FAF9F6] px-7 pt-16 pb-10 text-[#111318]">
      <SoftRibbon color="#2563EB" />

      {/* Headline */}
      <div className="relative z-10 pt-2">
        <motion.h2
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.15, ease }}
          className="text-[32px] leading-[1.08] font-bold tracking-[-0.03em] text-[#111318]"
        >
          {peak ? (
            <>
              <span className="text-blue-600">{peak.fullLabel}</span> was your biggest spending month.
            </>
          ) : (
            'Your monthly spending.'
          )}
        </motion.h2>
      </div>

      {/* Hero Peak Number + Monthly Chart */}
      <div className="relative z-10 my-auto space-y-6 py-4">
        {peak && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.55, ease }}
          >
            <div className="text-[44px] leading-none font-extrabold tracking-[-0.03em] text-blue-600">
              <AnimatedNumber
                value={peak.outflow}
                durationMs={1100}
                formatter={(v) => formatMoney(v, sym, { hide: hideAmounts })}
              />
            </div>
            <p className="mt-2 text-xs font-medium text-neutral-500">
              <strong className="text-neutral-800">{peakShare}%</strong> of your total spending happened in this single month
            </p>
          </motion.div>
        )}

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 1.0, ease }}
          className="rounded-3xl bg-white/95 p-5 shadow-xs ring-1 ring-black/6"
        >
          <p className="text-xs font-semibold text-neutral-400">Spending by month</p>

          <div className="mt-5 flex h-36 items-end justify-between gap-2">
            {months.map((m, idx) => {
              const pct = Math.max(10, (m.outflow / maxOutflow) * 100);
              const isPeak = peak?.key === m.key;
              return (
                <div key={m.key} className="flex flex-1 flex-col items-center gap-2">
                  <div className="flex h-28 w-full items-end justify-center">
                    <motion.div
                      initial={{ scaleY: 0 }}
                      animate={{ scaleY: 1 }}
                      transition={{ duration: 0.65, delay: 1.15 + idx * 0.08, ease }}
                      style={{ height: `${pct}%`, transformOrigin: 'bottom' }}
                      className={`w-full max-w-[28px] rounded-t-xl ${
                        isPeak ? 'bg-blue-600 shadow-md shadow-blue-600/25' : 'bg-blue-200/80'
                      }`}
                    />
                  </div>
                  <span
                    className={`text-[11px] font-bold ${
                      isPeak ? 'text-blue-600' : 'text-neutral-400'
                    }`}
                  >
                    {m.label}
                  </span>
                </div>
              );
            })}
          </div>
        </motion.div>
      </div>

      {/* Single Clean Contrast Line */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.45, delay: 1.85 }}
        className="relative z-10 border-t border-black/8 pt-3.5 text-xs text-neutral-500"
      >
        {quietest && peak && quietest.key !== peak.key ? (
          <span>
            Quietest month:{' '}
            <strong className="text-[#111318]">{quietest.fullLabel}</strong>{' '}
            ({formatMoney(quietest.outflow, sym, { compact: true, hide: hideAmounts })})
          </span>
        ) : (
          <span>Based on outgoing transactions in your statement.</span>
        )}
      </motion.div>
    </div>
  );
}
