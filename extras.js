// Optional ideas and memories, and the bottom bar (a swipe-in panel on phones).
let show = { ideas: true, memories: true };
try { show = { ...show, ...JSON.parse(localStorage.getItem(KEY + ".show")) }; } catch {}
const asked = new Set(); // explain an empty result only after a button was pressed

// Suggestions come from your own habits. They are invitations, not corrections.
function ideas() {
  const all = Object.values(demo || data.photos);
  const month = iso(new Date(Date.now() - 30 * 864e5));
  const recent = all.filter((p) => p.date >= month);
  const set = recent.length >= 10 ? recent : all;
  const when = set === recent ? "this month" : "so far";
  const zaman = set === recent ? "Bu ay" : "Şimdiye kadar";
  if (set.length < 10) return [];
  const camera = set.filter((p) => typeOf(p) === "camera");
  const out = [];
  const habit = (values) => {
    const c = counts(values.filter((v) => v != null));
    const total = c.reduce((n, [, k]) => n + k, 0);
    return c.length > 1 ? { top: c[0][0], other: c[1][0], share: Math.round((100 * c[0][1]) / total) } : null;
  };
  const focal = habit(camera.map((p) => p.focal));
  if (focal) out.push(L(`${focal.share}% of your camera shots ${when} were at ${focal.top} mm. Fancy a walk at ${focal.other} mm?`, `${zaman} kamera karelerinizde en sık odak uzaklığı ${focal.top} mm (%${focal.share}). ${focal.other} mm ile bir yürüyüşe ne dersiniz?`));
  const aperture = habit(camera.map((p) => p.aperture));
  if (aperture) out.push(L(`f/${aperture.top} led your camera shots ${when} (${aperture.share}%). Try a few frames at f/${aperture.other}.`, `${zaman} kamera karelerinizde en sık diyafram f/${aperture.top} (%${aperture.share}). Birkaç kare de f/${aperture.other} ile deneyin.`));
  const block = habit(set.map((p) => (p.hour == null ? null : Math.floor(p.hour / 3) * 3)));
  if (block) out.push(L(`You often shoot around ${String(block.top + 1).padStart(2, "0")}:00. How about ${block.top >= 12 ? "a morning" : "an evening"} walk?`, `Sık sık saat ${String(block.top + 1).padStart(2, "0")}:00 civarında çekiyorsunuz. Bir de ${block.top >= 12 ? "sabah" : "akşam"} yürüyüşüne ne dersiniz?`));
  return out;
}

window.onExtras = () => {
  remindBackup();
  const list = show.ideas ? ideas() : [];
  const idea = $("idea");
  // One idea a day, so it does not change under your eyes.
  idea.textContent = list.length ? list[Math.floor(Date.now() / 864e5) % list.length]
    : L("No idea yet. It takes at least 10 photos with some variety in their settings.", "Henüz fikir yok. Ayarları biraz çeşitli en az 10 fotoğraf gerekiyor.");
  idea.hidden = !show.ideas || (!list.length && !asked.has("ideas") && !Object.keys((demo || data.photos)).length);
  const memory = $("onThisDay");
  if (!show.memories) memory.hidden = true;
  // With photos loaded, a switched-on line always says something.
  else if (memory.hidden && (asked.has("memories") || Object.keys((demo || data.photos)).length)) {
    memory.textContent = L("No photos from this time in earlier years yet.", "Önceki yıllarda bu zamandan henüz fotoğraf yok.");
    memory.hidden = false;
  }
  $("showIdeas").setAttribute("aria-pressed", show.ideas);
  $("showMemories").setAttribute("aria-pressed", show.memories);
};

for (const [id, key] of [["showIdeas", "ideas"], ["showMemories", "memories"]]) {
  $(id).onclick = () => {
    show[key] = !show[key];
    asked.add(key);
    try { localStorage.setItem(KEY + ".show", JSON.stringify(show)); } catch {}
    render();
    if (show[key]) { drawer(false); blend(() => $(key === "ideas" ? "idea" : "onThisDay").scrollIntoView({ block: "nearest" })); }
  };
}

