import { useEffect } from "react";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import { WidgetWindow } from "./components/WidgetWindow";
import { PanelWindow } from "./components/PanelWindow";
import { ModalWindow } from "./components/ModalWindow";
import { useTodoStore } from "./store/useTodoStore";

function App() {
  const fetchTodos = useTodoStore((s) => s.fetchTodos);
  const label = getCurrentWebviewWindow().label;

  useEffect(() => {
    fetchTodos();
  }, [fetchTodos]);

  switch (label) {
    case "panel":
      return <PanelWindow />;
    case "modal":
      return <ModalWindow />;
    default:
      return <WidgetWindow />;
  }
}

export default App;
