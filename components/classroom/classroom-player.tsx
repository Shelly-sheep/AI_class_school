"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeftIcon, MessageSquareIcon } from "lucide-react";
import { toast } from "sonner";

import { ClassroomSidePanel } from "@/components/classroom/classroom-side-panel";
import { PlaybackControls } from "@/components/classroom/playback-controls";
import { SceneErrorBoundary } from "@/components/classroom/scene-error-boundary";
import { SceneRenderer } from "@/components/scene/scene-renderer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { resolveProviderId } from "@/lib/ai/models";
import { askTeacher, requestDiscussion } from "@/lib/chat/client";
import { recordUsage } from "@/lib/db/usage";
import { PlaybackEngine } from "@/lib/playback/engine";
import { estimateSpeechDuration } from "@/lib/playback/speech";
import { usePlaybackStore } from "@/lib/store/playback-store";
import { useSettingsStore } from "@/lib/store/settings-store";
import { SpeechController } from "@/lib/tts/client";
import type { SpeechPlayback } from "@/lib/playback/types";
import type { ChatMessage } from "@/lib/types/chat";
import type { Classroom, Section } from "@/lib/types/classroom";

const SCENE_LABEL = {
  slide: "PPT 讲解",
  whiteboard: "白板推演",
  quiz: "随堂测验",
} as const;

function discussionNotice(
  stopReason: "max_rounds" | "provider_error" | "empty_reply",
): string | null {
  if (stopReason === "provider_error") {
    return "讨论因模型额度或频率限制提前结束，已继续播放。";
  }
  if (stopReason === "empty_reply") {
    return "讨论没有产生有效内容，已继续播放。";
  }
  return null;
}

