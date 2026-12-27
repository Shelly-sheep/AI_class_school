import { defaultPlaybackHandlers } from "@/lib/playback/handlers";
import { createTimedSpeech } from "@/lib/playback/speech";
import type {
  Action,
  Classroom,
  Section,
} from "@/lib/types/classroom";
import type {
  PlaybackContext,
  PlaybackHandlers,
  PlaybackSnapshot,
  PlaybackStatus,
  SpeechPlayback,
  SpeechState,
  SpeechSynthesizer,
  WhiteboardElement,
} from "@/lib/playback/types";

/**
 * 状态转换表（实现以此为准）
 *
 * | 当前状态 | 事件 | 下一状态 | 说明 |
 * |---|---|---|---|
 * | idle | load() | ready | 加载课堂，游标归零 |
 * | ready | play() | playing | 启动唯一播放循环 |
 * | playing | pause() | paused | 当前 action 完成后停止推进 |
 * | paused | resume() | playing | 从下一个未执行 action 继续 |
 * | playing/paused | stop() | ready | 中断等待，当前章游标归零 |
 * | playing | 动作耗尽且无后续章节 | finished | 全部章节结束 |
 * | finished | play() | playing | 从第 0 章重新播放 |
 * | playing/paused/ready | nextSection()/prevSection() | 保持原意图 | 中断等待，切换章节并重置游标 |
 * | 任意 | destroy() | idle | 清理定时器与循环 |
 */
export interface PlaybackEngineOptions {
  onUpdate: (snapshot: PlaybackSnapshot) => void;
  handlers?: PlaybackHandlers;
  /** 测验章节动作播完后停留，等待用户作答 */
  holdOnQuiz?: boolean;
  /** 白板章节动作播完后停留，触发多角色讨论 */
  holdOnWhiteboard?: boolean;
  /** TTS 播放器；缺省时按字幕节奏播放 */
  speak?: SpeechSynthesizer;
  /** 预取后续台词的语音，降低句间等待 */
  prefetch?: (text: string) => void;
}

export class PlaybackEngine {
  private readonly onUpdate: (snapshot: PlaybackSnapshot) => void;
  private readonly handlers: PlaybackHandlers;
  private readonly holdOnQuiz: boolean;
  private readonly holdOnWhiteboard: boolean;
  private readonly speak: SpeechSynthesizer;
  private readonly prefetch: ((text: string) => void) | null;

  private classroom: Classroom | null = null;
  private status: PlaybackStatus = "idle";
  private sectionIndex = 0;
  private actionIndex = 0;
  private spotlightBullet: number | null = null;
  private currentSpeech: SpeechState | null = null;
  private whiteboardOpen = false;
  private whiteboardElements: WhiteboardElement[] = [];
  private activeSpeech: SpeechPlayback | null = null;

  private runToken = 0;
  private loopPromise: Promise<void> | null = null;
  private readonly cancelers = new Set<() => void>();
  private readonly pauseResolvers = new Set<() => void>();

  constructor(options: PlaybackEngineOptions) {
    this.onUpdate = options.onUpdate;
    this.handlers = options.handlers ?? defaultPlaybackHandlers;
    this.holdOnQuiz = options.holdOnQuiz ?? true;
    this.holdOnWhiteboard = options.holdOnWhiteboard ?? true;
    this.speak =
      options.speak ??
      ((_text, fallbackMs) => createTimedSpeech(fallbackMs));
    this.prefetch = options.prefetch ?? null;
  }

  getSnapshot(): PlaybackSnapshot {
    return {
      status: this.status,
      sectionIndex: this.sectionIndex,
      actionIndex: this.actionIndex,
      spotlightBullet: this.spotlightBullet,
      currentSpeech: this.currentSpeech,
      whiteboardOpen: this.whiteboardOpen,
      whiteboardElements: this.whiteboardElements,
    };
  }

  getStatus(): PlaybackStatus {
    return this.status;
  }

  getSectionIndex(): number {
    return this.sectionIndex;
  }