// ---------- phone drawer ----------
function drawer(open) {
  document.body.classList.toggle("drawer-open", open);
  $("shade").hidden = !open;
  $("menu").setAttribute("aria-expanded", open);
}
$("menu").onclick = () => drawer(true);
$("shade").onclick = () => drawer(false);
addEventListener("keydown", (e) => { if (e.key === "Escape") drawer(false); });
$("newTheme").addEventListener("click", () => drawer(false));
$("editTheme").addEventListener("click", () => drawer(false));
$("version").addEventListener("click", () => drawer(false));
$("showLegend").onclick = () => { drawer(false); $("legend").showModal(); $("legend").querySelector(".log-list").scrollTop = 0; $("showLegend").setAttribute("aria-pressed", true); };
$("legend").addEventListener("close", () => $("showLegend").setAttribute("aria-pressed", false));
$("restore").addEventListener("change", () => {
  drawer(false);
  setTimeout(() => $("status").scrollIntoView({ block: "center" }), 300);
});

// Swipe left to open, right to close. Starting anywhere avoids the phone's own edge gestures.
let start = null;
addEventListener("touchstart", (e) => {
  const busy = e.target.closest("input, textarea, select, dialog, #calendar, #chart");
  start = busy || e.touches.length > 1 ? null : [e.touches[0].clientX, e.touches[0].clientY];
}, { passive: true });
addEventListener("touchend", (e) => {
  if (!start || innerWidth >= 760) return;
  const dx = e.changedTouches[0].clientX - start[0], dy = e.changedTouches[0].clientY - start[1];
  if (Math.abs(dx) > 80 && Math.abs(dx) > 2 * Math.abs(dy)) drawer(dx < 0);
}, { passive: true });

// Keep the last part of the page clear of the bar, whatever its height.
new ResizeObserver(() => {
  document.body.style.paddingBottom = innerWidth < 760 ? "72px" : `${$("bar").offsetHeight}px`;
}).observe($("bar"));
render();

// ---------- welcome ----------
const welcome = () => { $("welcome").showModal(); };
$("showWelcome").onclick = () => { $("legend").close(); welcome(); };
$("welcome").addEventListener("close", () => { try { localStorage.setItem(KEY + ".welcomed", "1"); } catch {} });
ready.then(() => { try { if (!localStorage.getItem(KEY + ".welcomed") && !Object.keys(data.photos).length) welcome(); } catch {} });

// ---------- backup reminder ----------
function backupState(change) {
  let state = {};
  try { state = JSON.parse(localStorage.getItem(KEY + ".backup")) || {}; } catch {}
  if (change) try { localStorage.setItem(KEY + ".backup", JSON.stringify(Object.assign(state, change))); } catch {}
  return state;
}
function remindBackup() {
  const count = Object.keys(data.photos).length, now = Date.now(), DAY = 864e5;
  let state = backupState();
  if (count && !state.first) state = backupState({ first: now });
  const due = !demo && count > 0 && now > (state.later || 0) &&
    (state.at ? now - state.at > 30 * DAY && count !== state.count : now - state.first > 7 * DAY);
  $("backupLine").hidden = !due;
}
const backedUp = () => { backupState({ at: Date.now(), count: Object.keys(data.photos).length, later: 0 }); remindBackup(); };
$("backup").addEventListener("click", backedUp);
$("backupNow").onclick = () => $("backup").click();
$("backupLater").onclick = () => { backupState({ later: Date.now() + 7 * 864e5 }); remindBackup(); };
remindBackup();

// ---------- which changes dissolve ----------
// Only changes the person asked for; timers and resizing stay silent.
const tapped = () => ["click", "change", "submit", "keydown"].includes(window.event?.type);
const asTapped = (draw) => (...args) => (tapped() ? blend(() => draw(...args)) : draw(...args));
render = asTapped(render);
renderRange = asTapped(renderRange);
renderQuests = asTapped(renderQuests);
showQuest = asTapped(showQuest);
showNote = asTapped(showNote);
window.onData = renderRange;
// Panels that open and close (Devices, Completed, Other).
addEventListener("click", (e) => {
  const summary = e.target.closest("summary");
  if (!motion || !document.startViewTransition || !summary) return;
  e.preventDefault();
  blend(() => (summary.parentElement.open = !summary.parentElement.open));
});

