/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Retro Early-2000s MP3 Visualizer & Web Audio Synth Engine for GemPlayer.
 * Features a 4-track synthesized Y2K playlist, real 5-band BiquadFilter EQ,
 * AnalyserNode FFT/time-domain audio extraction, and 4 classic visualizer skins.
 */

export type VisualizerMode = 'spectrum' | 'plasma' | 'tunnel' | 'scope';

export interface RetroTrack {
  id: string;
  title: string;
  artist: string;
  genre: string;
  bitrate: string;
  bpm: number;
  durationSec: number;
  rootMidi: number;
  scale: number[];
  bassPattern: number[];
  arpPattern: number[];
  padChords: number[][];
  waveType: OscillatorType;
}

export const RETRO_PLAYLIST: RetroTrack[] = [
  {
    id: 'crystal-horizon',
    title: 'Crystal Horizon (Radio Edit)',
    artist: 'Aero Drift',
    genre: 'Y2K Trance',
    bitrate: '192 kbps',
    bpm: 132,
    durationSec: 168,
    rootMidi: 57, // A3
    scale: [0, 2, 3, 5, 7, 8, 10, 12],
    bassPattern: [0, 0, 5, 5, 3, 3, 4, 2],
    arpPattern: [0, 2, 4, 7, 4, 2, 5, 7, 4, 2, 3, 5, 7, 5, 4, 2],
    padChords: [
      [0, 3, 7],
      [5, 8, 12],
      [3, 7, 10],
      [7, 10, 14],
    ],
    waveType: 'sawtooth',
  },
  {
    id: 'cybernetic-breeze',
    title: 'Cybernetic Breeze',
    artist: 'Liquid 2001',
    genre: 'Liquid Electronica',
    bitrate: '128 kbps',
    bpm: 142,
    durationSec: 185,
    rootMidi: 53, // F3
    scale: [0, 2, 4, 5, 7, 9, 11, 12],
    bassPattern: [0, 0, 2, 4, 5, 5, 4, 2],
    arpPattern: [0, 4, 7, 11, 9, 7, 4, 2, 5, 9, 12, 9, 7, 4, 2, 4],
    padChords: [
      [0, 4, 7, 11],
      [2, 5, 9, 12],
      [5, 9, 12, 16],
      [4, 7, 11, 14],
    ],
    waveType: 'triangle',
  },
  {
    id: 'midnight-modem',
    title: 'Midnight Modem 56k',
    artist: 'Dialtone FM',
    genre: 'Synthwave',
    bitrate: '160 kbps',
    bpm: 114,
    durationSec: 174,
    rootMidi: 50, // D3
    scale: [0, 2, 3, 5, 7, 9, 10, 12],
    bassPattern: [0, 0, 0, 3, 5, 5, 3, 2],
    arpPattern: [0, 7, 3, 7, 5, 7, 10, 7, 3, 7, 5, 7, 2, 5, 7, 10],
    padChords: [
      [0, 3, 7],
      [3, 7, 10],
      [5, 9, 12],
      [2, 5, 9],
    ],
    waveType: 'square',
  },
  {
    id: 'aqua-glass-lounge',
    title: 'Aqua Glass Lounge',
    artist: 'Cobalt Nine',
    genre: 'Chillout',
    bitrate: '256 kbps',
    bpm: 98,
    durationSec: 196,
    rootMidi: 55, // G3
    scale: [0, 2, 4, 7, 9, 11, 12, 14],
    bassPattern: [0, 0, 4, 4, 2, 2, 3, 0],
    arpPattern: [0, 4, 7, 11, 7, 4, 2, 7, 9, 11, 14, 11, 7, 4, 2, 0],
    padChords: [
      [0, 4, 7, 11],
      [4, 7, 11, 14],
      [2, 5, 9, 12],
      [0, 4, 7, 9],
    ],
    waveType: 'sine',
  },
];

export const EQ_FREQUENCIES = [60, 250, 1000, 4000, 12000];

