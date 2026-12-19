import { Suspense } from "react";

import { GenerateWizard } from "@/components/wizard/generate-wizard";

export default function GeneratePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
          正在加载生成向导…
        </div>
      }
    >
      <GenerateWizard />
    </Suspense>
  );
}
