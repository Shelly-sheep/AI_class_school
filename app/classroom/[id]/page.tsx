"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { AlertCircleIcon, Loader2Icon, RefreshCwIcon } from "lucide-react";

import { ClassroomPlayer } from "@/components/classroom/classroom-player";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getClassroom } from "@/lib/db/classrooms";
import type { Classroom } from "@/lib/types/classroom";

type PageState =
  | { status: "loading" }
  | { status: "ready"; classroom: Classroom }
  | { status: "missing" }
  | { status: "error"; message: string };

export default function ClassroomPage() {
  return (
    <Suspense fallback={<ClassroomSkeleton />}>
      <ClassroomContent />
    </Suspense>
  );
}

function ClassroomSkeleton() {
  return (
    <main className="flex min-h-screen flex-col bg-background">
      <div className="border-b px-4 py-3">
        <Skeleton className="h-8 w-64" />
      </div>
      <div className="mx-auto grid w-full max-w-7xl flex-1 gap-4 px-4 py-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-3">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="min-h-[420px] w-full rounded-xl" />
          <Skeleton className="h-[68px] w-full rounded-lg" />
        </div>
        <Skeleton className="hidden h-[calc(100vh-220px)] min-h-[420px] rounded-xl lg:block" />
      </div>
    </main>
  );
}

function ClassroomContent() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const [state, setState] = useState<PageState>({ status: "loading" });

  const load = useCallback(async () => {
    setState({ status: "loading" });
    try {
      const classroom = await getClassroom(id);
      setState(
        classroom ? { status: "ready", classroom } : { status: "missing" },
      );
    } catch (error) {
      setState({
        status: "error",
        message: error instanceof Error ? error.message : "课堂读取失败",
      });
    }
  }, [id]);

  useEffect(() => {
    let active = true;

    getClassroom(id)
      .then((classroom) => {
        if (!active) return;
        setState(
          classroom ? { status: "ready", classroom } : { status: "missing" },
        );
      })
      .catch((error: unknown) => {
        if (!active) return;
        setState({
          status: "error",
          message: error instanceof Error ? error.message : "课堂读取失败",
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
        <div className="flex flex-wrap items-center justify-center gap-2">
          {state.status === "error" ? (
            <Button type="button" onClick={() => void load()}>
              <RefreshCwIcon />
              重试
            </Button>
          ) : null}
          <Button type="button" variant="outline" render={<Link href="/" />}>
            返回首页
          </Button>
        </div>
      </main>
    );
  }

  return <ClassroomPlayer classroom={state.classroom} />;
}
