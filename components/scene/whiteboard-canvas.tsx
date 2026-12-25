import type {
  WhiteboardElement,
  WhiteboardShapeElement,
} from "@/lib/playback/types";

function resolveTextColor(color: string): string {
  // 模型默认文字色是 slate-800，暗色模式下改用主题前景色保证可读
  return color.toUpperCase() === "#1E293B" ? "var(--foreground)" : color;
}

function arrowHeadPoints(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  size = 16,
): string {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const left = angle + Math.PI / 7;
  const right = angle - Math.PI / 7;
  const p2x = x2 - size * Math.cos(left);
  const p2y = y2 - size * Math.sin(left);
  const p3x = x2 - size * Math.cos(right);
  const p3y = y2 - size * Math.sin(right);
  return `${x2},${y2} ${p2x},${p2y} ${p3x},${p3y}`;
}

function ShapeElement({ element }: { element: WhiteboardShapeElement }) {
  const { x, y, width, height, color, strokeWidth } = element;
  const common = {
    stroke: color,
    strokeWidth,
    fill: "none",
  };

  if (element.shape === "rect") {
    return (
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        rx={8}
        {...common}
        fill={color}
        fillOpacity={0.06}
      />
    );
  }

  if (element.shape === "ellipse") {
    return (
      <ellipse
        cx={x + width / 2}
        cy={y + height / 2}
        rx={width / 2}
        ry={height / 2}
        {...common}
        fill={color}
        fillOpacity={0.06}
      />
    );
  }

  const x2 = x + width;
  const y2 = y + height;

  if (element.shape === "arrow") {
    return (
      <g>
        <line x1={x} y1={y} x2={x2} y2={y2} {...common} />
        <polygon points={arrowHeadPoints(x, y, x2, y2)} fill={color} />
      </g>
    );
  }

  return <line x1={x} y1={y} x2={x2} y2={y2} {...common} />;
}

export function WhiteboardCanvas({
  open,
  elements,
  label,
}: {
  open: boolean;
  elements: WhiteboardElement[];
  label: string;
}) {
  if (!open) {
    return (
      <div
        className="flex aspect-[5/3] w-full items-center justify-center rounded-xl border-2 border-dashed border-muted-foreground/30 bg-muted/30 text-sm text-muted-foreground"
        aria-label={label}
      >
        白板准备中…
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
      <svg
        viewBox="0 0 1000 600"
        preserveAspectRatio="xMidYMid meet"
        className="block aspect-[5/3] w-full"
        role="img"
        aria-label={label}
      >
        <defs>
          <pattern
            id="whiteboard-grid"
            width="40"
            height="40"
            patternUnits="userSpaceOnUse"
          >
            <circle
              cx="2"
              cy="2"
              r="1.2"
              style={{ fill: "var(--muted-foreground)" }}
            />
          </pattern>
        </defs>

        <rect width="1000" height="600" style={{ fill: "var(--card)" }} />
        <rect
          width="1000"
          height="600"
          fill="url(#whiteboard-grid)"
          opacity={0.25}
        />

        <g className="dark:brightness-125">
          {elements.map((element) =>
            element.kind === "text" ? (
              <text
                key={element.id}
                x={element.x}
                y={element.y}
                fill={resolveTextColor(element.color)}
                fontSize={element.fontSize}
                dominantBaseline="hanging"
                style={{ fontFamily: "inherit" }}
              >
                {element.text}
              </text>
            ) : (
              <ShapeElement key={element.id} element={element} />
            ),
          )}
        </g>
      </svg>
    </div>
  );
}