// ---------- language and animation buttons ----------
const languageButton = () => ($("language").textContent = L("Türkçe", "English")); // names the other one
languageButton();
$("language").onclick = () => {
  lang = L("tr", "en");
  try { localStorage.setItem(KEY + ".lang", lang); } catch {}
  blend(() => {
    applyLanguage();
    languageButton();
    $("status").textContent = "";
    for (const id of ["from", "to"]) $(id).textContent = $(id).value ? nice($(id).value) : $(id).textContent;
    applyTheme(current);
    nameSample();
    render();
    renderQuests();
    renderRange();
    showNote();
    tick();
    showWeather();
    if (spotAll.length) showSpots(); else setSpots();
  });
};
$("motion").onclick = () => {
  setMotion(!motion);
  try { localStorage.setItem(KEY + ".motion", motion ? "on" : "off"); } catch {}
};

// ---------- erase data ----------
const eraseBoxes = () => [...document.querySelectorAll("#eraseDialog [data-erase]")];
const ticked = (what) => document.querySelector(`#eraseDialog [data-erase="${what}"]`).checked;

// One tick box per saved device, all ticked at first.
function listEraseDevices() {
  const found = counts(Object.values(data.photos).map((p) => p.device));
  $("eraseDevices").innerHTML = !found.length ? "" : `<p class="muted small">${L("From these devices:", "Şu cihazlardan:")}</p>` +
    found.map(([d, n]) => `<label class="pick"><input type="checkbox" data-which="${esc(d)}" checked> <span>${esc(deviceName(d))} <span class="muted">${n}</span></span></label>`).join("");
}
const deviceBoxes = () => [...document.querySelectorAll("#eraseDevices input")];
const droppedDevices = () => new Set(deviceBoxes().filter((b) => !b.checked).map((b) => b.dataset.which));

// The saved photos that fall in the chosen period. Undated ones only go with "All photos".
function photosToErase() {
  const when = $("eraseWhen").value, now = new Date(), today = iso(now);
  const back = (days) => iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() - days));
  const year = iso(new Date(now.getFullYear(), now.getMonth() - 11, 1)); // the same as 1Y
  let from = $("eraseFrom").value, to = $("eraseTo").value;
  if (from && to && from > to) [from, to] = [to, from];
  const fits = {
    all: () => true, today: (d) => d === today, week: (d) => d >= back(6), month: (d) => d >= back(29),
    year: (d) => d >= year, older: (d) => d && d < year,
    dates: (d) => Boolean(d && (from || to)) && (!from || d >= from) && (!to || d <= to),
  }[when];
  const skip = droppedDevices();
  return Object.keys(data.photos).filter((id) => !skip.has(data.photos[id].device) && fits(data.photos[id].date));
}

function eraseState() {
  $("erasePhotos").hidden = !ticked("photos");
  $("eraseDates").hidden = $("eraseWhen").value !== "dates";
  if ($("eraseDates").hidden) $("calendar").hidden = true;
  const n = photosToErase().length;
  const total = Object.keys(data.photos).length;
  $("eraseCount").textContent = total ? L(`${n} of ${total} saved photos`, `${total} kayıtlı fotoğrafın ${n} tanesi`)
    : L("No saved photos yet, so no devices to choose. Sample data is never saved.", "Henüz kayıtlı fotoğraf yok, bu yüzden seçilecek cihaz da yok. Örnek veriler kaydedilmez.");
  $("eraseEvery").checked = eraseBoxes().every((b) => b.checked) && $("eraseWhen").value === "all" && !droppedDevices().size;
  $("eraseGo").disabled = !eraseBoxes().some((b) => b.checked && (b.dataset.erase !== "photos" || n));
}
window.onDatePicked = () => { if ($("eraseDialog").open) eraseState(); };

