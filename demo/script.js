const initialTodos = [
  {
    id: crypto.randomUUID(),
    title: "准备产品 Demo 讲稿",
    deadline: "2026-05-21T14:00",
    completed: false,
  },
  {
    id: crypto.randomUUID(),
    title: "整理边记 V0.1 交互说明",
    deadline: "2026-05-21T17:30",
    completed: false,
  },
  {
    id: crypto.randomUUID(),
    title: "给桌面悬浮窗补一版动效",
    deadline: "2026-05-22T10:00",
    completed: false,
  },
  {
    id: crypto.randomUUID(),
    title: "检查快捷键唤起体验",
    deadline: "",
    completed: false,
  },
];

let todos = [...initialTodos];

const EDGE_VISIBLE_WIDTH = 68;
const WIDGET_EDGE_GAP = 22;
const WIDGET_COLLAPSED_HEIGHT = 68;

const todoWidget = document.querySelector("#todoWidget");
const collapsedWidget = document.querySelector("#collapsedWidget");
const nearestTodoTitleElement = document.querySelector("#nearestTodoTitle");
const todoCountElement = document.querySelector("#todoCount");
const focusTodoTitleElement = document.querySelector("#focusTodoTitle");
const focusTodoTimeElement = document.querySelector("#focusTodoTime");
const todoListElement = document.querySelector("#todoList");
const addTodoButton = document.querySelector("#addTodoButton");
const quickAddButton = document.querySelector("#quickAddButton");
const modalBackdrop = document.querySelector("#modalBackdrop");
const closeModalButton = document.querySelector("#closeModalButton");
const todoForm = document.querySelector("#todoForm");
const todoTitleInput = document.querySelector("#todoTitle");
const todoDeadlineInput = document.querySelector("#todoDeadline");

const dragState = {
  isDragging: false,
  offsetX: 0,
  offsetY: 0,
};

let expandTimer = 0;

/**
 * 转义用户输入，避免 Todo 文本被当作 HTML 插入页面。
 *
 * @param {string} value
 * @returns {string}
 *
 * @example
 * const safeTitle = escapeHtml("<script>");
 */
