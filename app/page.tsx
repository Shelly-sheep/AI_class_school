import Link from "next/link";
import { BookOpen, Boxes, Sparkles } from "lucide-react";

import { SettingsSheet } from "@/components/settings/settings-sheet";
import { TopicForm } from "@/components/home/topic-form";
import { Badge } from "@/components/ui/badge";

const STACK = [
  "Next.js 16 App Router",
  "TypeScript strict",
  "Tailwind CSS 4",
  "shadcn/ui",
  "Zod",
  "Zustand + Immer",
  "Dexie",
  "Vercel AI SDK",
  "LangGraph",
];

export default function Home() {
  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center gap-10 bg-background px-6 py-16">
      <div className="absolute top-6 right-6 flex items-center gap-2">
        <Link
          href="/usage"
          className="inline-flex h-8 items-center rounded-lg border bg-background px-3 text-xs font-medium transition-colors hover:bg-muted"
        >
          用量与成本
        </Link>
        <SettingsSheet />
      </div>

      <div className="flex max-w-2xl flex-col items-center gap-6 text-center">
        <Badge variant="secondary" className="gap-1.5">
          <Sparkles className="size-3.5" />
          M4 · 工程化完成
        </Badge>
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
          AIClassRoom
        </h1>
        <p className="text-balance text-lg text-muted-foreground">
          输入一个学习主题，AI 生成老师、学生、课程大纲与互动场景，在浏览器内播放一堂可对话的课。
        </p>
        <TopicForm />
      </div>

      <section className="w-full max-w-3xl rounded-xl border bg-card p-6">
        <div className="mb-4 flex items-center gap-2 text-sm font-medium">
          <Boxes className="size-4 text-muted-foreground" />
          已接入技术栈
        </div>
        <ul className="grid gap-2 text-sm text-muted-foreground sm:grid-cols-2">
          {STACK.map((item) => (
            <li key={item} className="flex items-center gap-2">
              <BookOpen className="size-3.5 shrink-0" />
              {item}
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
