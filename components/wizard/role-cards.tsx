import { Badge } from "@/components/ui/badge";
import type { Role } from "@/lib/types/classroom";

export function RoleCards({ roles }: { roles: Role[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {roles.map((role) => (
        <div
          key={role.id}
          className="rounded-xl border border-l-4 bg-card p-4"
          style={{ borderLeftColor: role.color }}
        >
          <div className="flex items-start gap-3">
            <span className="text-3xl leading-none">{role.avatarEmoji}</span>
            <div className="min-w-0 space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="truncate font-medium">{role.name}</span>
                <Badge
                  variant={role.kind === "teacher" ? "default" : "secondary"}
                >
                  {role.kind === "teacher" ? "老师" : "学生"}
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground">{role.persona}</p>
              <p className="text-xs text-muted-foreground">
                说话风格：{role.speakingStyle}
              </p>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
