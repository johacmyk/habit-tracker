// Habit Tracker – Logik
// Daten liegen nur im localStorage dieses Browsers (keine persönlichen Daten).

const STORAGE_KEY = "habit-tracker.habits";
const VIEW_KEY = "habit-tracker.view";
const TAB_KEY = "habit-tracker.tab";
const TABS = ["history", "habits"];
const NOTE_MAX = 140;

const WEEKDAYS = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
const MONTHS = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli",
  "August", "September", "Oktober", "November", "Dezember"];
const MONTHS_SHORT = ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"];

// Die drei Bewertungen: g = Gut (grün), y = Teils (gelb), r = Nicht (rot)
const RATINGS = {
  g: { label: "Gut", symbol: "✓", word: "gut" },
  y: { label: "Teils", symbol: "~", word: "teilweise" },
  r: { label: "Nicht", symbol: "✕", word: "nicht geschafft" },
};
// Reihenfolge beim Antippen: leer → Gut → Teils → Nicht → leer
const CYCLE = { "": "g", g: "y", y: "r", r: "" };

// ---------- Elemente ----------

const form = document.getElementById("habit-form");
const nameInput = document.getElementById("habit-name");
const descriptionInput = document.getElementById("habit-description");
const periodSelect = document.getElementById("habit-period");
const formError = document.getElementById("form-error");
const habitView = document.getElementById("habit-view");
const emptyState = document.getElementById("empty-state");
const manageList = document.getElementById("manage-list");
const manageEmpty = document.getElementById("manage-empty");
const toast = document.getElementById("toast");
const tabButtons = document.querySelectorAll('[role="tab"]');

const viewButtons = document.querySelectorAll("[data-view]");
const prevBtn = document.getElementById("prev-period");
const nextBtn = document.getElementById("next-period");
const thisBtn = document.getElementById("this-period");
const periodLabel = document.getElementById("period-label");
const todaySummary = document.getElementById("today-summary");

const dialog = document.getElementById("day-dialog");
const dialogTitle = document.getElementById("dialog-title");
const dialogHabit = document.getElementById("dialog-habit");
const noteInput = document.getElementById("day-note");
const noteCount = document.getElementById("note-count");

// ---------- Zustand ----------

let habits = loadHabits();
let view = loadView();  // "week" | "month" | "year"
let tab = loadTab();    // "history" | "habits"
let offset = 0;         // 0 = aktuelle Woche/Monat/Jahr, -1 = davor, ...
let dialogState = null; // { habitId, key }

// ---------- Datum-Hilfen ----------

// Lokales Datum als "JJJJ-MM-TT" (nicht UTC, sonst springt der Tag nachts).
function dateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parseKey(key) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function isDateKey(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function today() {
  const n = new Date();
  return new Date(n.getFullYear(), n.getMonth(), n.getDate());
}

function addDays(date, n) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + n);
}

// Montag der Woche, in der das Datum liegt.
function startOfWeek(date) {
  return addDays(date, -((date.getDay() + 6) % 7));
}

