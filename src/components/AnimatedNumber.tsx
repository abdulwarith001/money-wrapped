import { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../lib/audio/soundEngine';

interface AnimatedNumberProps {
  value: number;
  durationMs?: number;
  formatter: (val: number) => string;
  className?: string;
  playTicks?: boolean;
}

export function AnimatedNumber({
  value,
  durationMs = 950,
  formatter,
  className = '',
  playTicks = true,
}: AnimatedNumberProps) {
  const [display, setDisplay] = useState(0);
  const lastTickRef = useRef(0);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || durationMs <= 0) {
      setDisplay(value);
      return;
    }

    let rafId = 0;
    const start = performance.now();
    lastTickRef.current = 0;

    const frame = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(1, elapsed / durationMs);
      // Cubic ease-out
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(value * eased);

      if (playTicks && progress < 0.96 && now - lastTickRef.current > 115) {
        soundEngine.playTick(progress);
        lastTickRef.current = now;
      }

      if (progress < 1) {
        rafId = requestAnimationFrame(frame);
      } else {
        setDisplay(value);
      }
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [value, durationMs, playTicks]);

  return <span className={`font-display-num ${className}`}>{formatter(display)}</span>;
}
