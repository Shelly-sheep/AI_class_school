import {
  ClipboardCheckIcon,
  PenToolIcon,
  PresentationIcon,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import type { Section } from "@/lib/types/classroom";

const SCENE_META = {
  slide: { label: "PPT 讲解", icon: PresentationIcon },
  whiteboard: { label: "白板推演", icon: PenToolIcon },
  quiz: { label: "随堂测验", icon: ClipboardCheckIcon },
} as const;

export function OutlineList({
  title,
  summary,
  sections,
}: {
  title: string;
  summary: string;
  sections: Section[];
}) {
  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold">{title}</h2>
        <p className="text-sm text-muted-foreground">{summary}</p>
      </div>

      <ol className="space-y-2">
        {sections.map((section) => {
          const meta = SCENE_META[section.sceneType];
          const Icon = meta.icon;
          return (
            <li
              key={section.id}
              className="flex items-start gap-3 rounded-lg border bg-card p-3"
            >
              <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium">
                {section.index + 1}
              </span>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{section.title}</span>
                  <Badge variant="outline" className="gap-1">
                    <Icon className="size-3" />
                    {meta.label}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  {section.summary}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
