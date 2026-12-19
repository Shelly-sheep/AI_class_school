import { MessageSquareIcon, NotebookPenIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type {
  Classroom,
  Section,
  SpeechAction,
} from "@/lib/types/classroom";
import type { SpeechState } from "@/lib/playback/types";

export function ClassroomSidePanel({
  classroom,
  section,
  currentSpeech,
}: {
  classroom: Classroom;
  section: Section | null;
  currentSpeech: SpeechState | null;
}) {
  const roleMap = new Map(classroom.roles.map((role) => [role.id, role]));
  const speeches: SpeechAction[] =
    section?.scene?.actions.filter(
      (action): action is SpeechAction => action.type === "speech",
    ) ?? [];

  return (
    <aside className="flex h-full min-h-0 flex-col rounded-xl border bg-card">
      <Tabs defaultValue="dialogue" className="flex min-h-0 flex-1 flex-col">
        <TabsList className="m-3 w-auto">
          <TabsTrigger value="dialogue" className="gap-1.5">
            <MessageSquareIcon className="size-3.5" />
            对话
          </TabsTrigger>
          <TabsTrigger value="notes" className="gap-1.5">
            <NotebookPenIcon className="size-3.5" />
            笔记
          </TabsTrigger>
        </TabsList>

        <TabsContent
          value="dialogue"
          className="min-h-0 flex-1 overflow-y-auto px-3 pb-3"
        >
          {speeches.length === 0 ? (
            <p className="px-2 py-8 text-center text-sm text-muted-foreground">
              本章节暂无台词。
            </p>
          ) : (
            <ul className="space-y-2">
              {speeches.map((speech, index) => {
                const role = roleMap.get(speech.roleId);
                const active =
                  currentSpeech?.roleId === speech.roleId &&
                  currentSpeech.text === speech.text;

                return (
                  <li
                    key={`${speech.id}-${index}`}
                    className={
                      active
                        ? "rounded-lg border border-primary/40 bg-primary/5 p-3"
                        : "rounded-lg border bg-muted/20 p-3"
                    }
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-lg">
                        {role?.avatarEmoji ?? "💬"}
                      </span>
                      <span
                        className="text-sm font-medium"
                        style={{ color: role?.color }}
                      >
                        {role?.name ?? "角色"}
                      </span>
                      {active ? (
                        <Badge variant="secondary">正在说</Badge>
                      ) : null}
                    </div>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                      {speech.text}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </TabsContent>

        <TabsContent
          value="notes"
          className="min-h-0 flex-1 overflow-y-auto px-4 pb-4"
        >
          {section ? (
            <div className="space-y-4">
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground">
                  本章摘要
                </p>
                <p className="text-sm leading-relaxed">{section.summary}</p>
              </div>

              {section.scene?.type === "slide" ? (
                <div className="space-y-2">
                  <p className="text-xs font-medium text-muted-foreground">
                    关键要点
                  </p>
                  <ul className="space-y-1.5">
                    {section.scene.bullets.map((bullet, index) => (
                      <li
                        key={`${index}-${bullet}`}
                        className="rounded-md bg-muted/40 px-3 py-2 text-sm"
                      >
                        {index + 1}. {bullet}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <div className="rounded-md border border-dashed p-3 text-xs text-muted-foreground">
                笔记会在后续版本支持导出与编辑。
              </div>
            </div>
          ) : (
            <p className="py-8 text-center text-sm text-muted-foreground">
              暂无章节内容。
            </p>
          )}
        </TabsContent>
      </Tabs>
    </aside>
  );
}
