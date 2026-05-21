import { useCallback, useEffect, useRef } from "react";
import { listen } from "@tauri-apps/api/event";
import { emit } from "@tauri-apps/api/event";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import { useWidgetDrag } from "../hooks/useDrag";
import { useTodoStore } from "../store/useTodoStore";
import { CollapsedView } from "./CollapsedView";
import "../styles/widget.scss";

export function WidgetWindow() {
  const fetchTodos = useTodoStore((s) => s.fetchTodos);
  const expandTimerRef = useRef<number>(0);
  const win = getCurrentWebviewWindow();

  const {
    isDragging,
    isEdgeHidden,
    edge,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    expandWindow,
  } = useWidgetDrag();

  // Listen for data changes from other windows
  useEffect(() => {
    let unlisten: (() => void) | undefined;
    listen("todo-updated", () => {
      fetchTodos();
    }).then((fn) => {
      unlisten = fn;
    });
    return () => unlisten?.();
  }, [fetchTodos]);

  const handlePointerEnter = useCallback(async () => {
    if (isDragging) return;
    window.clearTimeout(expandTimerRef.current);

    try {
      if (isEdgeHidden) {
        await expandWindow();
      }
      const pos = await win.outerPosition();
      emit("show-panel", { edge, widgetX: pos.x, widgetY: pos.y });
    } catch {
      // ignore
    }
  }, [isDragging, isEdgeHidden, edge, expandWindow, win]);

  const edgeClass = edge === "left" ? "widget-edge-left" : "";

  return (
    <div
      className={`widget-root${isEdgeHidden ? " is-edge-hidden" : ""} ${edgeClass}`}
      onPointerEnter={handlePointerEnter}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      <CollapsedView
        isEdgeHidden={isEdgeHidden}
        isDragging={isDragging}
      />
    </div>
  );
}
