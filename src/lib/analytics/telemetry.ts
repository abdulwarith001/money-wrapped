import posthog from 'posthog-js';

const POSTHOG_KEY =
  import.meta.env.VITE_POSTHOG_KEY || 'phc_sBGthY96jYgUQHAms6dvPemxR88HG8rXuHRKhP8xXHK7';
const POSTHOG_HOST = import.meta.env.VITE_POSTHOG_HOST || 'https://eu.i.posthog.com';

let initialized = false;

/**
 * Privacy-hardened PostHog analytics:
 * - Zero session recordings (never captures bank statement screens)
 * - Zero autocapture (never reads DOM text, amounts, or names)
 * - Only tracks anonymous pageviews and coarse product milestones
 */
export function initTelemetry(): void {
  if (initialized || typeof window === 'undefined') return;
  // Skip localhost dev noise unless explicitly opted in
  const host = window.location.hostname;
  if (host === 'localhost' || host === '127.0.0.1') return;

  posthog.init(POSTHOG_KEY, {
    api_host: POSTHOG_HOST,
    person_profiles: 'identified_only',
    autocapture: false,
    disable_session_recording: true,
    capture_pageview: true,
    capture_pageleave: true,
  });
  initialized = true;
}

export function trackEvent(
  event: 'statement_unwrapped' | 'poster_saved' | 'parse_failed' | 'column_mapper_opened',
  properties?: Record<string, string | boolean | number>
): void {
  if (!initialized) return;
  posthog.capture(event, properties);
}
