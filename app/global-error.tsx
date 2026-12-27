"use client";

export default function GlobalError({
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <html lang="zh-CN">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 16,
          fontFamily:
            'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
          background: "Canvas",
          color: "CanvasText",
          textAlign: "center",
          padding: 24,
        }}
      >
        <h1 style={{ fontSize: 20, fontWeight: 600 }}>应用启动失败</h1>
        <p style={{ fontSize: 14, color: "GrayText", maxWidth: 420 }}>
          根布局渲染时发生错误，请重试。若持续失败，请检查服务端日志。
        </p>
        <button
          type="button"
          onClick={() => retry()}
          style={{
            border: "1px solid GrayText",
            borderRadius: 8,
            padding: "8px 16px",
            fontSize: 14,
            background: "ButtonFace",
            color: "ButtonText",
            cursor: "pointer",
          }}
        >
          重试
        </button>
      </body>
    </html>
  );
}
