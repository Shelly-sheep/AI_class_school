"use client";

import Link from "next/link";
import { AlertTriangleIcon, RefreshCwIcon } from "lucide-react";

import { Button } from "@/components/ui/button";

export default function RouteError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  const message =
    error instanceof Error && error.message
      ? error.message
      : "页面渲染时发生未知错误";

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-6 text-center">
      <AlertTriangleIcon className="size-9 text-destructive" />
      <h1 className="text-xl font-semibold">页面出错了</h1>
      <p className="max-w-md text-sm text-muted-foreground">{message}</p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button type="button" onClick={() => retry()}>
          <RefreshCwIcon />
          重试
        </Button>
        <Button type="button" variant="outline" render={<Link href="/" />}>
          返回首页
        </Button>
      </div>
    </main>
  );
}
