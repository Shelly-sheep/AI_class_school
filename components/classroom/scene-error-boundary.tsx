"use client";

import { Component, type ReactNode } from "react";
import { AlertTriangleIcon, RefreshCwIcon } from "lucide-react";

import { Button } from "@/components/ui/button";

interface SceneErrorBoundaryProps {
  children: ReactNode;
  resetKey: string;
}

interface SceneErrorBoundaryState {
  failed: boolean;
}

/** 单个场景渲染失败时只降级场景区域，保留播放控制与侧栏 */
export class SceneErrorBoundary extends Component<
  SceneErrorBoundaryProps,
  SceneErrorBoundaryState
> {
  state: SceneErrorBoundaryState = { failed: false };

  static getDerivedStateFromError(): SceneErrorBoundaryState {
    return { failed: true };
  }

  componentDidUpdate(previous: SceneErrorBoundaryProps): void {
    if (previous.resetKey !== this.props.resetKey && this.state.failed) {
      this.setState({ failed: false });
    }
  }

  render() {
    if (!this.state.failed) return this.props.children;

    return (
      <div className="flex min-h-[420px] flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-muted/20 p-8 text-center">
        <AlertTriangleIcon className="size-6 text-destructive" />
        <p className="font-medium">当前场景渲染失败</p>
        <p className="max-w-sm text-sm text-muted-foreground">
          其他章节与控制条仍可使用，可尝试重新渲染或跳到下一节。
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => this.setState({ failed: false })}
        >
          <RefreshCwIcon />
          重新渲染
        </Button>
      </div>
    );
  }
}