$("clear").onclick = () => {
  drawer(false);
  eraseBoxes().forEach((b) => (b.checked = false));
  $("eraseWhen").value = "all";
  listEraseDevices();
  for (const [id, label] of [["eraseFrom", L("From", "Başlangıç")], ["eraseTo", L("To", "Bitiş")]]) { $(id).value = ""; $(id).textContent = label; }
  eraseState();
  $("eraseDialog").showModal();
};
$("eraseDialog").addEventListener("change", (e) => {
  if (e.target.id === "eraseEvery") { eraseBoxes().forEach((b) => (b.checked = e.target.checked)); $("eraseWhen").value = "all"; deviceBoxes().forEach((b) => (b.checked = true)); }
  if (!e.target.closest("#calendar")) blend(eraseState); // the extra choices fade in and out
});
// The themed calendar is shared: it moves into this window for the two dates, then back.
for (const id of ["eraseFrom", "eraseTo"]) {
  $(id).onclick = () => blend(() => {
    const calendar = $("calendar");
    if (!calendar.hidden && field === $(id)) { calendar.hidden = true; return; }
    $("eraseDates").append(calendar);
    field = $(id);
    view = field.value ? new Date(field.value + "T00:00") : new Date();
    drawCalendar();
    calendar.hidden = false;
  });
}
$("eraseDialog").addEventListener("close", () => { $("calendar").hidden = true; $("custom").append($("calendar")); });
$("eraseCancel").onclick = () => $("eraseDialog").close();
$("eraseBackup").onclick = () => $("backup").click();
$("eraseGo").onclick = () => {
  const photos = ticked("photos") ? photosToErase() : [];
  const from = droppedDevices().size ? ` (${deviceBoxes().filter((b) => b.checked).map((b) => deviceName(b.dataset.which)).join(", ")})` : "";
  const what = [
    photos.length && L(`${photos.length} photo${photos.length === 1 ? "" : "s"}`, `${photos.length} fotoğraf`) + from,
    ticked("notes") && L("notes", "notlar"), ticked("quests") && L("quests and achievements", "görevler ve başarılar"),
    ticked("themes") && L("your themes", "temalarınız"), ticked("place") && L("saved city", "kayıtlı şehir"),
  ].filter(Boolean).join(", ");
  if (!confirm(L(`Erase ${what}? This cannot be undone.`, `Şunlar silinsin mi: ${what}? Bu işlem geri alınamaz.`))) return;
  photos.forEach((id) => delete data.photos[id]);
  try {
    if (ticked("photos") && !Object.keys(data.photos).length) { data.types = {}; localStorage.removeItem(KEY + ".backup"); }
    if (ticked("place")) localStorage.removeItem(KEY + ".spots");
  } catch {}
  if (ticked("notes")) Object.assign(data, { notes: "", pages: [""] });
  if (ticked("quests")) Object.assign(data, { done: [], seen: { walk: [], drone: [] }, current: {} });
  if (ticked("themes")) data.themes = [];
  if (ticked("place")) data.place = null;
  if (ticked("photos")) { demo = null; selected = null; trail = []; off.clear(); }
  if (photos.length) savePhotos(); else save();
  $("status").textContent = "";
  $("eraseDialog").close();
  render();
  renderQuests();
  window.onReset?.();
};

// ---------- windows dissolve like everything else ----------
for (const dialog of document.querySelectorAll("dialog")) {
  const show = dialog.showModal.bind(dialog), hide = dialog.close.bind(dialog);
  dialog.showModal = () => blend(() => { show(); const list = dialog.querySelector(".log-list"); if (list) list.scrollTop = 0; });
  dialog.close = () => blend(hide);
  dialog.addEventListener("cancel", (e) => { e.preventDefault(); dialog.close(); }); // the Esc key
  for (const form of dialog.querySelectorAll('form[method="dialog"]'))
    form.addEventListener("submit", (e) => { e.preventDefault(); dialog.close(); });
}
