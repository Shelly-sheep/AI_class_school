import { MessageSquareIcon, NotebookPenIcon } from "lucide-react";

import { ChatPanel } from "@/components/chat/chat-panel";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { ChatMessage } from "@/lib/types/chat";
import type { Classroom, Section } from "@/lib/types/classroom";
import type { SpeechState } from "@/lib/playback/types";

export function ClassroomSidePanel({
  classroom,
  section,
  currentSpeech,
  chatMessages,
  chatPending,
  chatDisabled,
  chatError,
  chatNotice,
  onAsk,
}: {
  classroom: Classroom;
  section: Section | null;
  currentSpeech: SpeechState | null;
  chatMessages: ChatMessage[];
  chatPending: boolean;
  chatDisabled: boolean;
  chatError: string | null;
  chatNotice: string | null;
  onAsk: (question: string) => Promise<void>;
}) {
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

        <TabsContent value="dialogue" className="min-h-0 flex-1">
          <ChatPanel
            classroom={classroom}
            section={section}
            currentSpeech={currentSpeech}
            messages={chatMessages}
            pending={chatPending}
            disabled={chatDisabled}
            error={chatError}
            notice={chatNotice}
            onAsk={onAsk}
          />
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
