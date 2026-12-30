/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Nostalgic Windows 95-inspired system sound synthesizer built with the Web Audio API.
 * Produces tactile clicks, ascending/descending window chimes, start chords, and alerts
 * with zero external audio dependencies.
 */

class SystemSoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private masterVolume = 0.32;

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtxCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtxCtor) return null;
      this.ctx = new AudioCtxCtor();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  /** Helper to schedule a clean tonal chime note with soft attack and exponential decay */
  private scheduleTone(
    ctx: AudioContext,
    opts: {
      freq: number;
      endFreq?: number;
      startTime: number;
      duration: number;
      type?: OscillatorType;
      gain?: number;
      filterFreq?: number;
    }
  ): void {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gainNode = ctx.createGain();

    osc.type = opts.type ?? 'triangle';
    osc.frequency.setValueAtTime(opts.freq, opts.startTime);
    if (opts.endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(opts.endFreq, opts.startTime + opts.duration);
    }

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(opts.filterFreq ?? 3400, opts.startTime);

    const peak = (opts.gain ?? 0.35) * this.masterVolume;
    gainNode.gain.setValueAtTime(0.0001, opts.startTime);
    gainNode.gain.linearRampToValueAtTime(peak, opts.startTime + 0.008);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, opts.startTime + opts.duration);

    osc.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(ctx.destination);

    osc.start(opts.startTime);
    osc.stop(opts.startTime + opts.duration + 0.02);
  }

  /** Crisp Windows 95-style tactile button / navigation click */
  public playButtonClick(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Short woodblock/plastic micro-tick
    this.scheduleTone(ctx, {
      freq: 1280,
      endFreq: 540,
      startTime: now,
      duration: 0.032,
      type: 'triangle',
      gain: 0.34,
      filterFreq: 2600,
    });
    this.scheduleTone(ctx, {
      freq: 2200,
      endFreq: 900,
      startTime: now,
      duration: 0.018,
      type: 'sine',
      gain: 0.16,
      filterFreq: 4200,
    });
  }

  /** Warm ascending chime when opening a window (Win95 Chimes / Restore Up feel) */
  public playWindowOpen(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const notes = [
      { freq: 523.25, delay: 0, dur: 0.18, gain: 0.28 },      // C5
      { freq: 659.25, delay: 0.055, dur: 0.2, gain: 0.30 },   // E5
      { freq: 783.99, delay: 0.11, dur: 0.26, gain: 0.34 },   // G5
      { freq: 1046.5, delay: 0.155, dur: 0.34, gain: 0.22 },  // C6 shimmer
    ];

    notes.forEach((n) => {
      this.scheduleTone(ctx, {
        freq: n.freq,
        startTime: now + n.delay,
        duration: n.dur,
        type: 'triangle',
        gain: n.gain,
        filterFreq: 3800,
      });
      // Soft bell overtone
      this.scheduleTone(ctx, {
        freq: n.freq * 2,
        startTime: now + n.delay,
        duration: n.dur * 0.65,
        type: 'sine',
        gain: n.gain * 0.24,
        filterFreq: 5200,
      });
    });
  }

  /** Gentle descending chime when closing a window (Win95 Restore Down / Exit feel) */
  public playWindowClose(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const notes = [
      { freq: 783.99, delay: 0, dur: 0.14, gain: 0.26 },      // G5
      { freq: 587.33, delay: 0.055, dur: 0.16, gain: 0.28 },  // D5
      { freq: 493.88, delay: 0.11, dur: 0.24, gain: 0.26 },   // B4
    ];

    notes.forEach((n) => {
      this.scheduleTone(ctx, {
        freq: n.freq,
        startTime: now + n.delay,
        duration: n.dur,
        type: 'triangle',
        gain: n.gain,
        filterFreq: 2600,
      });
    });
  }

  /** Quick downward glide when minimizing a window */
  public playWindowMinimize(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    this.scheduleTone(ctx, {
      freq: 660,
      endFreq: 330,
      startTime: now,
      duration: 0.11,
      type: 'sine',
      gain: 0.26,
      filterFreq: 2200,
    });
  }

  /** Quick upward chime-pop when maximizing or restoring a window */
  public playWindowMaximize(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    this.scheduleTone(ctx, {
      freq: 440,
      endFreq: 784,
      startTime: now,
      duration: 0.11,
      type: 'sine',
      gain: 0.26,
      filterFreq: 2800,
    });
  }

  /** Nostalgic airy Win95-inspired chord when opening the Start menu */
  public playStartMenuOpen(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const chord = [392.0, 493.88, 587.33, 739.99]; // Gmaj7 shimmer
    chord.forEach((freq, i) => {
      this.scheduleTone(ctx, {
        freq,
        startTime: now + i * 0.024,
        duration: 0.28,
        type: 'sine',
        gain: 0.18,
        filterFreq: 3200,
      });
    });
  }

  /** Classic Win95 Chord-style alert beep for errors or Minesweeper mines */
  public playErrorBeep(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    [293.66, 369.99, 440.0].forEach((freq) => {
      this.scheduleTone(ctx, {
        freq,
        startTime: now,
        duration: 0.26,
        type: 'sawtooth',
        gain: 0.16,
        filterFreq: 1400,
      });
    });
  }

  /** Celebratory Tada-inspired arpeggio for winning GemSweeper */
  public playSuccessChime(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      this.scheduleTone(ctx, {
        freq,
        startTime: now + idx * 0.065,
        duration: idx === 3 ? 0.45 : 0.22,
        type: 'triangle',
        gain: 0.28,
        filterFreq: 4200,
      });
    });
  }
}

export const systemSounds = new SystemSoundEngine();
