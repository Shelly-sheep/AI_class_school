import type { SpeechPlayback } from "@/lib/playback/types";

export function estimateSpeechDuration(text: string): number {
  return Math.min(9_000, Math.max(1_500, 1_200 + text.length * 120));
}

class TimedPlayback implements SpeechPlayback {
  readonly done: Promise<void>;
  private resolveDone!: () => void;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private remainingMs: number;
  private startedAt = 0;
  private paused = false;
  private stopped = false;

  constructor(durationMs: number) {
    this.remainingMs = Math.max(0, durationMs);
    this.done = new Promise<void>((resolve) => {
      this.resolveDone = resolve;
    });
    this.start();
  }

  private start(): void {
    this.startedAt = Date.now();
    this.timer = setTimeout(() => this.finish(), this.remainingMs);
  }

  private finish(): void {
    if (this.stopped) return;
    this.stopped = true;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.resolveDone();
  }

  pause(): void {
    if (this.paused || this.stopped) return;
    this.paused = true;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.remainingMs = Math.max(
      0,
      this.remainingMs - (Date.now() - this.startedAt),
    );
  }

  resume(): void {
    if (!this.paused || this.stopped) return;
    this.paused = false;
    this.start();
  }

  stop(): void {
    this.finish();
  }
}

/** TTS 不可用时的字幕节奏，仍支持暂停/继续/停止 */
export function createTimedSpeech(durationMs: number): SpeechPlayback {
  return new TimedPlayback(durationMs);
}
