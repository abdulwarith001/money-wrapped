/**
 * Hybrid Audio Engine for Money Wrapped:
 * - Real studio MP3 background tracks (HTML5 Audio + MediaSession API + smooth fade-in)
 * - Crisp Web Audio API tactile UI SFX layered on top (whooshes, ticks, quiz chimes, reveal chords)
 */

export interface MusicTrack {
  id: string;
  label: string;
  src: string;
}

export const MUSIC_TRACKS: MusicTrack[] = [
  { id: 'tech-house', label: 'TECH HOUSE', src: '/audio/tech-house.mp3' },
  { id: 'hip-hop', label: 'HIP HOP', src: '/audio/hip-hop.mp3' },
  { id: 'upbeat-pop', label: 'UPBEAT', src: '/audio/upbeat-pop.mp3' },
];

class MoneySoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private audioEl: HTMLAudioElement | null = null;
  private fadeTimer: number | null = null;
  private muted = false;
  private trackIndex = 0;
  private targetVolume = 0.42;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.7;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public getCurrentTrack(): MusicTrack {
    return MUSIC_TRACKS[this.trackIndex];
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.7, this.ctx.currentTime, 0.04);
    }
    if (this.audioEl) {
      this.audioEl.muted = muted;
      if (!muted && this.audioEl.paused) {
        void this.audioEl.play().catch(() => {});
      }
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    if (!this.muted) {
      this.playTap();
    }
    return this.muted;
  }

  public startAmbientGroove(titleContext = 'Money Wrapped'): void {
    if (typeof window === 'undefined') return;
    const track = MUSIC_TRACKS[this.trackIndex];

    if (!this.audioEl) {
      const el = new Audio(track.src);
      el.loop = true;
      el.preload = 'auto';
      el.volume = 0;
      el.muted = this.muted;
      this.audioEl = el;
    } else if (!this.audioEl.src.endsWith(track.src)) {
      this.audioEl.src = track.src;
      this.audioEl.load();
    }

    this.updateMediaSession(titleContext, track.label);

    void this.audioEl
      .play()
      .then(() => {
        this.fadeVolume(this.targetVolume, 900);
      })
      .catch(() => {
        // Browser blocked autoplay before user gesture; will start cleanly on first tap
      });
  }

  public selectTrack(trackId: string, titleContext = 'Money Wrapped'): MusicTrack {
    const idx = MUSIC_TRACKS.findIndex((t) => t.id === trackId);
    if (idx !== -1) this.trackIndex = idx;
    const track = MUSIC_TRACKS[this.trackIndex];
    this.setMuted(false);
    this.playTap();

    if (this.audioEl) {
      if (!this.audioEl.src.endsWith(track.src)) {
        this.audioEl.src = track.src;
        this.audioEl.currentTime = 0;
      }
      this.audioEl.volume = 0;
      this.audioEl.muted = false;
      void this.audioEl
        .play()
        .then(() => this.fadeVolume(this.targetVolume, 600))
        .catch(() => {});
    } else {
      this.startAmbientGroove(titleContext);
    }

    this.updateMediaSession(titleContext, track.label);
    return track;
  }

  public nextTrack(titleContext = 'Money Wrapped'): MusicTrack {
    this.trackIndex = (this.trackIndex + 1) % MUSIC_TRACKS.length;
    const track = MUSIC_TRACKS[this.trackIndex];
    this.playTap();

    if (this.audioEl) {
      this.audioEl.src = track.src;
      this.audioEl.currentTime = 0;
      this.audioEl.volume = 0;
      this.audioEl.muted = this.muted;
      void this.audioEl
        .play()
        .then(() => this.fadeVolume(this.targetVolume, 600))
        .catch(() => {});
    } else {
      this.startAmbientGroove(titleContext);
    }

    this.updateMediaSession(titleContext, track.label);
    return track;
  }

  public stopAmbientGroove(): void {
    if (this.fadeTimer !== null) {
      window.clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.currentTime = 0;
    }
  }

  private fadeVolume(target: number, durationMs: number): void {
    if (!this.audioEl) return;
    if (this.fadeTimer !== null) window.clearInterval(this.fadeTimer);

    const startVol = this.audioEl.volume;
    const steps = 20;
    const stepMs = durationMs / steps;
    let currentStep = 0;

    this.fadeTimer = window.setInterval(() => {
      if (!this.audioEl) return;
      currentStep++;
      const progress = Math.min(1, currentStep / steps);
      this.audioEl.volume = startVol + (target - startVol) * progress;
      if (progress >= 1 && this.fadeTimer !== null) {
        window.clearInterval(this.fadeTimer);
        this.fadeTimer = null;
      }
    }, stepMs);
  }

  private updateMediaSession(title: string, genre: string): void {
    if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
      try {
        navigator.mediaSession.metadata = new MediaMetadata({
          title,
          artist: `Money Wrapped · ${genre}`,
          album: 'Money Wrapped',
        });
      } catch {
        // Ignore on browsers with partial MediaSession support
      }
    }
  }

  /** Crisp tactile tap for buttons */
  public playTap(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.045);

    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  /** Airy whoosh + soft chime on slide change */
  public playSlideTransition(direction: 'next' | 'prev' = 'next'): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const startFreq = direction === 'next' ? 360 : 520;
    const endFreq = direction === 'next' ? 580 : 340;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.14);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.065, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  /** Soft rising tick for animated number count-ups */
  public playTick(progress = 0.5): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520 + progress * 420, now);

    gain.gain.setValueAtTime(0.03, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.035);
  }

  /** Bright harmonic arpeggio for Big Reveals */
  public playRevealChord(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];

    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + i * 0.065;

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.095, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.65);

      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.7);
    });
  }

  /** Sparkling upbeat chime when user guesses right on a quiz slide */
  public playQuizCorrect(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;
    const notes = [587.33, 739.99, 880.0, 1174.66];

    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + i * 0.055;

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);

      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.45);
    });
  }

  /** Playful "plot twist!" synth bend when user misses a quiz guess */
  public playQuizMiss(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;

    const notes = [
      { f1: 440, f2: 392, start: 0, dur: 0.14 },
      { f1: 370, f2: 493.88, start: 0.13, dur: 0.24 },
    ];

    notes.forEach((n) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + n.start;

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n.f1, t);
      osc.frequency.exponentialRampToValueAtTime(n.f2, t + n.dur);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.09, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + n.dur + 0.04);

      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + n.dur + 0.06);
    });
  }
}

export const soundEngine = new MoneySoundEngine();
