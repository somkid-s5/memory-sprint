import { getBrushAudioProfile, type DrawTool } from './strokeMath';

export class SoundFX {
  private audioCtx: AudioContext | null = null;
  private _enabled = true;

  // Procedural drawing sound synth nodes
  private noiseBuffer: AudioBuffer | null = null;
  private drawSource: AudioBufferSourceNode | null = null;
  private drawFilter: BiquadFilterNode | null = null;
  private drawGain: GainNode | null = null;
  private drawIdleTimer: number | null = null;

  constructor(initialEnabled = true) {
    this._enabled = initialEnabled;
  }

  public get enabled(): boolean {
    return this._enabled;
  }

  public set enabled(value: boolean) {
    this._enabled = value;
    if (!value) {
      this.stopDrawSound();
    }
  }

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.audioCtx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctx) {
        this.audioCtx = new Ctx();
      }
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume();
    }
    return this.audioCtx;
  }

  private ensurePinkNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }

    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    // Paul Kellet's warm pink-noise filter — sounds organic like paper texture
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.1848) * 0.16));
    }

    this.noiseBuffer = buffer;
    return buffer;
  }

  private ensureDrawSynth(ctx: AudioContext): boolean {
    if (this.drawSource && this.drawFilter && this.drawGain) {
      return true;
    }

    try {
      const buffer = this.ensurePinkNoiseBuffer(ctx);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1200;
      filter.Q.value = 1.4;

      const gain = ctx.createGain();
      gain.gain.value = 0;

      source.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      source.start();

      this.drawSource = source;
      this.drawFilter = filter;
      this.drawGain = gain;
      return true;
    } catch {
      return false;
    }
  }

  private playTone(
    freq: number,
    duration = 0.12,
    type: OscillatorType = 'sine',
    volume = 0.12,
    delay = 0
  ): void {
    if (!this._enabled) return;
    try {
      const ctx = this.getContext();
      if (!ctx) return;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const startTime = ctx.currentTime + delay;

      osc.type = type;
      osc.frequency.setValueAtTime(freq, startTime);
      gain.gain.setValueAtTime(volume, startTime);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + duration);
    } catch {
      // ข้ามหากเบราว์เซอร์จำกัดเสียง
    }
  }

  public startDrawSound(tool: DrawTool): void {
    if (!this._enabled) return;
    try {
      const ctx = this.getContext();
      if (!ctx || !this.ensureDrawSynth(ctx) || !this.drawFilter || !this.drawGain) return;

      const profile = getBrushAudioProfile(tool);
      const now = ctx.currentTime;
      this.drawFilter.Q.setTargetAtTime(profile.q, now, 0.015);
      this.drawFilter.frequency.setTargetAtTime(profile.baseFreq, now, 0.015);
      // สัมผัสเบาๆ ตอนวางหัวปากกาลงกระดาษ
      this.drawGain.gain.setTargetAtTime(profile.maxGain * 0.22, now, 0.008);

      if (this.drawIdleTimer !== null) {
        window.clearTimeout(this.drawIdleTimer);
      }
      this.drawIdleTimer = window.setTimeout(() => {
        this.silenceDrawGain();
      }, 65);
    } catch {
      // ข้ามหากเบราว์เซอร์จำกัดเสียง
    }
  }

  public updateDrawSound(speedPxPerMs: number, tool: DrawTool): void {
    if (!this._enabled) {
      this.stopDrawSound();
      return;
    }
    try {
      const ctx = this.getContext();
      if (!ctx || !this.ensureDrawSynth(ctx) || !this.drawFilter || !this.drawGain) return;

      const profile = getBrushAudioProfile(tool);
      const s = Math.max(0, Math.min(1, speedPxPerMs / 1.4));
      const now = ctx.currentTime;

      const targetFreq = profile.baseFreq + (profile.maxFreq - profile.baseFreq) * s;
      const targetGain = s < 0.03 ? 0 : profile.maxGain * (0.25 + 0.75 * Math.pow(s, 0.7));

      this.drawFilter.Q.setTargetAtTime(profile.q, now, 0.025);
      this.drawFilter.frequency.setTargetAtTime(targetFreq, now, 0.025);
      this.drawGain.gain.setTargetAtTime(targetGain, now, 0.02);

      if (this.drawIdleTimer !== null) {
        window.clearTimeout(this.drawIdleTimer);
      }
      this.drawIdleTimer = window.setTimeout(() => {
        this.silenceDrawGain();
      }, 70);
    } catch {
      // ignore
    }
  }

  private silenceDrawGain(): void {
    if (!this.drawGain || !this.audioCtx) return;
    try {
      this.drawGain.gain.setTargetAtTime(0, this.audioCtx.currentTime, 0.025);
    } catch {
      // ignore
    }
  }

  public stopDrawSound(): void {
    if (this.drawIdleTimer !== null) {
      window.clearTimeout(this.drawIdleTimer);
      this.drawIdleTimer = null;
    }
    this.silenceDrawGain();
  }

  public click(): void {
    this.playTone(580, 0.07, 'sine', 0.08);
  }

  public tick(): void {
    this.playTone(880, 0.06, 'triangle', 0.09);
  }

  public start(): void {
    this.playTone(523.25, 0.1, 'sine', 0.1, 0);
    this.playTone(659.25, 0.1, 'sine', 0.1, 0.09);
    this.playTone(783.99, 0.18, 'sine', 0.12, 0.18);
  }

  public timeUp(): void {
    this.playTone(660, 0.16, 'triangle', 0.14, 0);
    this.playTone(520, 0.28, 'triangle', 0.14, 0.16);
  }

  public success(): void {
    this.playTone(523.25, 0.1, 'sine', 0.1, 0);
    this.playTone(659.25, 0.1, 'sine', 0.1, 0.08);
    this.playTone(783.99, 0.1, 'sine', 0.1, 0.16);
    this.playTone(1046.5, 0.25, 'sine', 0.12, 0.24);
  }
}
