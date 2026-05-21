import { useTodoStore } from "../store/useTodoStore";
import { formatDeadline } from "../utils/format";

export function FocusCard() {
  const todos = useTodoStore((s) => s.todos);
  const nearestTodo = todos[0];

  return (
    <div className="focus-card">
      <span className="pulse-dot" />
      <div style={{ flex: 1, minWidth: 0 }}>
        <span className="focus-card__label">最近 deadline</span>
        <strong>{nearestTodo?.title || "保持桌面清爽"}</strong>
      </div>
      <time>{nearestTodo ? formatDeadline(nearestTodo.deadline) : "已清空"}</time>
    </div>
  );
}
