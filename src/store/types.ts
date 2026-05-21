export interface Todo {
  id: string;
  title: string;
  deadline: string | null;
  completed: boolean;
  created_at: string;
  updated_at: string;
}
