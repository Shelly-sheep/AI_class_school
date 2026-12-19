import {
  AlertCircleIcon,
  CheckCircle2Icon,
  CircleIcon,
  Loader2Icon,
  RefreshCwIcon,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Section, SectionStatus } from "@/lib/types/classroom";

const STATUS_LABEL: Record<SectionStatus, string> = {
  pending: "等待中",
  generating: "生成中",
  ready: "已完成",
  failed: "失败",
};

const STATUS_ICON = {
  pending: CircleIcon,
  generating: Loader2Icon,
  ready: CheckCircle2Icon,
  failed: AlertCircleIcon,
} as const;

export function GenerationProgress({
  sections,
  sectionErrors,
  retryingId,
  onRetry,
}: {
  sections: Section[];
  sectionErrors: Record<string, string>;
  retryingId?: string | null;
  onRetry?: (section: Section) => void;
}) {
  const readyCount = sections.filter(
    (section) => section.status === "ready",
  ).length;
  const percent =
    sections.length === 0
      ? 0
      : Math.round((readyCount / sections.length) * 100);

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm">
          <span>
            已完成 {readyCount}/{sections.length} 章
          </span>
          <span className="text-muted-foreground">{percent}%</span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full bg-primary transition-all duration-300"
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>

      <ul className="space-y-2">
        {sections.map((section) => {
          const Icon = STATUS_ICON[section.status];
          const isGenerating =
            section.status === "generating" || retryingId === section.id;
          return (
            <li
              key={section.id}
              className="rounded-lg border bg-card p-3 text-sm"
            >
              <div className="flex items-center gap-2">
                <Icon
                  className={
                    isGenerating
                      ? "size-4 shrink-0 animate-spin text-primary"
                      : section.status === "failed"
                        ? "size-4 shrink-0 text-destructive"
                        : section.status === "ready"
                          ? "size-4 shrink-0 text-primary"
                          : "size-4 shrink-0 text-muted-foreground"
                  }
                />
                <span className="min-w-0 flex-1 truncate font-medium">
                  {section.index + 1}. {section.title}
                </span>
                <Badge variant="outline">
                  {STATUS_LABEL[section.status]}
                </Badge>
              </div>

              {section.status === "failed" ? (
                <div className="mt-2 flex items-center justify-between gap-2 pl-6">
                  <p className="text-xs text-destructive">
                    {sectionErrors[section.id] ?? "该章节生成失败"}
                  </p>
                  {onRetry ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={retryingId === section.id}
                      onClick={() => onRetry(section)}
                    >
                      <RefreshCwIcon
                        className={
                          retryingId === section.id ? "animate-spin" : undefined
                        }
                      />
                      重试
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
