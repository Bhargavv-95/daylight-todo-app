
"use strict";

const API_URL = "https://daylight-todo-app-1.onrender.com/api/todos";
const taskForm = document.querySelector("#task-form");
const taskInput = document.querySelector("#task-input");
const taskList = document.querySelector("#task-list");
const emptyState = document.querySelector("#empty-state");
const emptyTitle = document.querySelector("#empty-title");
const emptyCopy = document.querySelector("#empty-copy");
const toast = document.querySelector("#toast");

const filterButtons = [...document.querySelectorAll(".filter-button")];

const counts = {
  total: document.querySelector("#total-count"),
  pending: document.querySelector("#pending-count"),
  completed: document.querySelector("#completed-count"),
  list: document.querySelector("#list-count"),
  listLabel: document.querySelector("#list-count-label"),
  allTab: document.querySelector("#all-tab-count"),
  pendingTab: document.querySelector("#pending-tab-count"),
  completedTab: document.querySelector("#completed-tab-count")
};

let toastTimeout;
let activeFilter = "all";
let tasks = [];

// Load tasks from MongoDB
async function loadTasks() {
  try {
    const response = await fetch(API_URL);

    if (!response.ok) throw new Error("Could not load tasks");

    const data = await response.json();

    tasks = data.map(todo => ({
      id: todo._id,
      text: todo.title,
      completed: todo.completed
    }));

    render();
  } catch (error) {
    console.error(error);
    showToast("Could not connect to backend");
  }
}

// Today's date
document.querySelector("#today-date").textContent =
  new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric"
  }).format(new Date());

// Add task
taskForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const text = taskInput.value.trim();

  if (!text) {
    taskInput.focus();
    return;
  }

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: text })
    });

    if (!response.ok) throw new Error("Task could not be added");

    taskInput.value = "";
    await loadTasks();
    taskInput.focus();
    showToast("Task added successfully");
  } catch (error) {
    console.error(error);
    showToast("Could not add task");
  }
});

// Filters
filterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;

    filterButtons.forEach((filterButton) => {
      const isActive = filterButton === button;
      filterButton.classList.toggle("is-active", isActive);
      filterButton.setAttribute("aria-pressed", String(isActive));
    });

    render();
  });
});

// Task actions
taskList.addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const row = button.closest("[data-task-id]");
  if (!row) return;

  const task = tasks.find(item => item.id === row.dataset.taskId);
  if (!task) return;

  try {
    switch (button.dataset.action) {
      case "toggle": {
        const response = await fetch(`${API_URL}/${task.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ completed: !task.completed })
        });

        if (!response.ok) throw new Error("Update failed");

        await loadTasks();
        showToast("Task status updated");
        break;
      }

      case "edit":
        beginEdit(row, task);
        break;

      case "delete": {
        const response = await fetch(`${API_URL}/${task.id}`, {
          method: "DELETE"
        });

        if (!response.ok) throw new Error("Delete failed");

        await loadTasks();
        showToast("Task deleted");
        break;
      }

      case "save-edit":
        await saveEdit(row, task);
        break;

      case "cancel-edit":
        render();
        break;
    }
  } catch (error) {
    console.error(error);
    showToast("Operation failed");
  }
});

// Keyboard actions
taskList.addEventListener("keydown", (event) => {
  if (event.target.matches(".task-edit-input") && event.key === "Enter") {
    event.preventDefault();
    event.target.closest("[data-task-id]")
      .querySelector('[data-action="save-edit"]').click();
  }

  if (event.target.matches(".task-edit-input") && event.key === "Escape") {
    render();
  }
});

// Render tasks
function render() {
  const completedCount = tasks.filter(task => task.completed).length;
  const pendingCount = tasks.length - completedCount;

  const visibleTasks = tasks.filter(task => {
    if (activeFilter === "pending") return !task.completed;
    if (activeFilter === "completed") return task.completed;
    return true;
  });

  counts.total.textContent = tasks.length;
  counts.pending.textContent = pendingCount;
  counts.completed.textContent = completedCount;
  counts.list.textContent = tasks.length;
  counts.listLabel.textContent = tasks.length === 1 ? "task" : "tasks";
  counts.allTab.textContent = tasks.length;
  counts.pendingTab.textContent = pendingCount;
  counts.completedTab.textContent = completedCount;

  taskList.replaceChildren(...visibleTasks.map(createTaskRow));
  emptyState.hidden = visibleTasks.length > 0;

  if (activeFilter === "pending") {
    emptyTitle.textContent = "All caught up";
    emptyCopy.textContent = "There are no pending tasks right now.";
  } else if (activeFilter === "completed") {
    emptyTitle.textContent = "Your wins will show up here";
    emptyCopy.textContent = "Complete a task and it’ll be waiting here.";
  } else {
    emptyTitle.textContent = "A fresh start";
    emptyCopy.textContent = "Add your first task and make today yours.";
  }
}

// Create task row
function createTaskRow(task) {
  const row = document.createElement("li");
  row.className = `task-row${task.completed ? " is-completed" : ""}`;
  row.dataset.taskId = task.id;

  const main = document.createElement("div");
  main.className = "task-main";

  const completeButton = document.createElement("button");
  completeButton.className = "complete-button";
  completeButton.type = "button";
  completeButton.dataset.action = "toggle";
  completeButton.setAttribute("aria-label", "Complete task");
  completeButton.setAttribute("aria-pressed", String(task.completed));

  const checkmark = document.createElement("span");
  checkmark.textContent = "✓";
  completeButton.append(checkmark);

  const text = document.createElement("p");
  text.className = "task-text";
  text.textContent = task.text;

  main.append(completeButton, text);

  const actions = document.createElement("div");
  actions.className = "task-actions";

  actions.append(
    createActionButton("edit", "Edit task", "✎", "icon-button"),
    createActionButton("delete", "Delete task", "⌫", "icon-button delete-button")
  );

  row.append(main, actions);
  return row;
}

// Create buttons
function createActionButton(action, label, icon, className) {
  const button = document.createElement("button");
  button.className = className;
  button.type = "button";
  button.dataset.action = action;
  button.setAttribute("aria-label", label);
  button.textContent = icon;
  return button;
}

// Edit task
function beginEdit(row, task) {
  const main = row.querySelector(".task-main");
  const actions = row.querySelector(".task-actions");

  main.replaceChildren();
  actions.replaceChildren();

  const input = document.createElement("input");
  input.className = "task-edit-input";
  input.type = "text";
  input.maxLength = 180;
  input.value = task.text;
  input.setAttribute("aria-label", "Edit task");

  actions.append(
    createActionButton("save-edit", "Save task", "Save", "edit-save"),
    createActionButton("cancel-edit", "Cancel editing", "Cancel", "edit-cancel")
  );

  main.append(input);
  input.focus();
  input.select();
}

// Save edited task to MongoDB
async function saveEdit(row, task) {
  const input = row.querySelector(".task-edit-input");
  const text = input.value.trim();

  if (!text) {
    input.setCustomValidity("A task cannot be empty.");
    input.reportValidity();
    input.focus();
    return;
  }

  const response = await fetch(`${API_URL}/${task.id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: text })
  });

  if (!response.ok) throw new Error("Edit failed");

  await loadTasks();
  showToast("Task updated");
}

// Toast message
function showToast(message) {
  toast.textContent = message;
  toast.classList.add("is-visible");

  window.clearTimeout(toastTimeout);

  toastTimeout = window.setTimeout(() => {
    toast.classList.remove("is-visible");
  }, 2400);
}

// Start application
loadTasks();
