// Habit Tracker – Logik
// Daten liegen nur im localStorage dieses Browsers (keine persönlichen Daten).

const STORAGE_KEY = "habit-tracker.habits";
const WEEKDAYS = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];

const form = document.getElementById("habit-form");
const nameInput = document.getElementById("habit-name");
const descriptionInput = document.getElementById("habit-description");
const formError = document.getElementById("form-error");
const list = document.getElementById("habit-list");
const emptyState = document.getElementById("empty-state");

let habits = loadHabits();

// ---------- Speichern & Laden ----------

function loadHabits() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function saveHabits() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(habits));
  } catch {
    // Speichern nicht möglich (z. B. Speicher voll) – App läuft trotzdem weiter.
  }
}

// ---------- Datum-Hilfen ----------

// Lokales Datum als "JJJJ-MM-TT" (nicht UTC, sonst springt der Tag nachts).
function dateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

// Die letzten 7 Tage, ältester zuerst, heute zuletzt.
function lastSevenDays() {
  const days = [];
  const today = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
    days.push(d);
  }
  return days;
}

// ---------- Aktionen ----------

function addHabit(name, description) {
  habits.push({
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
    name,
    description,
    doneDates: [],
  });
  saveHabits();
  render();
}

function toggleToday(id) {
  const habit = habits.find((h) => h.id === id);
  if (!habit) return;
  const today = dateKey(new Date());
  if (habit.doneDates.includes(today)) {
    habit.doneDates = habit.doneDates.filter((d) => d !== today);
  } else {
    habit.doneDates.push(today);
  }
  saveHabits();
  render();
  // Fokus auf dem Button lassen, damit Tastatur-Nutzer weitermachen können.
  const btn = list.querySelector(`[data-check="${id}"]`);
  if (btn) btn.focus();
}

function deleteHabit(id) {
  const habit = habits.find((h) => h.id === id);
  if (!habit) return;
  if (!confirm(`„${habit.name}“ wirklich löschen? Der Verlauf geht dabei verloren.`)) return;
  habits = habits.filter((h) => h.id !== id);
  saveHabits();
  render();
}

// ---------- Anzeige ----------

function render() {
  list.innerHTML = "";
  emptyState.hidden = habits.length > 0;

  const days = lastSevenDays();
  const todayKey = dateKey(new Date());

  habits.forEach((habit) => {
    const doneToday = habit.doneDates.includes(todayKey);

    const item = document.createElement("li");
    item.className = "habit";

    // Oberer Teil: Name, Beschreibung, Löschen
    const top = document.createElement("div");
    top.className = "habit-top";

    const text = document.createElement("div");
    const title = document.createElement("h3");
    title.className = "habit-name";
    title.textContent = habit.name;
    text.appendChild(title);
    if (habit.description) {
      const desc = document.createElement("p");
      desc.className = "habit-description";
      desc.textContent = habit.description;
      text.appendChild(desc);
    }

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "btn btn-delete";
    delBtn.textContent = "Löschen";
    delBtn.setAttribute("aria-label", `Gewohnheit „${habit.name}“ löschen`);
    delBtn.addEventListener("click", () => deleteHabit(habit.id));

    top.append(text, delBtn);

    // Unterer Teil: 7-Tage-Raster und Abhak-Button
    const bottom = document.createElement("div");
    bottom.className = "habit-bottom";

    const week = document.createElement("ol");
    week.className = "week";
    week.setAttribute("aria-label", "Letzte 7 Tage");

    days.forEach((day) => {
      const key = dateKey(day);
      const done = habit.doneDates.includes(key);
      const isToday = key === todayKey;

      const cell = document.createElement("li");
      cell.className = "day" + (done ? " is-done" : "") + (isToday ? " is-today" : "");

      const label = document.createElement("span");
      label.className = "day-label";
      label.textContent = isToday ? "Heute" : WEEKDAYS[day.getDay()];

      const box = document.createElement("span");
      box.className = "day-box";
      box.textContent = done ? "✓" : "";
      box.setAttribute("aria-hidden", "true");

      const sr = document.createElement("span");
      sr.className = "visually-hidden";
      sr.textContent = `${day.toLocaleDateString("de-DE")}: ${done ? "erledigt" : "nicht erledigt"}`;

      cell.append(label, box, sr);
      week.appendChild(cell);
    });

    const checkBtn = document.createElement("button");
    checkBtn.type = "button";
    checkBtn.className = "btn btn-check" + (doneToday ? " is-done" : "");
    checkBtn.dataset.check = habit.id;
    checkBtn.textContent = doneToday ? "✓ Heute erledigt" : "Heute abhaken";
    checkBtn.setAttribute("aria-pressed", String(doneToday));
    checkBtn.addEventListener("click", () => toggleToday(habit.id));

    bottom.append(week, checkBtn);
    item.append(top, bottom);
    list.appendChild(item);
  });
}

// ---------- Formular ----------

function showError(show) {
  formError.hidden = !show;
  nameInput.classList.toggle("invalid", show);
  nameInput.setAttribute("aria-invalid", String(show));
}

// Enter in einem der Felder schickt das Formular ab (Standardverhalten von <form>).
form.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = nameInput.value.trim();
  const description = descriptionInput.value.trim();

  if (!name) {
    showError(true);
    nameInput.focus();
    return;
  }

  showError(false);
  addHabit(name, description);
  form.reset();
  nameInput.focus();
});

nameInput.addEventListener("input", () => {
  if (nameInput.value.trim()) showError(false);
});

render();