  load(classroom: Classroom): void {
    this.runToken += 1;
    this.interruptWaits();
    this.loopPromise = null;

    this.classroom = classroom;
    this.status = "ready";
    this.sectionIndex = 0;
    this.actionIndex = 0;
    this.clearCues();
    this.emit();
  }

  async play(): Promise<void> {
    if (!this.classroom) return;
    if (this.status === "playing") return;
    if (this.status === "paused") {
      this.resume();
      if (!this.loopPromise) this.startLoop();
      return;
    }

    if (this.loopPromise) {
      await this.loopPromise.catch(() => undefined);
    }
    if (!this.classroom) return;

    if (this.status === "finished") {
      this.sectionIndex = 0;
      this.actionIndex = 0;
      this.clearCues();
    }

    this.status = "playing";
    this.emit();
    this.prefetchUpcoming();
    this.startLoop();
  }

  pause(): void {
    if (this.status !== "playing") return;
    this.status = "paused";
    this.activeSpeech?.pause();
    this.emit();
  }

  resume(): void {
    if (this.status !== "paused") return;
    this.status = "playing";
    this.activeSpeech?.resume();
    this.emit();

    const resolvers = [...this.pauseResolvers];
    this.pauseResolvers.clear();
    resolvers.forEach((resolve) => resolve());
  }

  stop(): void {
    this.activeSpeech?.stop();
    this.activeSpeech = null;
    this.runToken += 1;
    this.interruptWaits();
    this.status = "ready";
    this.actionIndex = 0;
    this.clearCues();
    this.emit();
  }

  async nextSection(): Promise<void> {
    const wasPlaying = this.status === "playing";
    await this.interruptAndSettle();
    if (!this.classroom) return;

    if (this.sectionIndex >= this.classroom.sections.length - 1) {
      this.finish();
      return;
    }

    this.sectionIndex += 1;
    this.actionIndex = 0;
    this.clearCues();
    this.status = wasPlaying
      ? "playing"
      : this.status === "paused"
        ? "paused"
        : "ready";
    this.emit();

    if (wasPlaying) {
      this.prefetchUpcoming();
      this.startLoop();
    }
  }

  async prevSection(): Promise<void> {
    const wasPlaying = this.status === "playing";
    await this.interruptAndSettle();
    if (!this.classroom) return;

    if (this.sectionIndex > 0) {
      this.sectionIndex -= 1;
    }
    this.actionIndex = 0;
    this.clearCues();
    this.status = wasPlaying
      ? "playing"
      : this.status === "paused"
        ? "paused"
        : "ready";
    this.emit();

    if (wasPlaying) {
      this.prefetchUpcoming();
      this.startLoop();
    }
  }

  destroy(): void {
    this.activeSpeech?.stop();
    this.activeSpeech = null;
    this.runToken += 1;
    this.interruptWaits();
    this.loopPromise = null;
    this.status = "idle";
    this.classroom = null;
    this.clearCues();
  }

  private startLoop(): void {
    const token = this.runToken + 1;
    this.runToken = token;

    const promise = this.runLoop(token);
    this.loopPromise = promise;
    void promise.finally(() => {
      if (this.loopPromise === promise) this.loopPromise = null;
    });
  }

  private async runLoop(token: number): Promise<void> {
    try {
      while (this.runToken === token && this.classroom) {
        if (this.status === "paused") {
          await this.waitForResume(token);
          continue;
        }
        if (this.status !== "playing") return;

        const section = this.currentSection();
        if (!section || section.status !== "ready" || !section.scene) {
          if (!this.advanceSection()) {
            this.finish(token);
            return;
          }
          continue;
        }

        const actions = section.scene.actions;
        if (this.actionIndex >= actions.length) {
          if (section.scene.type === "quiz" && this.holdOnQuiz) {
            this.status = "paused";
            this.emit();
            return;
          }
          if (
            section.scene.type === "whiteboard" &&
            this.holdOnWhiteboard
          ) {
            this.status = "paused";
            this.emit();
            return;
          }
          if (!this.advanceSection()) {
            this.finish(token);
            return;
          }
          continue;
        }

        const action = actions[this.actionIndex];
        this.actionIndex += 1;
        this.prefetchUpcoming();

        if (action.timeDelay > 0) {
          await this.wait(action.timeDelay);
          if (this.runToken !== token) return;
        }

        if (this.isPaused()) {
          await this.waitForResume(token);
          if (this.runToken !== token) return;
        }

        const activeSection = this.currentSection();
        if (!activeSection || this.runToken !== token) return;

        await this.dispatch(action, activeSection, token);
        if (this.runToken !== token) return;
      }
    } catch {
      if (this.runToken === token) {
        this.finish(token);
      }
    }
  }

