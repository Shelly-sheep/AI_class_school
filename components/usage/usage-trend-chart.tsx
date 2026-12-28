import type { DailyUsage } from "@/lib/usage/summary";
import { formatTokens, formatUsd } from "@/lib/usage/format";

const WIDTH = 640;
const HEIGHT = 220;
const PADDING = { top: 20, right: 12, bottom: 34, left: 12 };

export function UsageTrendChart({
  data,
  metric,
}: {
  data: DailyUsage[];
  metric: "cost" | "tokens";
}) {
  const values = data.map((item) =>
    metric === "cost" ? item.costUsd : item.tokens,
  );
  const max = Math.max(...values, 0) || 1;
  const plotWidth = WIDTH - PADDING.left - PADDING.right;
  const plotHeight = HEIGHT - PADDING.top - PADDING.bottom;
  const slot = plotWidth / Math.max(1, data.length);
  const barWidth = Math.min(52, slot * 0.56);

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      className="h-auto w-full"
      role="img"
      aria-label={metric === "cost" ? "最近七天费用趋势" : "最近七天 token 趋势"}
    >
      <title>{metric === "cost" ? "最近七天费用趋势" : "最近七天 token 趋势"}</title>

      {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
        const y = PADDING.top + plotHeight * ratio;
        return (
          <line
            key={ratio}
            x1={PADDING.left}
            x2={WIDTH - PADDING.right}
            y1={y}
            y2={y}
            strokeWidth={1}
            style={{ stroke: "var(--border)" }}
            strokeDasharray={ratio === 1 ? "0" : "4 6"}
          />
        );
      })}

      {data.map((item, index) => {
        const value = values[index];
        const height = value <= 0 ? 0 : Math.max(3, (value / max) * plotHeight);
        const x =
          PADDING.left + index * slot + (slot - barWidth) / 2;
        const y = PADDING.top + plotHeight - height;

        return (
          <g key={item.date}>
            <rect
              x={x}
              y={y}
              width={barWidth}
              height={height}
              rx={5}
              style={{ fill: "var(--primary)" }}
              opacity={value > 0 ? 0.85 : 0.15}
            >
              <title>
                {item.date} · {metric === "cost" ? formatUsd(value) : `${formatTokens(value)} tokens`}
              </title>
            </rect>
            <text
              x={x + barWidth / 2}
              y={HEIGHT - 12}
              textAnchor="middle"
              fontSize={11}
              style={{ fill: "var(--muted-foreground)" }}
            >
              {item.label}
            </text>
          </g>
        );
      })}

      <text
        x={PADDING.left}
        y={PADDING.top - 6}
        fontSize={11}
        style={{ fill: "var(--muted-foreground)" }}
      >
        {metric === "cost" ? formatUsd(max) : formatTokens(max)}
      </text>
    </svg>
  );
}
