const $ = (id) => document.getElementById(id);
const KEY = "postmortem.v1";

// ---------- storage ----------
const blank = () => ({ photos: {}, types: {}, done: [], seen: { walk: [], drone: [] }, themes: [], notes: "", pages: [""], place: null });
let data = blank();
try { data = { ...blank(), ...JSON.parse(localStorage.getItem(KEY)) }; } catch {}
let demo = null; // sample data lives only in memory

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(data)); return true; }
  catch { $("status").textContent = "Could not save in this browser. Use Back up to keep your data."; return false; }
}

// ---------- settings ----------
const shutterText = (s) => (s >= 1 ? `${+s.toFixed(1)}s` : `1/${Math.round(1 / s)}`);
const SETTINGS = [
  { id: "focal", name: "Focal length", fmt: (v) => `${v} mm` },
  { id: "aperture", name: "Aperture", fmt: (v) => `f/${v}` },
  { id: "shutter", name: "Shutter", fmt: shutterText, log: true },
  { id: "iso", name: "ISO", fmt: (v) => `${v}`, log: true },
  { id: "hour", name: "Time of day", fmt: (v) => `${String(v).padStart(2, "0")}:00–${String(v).padStart(2, "0")}:59` },
  { id: "orient", name: "Orientation", fmt: (v) => v, only: "notdrone" },
  { id: "altitude", name: "Altitude", fmt: (v) => `${v} m`, only: "drone" },
];

const DRONE = /dji|autel|parrot|skydio|hasselblad l\dd|^fc\d{3,4}/i;
const typeOf = (p) => data.types[p.device] || (DRONE.test(p.device) ? "drone" : "camera");

const num = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : null; };
const positive = (v) => (num(v) > 0 ? num(v) : null);
const round = (v, d = 1) => (v == null ? null : +v.toFixed(d));

// Turns raw EXIF/XMP tags into the small record we keep. Photos are not stored.
// Width and height as the photo is meant to be viewed, so a turned camera counts as portrait.
function orientation(t) {
  let w = t.ExifImageWidth || t.PixelXDimension || t.ImageWidth, h = t.ExifImageHeight || t.PixelYDimension || t.ImageHeight;
  if (!w || !h) return null;
  if (/90|270/.test(t.Orientation) || (typeof t.Orientation === "number" && t.Orientation >= 5)) [w, h] = [h, w];
  return w === h ? "Square" : w > h ? "Landscape" : "Portrait";
}

function toRecord(t) {
  const taken = t.DateTimeOriginal || t.CreateDate;
  // EXIF text looks like "2026:12:26 16:11:05"; keep the camera's own clock.
  const m = /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/.exec(taken || "");
  const device = [t.Make, t.Model].filter(Boolean).join(" ").trim() || "Unknown device";
  const rec = {
    device,
    date: m ? `${m[1]}-${m[2]}-${m[3]}` : null,
    hour: m ? +m[4] : null,
    minute: m ? +m[4] * 60 + +m[5] : null,
    orient: orientation(t),
    focal: round(positive(t.FocalLength)),
    aperture: round(positive(t.FNumber)),
    shutter: positive(t.ExposureTime),
    iso: positive(Array.isArray(t.ISO) ? t.ISO[0] : t.ISO),
    altitude: DRONE.test(device) ? round(num(t.RelativeAltitude), 0) : null,
  };
  const useful = ["focal", "aperture", "shutter", "iso"].some((k) => rec[k] != null);
  return useful ? rec : null;
}

async function addFiles(list) {
  if (!window.exifr) { $("status").textContent = "The photo reader did not load. Check your connection and refresh."; return; }
  if (demo) demo = null;
  let added = 0, repeat = 0, updated = 0, unread = 0;
  const files = [...list];
  for (const [i, file] of files.entries()) {
    $("status").textContent = `Reading ${i + 1} of ${files.length}…`;
    try {
      const tags = await exifr.parse(file, { xmp: true, reviveValues: false });
      const rec = tags && toRecord(tags);
      if (!rec) { unread++; continue; }
      const id = [file.name, file.size, rec.date, rec.device].join("|");
      // Some files carry no dimensions; the browser can measure those itself.
      if (!rec.orient && window.createImageBitmap) {
        try {
          const image = await createImageBitmap(file);
          rec.orient = orientation({ ImageWidth: image.width, ImageHeight: image.height });
          image.close();
        } catch {}
      }
      const old = data.photos[id];
      // Adding a photo again fills in details that older versions did not save.
      if (!old) added++; else if (JSON.stringify(old) !== JSON.stringify(rec)) updated++; else repeat++;
      data.photos[id] = rec;
    } catch { unread++; }
  }
  const parts = [`Added ${added}`];
  if (updated) parts.push(`${updated} updated`);
  if (repeat) parts.push(`${repeat} already counted`);
  if (unread) parts.push(`${unread} had no readable settings`);
  $("status").textContent = parts.join(" · ");
  save();
  render();
}

// ---------- report ----------
let source = "all", selected = null;
const off = new Set(); // devices unticked for this visit

