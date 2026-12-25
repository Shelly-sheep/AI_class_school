import { QuizScene } from "@/components/scene/quiz-scene";
import { SlideScene } from "@/components/scene/slide-scene";
import { WhiteboardCanvas } from "@/components/scene/whiteboard-canvas";
import type { WhiteboardElement } from "@/lib/playback/types";
import type { Section } from "@/lib/types/classroom";

export function SceneRenderer({
  section,
  spotlightBullet,
  whiteboardOpen,
  whiteboardElements,
  onQuizContinue,
}: {
  section: Section | null;
  spotlightBullet: number | null;
  whiteboardOpen: boolean;
  whiteboardElements: WhiteboardElement[];
  onQuizContinue?: () => void;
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

  if (section.scene.type === "whiteboard") {
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold">{section.scene.title}</h2>
          <span className="text-xs text-muted-foreground">
            1000 × 600 虚拟坐标
          </span>
        </div>
        <WhiteboardCanvas
          open={whiteboardOpen}
          elements={whiteboardElements}
          label={section.scene.title}
        />
      </div>
    );
  }

  return (
    <QuizScene
      key={section.id}
      scene={section.scene}
      onContinue={onQuizContinue}
    />
  );
}
