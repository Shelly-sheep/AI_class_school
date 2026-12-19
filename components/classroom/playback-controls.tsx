"use client";

import {
  PauseIcon,
  PlayIcon,
  RotateCcwIcon,
  SkipBackIcon,
  SkipForwardIcon,
  SquareIcon,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { PlaybackStatus } from "@/lib/playback/types";

const STATUS_LABEL: Record<PlaybackStatus, string> = {
  idle: "未加载",
  ready: "待播放",
  playing: "播放中",
  paused: "已暂停",
  finished: "已结束",
};

export function PlaybackControls({
  status,
  sectionIndex,
  totalSections,
  onToggle,
  onStop,
  onPrev,
  onNext,
}: {
  status: PlaybackStatus;
  sectionIndex: number;
  totalSections: number;
  onToggle: () => void;
  onStop: () => void;
  onPrev: () => void;
  onNext: () => void;
}) {
  const playing = status === "playing";
  const canStop = status === "playing" || status === "paused";

  return (
    <footer className="sticky bottom-0 z-10 border-t bg-background/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Badge variant={playing ? "default" : "secondary"}>
            {STATUS_LABEL[status]}
          </Badge>
          <span>
            第 {totalSections === 0 ? 0 : sectionIndex + 1} / {totalSections} 节
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="上一节"
            title="上一节"
            onClick={onPrev}
            disabled={totalSections === 0}
          >
            <SkipBackIcon />
          </Button>

          <Button
            type="button"
            size="icon"
            aria-label={
              playing ? "暂停" : status === "finished" ? "重新播放" : "播放"
            }
            title={
              playing ? "暂停" : status === "finished" ? "重新播放" : "播放"
            }
            onClick={onToggle}
            disabled={totalSections === 0}
          >
            {playing ? (
              <PauseIcon />
            ) : status === "finished" ? (
              <RotateCcwIcon />
            ) : (
              <PlayIcon />
            )}
          </Button>

          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="停止"
            title="停止"
            onClick={onStop}
            disabled={!canStop}
          >
            <SquareIcon />
          </Button>

          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="下一节"
            title="下一节"
            onClick={onNext}
            disabled={totalSections === 0}
          >
            <SkipForwardIcon />
          </Button>
        </div>

        <p className="hidden text-xs text-muted-foreground sm:block">
          暂停会在当前动作结束后生效
        </p>
      </div>
    </footer>
  );
}