function longDate(date) {
  return date.toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

function shortDate(date) {
  return date.toLocaleDateString("de-DE", { day: "numeric", month: "short" });
}

function weekText(monday) {
  return `Woche ${shortDate(monday)} – ${shortDate(addDays(monday, 6))}`;
}

function plural(n, one, many) {
  return `${n} ${n === 1 ? one : many}`;
}

// Wöchentliche Gewohnheiten speichern ihre Bewertung unter dem Montag der Woche.
function entryKey(habit, date) {
  return habit.period === "weekly" ? dateKey(startOfWeek(date)) : dateKey(date);
}

function currentKey(habit) {
  return entryKey(habit, today());
}

// ---------- Speichern & Laden ----------

function makeId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

// Bringt gespeicherte Daten in die aktuelle Form – auch ältere Versionen
// (früher gab es nur "doneDates"; diese Tage werden zu "Gut").
function normalizeHabit(raw) {
  if (!raw || typeof raw !== "object" || typeof raw.name !== "string") return null;

  const entries = {};
  if (raw.entries && typeof raw.entries === "object") {
    for (const [key, value] of Object.entries(raw.entries)) {
      if (!isDateKey(key) || !value || typeof value !== "object") continue;
      const entry = {};
      if (RATINGS[value.r]) entry.r = value.r;
      if (typeof value.n === "string" && value.n.trim()) entry.n = value.n.trim().slice(0, NOTE_MAX);
      if (entry.r || entry.n) entries[key] = entry;
    }
  }
  if (Array.isArray(raw.doneDates)) {
    raw.doneDates.forEach((key) => {
      if (isDateKey(key) && !entries[key]) entries[key] = { r: "g" };
    });
  }

  let createdAt = isDateKey(raw.createdAt) ? raw.createdAt : dateKey(today());
  const earliest = Object.keys(entries).sort()[0];
  if (earliest && earliest < createdAt) createdAt = earliest;

  return {
    id: typeof raw.id === "string" && raw.id ? raw.id : makeId(),
    name: raw.name,
    description: typeof raw.description === "string" ? raw.description : "",
    period: raw.period === "weekly" ? "weekly" : "daily",
    createdAt,
    entries,
  };
}

function loadHabits() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(data) ? data.map(normalizeHabit).filter(Boolean) : [];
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

function loadView() {
  try {
    const v = localStorage.getItem(VIEW_KEY);
    return ["week", "month", "year"].includes(v) ? v : "week";
  } catch {
    return "week";
  }
}

function saveView() {
  try {
    localStorage.setItem(VIEW_KEY, view);
  } catch {
    // egal – dann startet die App beim nächsten Mal in der Wochenansicht
  }
}

// Ohne Gewohnheiten startet die App im Reiter "Gewohnheiten", sonst im zuletzt gewählten.
function loadTab() {
  if (!habits.length) return "habits";
  try {
    const t = localStorage.getItem(TAB_KEY);
    return TABS.includes(t) ? t : "history";
  } catch {
    return "history";
  }
}

function saveTab() {
  try {
    localStorage.setItem(TAB_KEY, tab);
  } catch {
    // egal – dann startet die App beim nächsten Mal im Verlauf
  }
}

// ---------- Serie ----------

function isSuccess(entry) {
  return Boolean(entry && (entry.r === "g" || entry.r === "y"));
}

// Aktuelle Serie in Tagen bzw. Wochen. Grün und Gelb zählen.
// Ein einzelner verpasster Tag (bzw. Woche) wird verziehen, zwei hintereinander beenden die Serie.
// Der laufende Tag bzw. die laufende Woche zählt erst, wenn bewertet.
function currentStreak(habit) {
  const weekly = habit.period === "weekly";
  const step = weekly ? -7 : -1;
  const start = weekly ? startOfWeek(parseKey(habit.createdAt)) : parseKey(habit.createdAt);
  const nowKey = currentKey(habit);
  let count = 0;
  let misses = 0;
  for (let d = parseKey(nowKey); d >= start; d = addDays(d, step)) {
    const key = dateKey(d);
    const entry = habit.entries[key];
    if (isSuccess(entry)) {
      count++;
      misses = 0;
    } else if (key === nowKey && !(entry && entry.r)) {
      continue; // läuft noch
    } else {
      misses++;
      if (misses >= 2) break;
    }
  }
  return count;
}

// ---------- Aktionen ----------

function addHabit(name, description, period) {
  habits.push({
    id: makeId(),
    name,
    description,
    period: period === "weekly" ? "weekly" : "daily",
    createdAt: dateKey(today()),
    entries: {},
  });
  saveHabits();
  render();
}

// Setzt Bewertung und/oder Notiz. rating "" = keine Bewertung; undefined = unverändert.
function setEntry(habit, key, rating, note) {
  const entry = { ...(habit.entries[key] || {}) };
  if (rating !== undefined) {
    if (RATINGS[rating]) entry.r = rating;
    else delete entry.r;
  }
  if (note !== undefined) {
    const clean = note.trim().slice(0, NOTE_MAX);
    if (clean) entry.n = clean;
    else delete entry.n;
  }
  if (entry.r || entry.n) habit.entries[key] = entry;
  else delete habit.entries[key];
  if (key < habit.createdAt) habit.createdAt = key; // nachträglich bewertet
  saveHabits();
}

// Antippen eines Feldes: nächste Farbe.
function cycleRating(id, key) {
  const habit = habits.find((h) => h.id === id);
  if (!habit || key > currentKey(habit)) return;
  const current = (habit.entries[key] && habit.entries[key].r) || "";
  setEntry(habit, key, CYCLE[current]);
  render();
  focusAfterRender(`[data-action="cycle"][data-habit="${id}"][data-key="${key}"]`);
}

function deleteHabit(id) {
  const habit = habits.find((h) => h.id === id);
  if (!habit) return;
  if (!confirm(`„${habit.name}“ wirklich löschen? Der Verlauf geht dabei verloren.`)) return;
  const index = habits.indexOf(habit);
  habits = habits.filter((h) => h.id !== id);
  saveHabits();
  render();
  showToast(`„${habit.name}“ gelöscht`);
  // Fokus auf den nächsten Löschen-Knopf, sonst ins Namensfeld.
  const next = habits[Math.min(index, habits.length - 1)];
  if (next) focusAfterRender(`[data-action="delete"][data-habit="${next.id}"]`);
  else nameInput.focus();
}

// Kurze Meldung unten auf dem Bildschirm, verschwindet von selbst.
let toastTimer = null;
function showToast(text) {
  toast.textContent = text;
  toast.classList.add("is-visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("is-visible"), 3000);
}

function focusAfterRender(selector) {
  const el = document.querySelector(selector);
  if (el) el.focus();
}

// ---------- Dialog: Notiz für heute / diese Woche ----------

function openNoteDialog(habitId) {
  const habit = habits.find((h) => h.id === habitId);
  if (!habit) return;
  const key = currentKey(habit);
  const entry = habit.entries[key] || {};
  dialogState = { habitId, key };

  dialogTitle.textContent = habit.period === "weekly"
    ? `Diese Woche (${shortDate(parseKey(key))} – ${shortDate(addDays(parseKey(key), 6))})`
    : `Heute, ${shortDate(today())}`;
  dialogHabit.textContent = habit.name;
  noteInput.value = entry.n || "";
  updateNoteCount();

  dialog.returnValue = "";
  dialog.showModal();
}

function updateNoteCount() {
  noteCount.textContent = `${noteInput.value.length}/${NOTE_MAX}`;
}

noteInput.addEventListener("input", updateNoteCount);

// Schließen per Speichern, Abbrechen oder Escape-Taste.
dialog.addEventListener("close", () => {
  if (!dialogState) return;
  const { habitId, key } = dialogState;
  dialogState = null;
  if (dialog.returnValue === "save") {
    const habit = habits.find((h) => h.id === habitId);
    if (habit) setEntry(habit, key, undefined, noteInput.value);
    render();
  }
  focusAfterRender(`[data-action="note"][data-habit="${habitId}"]`);
});

// Klick auf den abgedunkelten Hintergrund schließt den Dialog.
dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close("cancel");
});