  private async dispatch(
    action: Action,
    section: Section,
    token: number,
  ): Promise<void> {
    if (!this.classroom) return;

    const context: PlaybackContext = {
      classroom: this.classroom,
      section,
      wait: (ms) => this.wait(ms),
      speak: (text, fallbackMs) => {
        const playback = this.speak(text, fallbackMs);
        this.activeSpeech = playback;
        void playback.done.finally(() => {
          if (this.activeSpeech === playback) this.activeSpeech = null;
        });
        return playback;
      },
      setSpotlight: (bulletIndex) => {
        this.spotlightBullet = bulletIndex;
        this.emit();
      },
      setSpeech: (speech) => {
        this.currentSpeech = speech;
        this.emit();
      },
      setWhiteboardOpen: (open) => {
        this.whiteboardOpen = open;
        this.emit();
      },
      addWhiteboardElement: (element) => {
        this.whiteboardElements = [...this.whiteboardElements, element];
        this.emit();
      },
      clearWhiteboardElements: () => {
        this.whiteboardElements = [];
        this.emit();
      },
      isInterrupted: () => this.runToken !== token,
    };

    await this.handlers[action.type](action, context);
  }

  private advanceSection(): boolean {
    if (!this.classroom) return false;

    while (this.sectionIndex + 1 < this.classroom.sections.length) {
      this.sectionIndex += 1;
      this.actionIndex = 0;
      this.clearCues();

      const section = this.currentSection();
      if (section && section.status === "ready" && section.scene) {
        this.emit();
        this.prefetchUpcoming();
        return true;
      }
    }

    return false;
  }

  private finish(token?: number): void {
    if (token !== undefined && token !== this.runToken) return;
    this.status = "finished";
    this.clearCues();
    this.emit();
  }

  private async interruptAndSettle(): Promise<void> {
    this.activeSpeech?.stop();
    this.activeSpeech = null;
    this.runToken += 1;
    this.interruptWaits();

    const loop = this.loopPromise;
    if (loop) {
      await loop.catch(() => undefined);
    }
  }

  private wait(ms: number): Promise<void> {
    return new Promise((resolve) => {
      const finishWait = () => {
        clearTimeout(timer);
        this.cancelers.delete(finishWait);
        resolve();
      };
      const timer = setTimeout(finishWait, Math.max(0, ms));
      this.cancelers.add(finishWait);
    });
  }

  private waitForResume(token: number): Promise<void> {
    if (this.runToken !== token || this.status !== "paused") {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      this.pauseResolvers.add(resolve);
    });
  }

  private interruptWaits(): void {
    for (const cancel of [...this.cancelers]) cancel();
    this.cancelers.clear();

    const resolvers = [...this.pauseResolvers];
    this.pauseResolvers.clear();
    resolvers.forEach((resolve) => resolve());
  }

  private currentSection(): Section | null {
    return this.classroom?.sections[this.sectionIndex] ?? null;
  }

  private prefetchUpcoming(): void {
    if (!this.prefetch) return;
    const actions = this.currentSection()?.scene?.actions;
    if (!actions) return;

    for (let index = this.actionIndex; index < actions.length; index += 1) {
      const action = actions[index];
      if (action.type === "speech") {
        this.prefetch(action.text);
        return;
      }
    }
  }

  private isPaused(): boolean {
    return this.status === "paused";
  }

  private clearCues(): void {
    this.spotlightBullet = null;
    this.currentSpeech = null;
    this.whiteboardOpen = false;
    this.whiteboardElements = [];
  }

  private emit(): void {
    this.onUpdate(this.getSnapshot());
  }
}
