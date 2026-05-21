import { useState, useEffect, useRef, useCallback } from "react";
import { listen } from "@tauri-apps/api/event";
import { emit } from "@tauri-apps/api/event";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import { PhysicalPosition } from "@tauri-apps/api/dpi";
import { useTodoStore } from "../store/useTodoStore";

const MODAL_W = 520;
const MODAL_H = 480;

export function ModalWindow() {
  const [title, setTitle] = useState("");
  const [deadline, setDeadline] = useState("");
  const addTodo = useTodoStore((s) => s.addTodo);
  const addTodosBatch = useTodoStore((s) => s.addTodosBatch);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const win = getCurrentWebviewWindow();

  const centerAndShow = useCallback(async () => {
    try {
      await win.setPosition(
        new PhysicalPosition(
          Math.round((screen.width - MODAL_W) / 2),
          Math.round((screen.height - MODAL_H) / 2)
        )
      );
      await win.show();
      await win.setFocus();
    } catch {
      // ignore
    }
    setTimeout(() => inputRef.current?.focus(), 100);
  }, [win]);

  const hideAndClear = useCallback(async () => {
    setTitle("");
    setDeadline("");
    try {
      await win.hide();
    } catch {
      // ignore
    }
  }, [win]);

  useEffect(() => {
    const fns: (() => void)[] = [];
    listen("show-modal", () => centerAndShow()).then((fn) => fns.push(fn));
    listen("open-quick-input", () => centerAndShow()).then((fn) => fns.push(fn));
    return () => fns.forEach((fn) => fn());
  }, [centerAndShow]);

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      const trimmed = title.trim();
      if (!trimmed) return;

      const lines = trimmed.split("\n").filter((l) => l.trim());
      if (lines.length > 1) {
        await addTodosBatch(lines.map((l) => l.trim()));
      } else {
        await addTodo(trimmed, deadline || undefined);
      }

      await hideAndClear();
      emit("todo-updated", {});
    },
    [title, deadline, addTodo, addTodosBatch, hideAndClear]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Escape") {
        hideAndClear();
      }
    },
    [hideAndClear]
  );

  const handleBackdropClick = useCallback(
    (e: React.MouseEvent) => {
      if (e.target === e.currentTarget) {
        hideAndClear();
      }
    },
    [hideAndClear]
  );

  return (
    <div className="modal-backdrop" onClick={handleBackdropClick}>
      <div className="todo-modal" role="dialog" aria-modal="true">
        <button
          className="modal-close"
          onClick={hideAndClear}
          type="button"
          aria-label="关闭"
        >
          ×
        </button>
        <p className="eyebrow">Quick Capture</p>
        <h2>添加一个新的念头</h2>
        <p className="modal-description">
          多行输入会自动拆成多个 Todo；按 Esc 可关闭。
        </p>

        <form className="todo-form" onSubmit={handleSubmit}>
          <label htmlFor="todoTitle">Todo 内容</label>
          <textarea
            ref={inputRef}
            id="todoTitle"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={"例如：给设计稿补充交互说明\n买咖啡\n下午三点开会"}
            rows={3}
          />

          <label htmlFor="todoDeadline">Deadline（可选）</label>
          <input
            id="todoDeadline"
            type="datetime-local"
            value={deadline}
            onChange={(e) => setDeadline(e.target.value)}
          />

          <button className="primary-button" type="submit">
            添加到列表
          </button>
        </form>
      </div>
    </div>
  );
}
