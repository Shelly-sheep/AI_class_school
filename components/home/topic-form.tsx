"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRightIcon, Loader2Icon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { RolePreference } from "@/lib/types/classroom";

const EXAMPLES = [
  "为什么天空是蓝色的",
  "牛顿第二定律",
  "TCP 三次握手",
];

const PREFERENCES: Array<{ value: RolePreference; label: string }> = [
  { value: "auto", label: "自动" },
  { value: "casual", label: "轻松" },
  { value: "academic", label: "学术" },
];

const MIN_LENGTH = 5;
const MAX_LENGTH = 500;

export function TopicForm() {
  const router = useRouter();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [topic, setTopic] = useState("");
  const [rolePreference, setRolePreference] =
    useState<RolePreference>("auto");
  const [submitting, setSubmitting] = useState(false);

  const trimmedLength = topic.trim().length;
  const tooShort = trimmedLength < MIN_LENGTH;
  const tooLong = trimmedLength > MAX_LENGTH;
  const disabled = tooShort || tooLong || submitting;

  function fillExample(example: string) {
    setTopic(example);
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.focus();
      requestAnimationFrame(() => {
        textarea.setSelectionRange(example.length, example.length);
      });
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled) return;

    setSubmitting(true);
    const params = new URLSearchParams({
      topic: topic.trim(),
      pref: rolePreference,
    });
    router.push(`/generate?${params.toString()}`);
  }

  return (
    <form onSubmit={handleSubmit} className="w-full space-y-4 text-left">
      <div className="space-y-2">
        <Textarea
          ref={textareaRef}
          value={topic}
          onChange={(event) => setTopic(event.target.value)}
          placeholder="例如：为什么天空是蓝色的"
          aria-label="学习主题"
          rows={4}
          className="min-h-28 resize-none text-base"
        />
        <div className="flex items-center justify-between text-xs">
          <span className={tooLong ? "text-destructive" : "text-muted-foreground"}>
            {tooLong
              ? `超出 ${trimmedLength - MAX_LENGTH} 字`
              : tooShort
                ? "至少输入 5 个字"
                : "主题越具体，生成效果越好"}
          </span>
          <span className={tooLong ? "text-destructive" : "text-muted-foreground"}>
            {trimmedLength}/{MAX_LENGTH}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-muted-foreground">试试这些：</span>
        {EXAMPLES.map((example) => (
          <Button
            key={example}
            type="button"
            variant="outline"
            size="sm"
            onClick={() => fillExample(example)}
          >
            {example}
          </Button>
        ))}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">角色偏好：</span>
          {PREFERENCES.map((preference) => (
            <Button
              key={preference.value}
              type="button"
              variant={
                rolePreference === preference.value ? "default" : "outline"
              }
              size="sm"
              onClick={() => setRolePreference(preference.value)}
            >
              {preference.label}
            </Button>
          ))}
        </div>

        <Button type="submit" disabled={disabled}>
          {submitting ? <Loader2Icon className="animate-spin" /> : null}
          {submitting ? "正在进入…" : "生成课堂"}
          {!submitting ? <ArrowRightIcon /> : null}
        </Button>
      </div>
    </form>
  );
}