const escapeHtml = (value) => {
  const escapeMap = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;",
  };

  return value.replace(/[&<>"']/g, (char) => escapeMap[char]);
};

/**
 * 将数值限制在指定范围内，避免悬浮窗拖出可操作区域。
 *
 * @param {number} value
 * @param {number} min
 * @param {number} max
 * @returns {number}
 *
 * @example
 * const top = clamp(120, 24, 500);
 */
const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

/**
 * 根据当前位置设置悬浮窗坐标。
 *
 * @param {number} left
 * @param {number} top
 * @returns {void}
 *
 * @example
 * setWidgetPosition(800, 260);
 */
const setWidgetPosition = (left, top) => {
  todoWidget.style.left = `${left}px`;
  todoWidget.style.top = `${top}px`;
};

/**
 * 清除贴边隐藏状态，让悬浮窗恢复为可拖拽的完整收起态。
 *
 * @returns {void}
 *
 * @example
 * clearEdgeHiddenState();
 */
const clearEdgeHiddenState = () => {
  todoWidget.classList.remove("is-edge-hidden");
  todoWidget.removeAttribute("data-edge");
};

/**
 * 取消待执行的展开动作，避免鼠标刚移入就抢走拖拽。
 *
 * @returns {void}
 *
 * @example
 * clearExpandTimer();
 */
const clearExpandTimer = () => {
  window.clearTimeout(expandTimer);
  expandTimer = 0;
};

/**
 * 展开 Todo 面板。
 *
 * @returns {void}
 *
 * @example
 * expandWidget();
 */
const expandWidget = () => {
  if (dragState.isDragging) return;

  todoWidget.classList.add("is-expanded");
};

/**
 * 收起 Todo 面板，恢复为可拖拽悬浮窗。
 *
 * @returns {void}
 *
 * @example
 * collapseWidget();
 */
const collapseWidget = () => {
  clearExpandTimer();
  todoWidget.classList.remove("is-expanded");
};

/**
 * 鼠标停留片刻后再展开，给拖拽起手留出时间。
 *
 * @returns {void}
 *
 * @example
 * handleWidgetPointerEnter();
 */
const handleWidgetPointerEnter = () => {
  if (dragState.isDragging) return;

  clearExpandTimer();
  expandTimer = window.setTimeout(expandWidget, 360);
};

/**
 * 鼠标离开悬浮窗后自然收起。
 *
 * @returns {void}
 *
 * @example
 * handleWidgetPointerLeave();
 */
const handleWidgetPointerLeave = () => {
  if (dragState.isDragging) return;

  collapseWidget();
};

/**
 * 根据拖拽释放位置判断是否需要吸附到屏幕边缘。
 *
 * @returns {void}
 *
 * @example
 * snapWidgetToEdge();
 */
const snapWidgetToEdge = () => {
  const rect = todoWidget.getBoundingClientRect();
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  const maxTop = Math.max(WIDGET_EDGE_GAP, viewportHeight - WIDGET_COLLAPSED_HEIGHT - WIDGET_EDGE_GAP);
  const nextTop = clamp(rect.top, WIDGET_EDGE_GAP, maxTop);

  if (rect.left < 0) {
    todoWidget.classList.add("is-edge-hidden");
    todoWidget.dataset.edge = "left";
    setWidgetPosition(0, nextTop);
    return;
  }

  if (rect.right > viewportWidth) {
    todoWidget.classList.add("is-edge-hidden");
    todoWidget.dataset.edge = "right";
    setWidgetPosition(viewportWidth - EDGE_VISIBLE_WIDTH, nextTop);
    return;
  }

  clearEdgeHiddenState();
  setWidgetPosition(
    clamp(rect.left, WIDGET_EDGE_GAP, viewportWidth - rect.width - WIDGET_EDGE_GAP),
    nextTop,
  );
};

/**
 * 开始拖拽收起态悬浮窗。
 *
 * @param {PointerEvent} event
 * @returns {void}
 *
 * @example
 * collapsedWidget.addEventListener("pointerdown", handleWidgetPointerDown);
 */
const handleWidgetPointerDown = (event) => {
  if (event.button !== 0 || !modalBackdrop.hidden) return;

  const isCollapsedTarget = Boolean(event.target.closest("#collapsedWidget"));
  const isHiddenEdge = todoWidget.classList.contains("is-edge-hidden");
  const isHiddenEdgeHandle =
    isHiddenEdge &&
    ((todoWidget.dataset.edge === "left" && event.clientX <= EDGE_VISIBLE_WIDTH) ||
      (todoWidget.dataset.edge === "right" && event.clientX >= window.innerWidth - EDGE_VISIBLE_WIDTH));

  if (!isCollapsedTarget && !isHiddenEdgeHandle) return;

  collapseWidget();

  const rect = todoWidget.getBoundingClientRect();
  clearEdgeHiddenState();
  setWidgetPosition(rect.left, rect.top);

  dragState.isDragging = true;
  dragState.offsetX = event.clientX - rect.left;
  dragState.offsetY = event.clientY - rect.top;

  event.preventDefault();
  todoWidget.classList.add("is-dragging");
  collapsedWidget.setPointerCapture(event.pointerId);
};

/**
 * 拖拽过程中同步悬浮窗位置。
 *
 * @param {PointerEvent} event
 * @returns {void}
 *
 * @example
 * collapsedWidget.addEventListener("pointermove", handleWidgetPointerMove);
 */
const handleWidgetPointerMove = (event) => {
  if (!dragState.isDragging) return;

  event.preventDefault();
  setWidgetPosition(event.clientX - dragState.offsetX, event.clientY - dragState.offsetY);
};

/**
 * 结束拖拽并根据位置自动贴边隐藏。
 *
 * @param {PointerEvent} event
 * @returns {void}
 *
 * @example
 * collapsedWidget.addEventListener("pointerup", handleWidgetPointerUp);
 */
const handleWidgetPointerUp = (event) => {
  if (!dragState.isDragging) return;

  dragState.isDragging = false;
  todoWidget.classList.remove("is-dragging");
  collapsedWidget.releasePointerCapture(event.pointerId);
  snapWidgetToEdge();
};

/**
 * 窗口尺寸变化时保持隐藏态数量徽标贴在屏幕边缘。
 *
 * @returns {void}
 *
 * @example
 * window.addEventListener("resize", handleWindowResize);
 */
const handleWindowResize = () => {
  if (!todoWidget.classList.contains("is-edge-hidden")) {
    const rect = todoWidget.getBoundingClientRect();
    const maxTop = Math.max(WIDGET_EDGE_GAP, window.innerHeight - WIDGET_COLLAPSED_HEIGHT - WIDGET_EDGE_GAP);

    setWidgetPosition(
      clamp(rect.left, WIDGET_EDGE_GAP, window.innerWidth - rect.width - WIDGET_EDGE_GAP),
      clamp(rect.top, WIDGET_EDGE_GAP, maxTop),
    );
    return;
  }

  const rect = todoWidget.getBoundingClientRect();
  const maxTop = Math.max(WIDGET_EDGE_GAP, window.innerHeight - WIDGET_COLLAPSED_HEIGHT - WIDGET_EDGE_GAP);
  const nextTop = clamp(rect.top, WIDGET_EDGE_GAP, maxTop);

  if (todoWidget.dataset.edge === "right") {
    setWidgetPosition(window.innerWidth - EDGE_VISIBLE_WIDTH, nextTop);
    return;
  }

  setWidgetPosition(0, nextTop);
};

/**
 * 获取未完成 Todo，并优先按 deadline 从近到远排序。
 *
 * @returns {Array<{id: string, title: string, deadline: string, completed: boolean}>}
 *
 * @example
 * const activeTodos = getActiveTodos();
 */
const getActiveTodos = () => {
  return todos
    .filter((todo) => !todo.completed)
    .sort((currentTodo, nextTodo) => {
      if (!currentTodo.deadline) return 1;
      if (!nextTodo.deadline) return -1;

      return new Date(currentTodo.deadline).getTime() - new Date(nextTodo.deadline).getTime();
    });
};

/**
 * 将 deadline 转换成适合桌面小组件展示的短文案。
 *
 * @param {string} deadline
 * @returns {string}
 *
 * @example
 * const label = formatDeadline("2026-05-21T14:00");
 */
const formatDeadline = (deadline) => {
  if (!deadline) return "无 deadline";

  const date = new Date(deadline);
  const today = new Date();
  const isToday = date.toDateString() === today.toDateString();
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  const isTomorrow = date.toDateString() === tomorrow.toDateString();
  const time = date.toLocaleTimeString("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  if (isToday) return `今天 ${time}`;
  if (isTomorrow) return `明天 ${time}`;

  return date.toLocaleDateString("zh-CN", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
};

/**
 * 根据最新 Todo 数据刷新收起态、展开态与列表。
 *
 * @returns {void}
 *
 * @example
 * renderTodos();
 */
const renderTodos = () => {
  const activeTodos = getActiveTodos();
  const nearestTodo = activeTodos[0];

  todoCountElement.textContent = String(activeTodos.length);
  nearestTodoTitleElement.textContent = nearestTodo?.title || "今天没有待办";
  focusTodoTitleElement.textContent = nearestTodo?.title || "保持桌面清爽";
  focusTodoTimeElement.textContent = nearestTodo ? formatDeadline(nearestTodo.deadline) : "已清空";

  todoListElement.innerHTML = activeTodos
    .map(
      (todo) => {
        const safeTitle = escapeHtml(todo.title);

        return `
        <li class="todo-item" data-id="${todo.id}">
          <button class="todo-item__check" type="button" aria-label="完成 ${safeTitle}"></button>
          <div class="todo-item__content">
            <strong class="todo-item__title">${safeTitle}</strong>
            <span class="todo-item__meta">${formatDeadline(todo.deadline)}</span>
          </div>
        </li>
      `;
      },
    )
    .join("");
};

/**
 * 打开添加 Todo 弹窗，并聚焦输入框。
 *
 * @returns {void}
 *
 * @example
 * handleOpenModal();
 */
const handleOpenModal = () => {
  collapseWidget();
  modalBackdrop.hidden = false;
  todoTitleInput.focus();
};

/**
 * 关闭添加 Todo 弹窗并重置表单。
 *
 * @returns {void}
 *
 * @example
 * handleCloseModal();
 */
const handleCloseModal = () => {
  modalBackdrop.hidden = true;
  todoForm.reset();
};

/**
 * 添加 Todo 表单提交处理。
 *
 * @param {SubmitEvent} event
 * @returns {void}
 *
 * @example
 * todoForm.addEventListener("submit", handleSubmitTodo);
 */
const handleSubmitTodo = (event) => {
  event.preventDefault();

  const title = todoTitleInput.value.trim();
  if (!title) return;

  todos = [
    ...todos,
    {
      id: crypto.randomUUID(),
      title,
      deadline: todoDeadlineInput.value,
      completed: false,
    },
  ];

  renderTodos();
  handleCloseModal();
};

/**
 * 点击 Todo 圆点后标记完成，并播放轻微退出动效。
 *
 * @param {MouseEvent} event
 * @returns {void}
 *
 * @example
 * todoListElement.addEventListener("click", handleCompleteTodo);
 */
const handleCompleteTodo = (event) => {
  const checkButton = event.target.closest(".todo-item__check");
  if (!checkButton) return;

  const todoItem = checkButton.closest(".todo-item");
  const todoId = todoItem.dataset.id;
  todoItem.classList.add("is-done");

  window.setTimeout(() => {
    todos = todos.map((todo) => {
      if (todo.id !== todoId) return todo;

      return {
        ...todo,
        completed: true,
      };
    });

    renderTodos();
  }, 220);
};

/**
 * 处理键盘关闭弹窗行为。
 *
 * @param {KeyboardEvent} event
 * @returns {void}
 *
 * @example
 * document.addEventListener("keydown", handleDocumentKeyDown);
 */
const handleDocumentKeyDown = (event) => {
  if (event.key !== "Escape" || modalBackdrop.hidden) return;

  handleCloseModal();
};

addTodoButton.addEventListener("click", handleOpenModal);
quickAddButton.addEventListener("click", handleOpenModal);
closeModalButton.addEventListener("click", handleCloseModal);
todoForm.addEventListener("submit", handleSubmitTodo);
todoListElement.addEventListener("click", handleCompleteTodo);
todoWidget.addEventListener("pointerenter", handleWidgetPointerEnter);
todoWidget.addEventListener("pointerleave", handleWidgetPointerLeave);
todoWidget.addEventListener("focusin", expandWidget);
todoWidget.addEventListener("focusout", collapseWidget);
todoWidget.addEventListener("pointerdown", handleWidgetPointerDown);
collapsedWidget.addEventListener("pointermove", handleWidgetPointerMove);
collapsedWidget.addEventListener("pointerup", handleWidgetPointerUp);
collapsedWidget.addEventListener("pointercancel", handleWidgetPointerUp);
document.addEventListener("keydown", handleDocumentKeyDown);
window.addEventListener("resize", handleWindowResize);

modalBackdrop.addEventListener("click", (event) => {
  if (event.target !== modalBackdrop) return;

  handleCloseModal();
});

renderTodos();
