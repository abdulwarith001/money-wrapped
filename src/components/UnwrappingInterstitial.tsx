import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { soundEngine } from '../lib/audio/soundEngine';
import type { WrappedAnalytics } from '../types/statement';

interface UnwrappingInterstitialProps {
  analytics: WrappedAnalytics;
  onComplete: () => void;
}

const GRID_CELLS = Array.from({ length: 16 }, (_, i) => i);

export function UnwrappingInterstitial({
  analytics,
  onComplete,
}: UnwrappingInterstitialProps) {
  const bank = analytics.statement.bank;
  const totalTx = analytics.totalTransactions.toLocaleString();

  const messages = [
    `Reading ${totalTx} ${bank.shortName} alerts…`,
    'Spotting your biggest splurges…',
    'Calculating your Money Age…',
  ];

  const [msgIndex, setMsgIndex] = useState(0);
  const [litSet, setLitSet] = useState<Set<number>>(() => new Set([0, 5, 10]));

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      onComplete();
      return;
    }

    const pulseInterval = window.setInterval(() => {
      setLitSet(() => {
        const next = new Set<number>();
        while (next.size < 5) {
          next.add(Math.floor(Math.random() * 16));
        }
        return next;
      });
      soundEngine.playTick(0.45);
    }, 240);

    const t1 = window.setTimeout(() => setMsgIndex(1), 650);
    const t2 = window.setTimeout(() => setMsgIndex(2), 1300);
    const tDone = window.setTimeout(() => {
      soundEngine.playSlideTransition('next');
      onComplete();
    }, 1950);

    return () => {
      window.clearInterval(pulseInterval);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(tDone);
    };
  }, [onComplete]);

  return (
    <div
      style={{ backgroundColor: bank.accentSoft }}
      className="flex min-h-screen items-center justify-center p-6 transition-colors duration-500"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        className="flex h-[min(760px,84vh)] w-full max-w-[400px] flex-col items-center justify-center rounded-[28px] bg-[#FAF9F6] px-8 text-center shadow-[0_24px_60px_-15px_rgba(0,0,0,0.12)] ring-1 ring-black/6"
      >
        {/* Clean 4x4 Animated Pulse Grid */}
        <div className="grid grid-cols-4 gap-2.5" aria-hidden="true">
          {GRID_CELLS.map((cell) => {
            const isLit = litSet.has(cell);
            return (
              <motion.div
                key={cell}
                animate={{
                  scale: isLit ? 1.08 : 0.94,
                  opacity: isLit ? 1 : 0.16,
                }}
                transition={{ duration: 0.22 }}
                style={{ backgroundColor: bank.accent }}
                className="h-9 w-9 rounded-xl"
              />
            );
          })}
        </div>

        {/* Rolling Status Copy */}
        <div className="mt-10 h-14">
          <AnimatePresence mode="wait">
            <motion.p
              key={msgIndex}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.22 }}
              className="text-base font-bold tracking-tight text-[#111318]"
            >
              {messages[msgIndex]}
            </motion.p>
          </AnimatePresence>
          <p className="mt-1 text-xs font-medium text-neutral-400">
            100% on-device · {bank.name}
          </p>
        </div>
      </motion.div>
    </div>
  );
}