// A tick list of devices, offered when the current tab holds more than one.
function devicePicker(all) {
  const names = [...new Set(all.map((p) => p.device))].sort();
  const shown = names.filter((d) => source === "all" || typeOf({ device: d }) === source);
  $("pick").hidden = shown.length < 2;
  if (shown.length < 2) $("pickList").hidden = true;
  const on = shown.filter((d) => !off.has(d));
  $("pickBtn").textContent = `${on.length === shown.length ? "All devices" : on.length ? `${on.length} of ${shown.length} devices` : "No devices"} ▾`;
  const rows = (type, title) => {
    const list = shown.filter((d) => typeOf({ device: d }) === type);
    return list.length ? `<p class="muted small">${title}</p>` + list.map((d) =>
      `<div class="pick-row"><label><input type="checkbox" data-device="${esc(d)}" ${off.has(d) ? "" : "checked"}> ${esc(d)}</label></div>`).join("") : "";
  };
  $("pickList").innerHTML = rows("camera", "Cameras") + rows("drone", "Drones") + '<div class="pick-all"><button type="button" data-all>Show all</button><button type="button" data-none>Clear all</button></div>';
}

const median = (a) => {
  const s = [...a].sort((x, y) => x - y), h = s.length >> 1;
  return s.length % 2 ? s[h] : s[h - 1];
};
function counts(values) {
  const c = new Map();
  values.forEach((v) => c.set(v, (c.get(v) || 0) + 1));
  return [...c].sort((a, b) => b[1] - a[1]);
}

const monthIndex = (date) => +date.slice(0, 4) * 12 + +date.slice(5, 7) - 1;
const monthName = (i) => new Date(Math.floor(i / 12), i % 12).toLocaleString("en", { month: "short", year: "2-digit" });

// ---------- time period ----------
let scope = "1y";
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const dayIndex = (date) => Date.UTC(+date.slice(0, 4), date.slice(5, 7) - 1, +date.slice(8, 10)) / 864e5;
const UNITS = {
  hour: { index: null, label: (i) => `${String(i).padStart(2, "0")}:00` },
  day: { index: dayIndex, label: (i) => new Date(i * 864e5).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }) },
  month: { index: monthIndex, label: monthName },
  year: { index: (date) => +date.slice(0, 4), label: (i) => `${i}` },
};
function period() {
  const now = new Date(), to = iso(now);
  const back = (days) => iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() - days));
  if (scope === "1d") return { from: to, to, unit: "hour" };
  if (scope === "1w") return { from: back(6), to, unit: "day" };
  if (scope === "1m") return { from: back(29), to, unit: "day" };
  if (scope === "1y") return { from: iso(new Date(now.getFullYear(), now.getMonth() - 11, 1)), to, unit: "month" };
  if (scope === "custom") {
    let a = $("from").value, b = $("to").value || to;
    if (a && a > b) [a, b] = [b, a];
    const days = a ? dayIndex(b) - dayIndex(a) + 1 : Infinity;
    return { from: a, to: b, unit: days === 1 ? "hour" : days <= 92 ? "day" : "month" };
  }
  return { from: "", to: "9999-99-99", unit: "month" };
}
// Undated photos only count when nothing is being filtered out.
const inPeriod = (date, p) => (date ? date >= p.from && date <= p.to : scope === "all");

// One stacked bar per period. Each segment is a setting, or a range when there are too many to tell apart.
function seriesFor(s, values) {
  if (!s) { // shooting activity: one shade per device
    const names = [...new Set(values)].sort();
    return names.length < 2 ? [{ label: "Photos", has: () => true }] : names.map((d) => ({ label: esc(d), has: (x) => x === d }));
  }
  const distinct = [...new Set(values)].sort((a, b) => (s.id === "orient" ? a.localeCompare(b) : a - b));
  if (distinct.length <= 6 || !RANGES[s.id]) return distinct.map((v) => ({ label: s.fmt(v), has: (x) => x === v }));
  const rangeOf = (v) => RANGES[s.id].find(([limit]) => v <= limit)[1];
  return RANGES[s.id].map(([, label]) => label).filter((label) => distinct.some((v) => rangeOf(v) === label))
    .map((label) => ({ label, has: (x) => rangeOf(x) === label }));
}
// Days and hours with no photos are left out; months and years keep their gaps.
const skipsEmpty = (unit) => unit === "day" || unit === "hour";

