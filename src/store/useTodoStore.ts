import { create } from "zustand";
import { invoke } from "@tauri-apps/api/core";
import type { Todo } from "./types";

interface TodoState {
  todos: Todo[];
  doneTodos: Todo[];
  loading: boolean;
  error: string | null;
  fetchTodos: () => Promise<void>;
  addTodo: (title: string, deadline?: string) => Promise<void>;
  addTodosBatch: (titles: string[]) => Promise<void>;
  completeTodo: (id: string) => Promise<void>;
  deleteTodo: (id: string) => Promise<void>;
  editTodo: (id: string, title: string, deadline?: string) => Promise<void>;
}

export const useTodoStore = create<TodoState>((set) => ({
  todos: [],
  doneTodos: [],
  loading: false,
  error: null,

  fetchTodos: async () => {
    set({ loading: true, error: null });
    try {
      const todos = await invoke<Todo[]>("get_todos");
      const doneTodos = await invoke<Todo[]>("get_done_todos");
      set({ todos, doneTodos, loading: false });
    } catch (err) {
      set({ error: String(err), loading: false });
    }
  },

  addTodo: async (title: string, deadline?: string) => {
    try {
      const todo = await invoke<Todo>("add_todo", {
        title,
        deadline: deadline || null,
      });
      set((state) => ({ todos: [...state.todos, todo] }));
    } catch (err) {
      set({ error: String(err) });
    }
  },

  addTodosBatch: async (titles: string[]) => {
    try {
      const newTodos = await invoke<Todo[]>("add_todos_batch", { titles });
      set((state) => ({ todos: [...state.todos, ...newTodos] }));
    } catch (err) {
      set({ error: String(err) });
    }
  },

  completeTodo: async (id: string) => {
    try {
      await invoke("complete_todo", { id });
      set((state) => {
        const completed = state.todos.find((t) => t.id === id);
        const filtered = state.todos.filter((t) => t.id !== id);
        return {
          todos: filtered,
          doneTodos: completed
            ? [{ ...completed, completed: true }, ...state.doneTodos]
            : state.doneTodos,
        };
      });
    } catch (err) {
      set({ error: String(err) });
    }
  },

  deleteTodo: async (id: string) => {
    try {
      await invoke("delete_todo", { id });
      set((state) => ({
        todos: state.todos.filter((t) => t.id !== id),
        doneTodos: state.doneTodos.filter((t) => t.id !== id),
      }));
    } catch (err) {
      set({ error: String(err) });
    }
  },

  editTodo: async (id: string, title: string, deadline?: string) => {
    try {
      await invoke("edit_todo", {
        id,
        title,
        deadline: deadline || null,
      });
      set((state) => ({
        todos: state.todos.map((t) =>
          t.id === id
            ? { ...t, title, deadline: deadline || null, updated_at: new Date().toISOString() }
            : t
        ),
      }));
    } catch (err) {
      set({ error: String(err) });
    }
  },
}));