// ---------- Anzeige: Zeitraum ----------

function periodRange() {
  const t = today();
  if (view === "week") {
    const start = addDays(startOfWeek(t), offset * 7);
    return { start, end: addDays(start, 6) };
  }
  if (view === "month") {
    const start = new Date(t.getFullYear(), t.getMonth() + offset, 1);
    return { start, end: new Date(start.getFullYear(), start.getMonth() + 1, 0) };
  }
  const year = t.getFullYear() + offset;
  return { start: new Date(year, 0, 1), end: new Date(year, 11, 31) };
}

function daysInRange() {
  const { start, end } = periodRange();
  const days = [];
  for (let d = start; d <= end; d = addDays(d, 1)) days.push(d);
  return days;
}

function renderPeriodBar() {
  viewButtons.forEach((btn) => btn.setAttribute("aria-pressed", String(btn.dataset.view === view)));
  const { start, end } = periodRange();
  if (view === "week") {
    periodLabel.textContent = `${shortDate(start)} – ${shortDate(end)} ${end.getFullYear()}`;
  } else if (view === "month") {
    periodLabel.textContent = `${MONTHS[start.getMonth()]} ${start.getFullYear()}`;
  } else {
    periodLabel.textContent = String(start.getFullYear());
  }
  nextBtn.disabled = offset >= 0;
  thisBtn.disabled = offset === 0;
  const labels = {
    week: ["Vorherige Woche", "Nächste Woche"],
    month: ["Vorheriger Monat", "Nächster Monat"],
    year: ["Vorheriges Jahr", "Nächstes Jahr"],
  }[view];
  prevBtn.setAttribute("aria-label", labels[0]);
  nextBtn.setAttribute("aria-label", labels[1]);
}