export const EQ_PRESETS: Record<string, number[]> = {
  flat: [0, 0, 0, 0, 0],
  bass: [7, 4, 0, 1, 2],
  trance: [5, 1, -2, 4, 6],
  crystal: [-1, 1, 3, 6, 8],
};

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function formatTime(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

export interface VisualizerCallbacks {
  onStateChange?: (state: {
    isPlaying: boolean;
    trackIndex: number;
    elapsedSec: number;
    durationSec: number;
    volume: number;
    isMuted: boolean;
    vizMode: VisualizerMode;
  }) => void;
}

export class RetroMp3Engine {
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private masterGain: GainNode | null = null;
  private eqFilters: BiquadFilterNode[] = [];
  private eqGains: number[] = [3, 1, 0, 3, 4];

  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private vuCanvas: HTMLCanvasElement | null = null;
  private vuCtx: CanvasRenderingContext2D | null = null;

  private isPlaying = false;
  private isMuted = false;
  private volume = 0.72;
  private trackIndex = 0;
  private elapsedSec = 0;
  private stepIndex = 0;
  private stepTimerId: number | null = null;
  private clockTimerId: number | null = null;
  private rafId: number | null = null;

  private vizMode: VisualizerMode = 'spectrum';
  private peakCaps: number[] = new Array(28).fill(0);
  private peakDecay: number[] = new Array(28).fill(0);
  private animPhase = 0;
  private beatPulse = 0;
  private starAngles: number[] = Array.from({ length: 44 }, (_, i) => (i / 44) * Math.PI * 2);
  private starRadii: number[] = Array.from({ length: 44 }, (_, i) => ((i * 37) % 100) / 100);
  private callbacks: VisualizerCallbacks;

  constructor(
    canvas: HTMLCanvasElement,
    vuCanvas: HTMLCanvasElement | null,
    callbacks: VisualizerCallbacks = {}
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D context for MP3 visualizer');
    }
    this.ctx = ctx;
    if (vuCanvas) {
      this.vuCanvas = vuCanvas;
      this.vuCtx = vuCanvas.getContext('2d');
    }
    this.callbacks = callbacks;
    this.startRenderLoop();
    this.emitState();
  }

  private ensureAudioContext(): void {
    if (this.audioCtx) {
      if (this.audioCtx.state === 'suspended') {
        this.audioCtx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtxCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtxCtor) return;

    const ctx = new AudioCtxCtor();
    this.audioCtx = ctx;

    this.eqFilters = EQ_FREQUENCIES.map((freq, idx) => {
      const filter = ctx.createBiquadFilter();
      if (idx === 0) filter.type = 'lowshelf';
      else if (idx === EQ_FREQUENCIES.length - 1) filter.type = 'highshelf';
      else {
        filter.type = 'peaking';
        filter.Q.value = 1.25;
      }
      filter.frequency.value = freq;
      filter.gain.value = this.eqGains[idx] || 0;
      return filter;
    });

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this.isMuted ? 0 : this.volume * 0.42;

    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 256;
    this.analyser.smoothingTimeConstant = 0.78;

    // Chain EQ filters -> masterGain -> analyser -> destination
    for (let i = 0; i < this.eqFilters.length - 1; i++) {
      this.eqFilters[i].connect(this.eqFilters[i + 1]);
    }
    this.eqFilters[this.eqFilters.length - 1].connect(this.masterGain);
    this.masterGain.connect(this.analyser);
    this.analyser.connect(ctx.destination);
  }

  private getInputNode(): AudioNode | null {
    return this.eqFilters[0] || this.masterGain;
  }

  public getCurrentTrack(): RetroTrack {
    return RETRO_PLAYLIST[this.trackIndex];
  }

  public getState() {
    return {
      isPlaying: this.isPlaying,
      trackIndex: this.trackIndex,
      elapsedSec: this.elapsedSec,
      durationSec: this.getCurrentTrack().durationSec,
      volume: this.volume,
      isMuted: this.isMuted,
      vizMode: this.vizMode,
    };
  }

  private emitState(): void {
    this.callbacks.onStateChange?.(this.getState());
  }

  public play(): void {
    this.ensureAudioContext();
    if (this.isPlaying) return;
    this.isPlaying = true;
    this.scheduleLoop();
    this.emitState();
  }

  public pause(): void {
    if (!this.isPlaying) return;
    this.isPlaying = false;
    this.clearTimers();
    this.emitState();
  }

  public stop(): void {
    this.isPlaying = false;
    this.clearTimers();
    this.elapsedSec = 0;
    this.stepIndex = 0;
    this.emitState();
  }

  public selectTrack(index: number, autoPlay = true): void {
    const safeIdx = ((index % RETRO_PLAYLIST.length) + RETRO_PLAYLIST.length) % RETRO_PLAYLIST.length;
    this.trackIndex = safeIdx;
    this.elapsedSec = 0;
    this.stepIndex = 0;
    this.clearTimers();
    if (autoPlay) {
      this.ensureAudioContext();
      this.isPlaying = true;
      this.scheduleLoop();
    }
    this.emitState();
  }

  public nextTrack(): void {
    this.selectTrack(this.trackIndex + 1, this.isPlaying);
  }

  public prevTrack(): void {
    if (this.elapsedSec > 4) {
      this.elapsedSec = 0;
      this.stepIndex = 0;
      this.emitState();
      return;
    }
    this.selectTrack(this.trackIndex - 1, this.isPlaying);
  }

  public seekPercent(pct: number): void {
    const clamped = Math.max(0, Math.min(1, pct));
    this.elapsedSec = Math.floor(clamped * this.getCurrentTrack().durationSec);
    this.emitState();
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.volume > 0 && this.isMuted) {
      this.isMuted = false;
    }
    if (this.masterGain && this.audioCtx) {
      this.masterGain.gain.setTargetAtTime(
        this.isMuted ? 0 : this.volume * 0.42,
        this.audioCtx.currentTime,
        0.02
      );
    }
    this.emitState();
  }

  public toggleMute(): boolean {
    this.isMuted = !this.isMuted;
    if (this.masterGain && this.audioCtx) {
      this.masterGain.gain.setTargetAtTime(
        this.isMuted ? 0 : this.volume * 0.42,
        this.audioCtx.currentTime,
        0.02
      );
    }
    this.emitState();
    return this.isMuted;
  }

  public setEqBand(bandIndex: number, gainDb: number): void {
    if (bandIndex < 0 || bandIndex >= EQ_FREQUENCIES.length) return;
    const clamped = Math.max(-12, Math.min(12, gainDb));
    this.eqGains[bandIndex] = clamped;
    if (this.eqFilters[bandIndex] && this.audioCtx) {
      this.eqFilters[bandIndex].gain.setTargetAtTime(clamped, this.audioCtx.currentTime, 0.02);
    }
  }

  public applyEqPreset(presetName: string): number[] {
    const gains = EQ_PRESETS[presetName] || EQ_PRESETS.flat;
    gains.forEach((g, idx) => this.setEqBand(idx, g));
    return [...gains];
  }

  public getEqGains(): number[] {
    return [...this.eqGains];
  }

  public setVisualizerMode(mode: VisualizerMode): void {
    this.vizMode = mode;
    this.emitState();
  }

  public cycleVisualizerMode(): VisualizerMode {
    const modes: VisualizerMode[] = ['spectrum', 'plasma', 'tunnel', 'scope'];
    const next = modes[(modes.indexOf(this.vizMode) + 1) % modes.length];
    this.vizMode = next;
    this.emitState();
    return next;
  }

  private clearTimers(): void {
    if (this.stepTimerId !== null) {
      window.clearInterval(this.stepTimerId);
      this.stepTimerId = null;
    }
    if (this.clockTimerId !== null) {
      window.clearInterval(this.clockTimerId);
      this.clockTimerId = null;
    }
  }

  private scheduleLoop(): void {
    this.clearTimers();
    const track = this.getCurrentTrack();
    const stepMs = Math.round((60 / track.bpm / 4) * 1000); // 16th-note groove

    this.triggerStep();
    this.stepTimerId = window.setInterval(() => {
      if (!this.isPlaying) return;
      this.triggerStep();
    }, stepMs);

    this.clockTimerId = window.setInterval(() => {
      if (!this.isPlaying) return;
      this.elapsedSec += 1;
      if (this.elapsedSec >= track.durationSec) {
        this.selectTrack(this.trackIndex + 1, true);
      } else {
        this.emitState();
      }
    }, 1000);
  }

  private triggerStep(): void {
    const ctx = this.audioCtx;
    const input = this.getInputNode();
    if (!ctx || !input) return;

    const track = this.getCurrentTrack();
    const now = ctx.currentTime;
    const step = this.stepIndex;
    const barStep = step % 16;

    // 1. Kick drum on beats 0, 4, 8, 12 (or syncopated for Liquid DnB)
    const isKick =
      track.id === 'cybernetic-breeze'
        ? barStep === 0 || barStep === 10
        : barStep % 4 === 0;
    if (isKick) {
      this.beatPulse = 1;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(145, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.13);
      gain.gain.setValueAtTime(0.65, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(gain);
      gain.connect(input);
      osc.start(now);
      osc.stop(now + 0.17);
    }

    // 2. Crisp Hi-Hat on off-beats
    if (barStep % 2 === 1 || (track.id === 'cybernetic-breeze' && (barStep === 4 || barStep === 12))) {
      const isSnare = barStep === 4 || barStep === 12;
      const bufferSize = Math.floor(ctx.sampleRate * (isSnare ? 0.11 : 0.04));
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const hp = ctx.createBiquadFilter();
      hp.type = isSnare ? 'bandpass' : 'highpass';
      hp.frequency.value = isSnare ? 2200 : 7200;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(isSnare ? 0.22 : 0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (isSnare ? 0.11 : 0.04));
      noise.connect(hp);
      hp.connect(gain);
      gain.connect(input);
      noise.start(now);
    }

    // 3. Driving Bass on 8th notes
    if (barStep % 2 === 0) {
      const bassIdx = Math.floor(step / 8) % track.bassPattern.length;
      const degree = track.bassPattern[bassIdx];
      const semitone = track.scale[degree % track.scale.length];
      const freq = midiToFreq(track.rootMidi - 12 + semitone);

      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(520, now);
      filter.frequency.exponentialRampToValueAtTime(160, now + 0.18);
      gain.gain.setValueAtTime(0.26, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(input);
      osc.start(now);
      osc.stop(now + 0.21);
    }

    // 4. Shimmering Early-2000s Arpeggio Lead
    const arpDegree = track.arpPattern[barStep % track.arpPattern.length];
    const octaveShift = Math.floor(arpDegree / track.scale.length) * 12;
    const semi = track.scale[arpDegree % track.scale.length] + octaveShift;
    const leadFreq = midiToFreq(track.rootMidi + 12 + semi);

    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = track.waveType;
    osc.frequency.setValueAtTime(leadFreq, now);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2800 + Math.sin(step * 0.15) * 900, now);
    filter.Q.value = 3;

    const noteLen = track.id === 'aqua-glass-lounge' ? 0.34 : 0.16;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + noteLen);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(input);
    osc.start(now);
    osc.stop(now + noteLen + 0.02);

    // 5. Lush Glass Pad Chord at start of each bar
    if (barStep === 0) {
      const chordIdx = Math.floor(step / 16) % track.padChords.length;
      const chord = track.padChords[chordIdx];
      const barSec = (60 / track.bpm) * 4;
      chord.forEach((semiOffset) => {
        const padOsc = ctx.createOscillator();
        const padFilter = ctx.createBiquadFilter();
        const padGain = ctx.createGain();
        padOsc.type = 'triangle';
        padOsc.frequency.setValueAtTime(midiToFreq(track.rootMidi + semiOffset), now);
        padFilter.type = 'lowpass';
        padFilter.frequency.setValueAtTime(1400, now);
        padGain.gain.setValueAtTime(0.001, now);
        padGain.gain.linearRampToValueAtTime(0.065, now + 0.25);
        padGain.gain.exponentialRampToValueAtTime(0.001, now + barSec);
        padOsc.connect(padFilter);
        padFilter.connect(padGain);
        padGain.connect(input);
        padOsc.start(now);
        padOsc.stop(now + barSec + 0.05);
      });
    }

    this.stepIndex++;
  }

  private getSpectrumData(binCount: number): Float32Array {
    const out = new Float32Array(binCount);
    if (this.isPlaying && this.analyser && !this.isMuted) {
      const raw = new Uint8Array(this.analyser.frequencyBinCount);
      this.analyser.getByteFrequencyData(raw);
      for (let i = 0; i < binCount; i++) {
        const rawIdx = Math.min(raw.length - 1, Math.floor((i / binCount) * (raw.length * 0.72)));
        // Gentle boost for visual punchiness
        out[i] = Math.min(1, (raw[rawIdx] / 255) * 1.18);
      }
      return out;
    }

    // Smooth ambient idle visualizer curve (keeps skin feeling alive like Winamp/WMP standby)
    const speed = this.isPlaying ? 3.2 : 1.15;
    const amp = this.isPlaying ? 0.65 : 0.34;
    for (let i = 0; i < binCount; i++) {
      const norm = i / binCount;
      const w1 = Math.sin(this.animPhase * speed + i * 0.42) * 0.5 + 0.5;
      const w2 = Math.cos(this.animPhase * (speed * 0.73) - i * 0.27) * 0.5 + 0.5;
      const envelope = Math.sin(norm * Math.PI) * 0.65 + 0.35;
      const bassLift = i < 5 ? 0.16 * (Math.sin(this.animPhase * 4.2) * 0.5 + 0.5) : 0;
      out[i] = Math.min(0.95, Math.max(0.06, (w1 * 0.55 + w2 * 0.45) * amp * envelope + bassLift));
    }
    return out;
  }

  private getWaveformData(samples: number): Float32Array {
    const out = new Float32Array(samples);
    if (this.isPlaying && this.analyser && !this.isMuted) {
      const raw = new Uint8Array(this.analyser.frequencyBinCount);
      this.analyser.getByteTimeDomainData(raw);
      for (let i = 0; i < samples; i++) {
        const idx = Math.floor((i / samples) * raw.length);
        out[i] = (raw[idx] - 128) / 128;
      }
      return out;
    }
    const amp = this.isPlaying ? 0.48 : 0.22;
    for (let i = 0; i < samples; i++) {
      const t = (i / samples) * Math.PI * 4;
      out[i] =
        (Math.sin(t + this.animPhase * 3.4) * 0.6 +
          Math.sin(t * 2.3 - this.animPhase * 2.1) * 0.28 +
          Math.cos(t * 0.7 + this.animPhase * 1.4) * 0.12) *
        amp;
    }
    return out;
  }

  private startRenderLoop(): void {
    const render = () => {
      this.animPhase += 0.025;
      this.beatPulse *= 0.88;
      this.drawFrame();
      this.drawVuMeter();
      this.rafId = window.requestAnimationFrame(render);
    };
    this.rafId = window.requestAnimationFrame(render);
  }

  private syncCanvasResolution(): { w: number; h: number } {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(240, Math.floor(rect.width));
    const h = Math.max(120, Math.floor(rect.height));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    return { w, h };
  }

  private drawFrame(): void {
    const { w, h } = this.syncCanvasResolution();
    const ctx = this.ctx;

    // Deep glossy midnight-cobalt CRT/LCD backdrop
    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, '#041226');
    bgGrad.addColorStop(0.55, '#071d3d');
    bgGrad.addColorStop(1, '#020b18');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle oscilloscope grid
    ctx.strokeStyle = 'rgba(72, 178, 255, 0.08)';
    ctx.lineWidth = 1;
    const gridStep = 24;
    for (let x = gridStep; x < w; x += gridStep) {
      ctx.beginPath();
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, h);
      ctx.stroke();
    }
    for (let y = gridStep; y < h; y += gridStep) {
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(w, y + 0.5);
      ctx.stroke();
    }

    if (this.vizMode === 'spectrum') {
      this.drawSpectrumBars(ctx, w, h);
    } else if (this.vizMode === 'plasma') {
      this.drawWmpPlasma(ctx, w, h);
    } else if (this.vizMode === 'tunnel') {
      this.drawCyberTunnel(ctx, w, h);
    } else {
      this.drawOscilloscope(ctx, w, h);
    }

    // Subtle glass screen specular reflection on top 38%
    const gloss = ctx.createLinearGradient(0, 0, 0, h * 0.42);
    gloss.addColorStop(0, 'rgba(200, 236, 255, 0.14)');
    gloss.addColorStop(1, 'rgba(200, 236, 255, 0)');
    ctx.fillStyle = gloss;
    ctx.fillRect(0, 0, w, h * 0.42);
  }

  private drawSpectrumBars(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const barCount = 28;
    const bins = this.getSpectrumData(barCount);
    const padX = 12;
    const padBottom = 10;
    const padTop = 14;
    const usableW = w - padX * 2;
    const usableH = h - padBottom - padTop;
    const gap = 3;
    const barW = Math.max(4, (usableW - gap * (barCount - 1)) / barCount);
    const segH = 4;
    const segGap = 2;

    for (let i = 0; i < barCount; i++) {
      const val = bins[i];
      const barH = val * usableH;
      const x = padX + i * (barW + gap);

      // Update falling peak-hold cap
      if (barH >= this.peakCaps[i]) {
        this.peakCaps[i] = barH;
        this.peakDecay[i] = 0;
      } else {
        this.peakDecay[i] += 0.22;
        this.peakCaps[i] = Math.max(0, this.peakCaps[i] - this.peakDecay[i]);
      }

      // Draw segmented Winamp-inspired aqua/emerald/gold/coral LED blocks
      const totalSegs = Math.floor(barH / (segH + segGap));
      for (let s = 0; s < totalSegs; s++) {
        const y = h - padBottom - (s + 1) * (segH + segGap);
        const ratio = ((s + 1) * (segH + segGap)) / usableH;
        let color = '#19f59d';
        if (ratio > 0.82) color = '#ff5468';
        else if (ratio > 0.62) color = '#ffd94a';
        else if (ratio > 0.36) color = '#4be3ff';

        ctx.fillStyle = color;
        ctx.fillRect(x, y, barW, segH);
      }

      // Peak hold cap
      const peakY = h - padBottom - this.peakCaps[i] - segH;
      ctx.fillStyle = '#e5f8ff';
      ctx.fillRect(x, Math.max(padTop, peakY), barW, 2.5);
    }
  }

  private drawWmpPlasma(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const bins = this.getSpectrumData(24);
    const energy = bins.reduce((a, b) => a + b, 0) / bins.length;
    const cx = w / 2;
    const cy = h / 2;

    // Glowing cerulean energy orb
    const orbRadius = Math.min(w, h) * (0.24 + energy * 0.22 + this.beatPulse * 0.06);
    const rad = ctx.createRadialGradient(cx, cy, 4, cx, cy, orbRadius * 1.9);
    rad.addColorStop(0, 'rgba(130, 240, 255, 0.72)');
    rad.addColorStop(0.45, 'rgba(30, 140, 255, 0.34)');
    rad.addColorStop(1, 'rgba(8, 35, 95, 0)');
    ctx.fillStyle = rad;
    ctx.beginPath();
    ctx.arc(cx, cy, orbRadius * 1.9, 0, Math.PI * 2);
    ctx.fill();

    // 4 Flowing translucent WMP9 silk plasma ribbons
    const colors = [
      'rgba(96, 232, 255, 0.85)',
      'rgba(46, 255, 178, 0.72)',
      'rgba(84, 152, 255, 0.78)',
      'rgba(205, 242, 255, 0.65)',
    ];
    for (let r = 0; r < colors.length; r++) {
      ctx.beginPath();
      ctx.strokeStyle = colors[r];
      ctx.lineWidth = r === 0 ? 2.5 : 1.8;
      for (let x = 0; x <= w; x += 6) {
        const norm = x / w;
        const binVal = bins[Math.min(bins.length - 1, Math.floor(norm * bins.length))];
        const y =
          cy +
          Math.sin(norm * Math.PI * (2.5 + r * 0.6) + this.animPhase * (1.8 + r * 0.45)) *
            (h * 0.22 + binVal * h * 0.28) +
          Math.cos(norm * Math.PI * 4 - this.animPhase * 1.3 + r) * (10 + binVal * 18);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }

  private drawCyberTunnel(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const bins = this.getSpectrumData(32);
    const energy = bins.reduce((a, b) => a + b, 0) / bins.length;
    const cx = w / 2;
    const cy = h / 2;
    const maxR = Math.min(w, h) * 0.48;

    // Warp starfield particles
    for (let i = 0; i < this.starAngles.length; i++) {
      this.starRadii[i] += 0.008 + energy * 0.024;
      if (this.starRadii[i] > 1.15) this.starRadii[i] = 0.06;
      const dist = this.starRadii[i] * Math.max(w, h) * 0.56;
      const angle = this.starAngles[i] + this.animPhase * 0.12;
      const sx = cx + Math.cos(angle) * dist;
      const sy = cy + Math.sin(angle) * dist;
      const size = 1 + this.starRadii[i] * 2.4;
      ctx.fillStyle = `rgba(148, 232, 255, ${Math.min(0.95, this.starRadii[i])})`;
      ctx.fillRect(sx, sy, size, size);
    }

    // Concentric pulsing rings
    for (let ring = 1; ring <= 4; ring++) {
      const r = ((ring * 0.25 + (this.animPhase * 0.22) % 0.25) * maxR * 1.15);
      ctx.strokeStyle = `rgba(48, 178, 255, ${0.42 - ring * 0.07})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Radial reactive EQ halo
    const baseR = maxR * (0.42 + this.beatPulse * 0.06);
    ctx.beginPath();
    for (let i = 0; i <= 32; i++) {
      const idx = i % 32;
      const angle = (idx / 32) * Math.PI * 2 - Math.PI / 2 + this.animPhase * 0.25;
      const r = baseR + bins[idx] * maxR * 0.55;
      const px = cx + Math.cos(angle) * r;
      const py = cy + Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.strokeStyle = '#5ef4ff';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(26, 152, 255, 0.16)';
    ctx.fill();
  }

  private drawOscilloscope(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const wave = this.getWaveformData(96);
    const cy = h / 2;

    // Horizontal center axis
    ctx.strokeStyle = 'rgba(80, 224, 255, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, cy + 0.5);
    ctx.lineTo(w, cy + 0.5);
    ctx.stroke();

    // Soft phosphor glow layer
    ctx.beginPath();
    for (let i = 0; i < wave.length; i++) {
      const x = (i / (wave.length - 1)) * w;
      const y = cy + wave[i] * (h * 0.42);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = 'rgba(42, 245, 194, 0.32)';
    ctx.lineWidth = 6;
    ctx.stroke();

    // Crisp primary trace
    ctx.strokeStyle = '#6cf8ff';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Secondary mirrored aqua harmonic trace
    ctx.beginPath();
    for (let i = 0; i < wave.length; i++) {
      const x = (i / (wave.length - 1)) * w;
      const y = cy - wave[i] * (h * 0.24);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = 'rgba(62, 168, 255, 0.65)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  private drawVuMeter(): void {
    if (!this.vuCanvas || !this.vuCtx) return;
    const ctx = this.vuCtx;
    const w = this.vuCanvas.width;
    const h = this.vuCanvas.height;
    ctx.clearRect(0, 0, w, h);

    const bins = this.getSpectrumData(8);
    const leftLevel = (bins[0] + bins[1] + bins[2] + bins[3]) / 4;
    const rightLevel = (bins[4] + bins[5] + bins[6] + bins[7]) / 4;

    const segs = 12;
    const segW = (w - (segs - 1) * 2) / segs;
    const drawRow = (y: number, level: number) => {
      const lit = Math.round(level * segs);
      for (let i = 0; i < segs; i++) {
        const x = i * (segW + 2);
        if (i < lit) {
          ctx.fillStyle = i >= 10 ? '#ff5468' : i >= 7 ? '#ffd94a' : '#26f7a5';
        } else {
          ctx.fillStyle = 'rgba(62, 134, 184, 0.22)';
        }
        ctx.fillRect(x, y, segW, 4);
      }
    };

    drawRow(1, leftLevel);
    drawRow(8, rightLevel);
  }

  public destroy(): void {
    this.clearTimers();
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.audioCtx) {
      this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
  }
}