function chart(groups, series, { unit, from, to }) {
  if (!groups.size) return '<p class="muted">No dated photos in this period.</p>';
  const W = $("chart").clientWidth || 700, H = 220, L = 58, R = 12, T = 10, B = 26;
  const { index, label } = UNITS[unit];
  const filled = [...groups.keys()].sort((a, b) => a - b);
  let buckets = filled;
  if (!skipsEmpty(unit)) {
    let first = from ? index(from) : filled[0];
    const last = to < "9999" ? index(to) : filled[filled.length - 1];
    if (!from && unit === "month") first = Math.min(first, last - 5);
    buckets = Array.from({ length: last - first + 1 }, (_, i) => first + i);
  }
  const max = Math.max(...filled.map((k) => groups.get(k).length));
  const slot = (W - L - R) / Math.max(buckets.length, 6);
  const start = L + (W - L - R - slot * buckets.length) / 2; // a few bars sit in the middle
  const x = (i) => start + (i + 0.5) * slot;
  // Gridlines sit on round numbers: steps of 1, 2 or 5 (then tens, hundreds), at most four of them.
  let gap = 1;
  for (let i = 0; max / gap > 4; i++) gap *= i % 3 === 1 ? 2.5 : 2;
  const ceiling = Math.ceil(max / gap) * gap;
  const h = (n) => (n / ceiling) * (H - T - B);
  const shade = (i) => `color-mix(in srgb, var(--accent) ${series.length > 1 ? Math.round(30 + (70 * i) / (series.length - 1)) : 100}%, var(--card))`;

  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Photos over time">`;
  for (let n = 0; n <= ceiling; n += gap) {
    const py = H - B - h(n);
    svg += `<line x1="${L}" x2="${W - R}" y1="${py}" y2="${py}" stroke="var(--line)"/><text x="${L - 8}" y="${py + 4}" text-anchor="end">${n}</text>`;
  }
  const step = Math.ceil(buckets.length / (W < 500 ? 4 : 8)) || 1;
  buckets.forEach((key, i) => {
    const values = groups.get(key) || [], dated = (buckets.length - 1 - i) % step === 0;
    if (dated) svg += `<text x="${x(i)}" y="${H - 6}" text-anchor="middle">${label(key)}</text>`;
    let top = H - B;
    const lines = [`${label(key)}, ${values.length} photo${values.length === 1 ? "" : "s"}`];
    series.forEach((part, n) => {
      const amount = values.filter(part.has).length;
      if (!amount) return;
      const height = h(amount), w = Math.max(1, Math.min(slot * 0.6, 40));
      top -= height;
      lines.push(series.length > 1 ? `${part.label}: ${amount}` : "");
      svg += `<rect x="${x(i) - w / 2}" y="${top}" width="${w}" height="${height}" fill="${shade(n)}"/>`;
    });
    // The hover and tap area hugs the bar and stays inside the graph. Short bars get a little more height.
    const hitW = Math.min(slot, Math.min(slot * 0.6, 40) + 8), hitTop = Math.max(0, Math.min(H - B - h(values.length) - 4, H - B - 28));
    if (values.length) svg += `<rect class="hit" x="${x(i) - hitW / 2}" y="${hitTop}" width="${hitW}" height="${H - B - hitTop}" rx="4" data-tip="${lines.filter(Boolean).join("\n")}"/>`;
  });
  svg += "</svg>";
  const key = series.length > 1 ? `<div class="key">${series.map((p, i) => `<span><i style="background:${shade(i)}"></i>${p.label}</span>`).join("")}</div>` : "";
  return key + svg;
}

// Point at a bar, or tap it, to see what is in it.
const tip = document.body.appendChild(Object.assign(document.createElement("div"), { id: "tip", hidden: true }));
function showTip(e) {
  const text = e.target.dataset?.tip;
  tip.hidden = !text;
  if (!text) return;
  tip.textContent = text;
  tip.style.left = `${Math.max(8, Math.min(e.clientX - tip.offsetWidth / 2, innerWidth - tip.offsetWidth - 8))}px`;
  tip.style.top = `${e.clientY - tip.offsetHeight - 14 < 8 ? e.clientY + 20 : e.clientY - tip.offsetHeight - 14}px`;
}
$("chart").addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") showTip(e); });
$("chart").addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") tip.hidden = true; });
document.addEventListener("click", showTip); // a tap anywhere else closes it
addEventListener("scroll", () => (tip.hidden = true), { passive: true });

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// ---------- most used, grouped into ranges ----------
// Each entry is [upper limit, label]; a value belongs to the first limit it does not exceed.
const RANGES = {
  focal: [[9.99, "Under 10 mm"], [23.99, "10–23 mm"], [49.99, "24–49 mm"], [99.99, "50–99 mm"], [Infinity, "100 mm and longer"]],
  aperture: [[2, "f/2 and wider"], [4, "f/2.1–4"], [8, "f/4.1–8"], [Infinity, "Narrower than f/8"]],
  shutter: [[1 / 1001, "Faster than 1/1000"], [1 / 251, "1/1000 to just under 1/250"], [1 / 61, "1/250 to just under 1/60"], [0.999, "1/60 to under 1s"], [Infinity, "1s and longer"]],
  iso: [[100, "ISO 100 and below"], [400, "ISO 101–400"], [1600, "ISO 401–1600"], [6400, "ISO 1601–6400"], [Infinity, "Above ISO 6400"]],
  hour: [2, 5, 8, 11, 14, 17, 20, 23].map((end) => [end, `${String(end - 2).padStart(2, "0")}:00–${String(end).padStart(2, "0")}:59`]),
  altitude: [[29, "Under 30 m"], [59, "30–59 m"], [89, "60–89 m"], [119, "90–119 m"], [Infinity, "120 m and higher"]],
};
const opened = new Set(); // ranges stay open when the page redraws

