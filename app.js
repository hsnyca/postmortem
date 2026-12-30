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

// ---------- graphs ----------
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
// Graph colours are worked out from the current accent, so custom themes get their own set:
// the accent itself, its two neighbours on the colour wheel, and a paler one further round.
// The limits keep very grey, dark or pale accents readable.
const shift = (turn, lift = 0, strength = 1) =>
  `oklch(from var(--accent) calc(clamp(0.52, l, 0.82) + ${lift}) calc(max(c, 0.085) * ${strength}) calc(h + ${turn}))`;
// Older browsers cannot do that, and get shades of the accent instead.
const COLOURS = CSS.supports("color", "oklch(from red l c h)")
  ? ["oklch(from var(--accent) clamp(0.52, l, 0.82) c h)", shift(45), shift(-45), shift(85, 0.12, 0.8)]
  : ["var(--accent)", "color-mix(in srgb, var(--accent) 50%, var(--ink))",
     "color-mix(in srgb, var(--accent) 62%, var(--card))", "color-mix(in srgb, var(--accent) 34%, var(--card))"];
const OTHER = "color-mix(in srgb, var(--muted) 50%, var(--card))";

// The graph and the "Most used" list share one grouping: up to five values as they are,
// otherwise the four most used plus "Other". Activity is grouped by device.
function seriesFor(s, values) {
  const list = counts(values);
  const name = (v) => (s ? s.fmt(v) : esc(v));
  if (!s && list.length < 2) return [{ label: list.length ? esc(list[0][0]) : "Photos", named: list.length > 0, colour: COLOURS[0], has: () => true }];
  const top = list.length > 5 ? list.slice(0, 4) : list;
  const out = top.map(([v], i) => ({ label: name(v), colour: COLOURS[i] || OTHER, has: (x) => x === v }));
  if (list.length > top.length) {
    const named = new Set(top.map(([v]) => v));
    out.push({ label: "Other", colour: OTHER, has: (x) => !named.has(x) });
  }
  return out;
}
// Days with no photos are left out. Hours always run 00:00–23:00, and months and years keep their gaps.
const skipsEmpty = (unit) => unit === "day";

// The graph type is remembered.
const PREFS = KEY + ".chart";
const prefs = { view: "bars", measure: "count" };
try { Object.assign(prefs, JSON.parse(localStorage.getItem(PREFS))); } catch {}
if (!["bars", "lines", "donut"].includes(prefs.view)) prefs.view = "bars";

const photosWord = (n) => `${n} photo${n === 1 ? "" : "s"}`;
const keyRow = (items) => `<div class="key">${items.map(([colour, text]) => `<span><i style="background:${colour}"></i>${text}</span>`).join("")}</div>`;

