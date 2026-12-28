import { Suspense } from "react";

import { UsageDashboard } from "@/components/usage/usage-dashboard";

export default function UsagePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
          正在读取用量记录…
        </div>
      }
    >
      <UsageDashboard />
    </Suspense>
  );
}