const barRow = (label, n, max) => `<span>${label}</span><div><i style="width:${(n / max) * 100}%"></i></div><b>${n}</b>`;
// Show every exact value if the list fits in the window; group into ranges only if not.
function showBreakdown(s, values) {
  const list = counts(values);
  const box = $("top");
  box.innerHTML = list.length ? "<p class='muted'>Most used</p>" +
    list.map(([v, n]) => `<div class="bar">${barRow(s.fmt(v), n, list[0][1])}</div>`).join("") : "";
  const fits = box.getBoundingClientRect().bottom + scrollY <= innerHeight - (innerWidth < 760 ? 0 : $("bar").offsetHeight);
  const ranges = new Set(RANGES[s.id] ? values.map((v) => RANGES[s.id].find(([limit]) => v <= limit)[1]) : values);
  // Phones scroll anyway, so only group a really long list there.
  const phone = innerWidth < 760;
  if ((phone ? list.length > 10 : !fits) && ranges.size < list.length) box.innerHTML = breakdown(s, values);
}
function breakdown(s, values) {
  if (!values.length) return "";
  const groups = new Map();
  values.forEach((v) => {
    const label = RANGES[s.id].find(([limit]) => v <= limit)[1];
    if (!groups.has(label)) groups.set(label, []);
    groups.get(label).push(v);
  });
  const sorted = [...groups].sort((a, b) => b[1].length - a[1].length);
  const max = sorted[0][1].length;
  return "<p class='muted'>Most used. Open a range for exact values.</p>" + sorted.map(([label, list]) => {
    const key = `${s.id}:${label}`;
    return `<details class="range" data-key="${key}" ${opened.has(key) ? "open" : ""}><summary class="bar">${barRow(label, list.length, max)}</summary>
      <div class="exact">${counts(list).map(([v, n]) => `<div class="bar">${barRow(s.fmt(v), n, max)}</div>`).join("")}</div></details>`;
  }).join("");
}
// toggle does not bubble, so listen on the way down.
$("top").addEventListener("toggle", (e) => {
  const { key } = e.target.dataset;
  if (key) opened[e.target.open ? "add" : "delete"](key);
}, true);

// A short memory from the same date (or that week) in an earlier year.
function onThisDay() {
  const line = $("onThisDay"), now = new Date();
  const photos = Object.values(demo || data.photos).filter((p) => p.date);
  const oldest = photos.reduce((a, p) => Math.min(a, +p.date.slice(0, 4)), now.getFullYear());
  for (const spread of [0, 3]) {
    for (let ago = 1; ago <= now.getFullYear() - oldest; ago++) {
      const day = dayIndex(iso(new Date(now.getFullYear() - ago, now.getMonth(), now.getDate())));
      const found = photos.filter((p) => Math.abs(dayIndex(p.date) - day) <= spread);
      if (!found.length) continue;
      const top = (k) => counts(found.map((p) => p[k]).filter((v) => v != null))[0]?.[0];
      const focal = top("focal"), hour = top("hour");
      line.textContent = `${ago === 1 ? "A year" : `${ago} years`} ago ${spread ? "this week" : "today"}: ${found.length} photo${found.length === 1 ? "" : "s"}` +
        (focal != null ? `, mostly at ${focal} mm` : "") + (hour != null ? ` around ${String(hour).padStart(2, "0")}:00` : "") + ".";
      line.hidden = false;
      return;
    }
  }
  line.hidden = true;
}

// Photos less than an hour apart belong to the same outing.
function outingLine(photos) {
  const times = photos.filter((p) => p.date && p.minute != null).map((p) => dayIndex(p.date) * 1440 + p.minute).sort((a, b) => a - b);
  if (!times.length) return photos.length ? "Add your photos again to see your outings." : "";
  const outings = [];
  for (const t of times) {
    const last = outings[outings.length - 1];
    if (last && t - last.end <= 60) { last.end = t; last.n++; } else outings.push({ start: t, end: t, n: 1 });
  }
  const minutes = median(outings.map((o) => o.end - o.start)), n = median(outings.map((o) => o.n));
  const length = minutes < 1 ? "under a minute" : minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
  return `${outings.length} outing${outings.length === 1 ? "" : "s"} in this period. A typical one: ${length}, ${n} photo${n === 1 ? "" : "s"}.`;
}