export function ClassroomPlayer({ classroom }: { classroom: Classroom }) {
  const engineRef = useRef<PlaybackEngine | null>(null);
  const speechControllerRef = useRef<SpeechController | null>(null);
  const chatSpeechRef = useRef<SpeechPlayback | null>(null);
  const discussionAbortRef = useRef<AbortController | null>(null);
  const discussionStartedRef = useRef<string | null>(null);
  const discussionActiveRef = useRef(false);
  const chatAbortRef = useRef<AbortController | null>(null);

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatPending, setChatPending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [chatNotice, setChatNotice] = useState<string | null>(null);
  const [discussionActive, setDiscussionActive] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);

  const trackUsage = useCallback(
    (
      task: "chat" | "discussion",
      usage: Parameters<typeof recordUsage>[0]["usage"] | undefined,
      label?: string,
      sectionId?: string,
    ) => {
      if (!usage) return;
      void recordUsage({
        task,
        modelId: classroom.modelId,
        usage,
        classroomId: classroom.id,
        ...(label ? { label } : {}),
        ...(sectionId ? { sectionId } : {}),
      }).catch(() => undefined);
    },
    [classroom.id, classroom.modelId],
  );

  const status = usePlaybackStore((state) => state.status);
  const sectionIndex = usePlaybackStore((state) => state.sectionIndex);
  const actionIndex = usePlaybackStore((state) => state.actionIndex);
  const spotlightBullet = usePlaybackStore(
    (state) => state.spotlightBullet,
  );
  const currentSpeech = usePlaybackStore((state) => state.currentSpeech);
  const whiteboardOpen = usePlaybackStore((state) => state.whiteboardOpen);
  const whiteboardElements = usePlaybackStore(
    (state) => state.whiteboardElements,
  );

  const speakChat = useCallback(async (message: ChatMessage) => {
    if (usePlaybackStore.getState().status === "playing") return;
    const controller = speechControllerRef.current;
    if (!controller) return;

    chatSpeechRef.current?.stop();
    const playback = controller.speak(
      message.content,
      estimateSpeechDuration(message.content),
    );
    chatSpeechRef.current = playback;
    await playback.done;
    if (chatSpeechRef.current === playback) chatSpeechRef.current = null;
  }, []);

  const cancelDiscussion = useCallback(() => {
    discussionAbortRef.current?.abort();
    discussionAbortRef.current = null;
    chatSpeechRef.current?.stop();
    chatSpeechRef.current = null;
    discussionActiveRef.current = false;
    setDiscussionActive(false);
  }, []);

  useEffect(() => {
    const speechController = new SpeechController(
      () => {
        const settings = useSettingsStore.getState();
        return {
          enabled: settings.ttsEnabled,
          provider: settings.ttsProvider,
          voice: settings.ttsVoice,
          apiKey:
            settings.ttsProvider === "openai"
              ? settings.apiKeys.openai
              : undefined,
        };
      },
      () => toast.warning("语音暂不可用，已切换为字幕节奏。"),
    );
    speechControllerRef.current = speechController;

    const engine = new PlaybackEngine({
      onUpdate: (snapshot) =>
        usePlaybackStore.getState().setSnapshot(snapshot),
      speak: (text, fallbackMs) => speechController.speak(text, fallbackMs),
      prefetch: (text) => speechController.prefetch(text),
    });
    engine.load(classroom);
    engineRef.current = engine;

    return () => {
      discussionAbortRef.current?.abort();
      chatAbortRef.current?.abort();
      chatSpeechRef.current?.stop();
      chatSpeechRef.current = null;
      speechControllerRef.current = null;
      engine.destroy();
      engineRef.current = null;
      usePlaybackStore.getState().reset();
    };
  }, [classroom]);

  const totalSections = classroom.sections.length;
  const section =
    classroom.sections[Math.min(sectionIndex, totalSections - 1)] ?? null;
  const roleMap = new Map(classroom.roles.map((role) => [role.id, role]));
  const speaker = currentSpeech
    ? roleMap.get(currentSpeech.roleId)
    : undefined;

  const startDiscussion = useCallback(
    async (target: Section) => {
      const engine = engineRef.current;
      if (!engine || discussionActiveRef.current) return;

      discussionActiveRef.current = true;
      setDiscussionActive(true);
      setChatError(null);
      setChatNotice(null);
      chatAbortRef.current?.abort();
      chatAbortRef.current = null;
      setChatPending(false);
      chatSpeechRef.current?.stop();
      chatSpeechRef.current = null;

      const controller = new AbortController();
      discussionAbortRef.current = controller;
      const settings = useSettingsStore.getState();
      const provider = resolveProviderId(classroom.modelId);

      try {
        const data = await requestDiscussion(
          {
            topic: classroom.topic,
            modelId: classroom.modelId,
            apiKey: provider ? settings.apiKeys[provider] : undefined,
            roles: classroom.roles,
            sectionId: target.id,
            sectionTitle: target.title,
            sectionSummary: target.summary,
            maxRounds: 5,
          },
          controller.signal,
        );

        if (controller.signal.aborted) return;

        if (data.messages.length > 0) {
          setChatMessages((current) => [...current, ...data.messages]);
        }
        setChatNotice(discussionNotice(data.stopReason));
        trackUsage("discussion", data.usage, `讨论 · ${target.title}`, target.id);

        for (const message of data.messages) {
          if (controller.signal.aborted) return;
          const speech = speechControllerRef.current?.speak(
            message.content,
            estimateSpeechDuration(message.content),
          );
          if (!speech) break;
          chatSpeechRef.current = speech;
          await speech.done;
        }
      } catch {
        if (!controller.signal.aborted) {
          setChatNotice("讨论暂时不可用，已继续播放。");
        }
      } finally {
        if (discussionAbortRef.current === controller) {
          discussionAbortRef.current = null;
        }
        discussionActiveRef.current = false;
        setDiscussionActive(false);

        if (!controller.signal.aborted) {
          const isLast =
            engine.getSectionIndex() >= classroom.sections.length - 1;
          await engine.nextSection();
          if (!isLast) void engine.play();
        }
      }
    },
    [classroom, trackUsage],
  );

  useEffect(() => {
    discussionStartedRef.current = null;
  }, [section?.id]);

  useEffect(() => {
    if (status !== "paused" || !section || section.scene?.type !== "whiteboard") {
      return;
    }
    if (actionIndex < section.scene.actions.length) return;
    if (discussionStartedRef.current === section.id) return;

    discussionStartedRef.current = section.id;
    void startDiscussion(section);
  }, [actionIndex, section, startDiscussion, status]);

  async function handleAsk(question: string) {
    const engine = engineRef.current;
    if (!engine || chatPending || discussionActiveRef.current) return;

    engine.pause();
    chatSpeechRef.current?.stop();
    chatSpeechRef.current = null;
    setChatPending(true);
    setChatError(null);

    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      roleId: "user",
      content: question,
    };
    const history = [...chatMessages, userMessage].slice(-20);
    setChatMessages((current) => [...current, userMessage]);

    const controller = new AbortController();
    chatAbortRef.current = controller;
    const settings = useSettingsStore.getState();
    const provider = resolveProviderId(classroom.modelId);

    try {
      const data = await askTeacher(
        {
          topic: classroom.topic,
          modelId: classroom.modelId,
          apiKey: provider ? settings.apiKeys[provider] : undefined,
          roles: classroom.roles,
          sectionTitle: section?.title,
          sectionSummary: section?.summary,
          history: history.slice(0, -1),
          question,
        },
        controller.signal,
      );

      if (controller.signal.aborted) return;
      setChatMessages((current) => [...current, data.message]);
      trackUsage("chat", data.usage, `问答 · ${section?.title ?? classroom.topic}`);
      void speakChat(data.message);
    } catch (error) {
      if (!controller.signal.aborted) {
        setChatError(
          error instanceof Error ? error.message : "提问失败，请稍后重试",
        );
      }
    } finally {
      if (chatAbortRef.current === controller) chatAbortRef.current = null;
      if (!controller.signal.aborted) setChatPending(false);
    }
  }

  function togglePlayback() {
    const engine = engineRef.current;
    if (!engine) return;

    if (discussionActiveRef.current) {
      cancelDiscussion();
      void engine.play();
      return;
    }

    if (status === "playing") {
      engine.pause();
    } else if (status === "paused") {
      chatSpeechRef.current?.stop();
      chatSpeechRef.current = null;
      void engine.play();
    } else {
      void engine.play();
    }
  }

  async function continueAfterQuiz() {
    const engine = engineRef.current;
    if (!engine) return;
    const isLast = sectionIndex >= totalSections - 1;
    await engine.nextSection();
    if (!isLast) void engine.play();
  }

  function handleStop() {
    cancelDiscussion();
    chatAbortRef.current?.abort();
    chatSpeechRef.current?.stop();
    chatSpeechRef.current = null;
    engineRef.current?.stop();
  }

  function handlePrev() {
    cancelDiscussion();
    chatSpeechRef.current?.stop();
    chatSpeechRef.current = null;
    void engineRef.current?.prevSection();
  }

  function handleNext() {
    cancelDiscussion();
    chatSpeechRef.current?.stop();
    chatSpeechRef.current = null;
    void engineRef.current?.nextSection();
  }

  const sidePanel = (
    <ClassroomSidePanel
      classroom={classroom}
      section={section}
      currentSpeech={currentSpeech}
      chatMessages={chatMessages}
      chatPending={chatPending}
      chatDisabled={discussionActive}
      chatError={chatError}
      chatNotice={chatNotice}
      onAsk={handleAsk}
    />
  );

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/"
              aria-label="返回首页"
              className="text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeftIcon className="size-4" />
            </Link>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-semibold">
                {classroom.title}
              </h1>
              <p className="truncate text-xs text-muted-foreground">
                {classroom.topic}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="lg:hidden"
              aria-label="打开对话面板"
              title="对话"
              onClick={() => setPanelOpen(true)}
            >
              <MessageSquareIcon />
            </Button>
            <div className="flex items-center -space-x-2">
              {classroom.roles.map((role) => (
                <span
                  key={role.id}
                  title={`${role.name}（${role.kind === "teacher" ? "老师" : "学生"}）`}
                  className="flex size-8 items-center justify-center rounded-full border bg-card text-base"
                >
                  {role.avatarEmoji}
                </span>
              ))}
            </div>
            <Badge variant="outline">
              {totalSections} 章 · 已从 IndexedDB 恢复
            </Badge>
          </div>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 gap-4 px-4 py-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="flex min-h-0 flex-col gap-3">
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <span>
              第 {totalSections === 0 ? 0 : sectionIndex + 1} /{" "}
              {totalSections} 节
              {section ? ` · ${SCENE_LABEL[section.sceneType]}` : ""}
            </span>
            <span>{section?.title ?? "暂无章节"}</span>
          </div>

          <SceneErrorBoundary resetKey={section?.id ?? "empty"}>
            <SceneRenderer
              section={section}
              spotlightBullet={spotlightBullet}
              whiteboardOpen={whiteboardOpen}
              whiteboardElements={whiteboardElements}
              onQuizContinue={continueAfterQuiz}
            />
          </SceneErrorBoundary>

          <div className="flex min-h-[68px] items-center rounded-lg border bg-muted/30 p-3">
            {currentSpeech ? (
              <div className="flex items-start gap-2">
                <span className="text-xl leading-none">
                  {speaker?.avatarEmoji ?? "💬"}
                </span>
                <p className="text-sm leading-relaxed">
                  <span
                    className="font-medium"
                    style={{ color: speaker?.color }}
                  >
                    {speaker?.name ?? "角色"}：
                  </span>
                  {currentSpeech.text}
                </p>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                {status === "finished"
                  ? "课堂已结束，点击底部按钮重新播放。"
                  : discussionActive
                    ? "多角色讨论进行中，播放已暂停。"
                    : "点击底部播放按钮开始课堂。"}
              </p>
            )}
          </div>
        </section>

        <div className="hidden h-[calc(100vh-220px)] min-h-[420px] lg:block">
          {sidePanel}
        </div>
      </main>

      <Sheet open={panelOpen} onOpenChange={setPanelOpen}>
        <SheetContent side="right" className="w-full p-0 sm:max-w-md">
          <SheetHeader className="sr-only">
            <SheetTitle>课堂对话</SheetTitle>
            <SheetDescription>查看台词、向老师提问与讨论记录。</SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1">{sidePanel}</div>
        </SheetContent>
      </Sheet>

      <PlaybackControls
        status={status}
        sectionIndex={sectionIndex}
        totalSections={totalSections}
        onToggle={togglePlayback}
        onStop={handleStop}
        onPrev={handlePrev}
        onNext={handleNext}
      />
    </div>
  );
}
