export interface TimerCallbacks {
  onFrame: (remainingMs: number, totalMs: number) => void;
  onSecond: (secondsLeft: number) => void;
  onComplete: () => void;
}

/**
 * นาฬิกาจับเวลาอ้างอิงจาก performance.now() เพื่อความแม่นยำและอัปเดต Progress Bar ลื่นไหล
 */
export class CountdownTimer {
  private rafId: number | null = null;
  private endTimeMs = 0;
  private totalMs = 0;
  private lastWholeSeconds = -1;
  private running = false;

  public start(durationSeconds: number, callbacks: TimerCallbacks): void {
    this.stop();

    const safeSeconds = Math.max(1, durationSeconds);
    this.totalMs = safeSeconds * 1000;
    this.endTimeMs = performance.now() + this.totalMs;
    this.lastWholeSeconds = safeSeconds;
    this.running = true;

    callbacks.onSecond(safeSeconds);
    callbacks.onFrame(this.totalMs, this.totalMs);

    const tick = (now: number) => {
      if (!this.running) return;

      const remainingMs = Math.max(0, this.endTimeMs - now);
      const secondsLeft = Math.ceil(remainingMs / 1000);

      callbacks.onFrame(remainingMs, this.totalMs);

      if (secondsLeft !== this.lastWholeSeconds) {
        this.lastWholeSeconds = secondsLeft;
        callbacks.onSecond(secondsLeft);
      }

      if (remainingMs <= 0) {
        this.running = false;
        this.rafId = null;
        callbacks.onComplete();
        return;
      }

      this.rafId = requestAnimationFrame(tick);
    };

    this.rafId = requestAnimationFrame(tick);
  }

  public stop(): void {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }
}