function render() {
  onThisDay();
  window.onExtras?.();
  window.onData?.();
  const all = Object.values(demo || data.photos);
  $("empty").hidden = all.length > 0;
  $("report").hidden = !all.length;
  $("demoBanner").hidden = !demo;
  if (!all.length) return;

  devicePicker(all);
  const span = period();
  const photos = all.filter((p) => !off.has(p.device) && (source === "all" || typeOf(p) === source) && inPeriod(p.date, span));
  $("count").textContent = `${photos.length} photo${photos.length === 1 ? "" : "s"}`;

  const usable = SETTINGS.filter((s) => (!s.only || (s.only === "drone" ? source === "drone" : source !== "drone")) && photos.some((p) => p[s.id] != null));
  if (!usable.some((s) => s.id === selected)) selected = null;

  $("tiles").innerHTML = usable.map((s) => {
    const [value] = counts(photos.map((p) => p[s.id]).filter((v) => v != null))[0];
    return `<button class="tile ${s.id === selected ? "on" : ""}" data-id="${s.id}" aria-pressed="${s.id === selected}">
      <span>${s.name}</span><strong>${s.fmt(value)}</strong></button>`;
  }).join("");

  const s = usable.find((x) => x.id === selected);
  let unit = span.unit;
  const months = photos.filter((p) => p.date).map((p) => monthIndex(p.date));
  if (unit === "month" && months.length) {
    const start = span.from ? monthIndex(span.from) : months.reduce((a, b) => Math.min(a, b));
    const end = span.to < "9999" ? monthIndex(span.to) : months.reduce((a, b) => Math.max(a, b));
    // Up to three years by month, fewer on narrow screens; beyond that, by year.
    const room = Math.max(12, Math.min(36, Math.floor(($("chart").clientWidth || 700) / 22)));
    if (end - start + 1 > room) unit = "year";
  }
  const byMonth = new Map();
  photos.filter((p) => p.date && (!s || p[s.id] != null)).forEach((p) => {
    const m = unit === "hour" ? p.hour : UNITS[unit].index(p.date);
    if (!byMonth.has(m)) byMonth.set(m, []);
    byMonth.get(m).push(s ? p[s.id] : p.device);
  });
  const devices = new Set(photos.map((p) => p.device)).size;
  const split = s ? ` Split by ${s.id === "iso" ? "ISO" : s.name.toLowerCase()}.` : devices > 1 ? " Split by device." : "";
  const skipped = skipsEmpty(unit) ? ` ${unit === "day" ? "Days" : "Hours"} without photos are left out.` : "";
  $("chartTitle").textContent = s ? `${s.name} over time` : "Shooting activity";
  $("chartNote").textContent = photos.length ? `Photos per ${unit}.${split}${skipped}` : "";
  tip.hidden = true;
  $("chart").innerHTML = chart(byMonth, seriesFor(s, [...byMonth.values()].flat()), { unit, from: span.from, to: span.to });

  const none = !$("pick").hidden && $("pickBtn").textContent.startsWith("No devices");
  if (none) $("chart").innerHTML = '<p class="muted">No devices selected. Tick one in the list under the photo count.</p>';
  $("outings").textContent = none ? "" : outingLine(photos);

  if (s) showBreakdown(s, photos.map((p) => p[s.id]).filter((v) => v != null));
  else $("top").innerHTML = "";

  $("devices").innerHTML = counts(all.map((p) => p.device)).map(([d, n]) =>
    `<div class="row"><span>${esc(d)} <span class="muted">(${n})</span></span>
     <button data-device="${esc(d)}">${typeOf({ device: d })}</button></div>`).join("");
}

