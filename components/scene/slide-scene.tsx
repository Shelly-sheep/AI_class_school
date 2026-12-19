import { cn } from "cn";

import type { SlideScene as SlideSceneType } from "@/lib/types/classroom";

export function SlideScene({
  scene,
  spotlightBullet,
}: {
  scene: SlideSceneType;
  spotlightBullet: number | null;
}) {
  return (
    <div className="flex min-h-[420px] flex-col justify-center rounded-xl border bg-card p-6 shadow-sm sm:p-10">
      <p className="text-xs font-medium tracking-widest text-muted-foreground uppercase">
        Slide
      </p>
      <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
        {scene.title}
      </h2>

      <ul className="mt-8 space-y-3">
        {scene.bullets.map((bullet, index) => {
          const active = spotlightBullet === index;
          return (
            <li
              key={`${index}-${bullet}`}
              className={cn(
                "rounded-lg border px-4 py-3 text-base transition-all duration-300 sm:text-lg",
                active
                  ? "scale-[1.01] border-primary bg-primary/10 font-medium text-foreground shadow-sm"
                  : "border-transparent bg-muted/40 text-muted-foreground",
              )}
            >
              <span
                className={cn(
                  "mr-2 text-sm font-medium",
                  active ? "text-primary" : "text-muted-foreground",
                )}
              >
                {index + 1}.
              </span>
              {bullet}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
