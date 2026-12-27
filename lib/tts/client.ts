import { createTimedSpeech } from "@/lib/playback/speech";
import type { SpeechPlayback } from "@/lib/playback/types";
import type { TtsProvider } from "@/lib/types/tts";

export interface TtsConfig {
  enabled: boolean;
  provider: TtsProvider;
  voice: string;
  apiKey?: string;
}

const MAX_CACHE_ENTRIES = 24;
const CACHE_TTL_MS = 10 * 60 * 1000;
const TTS_FETCH_TIMEOUT_MS = 3_000;
const cache = new Map<string, { blob: Blob; createdAt: number }>();

function cacheKey(text: string, config: TtsConfig): string {
  return `${config.provider}:${config.voice}:${text}`;
}

function readCache(key: string): Blob | undefined {
  const entry = cache.get(key);
  if (!entry) return undefined;
  if (Date.now() - entry.createdAt > CACHE_TTL_MS) {
    cache.delete(key);
    return undefined;
  }
  return entry.blob;
}

function writeCache(key: string, blob: Blob): void {
  if (cache.size >= MAX_CACHE_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }
  cache.set(key, { blob, createdAt: Date.now() });
}

async function fetchSpeech(
  text: string,
  config: TtsConfig,
  signal: AbortSignal,
): Promise<Blob> {
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    TTS_FETCH_TIMEOUT_MS,
  );
  const abort = () => controller.abort();
  signal.addEventListener("abort", abort, { once: true });

  try {
    const response = await fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text,
        provider: config.provider,
        voice: config.voice,
        ...(config.apiKey ? { apiKey: config.apiKey } : {}),
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`TTS request failed (${response.status})`);
    }
    return await response.blob();
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener("abort", abort);
  }
}

class AudioPlayback implements SpeechPlayback {
  readonly done: Promise<void>;
  private resolveDone!: () => void;
  private finished = false;
  private paused = false;
  private stopped = false;
  private audio: HTMLAudioElement | null = null;
  private objectUrl: string | null = null;
  private fallback: SpeechPlayback | null = null;
  private readonly controller = new AbortController();

  constructor(
    private readonly loadBlob: (signal: AbortSignal) => Promise<Blob>,
    private readonly fallbackMs: number,
    private readonly onFallback: () => void,
  ) {
    this.done = new Promise<void>((resolve) => {
      this.resolveDone = resolve;
    });
    void this.load();
  }

  private finish(): void {
    if (this.finished) return;
    this.finished = true;
    this.cleanupAudio();
    this.fallback?.stop();
    this.fallback = null;
    this.resolveDone();
  }

  private cleanupAudio(): void {
    if (this.audio) {
      this.audio.onended = null;
      this.audio.onerror = null;
      this.audio.pause();
      this.audio.src = "";
      this.audio.remove();
      this.audio = null;
    }
    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = null;
    }
  }

  private useFallback(): void {
    if (this.stopped || this.finished || this.fallback) return;
    this.cleanupAudio();
    this.onFallback();
    this.fallback = createTimedSpeech(this.fallbackMs);
    if (this.paused) this.fallback.pause();
    void this.fallback.done.then(() => this.finish());
  }

  private async load(): Promise<void> {
    try {
      const blob = await this.loadBlob(this.controller.signal);
      if (this.stopped || this.finished) return;

      this.objectUrl = URL.createObjectURL(blob);
      const audio = new Audio(this.objectUrl);
      audio.hidden = true;
      audio.dataset.ttsPlayback = "true";
      document.body.appendChild(audio);
      this.audio = audio;
      audio.onended = () => this.finish();
      audio.onerror = () => this.useFallback();

      if (this.paused) return;
      await audio.play();
    } catch {
      this.useFallback();
    }
  }

  pause(): void {
    if (this.finished || this.stopped) return;
    this.paused = true;
    this.audio?.pause();
    this.fallback?.pause();
  }

  resume(): void {
    if (this.finished || this.stopped) return;
    this.paused = false;
    if (this.audio) {
      void this.audio.play().catch(() => this.useFallback());
    }
    this.fallback?.resume();
  }

  stop(): void {
    if (this.finished) return;
    this.stopped = true;
    this.controller.abort();
    this.finish();
  }
}

/** 单句 TTS 播放器：失败时静默降级为字幕节奏 */
export class SpeechController {
  private degraded = false;

  constructor(
    private readonly getConfig: () => TtsConfig,
    private readonly onDegrade?: () => void,
  ) {}

  private notifyDegrade(): void {
    if (this.degraded) return;
    this.degraded = true;
    this.onDegrade?.();
  }

  speak(text: string, fallbackMs: number): SpeechPlayback {
    const config = this.getConfig();
    if (!config.enabled || !text.trim()) {
      return createTimedSpeech(fallbackMs);
    }

    const key = cacheKey(text, config);
    const cached = readCache(key);
    if (cached) {
      return new AudioPlayback(
        async () => cached,
        fallbackMs,
        () => this.notifyDegrade(),
      );
    }

    return new AudioPlayback(
      async (signal) => {
        const blob = await fetchSpeech(text, config, signal);
        writeCache(key, blob);
        return blob;
      },
      fallbackMs,
      () => this.notifyDegrade(),
    );
  }

  prefetch(text: string): void {
    const config = this.getConfig();
    if (!config.enabled || !text.trim()) return;
    const key = cacheKey(text, config);
    if (readCache(key)) return;

    const controller = new AbortController();
    void fetchSpeech(text, config, controller.signal)
      .then((blob) => writeCache(key, blob))
      .catch(() => undefined);
  }
}
