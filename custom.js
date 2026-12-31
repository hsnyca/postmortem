// Custom colour themes and the date picker.
const BUILT_IN = ["turquoise", "rose", "plum", "terracotta", "lime"];
const HEX = /^#[0-9a-f]{6}$/i;
const THEME_KEY = KEY + ".theme";

function mergeThemes(mine, theirs) {
  const out = new Map((mine || []).map((t) => [t.id, t]));
  for (const t of Array.isArray(theirs) ? theirs : []) {
    if (t && !out.has(String(t.id)) && [t.accent, t.bg, t.card].every((c) => HEX.test(c)))
      out.set(String(t.id), { id: String(t.id), name: String(t.name).slice(0, 24), accent: t.accent, bg: t.bg, card: t.card });
  }
  return [...out.values()];
}

// ---------- themes ----------
const light = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05);
const readable = (on) => (contrast(on, "#1f1e1d") > contrast(on, "#faf9f5") ? "#1f1e1d" : "#faf9f5");
const PROPS = ["--accent", "--on", "--bg", "--card", "--ink", "--muted", "--line", "color-scheme"];

function paint(t) {
  const root = document.documentElement;
  PROPS.forEach((p) => root.style.removeProperty(p));
  if (!t) return;
  const ink = readable(t.card);
  const values = [t.accent, readable(t.accent), t.bg, t.card, ink,
    `color-mix(in srgb, ${ink} 68%, ${t.card})`, `color-mix(in srgb, ${ink} 14%, ${t.card})`,
    ink === "#faf9f5" ? "dark" : "light"];
  PROPS.forEach((p, i) => root.style.setProperty(p, values[i]));
}

// Our own theme list: the browser's one cannot style the "Your themes" heading.
function themeMenu(open) {
  $("themeMenu").hidden = !open;
  $("themeBtn").setAttribute("aria-expanded", open);
}
function drawThemeMenu() {
  const select = $("theme");
  $("themeBtn").textContent = `${select.selectedOptions[0]?.text || ""} ▾`;
  const item = (o) => {
    const b = Object.assign(document.createElement("button"), { type: "button", textContent: o.text, className: o.value === select.value ? "on" : "" });
    b.dataset.v = o.value;
    return b;
  };
  $("themeMenu").replaceChildren(...[...select.children].flatMap((node) => node.tagName === "OPTGROUP"
    ? [Object.assign(document.createElement("p"), { textContent: node.label }), ...[...node.children].map(item)]
    : [item(node)]));
}
$("themeBtn").onclick = () => themeMenu($("themeMenu").hidden);
$("themeMenu").onclick = (e) => {
  const { v } = e.target.dataset;
  if (!v) return;
  $("theme").value = v;
  themeMenu(false);
  $("theme").dispatchEvent(new Event("change", { bubbles: true }));
};
addEventListener("click", (e) => { if (!e.composedPath().includes($("themePick"))) themeMenu(false); });
addEventListener("keydown", (e) => { if (e.key === "Escape") themeMenu(false); });

let current = "turquoise";
try { current = localStorage.getItem(THEME_KEY) || current; } catch {}
const custom = () => data.themes.find((t) => `custom:${t.id}` === current);

function applyTheme(value) {
  current = value;
  if (!BUILT_IN.includes(current) && !custom()) current = "turquoise";
  $("theme").querySelector("optgroup")?.remove();
  if (data.themes.length) {
    const group = document.createElement("optgroup");
    group.label = L("Your themes", "Temalarınız");
    data.themes.forEach((t) => group.append(new Option(t.name, `custom:${t.id}`)));
    $("theme").append(group);
  }
  $("theme").value = current;
  drawThemeMenu();
  document.documentElement.dataset.theme = current;
  paint(custom());
  $("editTheme").hidden = $("deleteTheme").hidden = !custom();
  try { localStorage.setItem(THEME_KEY, current); } catch {}
}

