import { useTodoStore } from "../store/useTodoStore";
import { TodoItem } from "./TodoItem";

export function TodoList() {
  const todos = useTodoStore((s) => s.todos);
  const completeTodo = useTodoStore((s) => s.completeTodo);

  return (
    <div className="todo-list">
      {todos.map((todo) => (
        <TodoItem key={todo.id} todo={todo} onComplete={completeTodo} />
      ))}
    </div>
  );
}