function donut(values, series) {
  const W = $("chart").clientWidth || 700, H = 220, total = values.length;
  const parts = series.map((p) => [p, values.filter(p.has).length]).filter(([, n]) => n);
  let used = 0, svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Share of photos">`;
  // Each segment is its own arc, clockwise from the top.
  const point = (turn) => `${W / 2 + 82 * Math.sin(turn * 2 * Math.PI)} ${H / 2 - 82 * Math.cos(turn * 2 * Math.PI)}`;
  for (const [p, n] of parts) {
    const share = n / total, from = used, to = (used += share);
    const attrs = `fill="none" stroke="${p.colour}" stroke-width="34" data-tip="${p.label}: ${photosWord(n)}, ${Math.round(share * 100)}%"`;
    svg += parts.length === 1 ? `<circle cx="${W / 2}" cy="${H / 2}" r="82" ${attrs}/>`
      : `<path d="M${point(from)} A82 82 0 ${share > 0.5 ? 1 : 0} 1 ${point(to)}" ${attrs}/>`;
  }
  if (parts.length > 1) { // hairline gaps between neighbouring shades
    let turn = 0;
    for (const [, n] of parts) {
      const a = turn * 2 * Math.PI, at = (r) => [W / 2 + r * Math.sin(a), H / 2 - r * Math.cos(a)];
      const [x1, y1] = at(64), [x2, y2] = at(100);
      svg += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="var(--card)" stroke-width="2"/>`;
      turn += n / total;
    }
  }
  svg += `<text class="total" x="${W / 2}" y="${H / 2 + 2}" text-anchor="middle">${total}</text><text x="${W / 2}" y="${H / 2 + 20}" text-anchor="middle">photos</text></svg>`;
  return keyRow(parts.map(([p, n]) => [p.colour, `${p.label} ${Math.round((n / total) * 100)}%`])) + svg;
}

// groups: bucket -> values. Draws stacked bars or one line per series, as counts or shares.
function plot(groups, series, buckets, name, { type, share, open }) {
  const W = $("chart").clientWidth || 700, H = 220, L = 58, R = 12, T = 10, B = 26;
  const inBucket = buckets.map((key) => groups.get(key) || []);
  const amounts = series.map((p) => inBucket.map((v) => v.filter(p.has).length));
  const base = (i) => inBucket[i].length; // a share is of its own period
  const size = (n, i) => (share ? (base(i) ? (n / base(i)) * 100 : 0) : n);
  const max = share ? 100
    : Math.max(1, ...(type === "lines" ? amounts.flat() : inBucket.map((v) => v.length)));
  const slot = (W - L - R) / Math.max(buckets.length, 6);
  const start = L + (W - L - R - slot * buckets.length) / 2; // a few bars sit in the middle
  const x = (i) => start + (i + 0.5) * slot;
  // Gridlines sit on round numbers: steps of 1, 2 or 5 (then tens, hundreds), at most four of them.
  let gap = 1;
  for (let i = 0; max / gap > 4; i++) gap *= i % 3 === 1 ? 2.5 : 2;
  if (share) gap = 25;
  const ceiling = Math.ceil(max / gap) * gap;
  const y = (n) => H - B - (n / ceiling) * (H - T - B);

  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Photos graph">`;
  for (let n = 0; n <= ceiling; n += gap) {
    svg += `<line x1="${L}" x2="${W - R}" y1="${y(n)}" y2="${y(n)}" stroke="var(--line)"/><text x="${L - 8}" y="${y(n) + 4}" text-anchor="end">${n}${share ? "%" : ""}</text>`;
  }
  const step = Math.ceil(buckets.length / (W < 500 ? 4 : 8)) || 1;
  const hits = [];
  buckets.forEach((key, i) => {
    const count = inBucket[i].length;
    if ((buckets.length - 1 - i) % step === 0) // label back from the newest
      svg += `<text x="${x(i)}" y="${H - 6}" text-anchor="middle">${name(key)}</text>`;
    if (!count) return;
    const lines = [`${name(key)}, ${photosWord(count)}`];
    let stacked = 0;
    const w = Math.max(1, Math.min(slot * 0.6, 40));
    series.forEach((part, n) => {
      const amount = amounts[n][i];
      if (!amount) return;
      if ((series.length > 1 || part.named) && !(amount === count && part.label === name(key))) {
        lines.push(`${part.label}: ${amount}${share ? ` (${Math.round(size(amount, i))}%)` : ""}`);
      }
      if (type === "lines") return;
      const value = size(amount, i);
      svg += `<rect x="${x(i) - w / 2}" y="${y(stacked + value)}" width="${w}" height="${y(stacked) - y(stacked + value)}" fill="${part.colour}" stroke="var(--card)" stroke-width="${series.length > 1 ? 1 : 0}"/>`;
      stacked += value;
    });
    // The hover and tap area hugs the bar (the whole column for lines) and stays inside the graph.
    const hitW = Math.min(slot, w + 8), top = type === "lines" ? T : Math.max(0, Math.min(y(size(count, i)) - 4, H - B - 28));
    hits.push(`<rect class="hit" x="${x(i) - hitW / 2}" y="${top}" width="${hitW}" height="${H - B - top}" rx="4" data-tip="${lines.join("\n")}"${open ? ` data-open="${key}"` : ""}/>`);
  });
  if (type === "lines") {
    [...series.entries()].reverse().forEach(([n, part]) => {
      let path = "", dots = "", open = false;
      buckets.forEach((key, i) => {
        if (!amounts[n][i]) { open = false; return; } // no zero points
        const py = y(size(amounts[n][i], i));
        path += `${open ? "L" : "M"}${x(i)} ${py}`;
        open = true;
        dots += `<circle cx="${x(i)}" cy="${py}" r="3" fill="${part.colour}"/>`;
      });
      svg += `<path d="${path}" fill="none" stroke="${part.colour}" stroke-width="2.2" stroke-linejoin="round"/>${dots}`;
    });
  }
  const key = keyRow(series.map((p) => [p.colour, p.label]));
  return key + svg + hits.join("") + "</svg>";
}

// Draws the card for the selected setting (or shooting activity when none is).
function drawChart(s, photos, unit, span) {
  const view = prefs.view;
  for (const b of $("view").children) b.classList.toggle("on", b.dataset.v === view);
  for (const b of $("measure").children) {
    b.classList.toggle("on", view !== "donut" ? b.dataset.v === prefs.measure : b.dataset.v === "share");
    b.disabled = view === "donut"; // a donut is always a share
  }
  const used = photos.filter((p) => (s ? p[s.id] != null : true));
  const value = (p) => (s ? p[s.id] : p.device);
  const series = seriesFor(s, used.map(value));
  const over = view !== "donut";
  const what = s ? (s.id === "iso" ? "ISO" : s.name.toLowerCase()) : "device";
  const groups = new Map();
  let buckets = [], note, title;
  shownUnit = unit;

  if (over) {
    used.filter((p) => p.date).forEach((p) => {
      const key = unit === "hour" ? p.hour : UNITS[unit].index(p.date);
      if (key == null) return;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(value(p));
    });
    buckets = [...groups.keys()].sort((a, b) => a - b);
    if (unit === "hour" && buckets.length) buckets = Array.from({ length: 24 }, (_, i) => i);
    else if (!skipsEmpty(unit) && buckets.length) {
      let first = span.from ? UNITS[unit].index(span.from) : buckets[0];
      const last = span.to < "9999" ? UNITS[unit].index(span.to) : buckets[buckets.length - 1];
      if (!span.from && unit === "month") first = Math.min(first, last - 5);
      buckets = Array.from({ length: last - first + 1 }, (_, i) => first + i);
    }
    title = s ? `${s.name} over time` : "Shooting activity";
    const how = matchMedia("(pointer: coarse)").matches ? "Tap a bar, then Open, to zoom in." : "Click a bar to zoom in.";
    note = `Photos per ${unit}.${series.length > 1 ? ` Split by ${what}.` : ""}${skipsEmpty(unit) ? " Days without photos are left out." : ""}${unit === "hour" ? "" : ` ${how}`}`;
  } else {
    title = s ? `${s.name} share` : "Device share";
    note = `How this period divides by ${what}.`;
  }

  $("chartTitle").textContent = title;
  $("chartNote").textContent = groups.size || (!over && used.length) ? note : "";
  $("chart").innerHTML = view === "donut"
    ? (used.length ? donut(used.map(value), series) : '<p class="muted">No photos in this period.</p>')
    : (groups.size ? plot(groups, series, buckets, UNITS[unit].label, { type: view === "lines" ? "lines" : "bars", share: prefs.measure === "share", open: unit !== "hour" })
      : '<p class="muted">No dated photos in this period.</p>');
}

function choose(change) {
  Object.assign(prefs, change);
  try { localStorage.setItem(PREFS, JSON.stringify(prefs)); } catch {}
  render();
}
$("view").onclick = (e) => {
  const v = e.target.dataset.v;
  if (v) choose({ view: v });
};
$("measure").onclick = (e) => { if (e.target.dataset.v) choose({ measure: e.target.dataset.v }); };

// ---------- zooming in: year, month, day, hours ----------
let shownUnit = "month", trail = [];
function setPeriod({ scope: next, from, to }) {
  scope = next;
  for (const [id, value] of [["from", from], ["to", to]]) {
    $(id).value = value;
    $(id).textContent = value ? nice(value) : id === "from" ? "From" : "To";
  }
  document.querySelectorAll(".scope button").forEach((x) => x.classList.toggle("on", x.dataset.v === scope));
  $("custom").hidden = scope !== "custom";
  render();
  window.onData?.();
}
function zoom(key) {
  let from, to;
  if (shownUnit === "year") [from, to] = [`${key}-01-01`, `${key}-12-31`];
  else if (shownUnit === "month") [from, to] = [0, 1].map((end) => iso(new Date(Math.floor(key / 12), (key % 12) + end, end ? 0 : 1)));
  else from = to = new Date(key * 864e5).toISOString().slice(0, 10);
  const today = iso(new Date()), now = period();
  if (to > today) to = today;
  // Remember where we were, named as the period button or the bar that led there.
  const label = scope === "custom" ? trail[trail.length - 1]?.next || "Custom" : scope === "all" ? "All" : scope.toUpperCase();
  trail.push({ scope, from: scope === "custom" ? now.from : "", to: scope === "custom" ? now.to : "", label, next: shownUnit === "month" ? new Date(Math.floor(key / 12), key % 12).toLocaleDateString("en-GB", { month: "short", year: "numeric" }) : UNITS[shownUnit].label(key) });
  setPeriod({ scope: "custom", from, to });
}
function drawTrail() {
  $("trail").hidden = !trail.length;
  $("trail").innerHTML = trail.map((t, i) => `<button type="button" data-back="${i}">${t.label}</button> › `).join("") +
    (trail.length ? `<b>${trail[trail.length - 1].next}</b>` : "");
}
$("trail").onclick = (e) => {
  const i = e.target.dataset.back;
  if (i === undefined) return;
  const [to] = trail.splice(+i);
  setPeriod(to);
};
// Choosing a period or date by hand starts a fresh trail.
addEventListener("click", (e) => { if (e.target.closest(".scope, #calendar, #demo, #nextDemo, #exitDemo")) trail = []; }, true);

// Point at a bar to see what is in it. A mouse click zooms in; a finger gets an Open button.
const tip = document.body.appendChild(Object.assign(document.createElement("div"), { id: "tip", hidden: true }));
let pointer = "mouse";
addEventListener("pointerdown", (e) => (pointer = e.pointerType), true);
function showTip(e, offer) {
  const { tip: text, open } = e.target.dataset || {};
  tip.hidden = !text;
  if (!text) return;
  tip.textContent = text;
  if (offer && open !== undefined) {
    const button = Object.assign(document.createElement("button"), { type: "button", textContent: "Open ›" });
    button.onclick = () => { tip.hidden = true; zoom(+open); };
    tip.append(button);
  }
  tip.style.left = `${Math.max(8, Math.min(e.clientX - tip.offsetWidth / 2, innerWidth - tip.offsetWidth - 8))}px`;
  tip.style.top = `${e.clientY - tip.offsetHeight - 14 < 8 ? e.clientY + 20 : e.clientY - tip.offsetHeight - 14}px`;
}
$("chart").addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") showTip(e); });
$("chart").addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") tip.hidden = true; });
document.addEventListener("click", (e) => {
  if (tip.contains(e.target)) return;
  const { open } = e.target.dataset || {};
  if (open !== undefined && pointer === "mouse") { tip.hidden = true; zoom(+open); }
  else showTip(e, pointer !== "mouse"); // a tap anywhere else closes it
});
addEventListener("scroll", () => (tip.hidden = true), { passive: true });

// ---------- most used, in the same groups and colours as the graph ----------
let otherOpen = false; // "Other" stays open when the page redraws
const barRow = (label, n, max, colour) => `<span>${label}</span><div><i style="width:${(n / max) * 100}%;background:${colour}"></i></div><b>${n}</b>`;
function showBreakdown(s, values) {
  const list = counts(values), series = seriesFor(s, values);
  if (!list.length) { $("top").innerHTML = ""; return; }
  const rows = series.map((p) => [p, values.filter(p.has).length]);
  const max = Math.max(...rows.map(([, n]) => n));
  $("top").innerHTML = "<p class='muted'>Most used</p>" + rows.map(([p, n]) => p.label !== "Other"
    ? `<div class="bar">${barRow(p.label, n, max, p.colour)}</div>`
    : `<details class="range" ${otherOpen ? "open" : ""}><summary class="bar">${barRow(p.label, n, max, p.colour)}</summary>
       <div class="exact">${list.slice(4).map(([v, c]) => `<div class="bar">${barRow(s.fmt(v), c, max, p.colour)}</div>`).join("")}</div></details>`).join("");
}
// toggle does not bubble, so listen on the way down.
$("top").addEventListener("toggle", (e) => { if (e.target.matches("details.range")) otherOpen = e.target.open; }, true);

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

  if (new Set(all.map((p) => p.device)).size < 2) off.clear(); // nothing to choose between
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
  tip.hidden = true;
  drawTrail();
  drawChart(s, photos, unit, span);

  const chosen = all.filter((p) => !off.has(p.device)), none = !chosen.length;
  if (off.size) $("count").textContent += ` from ${new Set(chosen.map((p) => p.device)).size} of ${new Set(all.map((p) => p.device)).size} devices`;
  if (none) $("chartNote").textContent = "";
  if (none) $("chart").innerHTML = '<p class="muted">No devices selected. Tick one in the Devices panel below.</p>';
  $("outings").textContent = none ? "" : outingLine(photos);

  if (s) showBreakdown(s, photos.map((p) => p[s.id]).filter((v) => v != null));
  else $("top").innerHTML = "";

  const listed = counts(all.map((p) => p.device)), several = listed.length > 1;
  $("devices").innerHTML = ["camera", "drone"].map((type) => {
    const group = listed.filter(([d]) => typeOf({ device: d }) === type);
    return group.length ? `<p class="muted small">${type === "camera" ? "Cameras" : "Drones"}</p>` + group.map(([d, n]) =>
      `<div class="row device"><label>${several ? `<input type="checkbox" data-pick="${esc(d)}" ${off.has(d) ? "" : "checked"}>` : ""}
       <span>${esc(d)} <span class="muted">(${n})</span></span></label>
       <button data-device="${esc(d)}">${type}</button></div>`).join("") : "";
  }).join("");
  $("pickAll").hidden = !several;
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
$("devices").onchange = (e) => {
  const d = e.target.dataset.pick;
  if (e.target.checked) off.delete(d); else off.add(d);
  render();
};
$("pickAll").onclick = (e) => {
  const all = "all" in e.target.dataset;
  if (!all && !("none" in e.target.dataset)) return;
  if (all) off.clear(); else Object.values(demo || data.photos).forEach((p) => off.add(p.device));
  render();
};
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
  try { localStorage.removeItem(KEY + ".spots"); localStorage.removeItem(KEY + ".backup"); } catch {}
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
