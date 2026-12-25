"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";

import { ClassroomSidePanel } from "@/components/classroom/classroom-side-panel";
import { PlaybackControls } from "@/components/classroom/playback-controls";
import { SceneRenderer } from "@/components/scene/scene-renderer";
import { Badge } from "@/components/ui/badge";
import { PlaybackEngine } from "@/lib/playback/engine";
import { usePlaybackStore } from "@/lib/store/playback-store";
import type { Classroom } from "@/lib/types/classroom";

const SCENE_LABEL = {
  slide: "PPT 讲解",
  whiteboard: "白板推演",
  quiz: "随堂测验",
} as const;

export function ClassroomPlayer({ classroom }: { classroom: Classroom }) {
  const engineRef = useRef<PlaybackEngine | null>(null);

  const status = usePlaybackStore((state) => state.status);
  const sectionIndex = usePlaybackStore((state) => state.sectionIndex);
  const spotlightBullet = usePlaybackStore(
    (state) => state.spotlightBullet,
  );
  const currentSpeech = usePlaybackStore((state) => state.currentSpeech);
  const whiteboardOpen = usePlaybackStore((state) => state.whiteboardOpen);
  const whiteboardElements = usePlaybackStore(
    (state) => state.whiteboardElements,
  );

  useEffect(() => {
    const engine = new PlaybackEngine({
      onUpdate: (snapshot) =>
        usePlaybackStore.getState().setSnapshot(snapshot),
    });
    engine.load(classroom);
    engineRef.current = engine;

    return () => {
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

  function togglePlayback() {
    const engine = engineRef.current;
    if (!engine) return;
    if (status === "playing") {
      engine.pause();
    } else if (status === "paused") {
      engine.resume();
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

          <SceneRenderer
            section={section}
            spotlightBullet={spotlightBullet}
            whiteboardOpen={whiteboardOpen}
            whiteboardElements={whiteboardElements}
            onQuizContinue={continueAfterQuiz}
          />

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
                  : "点击底部播放按钮开始课堂。"}
              </p>
            )}
          </div>
        </section>

        <div className="hidden h-[calc(100vh-220px)] min-h-[420px] lg:block">
          <ClassroomSidePanel
            classroom={classroom}
            section={section}
            currentSpeech={currentSpeech}
          />
        </div>
      </main>

      <PlaybackControls
        status={status}
        sectionIndex={sectionIndex}
        totalSections={totalSections}
        onToggle={togglePlayback}
        onStop={() => engineRef.current?.stop()}
        onPrev={() => void engineRef.current?.prevSection()}
        onNext={() => void engineRef.current?.nextSection()}
      />
    </div>
  );
}
