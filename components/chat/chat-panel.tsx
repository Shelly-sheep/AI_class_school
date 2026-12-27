"use client";

import { useState } from "react";
import { Loader2Icon, MessageSquareIcon, SendIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { ChatMessage } from "@/lib/types/chat";
import type {
  Classroom,
  Section,
  SpeechAction,
} from "@/lib/types/classroom";
import type { SpeechState } from "@/lib/playback/types";
import { cn } from "cn";

export function ChatPanel({
  classroom,
  section,
  currentSpeech,
  messages,
  pending,
  disabled,
  error,
  notice,
  onAsk,
}: {
  classroom: Classroom;
  section: Section | null;
  currentSpeech: SpeechState | null;
  messages: ChatMessage[];
  pending: boolean;
  disabled: boolean;
  error: string | null;
  notice: string | null;
  onAsk: (question: string) => Promise<void>;
}) {
  const [question, setQuestion] = useState("");
  const roleMap = new Map(classroom.roles.map((role) => [role.id, role]));
  const speeches: SpeechAction[] =
    section?.scene?.actions.filter(
      (action): action is SpeechAction => action.type === "speech",
    ) ?? [];
  const busy = pending || disabled;

  async function submit() {
    const trimmed = question.trim();
    if (!trimmed || busy) return;
    setQuestion("");
    await onAsk(trimmed);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-3 pb-3">
        {speeches.length > 0 ? (
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">
              本章台词
            </p>
            <ul className="space-y-2">
              {speeches.map((speech, index) => {
                const role = roleMap.get(speech.roleId);
                const active =
                  currentSpeech?.roleId === speech.roleId &&
                  currentSpeech.text === speech.text;

                return (
                  <li
                    key={`${speech.id}-${index}`}
                    className={cn(
                      "rounded-lg border p-3",
                      active
                        ? "border-primary/40 bg-primary/5"
                        : "bg-muted/20",
                    )}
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
          </div>
        ) : null}

        <div className="space-y-2">
          <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <MessageSquareIcon className="size-3.5" />
            问答与讨论
          </p>

          {messages.length === 0 ? (
            <p className="rounded-lg border border-dashed p-3 text-xs text-muted-foreground">
              向老师提问，或在白板结束后观看多角色讨论。
            </p>
          ) : (
            <ul className="space-y-3">
              {messages.map((message) => {
                const isUser = message.roleId === "user";
                const role = roleMap.get(message.roleId);
                return (
                  <li
                    key={message.id}
                    className={cn(
                      "flex gap-2",
                      isUser ? "justify-end" : "justify-start",
                    )}
                  >
                    {!isUser ? (
                      <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full border bg-card text-sm">
                        {role?.avatarEmoji ?? "💬"}
                      </span>
                    ) : null}
                    <div
                      className={cn(
                        "max-w-[88%] space-y-1 rounded-lg border p-3",
                        isUser
                          ? "border-primary/30 bg-primary/5"
                          : "bg-muted/20",
                      )}
                    >
                      <p
                        className="text-xs font-medium"
                        style={!isUser ? { color: role?.color } : undefined}
                      >
                        {isUser ? "你" : (role?.name ?? "老师")}
                      </p>
                      <p className="text-sm leading-relaxed">
                        {message.content}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {notice ? (
          <p className="rounded-md border border-dashed px-3 py-2 text-xs text-muted-foreground">
            {notice}
          </p>
        ) : null}
        {error ? (
          <p className="rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-xs text-destructive">
            {error}
          </p>
        ) : null}
      </div>

      <div className="space-y-2 border-t p-3">
        <Textarea
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              void submit();
            }
          }}
          placeholder={
            disabled
              ? "讨论进行中，请稍候…"
              : "向老师提问（Enter 发送，Shift+Enter 换行）"
          }
          rows={2}
          disabled={busy}
          className="min-h-16 resize-none"
        />
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-muted-foreground">
            {pending ? "老师正在思考…" : "提问会自动暂停课堂播放"}
          </span>
          <Button
            type="button"
            size="sm"
            onClick={() => void submit()}
            disabled={busy || question.trim().length === 0}
          >
            {pending ? (
              <Loader2Icon className="animate-spin" />
            ) : (
              <SendIcon />
            )}
            发送
          </Button>
        </div>
      </div>
    </div>
  );
}
