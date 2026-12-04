import { motion } from 'framer-motion';
import { formatMoney } from '../../lib/utils/format';
import type { WrappedAnalytics } from '../../types/statement';
import { AnimatedNumber } from '../AnimatedNumber';

const ease = [0.22, 1, 0.36, 1] as const;

interface SlideProps {
  analytics: WrappedAnalytics;
  hideAmounts: boolean;
}

/**
 * Slide 6 — Where It Went (Top 4 Categories)
 * Distinct visual signature: Animated unified multi-segment proportion bar at top + crisp ranked rows below.
 */
export function CategoriesSlide({ analytics, hideAmounts }: SlideProps) {
  const sym = analytics.statement.currencySymbol;
  const topCats = analytics.categories.slice(0, 4);
  const leader = topCats[0];

  return (
    <div className="relative flex h-full flex-col overflow-hidden bg-gradient-to-b from-[#FFF7ED] via-[#FFFBF7] to-[#FAF9F6] px-7 pt-16 pb-10 text-[#111318]">
      {/* Headline */}
      <div className="relative z-10 pt-2">
        <motion.h2
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1, ease }}
          className="text-[32px] leading-[1.08] font-bold tracking-[-0.03em] text-[#111318]"
        >
          {leader ? (
            <>
              <span style={{ color: leader.color }}>{leader.label}</span> claimed the biggest slice.
            </>
          ) : (
            'Where your money went.'
          )}
        </motion.h2>
      </div>

      {/* Animated Stacked Proportion Strip + Top 4 Breakdown */}
      <div className="relative z-10 my-auto space-y-5 py-4">
        {/* Unified living proportion strip */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.35, ease }}
          className="flex h-4 w-full overflow-hidden rounded-full bg-neutral-200/70 p-0.5 shadow-inner"
        >
          {topCats.map((cat, idx) => (
            <motion.div
              key={cat.id}
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.7, delay: 0.45 + idx * 0.12, ease }}
              style={{
                width: `${Math.max(4, cat.percentage)}%`,
                backgroundColor: cat.color,
                transformOrigin: 'left',
              }}
              className="h-full first:rounded-l-full last:rounded-r-full"
            />
          ))}
        </motion.div>

        <div className="space-y-2.5">
          {topCats.map((cat, idx) => (
            <motion.div
              key={cat.id}
              initial={{ opacity: 0, x: -14 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.42, delay: 0.65 + idx * 0.16, ease }}
              className="flex items-center justify-between gap-3 rounded-2xl bg-white/95 px-4 py-3.5 shadow-xs ring-1 ring-black/6"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className="h-3 w-3 shrink-0 rounded-full"
                  style={{ backgroundColor: cat.color }}
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-[#111318]">{cat.label}</p>
                  <p className="text-[11px] text-neutral-400">
                    {cat.count.toLocaleString()} {cat.count === 1 ? 'alert' : 'alerts'}
                  </p>
                </div>
              </div>

              <div className="shrink-0 text-right">
                <p className="text-sm font-bold tabular-nums text-[#111318]">
                  {formatMoney(cat.total, sym, { compact: true, hide: hideAmounts })}
                </p>
                <p className="text-[11px] font-bold tabular-nums" style={{ color: cat.color }}>
                  {Math.round(cat.percentage)}%
                </p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Slide 7 — The "Small-Small" Leak
 * Distinct visual signature: Tactile printed POS receipt sliding up from below with perforated dashed rules.
 */
export function SmallLeaksSlide({ analytics, hideAmounts }: SlideProps) {
  const sym = analytics.statement.currencySymbol;
  const { smallLeaks } = analytics;
  const leakShare =
    analytics.totalOutflow > 0
      ? Math.round((smallLeaks.combinedTotal / analytics.totalOutflow) * 100)
      : 0;

  const items = [
    {
      label: 'Airtime & Data',
      sub: `${smallLeaks.airtimeDataCount.toLocaleString()} top-ups`,
      amount: smallLeaks.airtimeDataTotal,
    },
    {
      label: 'Stamp Duty & Fees',
      sub: `${smallLeaks.bankChargesCount.toLocaleString()} deductions`,
      amount: smallLeaks.bankChargesTotal,
    },
    {
      label: `Quick Debits (≤ ${formatMoney(smallLeaks.microThreshold, sym, { decimals: 0 })})`,
      sub: `${smallLeaks.microTransfersCount.toLocaleString()} taps`,
      amount: smallLeaks.microTransfersTotal,
    },
  ];

  return (
    <div className="relative flex h-full flex-col justify-between overflow-hidden bg-gradient-to-b from-[#FFFBEB] via-[#FEFDF7] to-[#FAF9F6] px-7 pt-16 pb-10 text-[#111318]">
      {/* Headline */}
      <div className="relative z-10 pt-2">
        <motion.h2
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1, ease }}
          className="text-[32px] leading-[1.08] font-bold tracking-[-0.03em] text-[#111318]"
        >
          &ldquo;It&apos;s just small money&rdquo;{' '}
          <span className="text-amber-600">added up fast.</span>
        </motion.h2>
      </div>

      {/* Tactile Printed Receipt Slip Sliding Up */}
      <motion.div
        initial={{ opacity: 0, y: 48 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.65, delay: 0.45, ease }}
        className="relative z-10 my-auto rounded-3xl bg-white p-5 shadow-md shadow-amber-900/[0.06] ring-1 ring-black/6"
      >
        <div className="flex items-center justify-between border-b border-dashed border-neutral-200 pb-3 font-stamp text-[10px] font-bold tracking-wider text-neutral-400 uppercase">
          <span>SMALL-SMALL RECEIPT</span>
          <span>{leakShare}% OF SPEND</span>
        </div>

        <div className="divide-y divide-dashed divide-neutral-200 py-1">
          {items.map((item, idx) => (
            <motion.div
              key={item.label}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.38, delay: 0.8 + idx * 0.16, ease }}
              className="flex items-center justify-between gap-3 py-3"
            >
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-[#111318]">{item.label}</p>
                <p className="font-stamp text-[10px] text-neutral-400">{item.sub}</p>
              </div>
              <span className="font-stamp shrink-0 text-xs font-bold tabular-nums text-[#111318]">
                {formatMoney(item.amount, sym, { compact: true, hide: hideAmounts })}
              </span>
            </motion.div>
          ))}
        </div>

        <div className="flex items-baseline justify-between border-t-2 border-dashed border-neutral-300 pt-3.5">
          <span className="font-stamp text-[11px] font-bold tracking-wider text-neutral-500 uppercase">
            TOTAL
          </span>
          <div className="text-2xl font-extrabold tracking-tight text-amber-700">
            <AnimatedNumber
              value={smallLeaks.combinedTotal}
              durationMs={1050}
              formatter={(v) => formatMoney(v, sym, { hide: hideAmounts })}
            />
          </div>
        </div>
      </motion.div>

      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.4, delay: 1.5 }}
        className="relative z-10 text-xs font-medium text-neutral-500"
      >
        Tiny alerts feel invisible in the moment — until you print the receipt.
      </motion.p>
    </div>
  );
}
