import { useEffect, useRef, useCallback } from "react";
import { listen } from "@tauri-apps/api/event";
import { emit } from "@tauri-apps/api/event";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import { PhysicalPosition } from "@tauri-apps/api/dpi";
import { useTodoStore } from "../store/useTodoStore";
import { FocusCard } from "./FocusCard";
import { TodoList } from "./TodoList";

const PANEL_W = 324;
const PANEL_H = 520;
const HIDE_DELAY = 400;

interface ShowPanelPayload {
  edge: "left" | "right";
  widgetX: number;
  widgetY: number;
}

export function PanelWindow() {
  const fetchTodos = useTodoStore((s) => s.fetchTodos);
  const hideTimerRef = useRef<number>(0);
  const win = getCurrentWebviewWindow();

  // Refetch when data changes
  useEffect(() => {
    let unlisten: (() => void) | undefined;
    listen("todo-updated", () => fetchTodos()).then((fn) => {
      unlisten = fn;
    });
    return () => unlisten?.();
  }, [fetchTodos]);

  const showPanel = useCallback(
    async (payload: ShowPanelPayload) => {
      window.clearTimeout(hideTimerRef.current);

      const { edge, widgetY } = payload;
      const screenW = screen.width;

      const panelX =
        edge === "right"
          ? Math.max(0, screenW - PANEL_W - 252)
          : 252;

      const panelY = Math.max(0, Math.min(widgetY, screen.height - PANEL_H - 20));

      try {
        await win.setPosition(new PhysicalPosition(panelX, panelY));
        await win.show();
        await win.setFocus();
      } catch {
        // ignore
      }
    },
    [win]
  );

  // Listen for show-panel event
  useEffect(() => {
    let unlisten: (() => void) | undefined;
    listen<ShowPanelPayload>("show-panel", (event) => {
      showPanel(event.payload);
    }).then((fn) => {
      unlisten = fn;
    });
    return () => unlisten?.();
  }, [showPanel]);

  const handleCancelHide = useCallback(() => {
    window.clearTimeout(hideTimerRef.current);
  }, []);

  const handlePanelLeave = useCallback(() => {
    window.clearTimeout(hideTimerRef.current);
    hideTimerRef.current = window.setTimeout(async () => {
      try {
        await win.hide();
      } catch {
        // ignore
      }
    }, HIDE_DELAY);
  }, [win]);

  const handleAddClick = useCallback(() => {
    emit("show-modal", {});
  }, []);

  return (
    <div
      className="panel-root"
      onPointerEnter={handleCancelHide}
      onPointerLeave={handlePanelLeave}
    >
      <div className="expanded-panel">
        <header className="panel-header">
          <div>
            <p className="eyebrow">bianji</p>
            <h2>今日念头</h2>
          </div>
          <button
            className="icon-button"
            onClick={handleAddClick}
            type="button"
            aria-label="添加 Todo"
          >
            +
          </button>
        </header>

        <FocusCard />
        <TodoList />

        <footer className="panel-footer">
          <span>移出后自动收起</span>
          <button className="ghost-button" onClick={handleAddClick} type="button">
            快速添加
          </button>
        </footer>
      </div>
    </div>
  );
}
