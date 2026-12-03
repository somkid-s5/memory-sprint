export class SoundFX {
  private audioCtx: AudioContext | null = null;
  private _enabled = true;

  constructor(initialEnabled = true) {
    this._enabled = initialEnabled;
  }

  public get enabled(): boolean {
    return this._enabled;
  }

  public set enabled(value: boolean) {
    this._enabled = value;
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
