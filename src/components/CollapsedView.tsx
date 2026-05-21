import { useTodoStore } from "../store/useTodoStore";

export function CollapsedView({
  isEdgeHidden,
  isDragging,
}: {
  isEdgeHidden: boolean;
  isDragging: boolean;
}) {
  const todos = useTodoStore((s) => s.todos);
  const nearestTodo = todos[0];

  return (
    <div
      className={`collapsed-widget${isEdgeHidden ? " is-hidden" : ""}${isDragging ? " is-dragging" : ""}`}
    >
      <div className="app-mark">念</div>
      <div className="collapsed-copy">
        <span className="collapsed-copy__label">最近</span>
        <strong>{nearestTodo?.title || "今天没有待办"}</strong>
      </div>
      <span className="todo-count-badge">{todos.length}</span>
    </div>
  );
}