function renderSummary() {
  const done = habits.filter((h) => isSuccess(h.entries[currentKey(h)])).length;
  todaySummary.textContent = habits.length ? `${done} von ${habits.length}` : "–";
}

// ---------- Anzeige: Bausteine ----------

// Ein antippbares Feld. Bei wöchentlichen Gewohnheiten steht es für die ganze Woche.
function makeCell(habit, date, variant, span = 1) {
  const weekly = habit.period === "weekly";
  const key = entryKey(habit, date);
  const nowKey = currentKey(habit);
  const entry = habit.entries[key];
  const r = entry && entry.r;
  const future = key > nowKey;

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = `cell cell-${variant}` + (r ? ` r-${r}` : "") +
    (key === nowKey ? " is-now" : "") + (entry && entry.n ? " has-note" : "");
  btn.dataset.action = "cycle";
  btn.dataset.habit = habit.id;
  btn.dataset.key = key;
  if (future) btn.disabled = true;

  const when = weekly ? weekText(parseKey(key)) : longDate(parseKey(key));
  const state = r ? RATINGS[r].word : future ? "liegt in der Zukunft" : "noch nicht bewertet";
  const label = `${habit.name}, ${when}: ${state}` + (entry && entry.n ? `. Notiz: ${entry.n}` : "");
  btn.setAttribute("aria-label", label);
  btn.title = label;

  if (variant !== "year") {
    // Breite Wochenfelder bekommen Text, schmale nur das Zeichen.
    if (weekly && span >= 3) {
      btn.textContent = r ? `${RATINGS[r].symbol} ${RATINGS[r].label}` : future ? "" : "Woche bewerten";
    } else {
      btn.textContent = r ? RATINGS[r].symbol : "";
    }
  }
  return btn;
}

// Name, Beschreibung, Serie und Notiz-Knopf (Löschen gibt es im Reiter "Gewohnheiten").
function makeNameBlock(habit) {
  const weekly = habit.period === "weekly";
  const wrap = document.createElement("div");
  wrap.className = "name-block";

  const title = document.createElement("span");
  title.className = "habit-name";
  title.textContent = habit.name;
  wrap.appendChild(title);

  if (habit.description) {
    const desc = document.createElement("span");
    desc.className = "habit-description";
    desc.textContent = habit.description;
    wrap.appendChild(desc);
  }

  const meta = document.createElement("span");
  meta.className = "habit-meta";
  const streak = currentStreak(habit);
  const streakText = streak > 0
    ? `🔥 ${plural(streak, weekly ? "Woche" : "Tag", weekly ? "Wochen" : "Tage")}`
    : "Noch keine Serie";
  meta.textContent = `${weekly ? "Wöchentlich" : "Täglich"} · ${streakText}`;
  wrap.appendChild(meta);

  const tools = document.createElement("span");
  tools.className = "row-tools";
  const entry = habit.entries[currentKey(habit)];
  const noteBtn = document.createElement("button");
  noteBtn.type = "button";
  noteBtn.className = "icon-btn" + (entry && entry.n ? " has-note-btn" : "");
  noteBtn.textContent = "📝";
  noteBtn.dataset.action = "note";
  noteBtn.dataset.habit = habit.id;
  const noteLabel = `Notiz für ${weekly ? "diese Woche" : "heute"}: ${habit.name}`;
  noteBtn.setAttribute("aria-label", noteLabel);
  noteBtn.title = noteLabel;
  tools.appendChild(noteBtn);
  wrap.appendChild(tools);

  return wrap;
}

// ---------- Anzeige: Tabelle (Woche / Monat) ----------

