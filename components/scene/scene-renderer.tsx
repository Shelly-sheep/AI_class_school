import {
  ClipboardCheckIcon,
  PenToolIcon,
  PresentationIcon,
} from "lucide-react";

import { SlideScene } from "@/components/scene/slide-scene";
import { Badge } from "@/components/ui/badge";
import type { Section } from "@/lib/types/classroom";

export function SceneRenderer({
  section,
  spotlightBullet,
}: {
  section: Section | null;
  spotlightBullet: number | null;
}) {
  if (!section || section.status === "failed" || !section.scene) {
    return (
      <div className="flex min-h-[420px] flex-col items-center justify-center gap-2 rounded-xl border border-dashed bg-muted/20 p-8 text-center">
        <p className="font-medium">该章节未生成成功</p>
        <p className="text-sm text-muted-foreground">
          播放时已自动跳过，可返回生成向导重试。
        </p>
      </div>
    );
  }

  if (section.scene.type === "slide") {
    return (
      <SlideScene
        scene={section.scene}
        spotlightBullet={spotlightBullet}
      />
    );
  }

  const Icon =
    section.scene.type === "whiteboard" ? PenToolIcon : ClipboardCheckIcon;
  const label = section.scene.type === "whiteboard" ? "白板推演" : "随堂测验";

  return (
    <div className="flex min-h-[420px] flex-col items-center justify-center gap-3 rounded-xl border bg-card p-8 text-center">
      <Icon className="size-10 text-muted-foreground" />
      <Badge variant="outline">{label}</Badge>
      <h2 className="text-2xl font-semibold">{section.scene.title}</h2>
      <p className="max-w-md text-sm text-muted-foreground">
        {section.scene.type === "whiteboard"
          ? "白板场景与逐笔绘制将在 M2 接入，当前保留讲解节奏。"
          : "测验作答与评分将在 M2 接入，当前保留讲解节奏。"}
      </p>
    </div>
  );
}

export const SCENE_ICON = PresentationIcon;
