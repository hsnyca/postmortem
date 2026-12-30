// Side panels: clock, weather, nearby spots, range and notes.
let forecast = null;

// ---------- one smooth dissolve ----------
// The browser blends the old picture of the page into the new one, so whatever stays the same
// does not flicker. Where it cannot, or less motion is wanted, the change is simply instant.
const calm = Boolean(document.startViewTransition) && !matchMedia("(prefers-reduced-motion: reduce)").matches;
let waiting = null; // changes made by the same tap share one blend
function blend(change) {
  if (!calm) return change();
  if (waiting) { waiting.push(change); return; }
  waiting = [change];
  const transition = document.startViewTransition(() => {
    const changes = waiting;
    waiting = null;
    changes.forEach((c) => c());
  });
  transition.ready.catch(() => {}); // a quicker second tap skips the first blend
}

// Pick a type of place to page through all of them, nearest first.
const PER_PAGE = 8, SPOT_CACHE = KEY + ".spots";
let spotAll = [], spotPage = 0, spotRequest = 0;
function markKind(kind) {
  for (const b of $("spotKinds").children) {
    b.classList.toggle("on", b.dataset.kind === kind);
    b.setAttribute("aria-pressed", b.dataset.kind === kind);
  }
}
function showSpots() {
  blend(() => {
    const pages = Math.ceil(spotAll.length / PER_PAGE);
    $("spots").innerHTML = spotAll.slice(spotPage * PER_PAGE, (spotPage + 1) * PER_PAGE).map((s) =>
      `<li><a href="https://www.openstreetmap.org/?mlat=${s.lat}&mlon=${s.lon}#map=17/${s.lat}/${s.lon}" target="_blank" rel="noopener" title="${esc(s.name)}">${esc(s.name)}</a></li>`).join("");
    $("spots").classList.add("paged");
    $("pager").hidden = false;
    $("pageText").textContent = `Page ${spotPage + 1} of ${pages}`;
    $("prevSpots").disabled = spotPage === 0;
    $("nextSpots").disabled = spotPage >= pages - 1;
  });
}
// Clear the list, with an optional message.
function setSpots(lines = []) {
  spotRequest++;
  spotAll = []; spotPage = 0;
  markKind(null);
  blend(() => {
    $("spots").innerHTML = lines.join("");
    $("spots").classList.remove("paged");
    $("pager").hidden = true;
  });
}
$("prevSpots").onclick = () => { spotPage--; showSpots(); };
$("nextSpots").onclick = () => { spotPage++; showSpots(); };

async function getJSON(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(res.status);
  return res.json();
}

function tick() {
  const now = new Date(), h = now.getHours();
  $("clock").textContent = now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  $("dateText").textContent = now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
  document.documentElement.dataset.time = h < 5 || h >= 20 ? "night" : h < 9 ? "dawn" : h >= 16 ? "dusk" : "day";
}

const SKY = (code) => code === 0 ? "Clear" : code <= 3 ? "Some cloud" : code <= 48 ? "Fog" : code <= 67 ? "Rain" : code <= 77 ? "Snow" : code <= 82 ? "Showers" : code <= 86 ? "Snow showers" : "Thunderstorm";
const row = (k, v) => `<div class="kv"><span class="muted">${k}</span><span>${v}</span></div>`;

// Turns the forecast for one moment into a plain sentence about the light.
function lightAt(time, sun) {
  const h = forecast.hourly;
  let i = 0;
  h.time.forEach((t, n) => { if (Math.abs(t - time) < Math.abs(h.time[i] - time)) i = n; });
  const code = h.weather_code[i], cloud = h.cloud_cover[i];
  // Rain falling now also counts for anything in the next hour or so.
  const wetNow = Math.abs(time - Date.now() / 1000) < 5400 && forecast.current.precipitation > 0;
  if (code >= 95) return "Thunderstorm. Better to stay in.";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "Snow. Lovely on foot, poor for the drone.";
  if (wetNow || (code >= 51 && code <= 82) || h.precipitation_probability[i] >= 60) return "Rain likely. Good for reflections, bad for the drone.";
  if (code === 45 || code === 48) return "Fog. Moody shots, faraway things fade.";
  if (cloud <= 25) return "Clear sky. Warm light and long shadows.";
  if (cloud <= 70) return `Some clouds. The ${sun} may be colourful.`;
  return "Overcast. Even light, hardly any shadows.";
}

