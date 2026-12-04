import type { WrappedAnalytics } from '../../types/statement';
import { CategoriesSlide, SmallLeaksSlide } from './CategoriesLeaksSlides';
import { RhythmStreaksSlide, TopCircleQuizSlide } from './CircleRhythmSlides';
import { LoudestAlertsSlide, MoneyAgeSlide, PersonaShareSlide } from './FinaleSlides';
import { CashflowQuizSlide, IntroAlertsSlide, IntroCoverSlide } from './IntroFlowSlides';

export type SlideTransitionStyle = 'slide' | 'zoom' | 'rise';

export interface SlideDefinition {
  id:
    | 'cover'
    | 'alerts'
    | 'flow'
    | 'recipients'
    | 'rhythm'
    | 'categories'
    | 'leaks'
    | 'peaks'
    | 'money-age'
    | 'finale';
  label: string;
  bgGradient: string;
  outerTint: string;
  accentColor: string;
  autoAdvance: boolean;
  durationMs?: number;
  transitionStyle: SlideTransitionStyle;
}

/**
 * Tight, punchy 10-slide Money Wrapped arc with harmonized outer stage tints & varied transitions.
 */
export function getSlideDefinitions(analytics: WrappedAnalytics): SlideDefinition[] {
  const bank = analytics.statement.bank;
  return [
    {
      id: 'cover',
      label: 'Unwrapped',
      bgGradient: '#FAF9F6',
      outerTint: bank.accentSoft,
      accentColor: bank.accent,
      autoAdvance: true,
      durationMs: 6200,
      transitionStyle: 'zoom',
    },
    {
      id: 'alerts',
      label: 'Total Alerts',
      bgGradient: '#FAF9F6',
      outerTint: '#EFECE6',
      accentColor: bank.accent,
      autoAdvance: true,
      durationMs: 6800,
      transitionStyle: 'rise',
    },
    {
      id: 'flow',
      label: 'Cashflow Quiz',
      bgGradient: '#FAF9F6',
      outerTint: '#E6F5EE',
      accentColor: '#059669',
      autoAdvance: false,
      transitionStyle: 'slide',
    },
    {
      id: 'recipients',
      label: 'Top Circle Quiz',
      bgGradient: '#FAF9F6',
      outerTint: '#EFEAFE',
      accentColor: '#7C3AED',
      autoAdvance: false,
      transitionStyle: 'slide',
    },
    {
      id: 'rhythm',
      label: 'Biggest Month',
      bgGradient: '#FAF9F6',
      outerTint: '#E8F0FE',
      accentColor: '#2563EB',
      autoAdvance: true,
      durationMs: 7500,
      transitionStyle: 'rise',
    },
    {
      id: 'categories',
      label: 'Top Categories',
      bgGradient: '#FAF9F6',
      outerTint: '#FCEEE3',
      accentColor: '#EA580C',
      autoAdvance: true,
      durationMs: 7500,
      transitionStyle: 'slide',
    },
    {
      id: 'leaks',
      label: 'Small-Small Receipt',
      bgGradient: '#FAF9F6',
      outerTint: '#FBF3DC',
      accentColor: '#D97706',
      autoAdvance: true,
      durationMs: 7800,
      transitionStyle: 'rise',
    },
    {
      id: 'peaks',
      label: 'Loudest Alerts',
      bgGradient: '#FAF9F6',
      outerTint: '#E4F7FA',
      accentColor: '#0891B2',
      autoAdvance: true,
      durationMs: 7800,
      transitionStyle: 'slide',
    },
    {
      id: 'money-age',
      label: 'Money Age',
      bgGradient: '#FAF9F6',
      outerTint: '#E8ECFE',
      accentColor: '#4F46E5',
      autoAdvance: true,
      durationMs: 11200,
      transitionStyle: 'zoom',
    },
    {
      id: 'finale',
      label: 'Persona & Share',
      bgGradient: '#FAF9F6',
      outerTint: bank.accentSoft,
      accentColor: bank.accent,
      autoAdvance: false,
      transitionStyle: 'zoom',
    },
  ];
}

interface SlideContentProps {
  slideId: SlideDefinition['id'];
  analytics: WrappedAnalytics;
  hideAmounts: boolean;
  onToggleHideAmounts: () => void;
}

export function SlideContent({
  slideId,
  analytics,
  hideAmounts,
  onToggleHideAmounts,
}: SlideContentProps) {
  if (slideId === 'cover') return <IntroCoverSlide analytics={analytics} />;
  if (slideId === 'alerts') return <IntroAlertsSlide analytics={analytics} />;
  if (slideId === 'flow') return <CashflowQuizSlide analytics={analytics} hideAmounts={hideAmounts} />;
  if (slideId === 'recipients') return <TopCircleQuizSlide analytics={analytics} hideAmounts={hideAmounts} />;
  if (slideId === 'rhythm') return <RhythmStreaksSlide analytics={analytics} hideAmounts={hideAmounts} />;
  if (slideId === 'categories') return <CategoriesSlide analytics={analytics} hideAmounts={hideAmounts} />;
  if (slideId === 'leaks') return <SmallLeaksSlide analytics={analytics} hideAmounts={hideAmounts} />;
  if (slideId === 'peaks') return <LoudestAlertsSlide analytics={analytics} hideAmounts={hideAmounts} />;
  if (slideId === 'money-age') return <MoneyAgeSlide analytics={analytics} />;
  return (
    <PersonaShareSlide
      analytics={analytics}
      hideAmounts={hideAmounts}
      onToggleHideAmounts={onToggleHideAmounts}
    />
  );
}
