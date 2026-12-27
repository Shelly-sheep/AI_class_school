import Link from "next/link";
import { CompassIcon } from "lucide-react";

import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-6 text-center">
      <CompassIcon className="size-9 text-muted-foreground" />
      <h1 className="text-xl font-semibold">页面不存在</h1>
      <p className="max-w-md text-sm text-muted-foreground">
        你访问的地址没有对应的页面，可能已被移动或删除。
      </p>
      <Button render={<Link href="/" />}>返回首页</Button>
    </main>
  );
}