function renderTable() {
  const days = daysInRange();
  const tKey = dateKey(today());
  const variant = view === "week" ? "week" : "month";

  const scroll = document.createElement("div");
  scroll.className = `table-scroll table-${variant}`;
  const table = document.createElement("table");
  table.className = "habit-table";

  const caption = document.createElement("caption");
  caption.className = "visually-hidden";
  caption.textContent = `Bewertungen ${periodLabel.textContent}`;
  table.appendChild(caption);

  // Kopfzeile: Wochentag + Datum
  const thead = document.createElement("thead");
  const headRow = document.createElement("tr");
  const corner = document.createElement("th");
  corner.scope = "col";
  corner.className = "col-name";
  corner.textContent = "Gewohnheit";
  headRow.appendChild(corner);
  days.forEach((d) => {
    const th = document.createElement("th");
    th.scope = "col";
    th.className = "col-day" + (dateKey(d) === tKey ? " is-today" : "");
    const wd = document.createElement("span");
    wd.className = "wd";
    wd.textContent = WEEKDAYS[(d.getDay() + 6) % 7];
    const num = document.createElement("span");
    num.className = "num";
    num.textContent = dateKey(d) === tKey && view === "week" ? "Heute" : `${d.getDate()}.`;
    th.append(wd, num);
    headRow.appendChild(th);
  });
  thead.appendChild(headRow);
  table.appendChild(thead);

  // Eine Zeile pro Gewohnheit
  const tbody = document.createElement("tbody");
  habits.forEach((habit) => {
    const tr = document.createElement("tr");
    const th = document.createElement("th");
    th.scope = "row";
    th.className = "col-name";
    th.appendChild(makeNameBlock(habit));
    tr.appendChild(th);

    if (habit.period === "weekly") {
      // Ein Feld pro Woche, das über die zugehörigen Tage reicht.
      let i = 0;
      while (i < days.length) {
        const week = dateKey(startOfWeek(days[i]));
        let span = 0;
        while (i + span < days.length && dateKey(startOfWeek(days[i + span])) === week) span++;
        const td = document.createElement("td");
        td.colSpan = span;
        td.className = "td-week";
        td.appendChild(makeCell(habit, days[i], variant, span));
        tr.appendChild(td);
        i += span;
      }
    } else {
      days.forEach((d) => {
        const td = document.createElement("td");
        td.appendChild(makeCell(habit, d, variant));
        tr.appendChild(td);
      });
    }
    tbody.appendChild(tr);
  });
  table.appendChild(tbody);
  scroll.appendChild(table);
  return scroll;
}

// ---------- Anzeige: Jahr (Raster wie die Beitragsgrafik auf GitHub) ----------

function renderYearGrid(habit) {
  const { start, end } = periodRange();
  const wrap = document.createElement("div");
  wrap.className = "year-scroll";

  const months = document.createElement("div");
  months.className = "year-months";
  months.setAttribute("aria-hidden", "true");
  const grid = document.createElement("div");
  grid.className = "year-grid";

  let column = 0;
  for (let w = startOfWeek(start); w <= end; w = addDays(w, 7)) {
    column++;
    for (let i = 0; i < 7; i++) {
      const d = addDays(w, i);
      if (d < start || d > end) {
        const gap = document.createElement("span");
        gap.className = "year-gap";
        grid.appendChild(gap);
        continue;
      }
      const cell = makeCell(habit, d, "year");
      cell.tabIndex = -1; // 365 Tab-Stopps wären zu viel – Tastatur: Woche/Monat nutzen
      grid.appendChild(cell);
      if (d.getDate() === 1) {
        const label = document.createElement("span");
        label.textContent = MONTHS_SHORT[d.getMonth()];
        label.style.gridColumn = String(column);
        months.appendChild(label);
      }
    }
  }
  months.style.gridTemplateColumns = `repeat(${column}, 10px)`;
  wrap.append(months, grid);
  return wrap;
}

function renderYear() {
  const ul = document.createElement("ul");
  ul.className = "year-list";
  habits.forEach((habit) => {
    const li = document.createElement("li");
    li.className = "year-item";
    li.append(makeNameBlock(habit), renderYearGrid(habit));
    ul.appendChild(li);
  });
  return ul;
}

// ---------- Gesamt ----------

// ---------- Anzeige: Reiter "Gewohnheiten" (Liste zum Verwalten) ----------