let editing = null;
const draft = () => ({ accent: $("cAccent").value, bg: $("cBg").value, card: $("cCard").value });
function preview() {
  const t = draft(), ink = readable(t.card);
  paint(t);
  const weak = contrast(ink, t.card) < 4.5 || contrast(ink, t.bg) < 4.5 || contrast(t.accent, t.card) < 3;
  $("themeWarn").textContent = weak ? L("Some text may be hard to read with these colours.", "Bu renklerle bazı yazılar zor okunabilir.") : "";
}
// Turns whatever is on screen now into a #rrggbb value for the colour pickers.
function onScreen(name) {
  const c = document.createElement("canvas").getContext("2d");
  c.fillStyle = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return c.fillStyle;
}
function openEditor(t) {
  editing = t;
  $("themeName").value = t?.name || "";
  $("cAccent").value = t?.accent || onScreen("--accent");
  $("cBg").value = t?.bg || onScreen("--bg");
  $("cCard").value = t?.card || onScreen("--card");
  $("themeDialog").showModal();
  preview();
}
$("theme").onchange = () => { applyTheme($("theme").value); render(); };
$("newTheme").onclick = () => openEditor(null);
$("editTheme").onclick = () => openEditor(custom());
$("deleteTheme").onclick = () => {
  const t = custom();
  if (!t || !confirm(L(`Delete the theme "${t.name}"?`, `"${t.name}" teması silinsin mi?`))) return;
  data.themes = data.themes.filter((x) => x !== t);
  save(); applyTheme("turquoise"); render();
};
// A browser putting back form values after a slow load can fire "input" with the pickers still at
// their default black, so only listen while the editor is open.
["cAccent", "cBg", "cCard"].forEach((id) => ($(id).oninput = () => { if ($("themeDialog").open) preview(); }));
$("cancelTheme").onclick = () => $("themeDialog").close();
$("themeDialog").onclose = () => { paint(custom()); render(); };
$("themeForm").onsubmit = (e) => {
  e.preventDefault();
  const t = { id: editing?.id || String(Date.now()), name: $("themeName").value.trim() || L("My theme", "Temam"), ...draft() };
  data.themes = editing ? data.themes.map((x) => (x.id === t.id ? t : x)) : [...data.themes, t];
  save();
  applyTheme(`custom:${t.id}`);
  $("themeDialog").close();
};

// ---------- calendar ----------
let field = null, view = new Date();
const nice = (v) => new Date(v + "T00:00").toLocaleDateString(locale(), { day: "numeric", month: "short", year: "numeric" });

function drawCalendar() {
  const y = view.getFullYear(), m = view.getMonth(), thisYear = new Date().getFullYear();
  const oldest = Object.values(demo || data.photos).reduce((a, p) => (p.date ? Math.min(a, +p.date.slice(0, 4)) : a), thisYear - 10);
  const months = Array.from({ length: 12 }, (_, i) => `<option value="${i}" ${i === m ? "selected" : ""}>${new Date(2000, i).toLocaleString(locale(), { month: "long" })}</option>`);
  const years = Array.from({ length: thisYear - oldest + 1 }, (_, i) => thisYear - i).map((v) => `<option ${v === y ? "selected" : ""}>${v}</option>`);
  const blanks = (new Date(y, m, 1).getDay() + 6) % 7; // weeks start on Monday
  let days = L(["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"], ["Pt", "Sa", "Ça", "Pe", "Cu", "Ct", "Pz"]).map((d) => `<span class="muted">${d}</span>`).join("") + "<span></span>".repeat(blanks);
  for (let d = 1; d <= new Date(y, m + 1, 0).getDate(); d++) {
    const v = iso(new Date(y, m, d));
    days += `<button type="button" data-day="${v}" class="${v === field.value ? "on" : ""} ${v === iso(new Date()) ? "today" : ""}">${d}</button>`;
  }
  $("calendar").innerHTML = `<div class="cal-head"><button type="button" data-step="-1" aria-label="${L("Previous month", "Önceki ay")}">←</button>
    <select id="calMonth" aria-label="${L("Month", "Ay")}">${months.join("")}</select><select id="calYear" aria-label="${L("Year", "Yıl")}">${years.join("")}</select>
    <button type="button" data-step="1" aria-label="${L("Next month", "Sonraki ay")}">→</button></div>
    <div class="cal-grid">${days}</div><button type="button" data-clear>${L("Clear", "Temizle")}</button>`;
}
function setDate(value) {
  field.value = value;
  field.textContent = value ? nice(value) : /from$/i.test(field.id) ? L("From", "Başlangıç") : L("To", "Bitiş");
  $("calendar").hidden = true;
  render();
  window.onData?.();
  window.onDatePicked?.();
}
["from", "to"].forEach((id) => ($(id).onclick = () => {
  if (!$("calendar").hidden && field === $(id)) { $("calendar").hidden = true; return; }
  field = $(id);
  view = field.value ? new Date(field.value + "T00:00") : new Date();
  drawCalendar();
  $("calendar").hidden = false;
}));
$("calendar").onclick = (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.day) setDate(b.dataset.day);
  else if ("clear" in b.dataset) setDate("");
  else { view = new Date(view.getFullYear(), view.getMonth() + +b.dataset.step, 1); drawCalendar(); }
};
$("calendar").onchange = () => { view = new Date(+$("calYear").value, +$("calMonth").value, 1); drawCalendar(); };
// composedPath still includes the calendar after its buttons have been redrawn.
addEventListener("click", (e) => { if (!e.composedPath().some((el) => el === $("custom") || el === $("eraseDates"))) $("calendar").hidden = true; });
addEventListener("keydown", (e) => { if (e.key === "Escape") $("calendar").hidden = true; });

// Themes can disappear or arrive when data is erased or restored.
const sideReset = window.onReset;
window.onReset = () => { sideReset(); applyTheme(current); render(); };
applyTheme(current);
render();