function showWeather() {
  if (!forecast) return;
  const c = forecast.current, sunset = forecast.daily.sunset[0], rise = forecast.daily.sunrise[0];
  const at = (s) => new Date(s * 1000).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: forecast.timezone });
  const now = Date.now() / 1000;
  const evening = sunset - 3600;
  const report = (label, time, sun) => `<p class="light"><span class="muted small">${label} ${at(time)}</span><br>${lightAt(time + 1800, sun)}</p>`;
  const tonight = now < sunset ? report(now < evening ? "Golden hour today," : "Golden hour now, since", evening, "sunset") : "";
  $("weather").innerHTML = `<p><strong>${esc(data.place.name)}</strong> · ${Math.round(c.temperature_2m)}°C</p>` +
    (new Date().toLocaleString("en-GB", { timeZone: forecast.timezone }) !== new Date().toLocaleString("en-GB")
      ? `<p class="muted small">Times below are local to ${esc(data.place.name.split(",")[0])}.</p>` : "") +
    tonight + report("Tomorrow morning,", forecast.daily.sunrise[1], "sunrise") +
    row("Sky", `${SKY(c.weather_code)} (${c.cloud_cover}%)`) +
    row("Precipitation", `${c.precipitation} mm`) +
    (c.visibility != null ? row("Visibility", `${Math.round(c.visibility / 1000)} km`) : "") +
    row("Wind / gusts", `${Math.round(c.wind_speed_10m)} / ${Math.round(c.wind_gusts_10m)} km/h`) +
    row("Sunrise / sunset", `${at(rise)} / ${at(sunset)}`);
}

let weatherRequest = 0;
async function loadWeather() {
  const mine = ++weatherRequest, place = data.place;
  forecast = null;
  $("weather").textContent = "";
  if (!place) return;
  $("weather").textContent = "Loading forecast…";
  try {
    const result = await getJSON(`https://api.open-meteo.com/v1/forecast?latitude=${place.lat}&longitude=${place.lon}` +
      "&current=temperature_2m,weather_code,cloud_cover,precipitation,visibility,wind_speed_10m,wind_gusts_10m" +
      "&hourly=cloud_cover,precipitation_probability,weather_code&daily=sunrise,sunset&forecast_days=2&timezone=auto&timeformat=unixtime");
    if (mine !== weatherRequest) return; // a newer place was chosen
    forecast = result;
    blend(showWeather);
  } catch {
    if (mine === weatherRequest) $("weather").textContent = "Could not load the forecast. Set the place again to retry.";
  }
}

function setPlace(place) {
  data.place = place;
  save();
  setSpots([]);
  loadWeather();
}

$("placeForm").onsubmit = async (e) => {
  e.preventDefault();
  $("weather").textContent = "Looking up the city…";
  try {
    const found = (await getJSON(`https://geocoding-api.open-meteo.com/v1/search?count=1&name=${encodeURIComponent($("city").value.trim())}`)).results?.[0];
    if (!found) { $("weather").textContent = "No city by that name."; return; }
    $("city").value = "";
    setPlace({ name: [found.name, found.country].filter(Boolean).join(", "), lat: found.latitude, lon: found.longitude });
  } catch { $("weather").textContent = "Could not search. Check your connection."; }
};

$("locate").onclick = () => {
  if (!navigator.geolocation) { $("weather").textContent = "Location is not available. Type a city instead."; return; }
  $("weather").textContent = "Finding you…";
  navigator.geolocation.getCurrentPosition(
    // Rounded to about 1 km before it is saved or sent.
    ({ coords }) => setPlace({ name: "Your location", lat: +coords.latitude.toFixed(2), lon: +coords.longitude.toFixed(2) }),
    () => { $("weather").textContent = "Location was not shared. Type a city instead."; },
    { timeout: 15000 });
};

