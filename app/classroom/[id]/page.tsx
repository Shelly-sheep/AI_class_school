"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { AlertCircleIcon, Loader2Icon } from "lucide-react";

import { ClassroomPlayer } from "@/components/classroom/classroom-player";
import { getClassroom } from "@/lib/db/classrooms";
import type { Classroom } from "@/lib/types/classroom";

type PageState =
  | { status: "loading" }
  | { status: "ready"; classroom: Classroom }
  | { status: "missing" }
  | { status: "error"; message: string };

export default function ClassroomPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2Icon className="size-4 animate-spin" />
          正在读取课堂…
        </main>
      }
    >
      <ClassroomContent />
    </Suspense>
  );
}

function ClassroomContent() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const [state, setState] = useState<PageState>({ status: "loading" });

  useEffect(() => {
    let active = true;

    getClassroom(id)
      .then((classroom) => {
        if (!active) return;
        setState(
          classroom
            ? { status: "ready", classroom }
            : { status: "missing" },
        );
      })
      .catch((error: unknown) => {
        if (!active) return;
        setState({
          status: "error",
          message:
            error instanceof Error ? error.message : "课堂读取失败",
        });
      });

    return () => {
      active = false;
    };
  }, [id]);

  if (state.status === "loading") {
    return (
      <main className="flex min-h-screen items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2Icon className="size-4 animate-spin" />
        正在从 IndexedDB 读取课堂…
      </main>
    );
  }

  if (state.status === "missing" || state.status === "error") {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-3 px-6 text-center">
        <AlertCircleIcon className="size-8 text-destructive" />
        <h1 className="text-xl font-semibold">
          {state.status === "missing" ? "课堂不存在" : "课堂读取失败"}
        </h1>
        <p className="max-w-md text-sm text-muted-foreground">
          {state.status === "missing"
            ? "该课堂可能已被删除，或不在当前浏览器中。"
            : state.message}
        </p>
        <Link
          href="/"
          className="text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          返回首页
        </Link>
      </main>
    );
  }

  return <ClassroomPlayer classroom={state.classroom} />;
}
