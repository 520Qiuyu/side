import { useRef, useCallback, useState } from "react";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import { PhysicalPosition, LogicalSize } from "@tauri-apps/api/dpi";

const FULL_W = 252;
const EDGE_W = 68;
const H = 68;
const SNAP_THRESHOLD = 120;
const CLAMP_GAP = 22;

export function useWidgetDrag() {
  const [isDragging, setIsDragging] = useState(false);
  const [isEdgeHidden, setIsEdgeHidden] = useState(false);
  const [edge, setEdge] = useState<"left" | "right">("right");

  const dragRef = useRef({ sx: 0, sy: 0, wx: 0, wy: 0 });
  const win = getCurrentWebviewWindow();

  const expandWindow = useCallback(async () => {
    try {
      const pos = await win.outerPosition();
      await win.setSize(new LogicalSize(FULL_W, H));
      if (pos.x > 50) {
        await win.setPosition(new PhysicalPosition(pos.x - (FULL_W - EDGE_W), pos.y));
      } else {
        await win.setPosition(new PhysicalPosition(0, pos.y));
      }
    } catch {
      // ignore
    }
  }, [win]);

  const snapToEdge = useCallback(async () => {
    try {
      const pos = await win.outerPosition();
      const sw = screen.width;
      if (pos.x < sw / 2) {
        setEdge("left");
        setIsEdgeHidden(true);
        await win.setSize(new LogicalSize(EDGE_W, H));
        await win.setPosition(new PhysicalPosition(0, pos.y));
      } else {
        setEdge("right");
        setIsEdgeHidden(true);
        await win.setSize(new LogicalSize(EDGE_W, H));
        await win.setPosition(new PhysicalPosition(sw - EDGE_W, pos.y));
      }
    } catch {
      // ignore
    }
  }, [win]);

  const handlePointerDown = useCallback(
    async (e: React.PointerEvent) => {
      if (e.button !== 0) return;
      e.preventDefault();

      try {
        const size = await win.outerSize();
        const isEdge = size.width === EDGE_W;
        if (isEdge) await expandWindow();

        const pos = await win.outerPosition();
        dragRef.current = { sx: e.screenX, sy: e.screenY, wx: pos.x, wy: pos.y };
        setIsDragging(true);
        setIsEdgeHidden(false);
      } catch {
        // ignore
      }
    },
    [win, expandWindow]
  );

  const handlePointerMove = useCallback(
    async (e: React.PointerEvent) => {
      if (!isDragging) return;
      const d = dragRef.current;
      try {
        await win.setPosition(
          new PhysicalPosition(
            Math.max(0, d.wx + (e.screenX - d.sx)),
            Math.max(0, d.wy + (e.screenY - d.sy))
          )
        );
      } catch {
        // ignore
      }
    },
    [isDragging, win]
  );

  const handlePointerUp = useCallback(
    async (_e: React.PointerEvent) => {
      if (!isDragging) return;
      setIsDragging(false);

      try {
        const pos = await win.outerPosition();
        const sw = screen.width;
        const nearLeft = pos.x < SNAP_THRESHOLD;
        const nearRight = pos.x + FULL_W > sw - SNAP_THRESHOLD;

        if (nearLeft || nearRight) {
          await snapToEdge();
        } else {
          await win.setPosition(
            new PhysicalPosition(
              Math.max(CLAMP_GAP, Math.min(pos.x, sw - FULL_W - CLAMP_GAP)),
              Math.max(CLAMP_GAP, Math.min(pos.y, screen.height - H - CLAMP_GAP))
            )
          );
          setIsEdgeHidden(false);
        }
      } catch {
        // ignore
      }
    },
    [isDragging, win, snapToEdge]
  );

  return {
    isDragging,
    isEdgeHidden,
    edge,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    snapToEdge,
    expandWindow,
  };
}
