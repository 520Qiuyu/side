import { useState } from "react";
import type { Todo } from "../store/types";
import { formatDeadline } from "../utils/format";

export function TodoItem({
  todo,
  onComplete,
}: {
  todo: Todo;
  onComplete: (id: string) => void;
}) {
  const [leaving, setLeaving] = useState(false);

  const handleClick = () => {
    setLeaving(true);
    setTimeout(() => onComplete(todo.id), 220);
  };

  return (
    <div className={`todo-item${leaving ? " is-done" : ""}`}>
      <button
        className="todo-item__check"
        onClick={handleClick}
        aria-label={`完成 ${todo.title}`}
      />
      <div className="todo-item__content">
        <strong className="todo-item__title">{todo.title}</strong>
        <span className="todo-item__meta">{formatDeadline(todo.deadline)}</span>
      </div>
    </div>
  );
}