// Made-up shooters with different habits. Loading sample data picks one, never the same twice running.
const SAMPLES = [
  { name: "early riser", hours: [5, 6, 6, 6, 7, 7, 8, 11], focal: [23, 23, 35, 50], aperture: [4, 5.6, 8, 8], shutter: [1 / 60, 1 / 125, 1 / 250], iso: [100, 200, 400, 800], drone: 0.2 },
  { name: "lunch-break walker", hours: [10, 11, 12, 12, 12, 13, 13, 14], focal: [35, 35, 35, 50], aperture: [2.8, 4, 5.6], shutter: [1 / 500, 1 / 1000, 1 / 2000], iso: [100, 100, 200], drone: 0.1 },
  { name: "golden hour chaser", hours: [7, 15, 16, 17, 18, 18, 18, 19], focal: [35, 50, 85, 85], aperture: [1.8, 2, 2.8, 4], shutter: [1 / 250, 1 / 500, 1 / 1000], iso: [100, 200, 400], drone: 0.35 },
  { name: "night owl", hours: [19, 20, 21, 21, 22, 22, 22, 0], focal: [23, 35, 35], aperture: [1.4, 1.8, 2], shutter: [1 / 15, 1 / 30, 1 / 60], iso: [800, 1600, 3200, 6400], drone: 0.05 },
  { name: "drone weekender", hours: [8, 9, 10, 14, 15, 15, 16, 17], focal: [24, 35], aperture: [2.8, 4], shutter: [1 / 500, 1 / 1000], iso: [100, 100, 200], drone: 0.7 },
];
let lastSample = -1;
function sample() {
  let n = Math.floor(Math.random() * (SAMPLES.length - (lastSample < 0 ? 0 : 1)));
  if (lastSample >= 0 && n >= lastSample) n++;
  lastSample = n;
  const who = SAMPLES[n], out = {}, now = new Date();
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  let id = 0;
  // Three cameras and three drones. null means "use this shooter's habit".
  const cameras = [
    { device: "Sample mirrorless", focal: null, aperture: null, share: 3 },
    { device: "Sample compact", focal: 28, aperture: 2.8, share: 2 },
    { device: "Sample phone", focal: 6.9, aperture: 1.8, share: 1 },
  ].flatMap((c) => Array(c.share).fill(c));
  const drones = [
    { device: "DJI (sample mini)", focal: 6.7, aperture: 1.7 },
    { device: "DJI (sample air)", focal: 24, aperture: 2.8 },
    { device: "DJI (sample FPV)", focal: 12.7, aperture: 2.8 },
  ];
  // Four years of outings: a few recent, and one a year ago today so Memories has something to show.
  for (let outing = 0; outing < 90; outing++) {
    const ago = Math.floor(Math.random() * (outing < 3 ? 7 : 1460));
    const date = outing === 3 ? iso(new Date(now.getFullYear() - 1, now.getMonth(), now.getDate()))
      : iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() - ago));
    const camera = pick(cameras), flyer = pick(drones);
    let minute = pick(who.hours) * 60 + Math.floor(Math.random() * 60);
    for (let shots = 5 + Math.floor(Math.random() * 12); shots > 0; shots--) {
      const drone = Math.random() < who.drone, gear = drone ? flyer : camera;
      out[id++] = {
        device: gear.device,
        date, minute, hour: Math.floor(minute / 60),
        orient: drone ? "Landscape" : pick(["Landscape", "Landscape", "Portrait"]),
        focal: gear.focal ?? pick(who.focal),
        aperture: gear.aperture ?? pick(who.aperture),
        shutter: pick(who.shutter),
        iso: pick(who.iso),
        altitude: drone ? pick([20, 40, 60, 80, 110]) : null,
      };
      minute = Math.min(1439, minute + 1 + Math.floor(Math.random() * 7));
    }
  }
  return out;
}

// ---------- quests ----------
let kind = "walk", quest = null;

