import { AnimatePresence, motion } from 'framer-motion';
import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Pause,
  Play,
  RotateCcw,
  VolumeX,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MUSIC_TRACKS, soundEngine } from '../lib/audio/soundEngine';
import type { WrappedAnalytics } from '../types/statement';
import { getSlideDefinitions, SlideContent } from './slides/StorySlides';

interface WrappedStoryPlayerProps {
  analytics: WrappedAnalytics;
  hideAmounts: boolean;
  onToggleHideAmounts: () => void;
  onOpenBreakdown: () => void;
  onReset: () => void;
}

const SLIDE_DURATION_MS = 9000;

export function WrappedStoryPlayer({
  analytics,
  hideAmounts,
  onToggleHideAmounts,
  onOpenBreakdown,
  onReset,
}: WrappedStoryPlayerProps) {
  const slides = useMemo(() => getSlideDefinitions(analytics), [analytics]);
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [isPaused, setIsPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const [isMuted, setIsMuted] = useState(soundEngine.isMuted());
  const [activeTrack, setActiveTrack] = useState(soundEngine.getCurrentTrack());

  const touchStartX = useRef<number | null>(null);
  const safeIndex = Math.min(index, Math.max(0, slides.length - 1));
  const currentSlide = slides[safeIndex];

  // Keep index in bounds whenever the slide list length changes (e.g., HMR or conditional slides)
  useEffect(() => {
    if (index >= slides.length) {
      setIndex(Math.max(0, slides.length - 1));
      setProgress(0);
    }
  }, [index, slides.length]);

  const mediaTitle = analytics.statement.accountName
    ? `${analytics.statement.accountName}'s Money Wrapped`
    : `${analytics.statement.bank.name} Money Wrapped`;

  // Launch studio MP3 groove on mount, stop on unmount
  useEffect(() => {
    soundEngine.startAmbientGroove(mediaTitle);
    return () => {
      soundEngine.stopAmbientGroove();
    };
  }, [mediaTitle]);

  const goNext = useCallback(() => {
    if (index < slides.length - 1) {
      setDirection(1);
      setIndex((prev) => prev + 1);
      setProgress(0);
      soundEngine.playSlideTransition('next');
    }
  }, [index, slides.length]);

  const goPrev = useCallback(() => {
    if (index > 0) {
      setDirection(-1);
      setIndex((prev) => prev - 1);
      setProgress(0);
      soundEngine.playSlideTransition('prev');
    }
  }, [index]);

  const jumpTo = useCallback(
    (targetIdx: number) => {
      if (targetIdx === index) return;
      setDirection(targetIdx > index ? 1 : -1);
      setIndex(targetIdx);
      setProgress(0);
      soundEngine.playSlideTransition(targetIdx > index ? 'next' : 'prev');
    },
    [index]
  );

  // Auto-advance timer (pure progress increment — no side effects inside state updater)
  useEffect(() => {
    if (isPaused || !currentSlide.autoAdvance) return;

    const tickMs = 50;
    const duration = currentSlide.durationMs ?? SLIDE_DURATION_MS;
    const step = tickMs / duration;
    const timer = window.setInterval(() => {
      setProgress((prev) => Math.min(1, prev + step));
    }, tickMs);

    return () => window.clearInterval(timer);
  }, [isPaused, currentSlide.autoAdvance, currentSlide.durationMs, safeIndex]);

  // Advance strictly once when progress reaches 1
  useEffect(() => {
    if (progress >= 1 && currentSlide.autoAdvance && !isPaused) {
      goNext();
    }
  }, [progress, currentSlide.autoAdvance, isPaused, goNext]);

  // Keyboard navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      } else if (e.key === ' ') {
        e.preventDefault();
        setIsPaused((p) => !p);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goNext, goPrev]);

  const handleCycleSound = () => {
    if (isMuted) {
      // Muted -> back to first track unmuted
      const first = soundEngine.selectTrack(MUSIC_TRACKS[0].id, mediaTitle);
      setActiveTrack(first);
      setIsMuted(false);
      return;
    }

    const currentIdx = MUSIC_TRACKS.findIndex((t) => t.id === activeTrack.id);
    if (currentIdx === MUSIC_TRACKS.length - 1) {
      // Last track -> Mute
      soundEngine.setMuted(true);
      setIsMuted(true);
    } else {
      const next = soundEngine.selectTrack(MUSIC_TRACKS[currentIdx + 1].id, mediaTitle);
      setActiveTrack(next);
    }
  };

  const handleCardTap = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    if (clickX < rect.width * 0.32) {
      goPrev();
    } else {
      goNext();
    }
  };

  const slideVariants = {
    enter: ({ dir, style }: { dir: number; style: string }) => {
      if (style === 'zoom') {
        return { scale: 0.94, opacity: 0 };
      }
      if (style === 'rise') {
        return { y: dir > 0 ? 32 : -32, opacity: 0, scale: 0.985 };
      }
      return { x: dir > 0 ? 44 : -44, opacity: 0, scale: 0.985 };
    },
    center: {
      x: 0,
      y: 0,
      opacity: 1,
      scale: 1,
      transition: { duration: 0.34, ease: [0.22, 1, 0.36, 1] as const },
    },
    exit: ({ dir, style }: { dir: number; style: string }) => {
      if (style === 'zoom') {
        return { scale: 1.04, opacity: 0, transition: { duration: 0.22 } };
      }
      if (style === 'rise') {
        return { y: dir > 0 ? -24 : 24, opacity: 0, transition: { duration: 0.22 } };
      }
      return {
        x: dir > 0 ? -44 : 44,
        opacity: 0,
        scale: 0.985,
        transition: { duration: 0.22, ease: [0.22, 1, 0.36, 1] as const },
      };
    },
  };

  return (
    <div
      style={{ backgroundColor: currentSlide.outerTint }}
      className="relative flex min-h-screen flex-col items-center justify-center transition-colors duration-500 sm:px-6 sm:py-6"
    >
      {/* Desktop Top Minimal Controls */}
      <div className="relative z-20 mb-3 hidden w-full max-w-[400px] items-center justify-between sm:flex">
        <button
          type="button"
          onClick={() => {
            soundEngine.playTap();
            onReset();
          }}
          className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-neutral-500 transition-colors hover:bg-black/5 hover:text-neutral-900"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          New file
        </button>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              soundEngine.playTap();
              onToggleHideAmounts();
            }}
            aria-label={hideAmounts ? 'Show exact amounts' : 'Hide exact amounts'}
            title={hideAmounts ? 'Show exact amounts' : 'Hide exact amounts'}
            className="flex h-8 w-8 items-center justify-center rounded-full text-neutral-500 transition-colors hover:bg-black/5 hover:text-neutral-900"
          >
            {hideAmounts ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playTap();
              setIsPaused((p) => !p);
            }}
            aria-label={isPaused ? 'Play story' : 'Pause story'}
            title={isPaused ? 'Play story' : 'Pause story'}
            className="flex h-8 w-8 items-center justify-center rounded-full text-neutral-500 transition-colors hover:bg-black/5 hover:text-neutral-900"
          >
            {isPaused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playTap();
              onOpenBreakdown();
            }}
            className="ml-1 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-neutral-800 shadow-xs ring-1 ring-black/6 transition-colors hover:bg-neutral-900 hover:text-white"
          >
            <BarChart3 className="h-3.5 w-3.5" />
            Breakdown
          </button>
        </div>
      </div>

      {/* Stage Row: Desktop Prev Arrow + 9:16 Vertical Story Card + Desktop Next Arrow */}
      <div className="relative z-10 flex w-full items-center justify-center gap-5">
        <button
          type="button"
          onClick={goPrev}
          disabled={safeIndex === 0}
          aria-label="Previous slide"
          className="hidden h-10 w-10 items-center justify-center rounded-full bg-white/80 text-neutral-700 shadow-sm ring-1 ring-black/6 transition-all hover:bg-white hover:text-neutral-950 disabled:pointer-events-none disabled:opacity-25 sm:flex"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        {/* 9:16 Story Frame */}
        <div
          style={{ background: currentSlide.bgGradient }}
          onClick={handleCardTap}
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0].clientX;
          }}
          onTouchEnd={(e) => {
            if (touchStartX.current === null) return;
            const dx = e.changedTouches[0].clientX - touchStartX.current;
            touchStartX.current = null;
            if (Math.abs(dx) > 45) {
              if (dx < 0) goNext();
              else goPrev();
            }
          }}
          className="relative h-[100dvh] w-full overflow-hidden sm:h-[min(760px,84vh)] sm:w-[400px] sm:rounded-[28px] sm:shadow-[0_24px_60px_-15px_rgba(0,0,0,0.12)] sm:ring-1 sm:ring-black/6"
        >
          {/* Razor-thin Top Progress Bars */}
          <div
            className="absolute inset-x-0 top-0 z-30 flex gap-1.5 px-5 pt-4"
            onClick={(e) => e.stopPropagation()}
          >
            {slides.map((s, i) => {
              const fill = i < safeIndex ? 1 : i === safeIndex ? (s.autoAdvance ? progress : 1) : 0;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => jumpTo(i)}
                  aria-label={`Jump to ${s.label}`}
                  className="h-[3px] flex-1 overflow-hidden rounded-full bg-black/10"
                >
                  <div
                    style={{
                      transform: `scaleX(${fill})`,
                      transformOrigin: 'left',
                      backgroundColor: currentSlide.accentColor,
                    }}
                    className="h-full w-full rounded-full transition-transform duration-75"
                  />
                </button>
              );
            })}
          </div>

          {/* 1-Tap Sound & Track Switcher Pill (TECH HOUSE -> HIP HOP -> UPBEAT -> MUTED) */}
          <div
            className="absolute top-7 right-5 z-40"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={handleCycleSound}
              title="Tap to switch soundtrack or mute"
              aria-label={isMuted ? 'Sound muted, tap to unmute' : `Playing ${activeTrack.label}, tap to switch track or mute`}
              className="inline-flex items-center gap-1.5 rounded-full border border-black/12 bg-white/85 px-2.5 py-1 text-[10px] font-bold tracking-wider text-neutral-800 backdrop-blur-xs transition-colors hover:border-neutral-900 hover:bg-white"
            >
              {isMuted ? (
                <VolumeX className="h-3 w-3 text-neutral-500" />
              ) : (
                <span className="flex h-2.5 items-end gap-[2px]" aria-hidden="true">
                  <span className="h-2.5 w-[2px] animate-pulse rounded-full bg-current" />
                  <span className="h-1.5 w-[2px] animate-pulse rounded-full bg-current" />
                  <span className="h-2 w-[2px] animate-pulse rounded-full bg-current" />
                </span>
              )}
              <span>{isMuted ? 'MUTED' : activeTrack.label}</span>
            </button>
          </div>

          {/* Mobile In-Card Left Controls (Reset + Pause) */}
          <div
            className="absolute top-7 left-5 z-30 flex items-center gap-1.5 sm:hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => {
                soundEngine.playTap();
                onReset();
              }}
              aria-label="Upload new statement"
              className="flex h-7 w-7 items-center justify-center rounded-full bg-white/80 text-neutral-700 shadow-2xs backdrop-blur-xs"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playTap();
                setIsPaused((p) => !p);
              }}
              aria-label={isPaused ? 'Play story' : 'Pause story'}
              className="flex h-7 w-7 items-center justify-center rounded-full bg-white/80 text-neutral-700 shadow-2xs backdrop-blur-xs"
            >
              {isPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            </button>
          </div>

          {/* Animated Slide Content */}
          <AnimatePresence
            mode="wait"
            custom={{ dir: direction, style: currentSlide.transitionStyle }}
          >
            <motion.div
              key={currentSlide.id}
              custom={{ dir: direction, style: currentSlide.transitionStyle }}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              className="h-full w-full"
            >
              <SlideContent
                slideId={currentSlide.id}
                analytics={analytics}
                hideAmounts={hideAmounts}
                onToggleHideAmounts={onToggleHideAmounts}
              />
            </motion.div>
          </AnimatePresence>
        </div>

        <button
          type="button"
          onClick={goNext}
          disabled={safeIndex >= slides.length - 1}
          aria-label="Next slide"
          className="hidden h-10 w-10 items-center justify-center rounded-full bg-white/80 text-neutral-700 shadow-sm ring-1 ring-black/6 transition-all hover:bg-white hover:text-neutral-950 disabled:pointer-events-none disabled:opacity-25 sm:flex"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}