function renderManage() {
  manageEmpty.hidden = habits.length > 0;
  manageList.innerHTML = "";
  habits.forEach((habit) => {
    const li = document.createElement("li");
    li.className = "manage-item";

    const text = document.createElement("div");
    text.className = "name-block";
    const title = document.createElement("span");
    title.className = "habit-name";
    title.textContent = habit.name;
    text.appendChild(title);
    if (habit.description) {
      const desc = document.createElement("span");
      desc.className = "habit-description";
      desc.textContent = habit.description;
      text.appendChild(desc);
    }
    const meta = document.createElement("span");
    meta.className = "habit-meta";
    meta.textContent = habit.period === "weekly" ? "Wöchentlich bewerten" : "Täglich bewerten";
    text.appendChild(meta);

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "btn btn-delete";
    delBtn.textContent = "🗑 Löschen";
    delBtn.dataset.action = "delete";
    delBtn.dataset.habit = habit.id;
    delBtn.setAttribute("aria-label", `Gewohnheit „${habit.name}“ löschen`);

    li.append(text, delBtn);
    manageList.appendChild(li);
  });
}

// ---------- Reiter ----------

function renderTabs() {
  tabButtons.forEach((btn) => {
    const active = btn.dataset.tab === tab;
    btn.setAttribute("aria-selected", String(active));
    btn.tabIndex = active ? 0 : -1; // nur der aktive Reiter ist per Tab-Taste erreichbar
    document.getElementById(btn.getAttribute("aria-controls")).hidden = !active;
  });
}

function setTab(next, focusTab = false) {
  if (!TABS.includes(next)) return;
  tab = next;
  saveTab();
  renderTabs();
  window.scrollTo(0, 0);
  if (focusTab) document.querySelector(`[role="tab"][data-tab="${tab}"]`).focus();
}

// ---------- Gesamt ----------

function render() {
  renderTabs();
  emptyState.hidden = habits.length > 0;
  renderPeriodBar();
  renderSummary();
  renderManage();
  habitView.innerHTML = "";
  if (!habits.length) return;
  habitView.appendChild(view === "year" ? renderYear() : renderTable());
}

// ---------- Ereignisse ----------

// Ein Klick-Empfänger für alle Knöpfe in Tabelle und Jahresansicht.
habitView.addEventListener("click", (event) => {
  const btn = event.target.closest("button[data-action]");
  if (!btn || btn.disabled) return;
  const id = btn.dataset.habit;
  if (btn.dataset.action === "cycle") cycleRating(id, btn.dataset.key);
  if (btn.dataset.action === "note") openNoteDialog(id);
});

manageList.addEventListener("click", (event) => {
  const btn = event.target.closest('button[data-action="delete"]');
  if (btn) deleteHabit(btn.dataset.habit);
});

// Reiter wechseln: Klick, oder Pfeiltasten / Pos1 / Ende in der Leiste.
tabButtons.forEach((btn) => {
  btn.addEventListener("click", () => setTab(btn.dataset.tab));
  btn.addEventListener("keydown", (event) => {
    const i = TABS.indexOf(btn.dataset.tab);
    const target = {
      ArrowRight: TABS[(i + 1) % TABS.length],
      ArrowLeft: TABS[(i - 1 + TABS.length) % TABS.length],
      Home: TABS[0],
      End: TABS[TABS.length - 1],
    }[event.key];
    if (!target) return;
    event.preventDefault();
    setTab(target, true);
  });
});

// "Gewohnheit anlegen" im leeren Verlauf springt zum Formular.
document.querySelector('[data-goto="habits"]').addEventListener("click", () => {
  setTab("habits");
  nameInput.focus();
});

viewButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    view = btn.dataset.view;
    offset = 0;
    saveView();
    render();
  });
});

prevBtn.addEventListener("click", () => {
  offset--;
  render();
});

nextBtn.addEventListener("click", () => {
  if (offset < 0) offset++;
  render();
  if (nextBtn.disabled) prevBtn.focus();
});

thisBtn.addEventListener("click", () => {
  offset = 0;
  render();
  prevBtn.focus();
});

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
  addHabit(name, description, periodSelect.value);
  form.reset();
  nameInput.focus();
  showToast(`„${name}“ angelegt – im Reiter „Verlauf“ bewerten`);
});

nameInput.addEventListener("input", () => {
  if (nameInput.value.trim()) showError(false);
});

render();