// One search covers all three types and is kept for a week.
async function getSpots(place) {
  try {
    const saved = JSON.parse(localStorage.getItem(SPOT_CACHE));
    if (saved.lat === place.lat && saved.lon === place.lon && Date.now() - saved.time < 7 * 864e5 && saved.spots.length) return saved.spots;
  } catch {}
  const near = `(around:5000,${place.lat},${place.lon})`;
  // Each kind gets its own limit so parks do not crowd out viewpoints.
  const query = `[out:json][timeout:15];` +
    `nwr["tourism"="viewpoint"]["name"]${near};out center 60;` +
    `nwr["historic"~"monument|castle|ruins|tower|fort"]["name"]${near};out center 60;` +
    `nwr["leisure"="park"]["name"]${near};out center 60;`;
  const found = (await getJSON(`https://overpass-api.de/api/interpreter?data=${encodeURIComponent(query)}`)).elements;
  // The same name can be mapped more than once.
  const spots = [...new Map(found.map((s) => [s.tags.name, {
    name: s.tags.name, lat: Number(s.lat ?? s.center?.lat), lon: Number(s.lon ?? s.center?.lon),
    kind: s.tags.tourism === "viewpoint" ? "Viewpoint" : s.tags.historic ? "Landmark" : "Park",
  }])).values()];
  try { localStorage.setItem(SPOT_CACHE, JSON.stringify({ lat: place.lat, lon: place.lon, time: Date.now(), spots })); } catch {}
  return spots;
}
$("spotKinds").onclick = async (e) => {
  const kind = e.target.dataset.kind, place = data.place;
  if (!kind) return;
  if (e.target.classList.contains("on")) { setSpots(); return; } // tapping it again closes the list
  if (!place) { setSpots(["<li>Set a city or location under Today first.</li>"]); return; }
  setSpots(["<li>Searching…</li>"]);
  markKind(kind);
  const mine = spotRequest; // a newer choice or place cancels this one
  try {
    const spots = await getSpots(place);
    if (mine !== spotRequest) return;
    const far = (s) => Math.hypot(s.lat - place.lat, (s.lon - place.lon) * Math.cos((place.lat * Math.PI) / 180));
    const found = spots.filter((s) => s.kind === kind).sort((a, b) => far(a) - far(b));
    if (!found.length) { setSpots([`<li>No named ${kind.toLowerCase()}s within 5 km.</li>`]); markKind(kind); return; }
    spotAll = found;
    showSpots();
  } catch { if (mine === spotRequest) setSpots(["<li>The map service did not answer. Try again in a minute.</li>"]); }
};

// Range only counts up: no targets, no streaks.
function renderRange() {
  const span = period();
  const photos = Object.values(demo || data.photos).filter((p) => inPeriod(p.date, span));
  const distinct = (k) => new Set(photos.map((p) => p[k]).filter((v) => v != null)).size;
  const names = { "1d": "today", "1w": "in the last 7 days", "1m": "in the last 30 days", "1y": "in the last 12 months", all: "over all time", custom: "in your chosen dates" };
  $("rangeNote").textContent = `Variety you explored ${names[scope]}.`;
  $("range").innerHTML = row("Focal lengths", distinct("focal")) + row("Hours of the day", distinct("hour")) +
    row("Days out with a camera", distinct("date"));
}

// ---------- note pages ----------
let notePage = 0;
function showNote() {
  // Notes saved by earlier versions become the first page.
  if (!Array.isArray(data.pages) || !data.pages.length) data.pages = [""];
  if (data.notes) { data.pages = [data.notes, ...data.pages.filter((p) => p && p !== data.notes)]; data.notes = ""; save(); }
  notePage = Math.max(0, Math.min(notePage, data.pages.length - 1));
  $("notes").value = data.pages[notePage];
  $("noteText").textContent = `Page ${notePage + 1} of ${data.pages.length}`;
  $("prevNote").disabled = notePage === 0;
  $("nextNote").disabled = notePage === data.pages.length - 1;
  $("deleteNote").disabled = data.pages.length === 1 && !data.pages[0];
}
$("notes").oninput = () => { data.pages[notePage] = $("notes").value; $("deleteNote").disabled = false; save(); };
$("prevNote").onclick = () => { notePage--; showNote(); };
$("nextNote").onclick = () => { notePage++; showNote(); };
$("addNote").onclick = () => { data.pages.push(""); notePage = data.pages.length - 1; save(); showNote(); $("notes").focus(); };
$("deleteNote").onclick = () => {
  if (data.pages[notePage] && !confirm("Delete this page of notes?")) return;
  data.pages.splice(notePage, 1);
  if (!data.pages.length) data.pages = [""];
  save(); showNote();
};

window.onData = renderRange;
window.onReset = () => {
  notePage = 0;
  showNote();
  setSpots([]);
  loadWeather();
};

tick();
setInterval(() => { tick(); showWeather(); }, 15000);
setInterval(loadWeather, 30 * 60 * 1000);
renderRange();
window.onReset();