// Milestones only ever unlock; there are no streaks to lose.
const niceDay = (d) => new Date(d.split("/").reverse().join("-") + "T00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
function achievements() {
  const first = new Map(); // the first time each quest was completed
  data.done.forEach((q) => { if (!first.has(q.text)) first.set(q.text, q.date); });
  const all = [...first];
  const drone = all.filter(([t]) => CONFIG.quests.drone.includes(t));
  const walk = all.filter(([t]) => CONFIG.quests.walk.includes(t));
  return [
    ["First steps", "Complete a quest", all, 1],
    ["Warming up", "Complete 3 quests", all, 3],
    ["Wanderer", "Complete 10 quests", all, 10],
    ["Cartographer", "Complete 25 quests", all, 25],
    ["Lift-off", "Complete a drone quest", drone, 1],
    ["Sky collector", "Complete every drone quest", drone, CONFIG.quests.drone.length],
    ["Street collector", "Complete every walking quest", walk, CONFIG.quests.walk.length],
  ].map(([name, how, list, goal]) => ({ name, how, goal, have: Math.min(list.length, goal), date: list[goal - 1]?.[1] }));
}
const checkItem = (on, title, detail) =>
  `<li class="${on ? "" : "locked"}"><span aria-hidden="true">${on ? "☑" : "☐"}</span><div>${title}<br><span class="muted small">${detail}</span></div></li>`;

// Quests were shortened in v1.9; carry earlier progress over to the new wording.
const RENAMED = {
  "Pick a colour and follow it for ten minutes.": "Follow one colour for ten minutes.",
  "Find a reflection that is better than the real thing.": "Find a reflection that beats the real thing.",
  "Shoot one scene from knee height.": "Shoot a scene from knee height.",
  "Capture a shadow without the thing casting it.": "Capture a shadow without its owner.",
  "Take one photo of the oldest electronics you can spot.": "Photograph the oldest electronics you can find.",
  "Find a pattern, then the thing that breaks it.": "Find a pattern, then what breaks it.",
  "Turn a corner you usually walk past and shoot what you find.": "Take a turn you usually walk past.",
  "Find a tiny world: something that looks huge up close.": "Find something tiny that looks huge.",
  "Shoot your next ten frames at one focal length.": "Shoot ten frames at one focal length.",
  "Find a letter of the alphabet hiding in the architecture.": "Find a letter hiding in the architecture.",
  "Find two unrelated things that match: a bike and a door, a sign and a coat.": "Match two unrelated things by shape or colour.",
  "Find the loneliest object on the street and give it a portrait.": "Give the loneliest object a portrait.",
  "Shoot through something: glass, leaves, a fence, steam.": "Shoot through glass, leaves, a fence or steam.",
  "Photograph the future as someone imagined it decades ago.": "Photograph the future as the past imagined it.",
  "Look up. Make a picture using mostly sky.": "Look up. Fill the frame mostly with sky.",
  "Find nature winning a slow argument with concrete.": "Find nature winning against concrete.",
  "Capture movement and stillness in one frame.": "Capture movement and stillness together.",
  "Photograph an antenna, meter or junction box as if it were sculpture.": "Shoot a junction box as if it were sculpture.",
  "Where it is legal and safe, find a shape that only exists from above.": "Find a shape that only exists from above.",
  "Where it is legal and safe, shoot a long shadow straight down.": "Shoot a long shadow from straight above.",
  "Where it is legal and safe, find the line where two textures meet.": "Find the line where two textures meet.",
  "Where it is legal and safe, make a familiar place look like a map.": "Make a familiar place look like a map.",
  "Where it is legal and safe, look straight down and find symmetry.": "Look straight down and find symmetry.",
  "Where it is legal and safe, shoot one colour field with a single interruption.": "One colour field, one interruption.",
  "Where it is legal and safe, find a path and let it lead the frame.": "Let a path lead the frame.",
  "Where it is legal and safe, make something large look like a circuit board.": "Make something large look like a circuit board.",
  "Where it is legal and safe, catch the pattern water makes around an edge.": "Catch the pattern water makes at an edge.",
  "Where it is legal and safe, find a rooftop or field that looks like abstract art.": "Find a rooftop or field that looks abstract.",
  "Where it is legal and safe, shoot the same subject from low and from high.": "Shoot one subject from low and from high.",
  "Where it is legal and safe, find a grid with one square that disobeys.": "Find a grid with one square that disobeys."
};
function renameQuests() {
  const now = (text) => RENAMED[text] || text;
  data.done.forEach((q) => (q.text = now(q.text)));
  for (const kind in data.seen || {}) data.seen[kind] = data.seen[kind].map(now);
}

function renderQuests() {
  renameQuests();
  showQuest();
  window.onData?.();
  $("questSummary").textContent = `Completed (${data.done.length})`;
  const badges = achievements().map((a) =>
    checkItem(Boolean(a.date), a.name, a.date ? `${a.how} · ${niceDay(a.date)}` : `${a.how} · ${a.have}/${a.goal}`)).join("");
  const done = data.done.slice().reverse().map((q) => checkItem(true, esc(q.text), niceDay(q.date))).join("");
  $("questLog").innerHTML = `<h3>Achievements</h3><ul class="checks">${badges}</ul>
    <h3>Quests</h3><ul class="checks">${done || "<li class='muted'>Your finished quests will appear here.</li>"}</ul>`;
}
// No quest comes back until every other one of its kind has had a turn.
// Each tab remembers its quest until you roll another one.
function showQuest() {
  const current = data.current?.[kind];
  quest = current?.text || null;
  $("questText").textContent = !current ? "Roll for a small reason to go outside."
    : current.done ? "Nice one. Roll again whenever you like." : current.text;
  $("done").disabled = !current || current.done;
}

function roll() {
  const pool = CONFIG.quests[kind];
  data.seen ||= {};
  let seen = data.seen[kind] || [];
  let fresh = pool.filter((q) => !seen.includes(q) && !data.done.some((d) => d.text === q));
  if (!fresh.length) fresh = pool.filter((q) => !seen.includes(q));
  if (!fresh.length) { seen = []; fresh = pool.filter((q) => q !== quest); }
  quest = fresh[Math.floor(Math.random() * fresh.length)] || pool[0];
  data.seen[kind] = [...seen, quest];
  data.current ||= {};
  data.current[kind] = { text: quest, done: false };
  save();
  showQuest();
}

// ---------- events ----------
function segment(id, onPick) {
  $(id).addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    $(id).querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
    onPick(b.dataset.v);
  });
}
segment("questKind", (v) => {
  kind = v;
  $("questHint").textContent = v === "drone" ? "Fly only where legal and safe." : "No rush. Any day counts.";
  showQuest();
});
segment("source", (v) => { source = v; render(); });
// The period buttons in the middle and in Range stay in step.
document.querySelectorAll(".scope").forEach((group) => group.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  scope = b.dataset.v;
  document.querySelectorAll(".scope button").forEach((x) => x.classList.toggle("on", x.dataset.v === scope));
  $("custom").hidden = scope !== "custom";
  render();
  window.onData?.();
}));
$("roll").onclick = roll;
$("done").onclick = () => {
  data.done.push({ text: quest, date: new Date().toLocaleDateString("en-GB") });
  if (data.current?.[kind]) data.current[kind].done = true;
  save(); renderQuests();
};
$("tiles").onclick = (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  selected = selected === b.dataset.id ? null : b.dataset.id;
  render();
};
$("pickBtn").onclick = () => {
  $("pickList").hidden = !$("pickList").hidden;
  $("pickBtn").setAttribute("aria-expanded", !$("pickList").hidden);
};
$("pickList").onchange = (e) => {
  const d = e.target.dataset.device;
  if (e.target.checked) off.delete(d); else off.add(d);
  render();
};
$("pickList").onclick = (e) => {
  const all = "all" in e.target.dataset;
  if (!all && !("none" in e.target.dataset)) return;
  $("pickList").querySelectorAll("input").forEach((b) => (all ? off.delete(b.dataset.device) : off.add(b.dataset.device)));
  render();
};
const closePick = () => { $("pickList").hidden = true; $("pickBtn").setAttribute("aria-expanded", false); };
document.addEventListener("click", (e) => { if (!e.composedPath().includes($("pick"))) closePick(); });
addEventListener("keydown", (e) => { if (e.key === "Escape") closePick(); });

$("devices").onclick = (e) => {
  const d = e.target.dataset.device;
  if (d === undefined) return;
  data.types[d] = typeOf({ device: d }) === "drone" ? "camera" : "drone";
  save(); render();
};
$("files").onchange = (e) => { addFiles(e.target.files).then(() => (e.target.value = "")); };
$("drop").ondragover = (e) => { e.preventDefault(); $("drop").classList.add("over"); };
$("drop").ondragleave = () => $("drop").classList.remove("over");
$("drop").ondrop = (e) => { e.preventDefault(); $("drop").classList.remove("over"); addFiles(e.dataTransfer.files); };
// A photo dropped outside the box should not replace the page.
addEventListener("dragover", (e) => e.preventDefault());
addEventListener("drop", (e) => e.preventDefault());

$("demo").onclick = $("nextDemo").onclick = () => { demo = sample(); $("demoName").textContent = SAMPLES[lastSample].name; render(); };
$("exitDemo").onclick = () => { demo = null; render(); };
$("backup").onclick = () => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: "application/json" }));
  a.download = "photo-postmortem-backup.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
// Restore merges with what is already here. Fields are re-checked so a bad file cannot inject markup.
$("restore").onchange = async (e) => {
  try {
    const inData = JSON.parse(await e.target.files[0].text());
    if (!inData || typeof inData.photos !== "object") throw new Error();
    for (const [id, p] of Object.entries(inData.photos)) {
      const rec = { device: String(p.device), date: /^\d{4}-\d\d-\d\d$/.test(p.date) ? p.date : null };
      SETTINGS.forEach((s) => (rec[s.id] = typeof p[s.id] === "number" ? p[s.id] : null));
      rec.orient = ["Landscape", "Portrait", "Square"].includes(p.orient) ? p.orient : null;
      rec.minute = typeof p.minute === "number" ? p.minute : null;
      data.photos[id] = rec;
    }
    for (const [d, t] of Object.entries(inData.types || {})) if (t === "drone" || t === "camera") data.types[d] = t;
    const seen = new Set(data.done.map((q) => q.text + q.date));
    for (const q of inData.done || []) if (!seen.has(q.text + q.date)) data.done.push({ text: String(q.text), date: String(q.date) });
    for (const text of Array.isArray(inData.pages) ? inData.pages : [inData.notes])
      if (typeof text === "string" && text && !data.pages.includes(text)) data.pages = [...data.pages.filter(Boolean), text];
    if (!data.place && Number.isFinite(inData.place?.lat) && Number.isFinite(inData.place?.lon)) data.place = { name: String(inData.place.name), lat: inData.place.lat, lon: inData.place.lon };
    data.themes = mergeThemes(data.themes, inData.themes);
    demo = null;
    if (save()) $("status").textContent = "Backup restored.";
    render(); renderQuests();
    window.onReset?.();
  } catch { $("status").textContent = "That file is not a valid backup."; }
  e.target.value = "";
};
$("clear").onclick = () => {
  if (!confirm("Erase all saved photo data, quest history, notes, themes and place?")) return;
  data = blank(); demo = null; selected = null;
  try { localStorage.removeItem(KEY + ".spots"); } catch {}
  save(); render(); renderQuests();
  window.onReset?.();
  $("status").textContent = "";
};
$("version").onclick = () => $("changelog").showModal();

// The birthday message: five taps on v2.7.0 in the changelog.
let taps = 0;
$("secret").onclick = () => {
  if (++taps !== 5) return;
  $("gift").textContent = CONFIG.birthdayMessage;
  $("gift").hidden = false;
  $("gift").scrollIntoView({ block: "nearest" });
  celebrate();
};
$("changelog").addEventListener("close", () => {
  taps = 0;
  $("gift").hidden = true;
  document.querySelectorAll(".confetti").forEach((c) => c.remove());
});
// Confetti goes inside the dialog, otherwise it would fall behind it.
function celebrate() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const colours = ["var(--accent)", "#f2c14e", "#e86a92", "#7aa2f7", "#8fd19e"];
  for (let i = 0; i < 90; i++) {
    const bit = document.createElement("i");
    bit.className = "confetti";
    bit.style.cssText = `left:${Math.random() * 100}vw;background:${colours[i % colours.length]};` +
      `animation-delay:${Math.random() * 0.6}s;animation-duration:${1.8 + Math.random() * 1.6}s;--drift:${Math.random() * 160 - 80}px`;
    bit.onanimationend = () => bit.remove();
    $("changelog").append(bit);
  }
}

addEventListener("resize", render);
render();
renderQuests();
