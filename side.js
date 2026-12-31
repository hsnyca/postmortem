// Side panels: clock, weather, nearby spots, range and notes.
let forecast = null;

// ---------- animation on or off ----------
// The device's "reduce motion" setting decides until the button is used.
let motion = !matchMedia("(prefers-reduced-motion: reduce)").matches;
try { motion = (localStorage.getItem(KEY + ".motion") || (motion ? "on" : "off")) === "on"; } catch {}
function setMotion(on) {
  motion = on;
  document.documentElement.classList.toggle("still", !on);
  $("motion").setAttribute("aria-pressed", on);
}
setMotion(motion);

// ---------- one smooth dissolve ----------
// The browser blends the old picture of the page into the new one, so whatever stays the same
// does not flicker. Where it cannot, or animation is off, the change is simply instant.
let waiting = null, applying = false; // changes made by the same tap share one blend
function blend(change) {
  if (applying || !motion || !document.startViewTransition) return change();
  if (waiting) { waiting.push(change); return; }
  waiting = [change];
  const transition = document.startViewTransition(() => {
    const changes = waiting;
    waiting = null;
    applying = true;
    try { changes.forEach((c) => c()); } finally { applying = false; }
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
    $("pageText").textContent = L(`Page ${spotPage + 1} of ${pages}`, `Sayfa ${spotPage + 1} / ${pages}`);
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
  $("dateText").textContent = now.toLocaleDateString(locale(), { weekday: "long", day: "numeric", month: "long" });
  document.documentElement.dataset.time = h < 5 || h >= 20 ? "night" : h < 9 ? "dawn" : h >= 16 ? "dusk" : "day";
}

const SKY = (code) => L(...(code === 0 ? ["Clear", "Açık"] : code <= 3 ? ["Some cloud", "Az bulutlu"] : code <= 48 ? ["Fog", "Sis"] : code <= 67 ? ["Rain", "Yağmur"]
  : code <= 77 ? ["Snow", "Kar"] : code <= 82 ? ["Showers", "Sağanak"] : code <= 86 ? ["Snow showers", "Kar sağanağı"] : ["Thunderstorm", "Gök gürültülü fırtına"]));
const row = (k, v) => `<div class="kv"><span class="muted">${k}</span><span>${v}</span></div>`;

// Turns the forecast for one moment into a plain sentence about the light.
function lightAt(time, sunset) {
  const h = forecast.hourly;
  let i = 0;
  h.time.forEach((t, n) => { if (Math.abs(t - time) < Math.abs(h.time[i] - time)) i = n; });
  const code = h.weather_code[i], cloud = h.cloud_cover[i];
  // Rain falling now also counts for anything in the next hour or so.
  const wetNow = Math.abs(time - Date.now() / 1000) < 5400 && forecast.current.precipitation > 0;
  if (code >= 95) return L("Thunderstorm. Better to stay in.", "Gök gürültülü fırtına. Evde kalmak daha iyi.");
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return L("Snow. Lovely on foot, poor for the drone.", "Kar. Yürüyüşte çok güzel, drone için kötü.");
  if (wetNow || (code >= 51 && code <= 82) || h.precipitation_probability[i] >= 60) return L("Rain likely. Good for reflections, bad for the drone.", "Yağmur olası. Yansımalar için iyi, drone için kötü.");
  if (code === 45 || code === 48) return L("Fog. Moody shots, faraway things fade.", "Sis. Atmosferik kareler; uzaktakiler silikleşir.");
  if (cloud <= 25) return L("Clear sky. Warm light and long shadows.", "Açık gökyüzü. Sıcak ışık ve uzun gölgeler.");
  if (cloud <= 70) return sunset ? L("Some clouds. The sunset may be colourful.", "Parçalı bulutlu. Gün batımı renkli olabilir.") : L("Some clouds. The sunrise may be colourful.", "Parçalı bulutlu. Gün doğumu renkli olabilir.");
  return L("Overcast. Even light, hardly any shadows.", "Kapalı. Yumuşak ışık, neredeyse gölgesiz.");
}

function showWeather() {
  if (!forecast) return;
  const c = forecast.current, sunset = forecast.daily.sunset[0], rise = forecast.daily.sunrise[0];
  const at = (s) => new Date(s * 1000).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: forecast.timezone });
  const now = Date.now() / 1000;
  const evening = sunset - 3600;
  const report = (label, time, sun) => `<p class="light"><span class="muted small">${label} ${at(time)}</span><br>${lightAt(time + 1800, sun === "sunset")}</p>`;
  const tonight = now < sunset ? report(now < evening ? L("Golden hour today,", "Bugün altın saat:") : L("Golden hour now, since", "Altın saat başladı:"), evening, "sunset") : "";
  $("weather").innerHTML = `<p><strong>${esc(placeName(data.place))}</strong> · ${Math.round(c.temperature_2m)}°C</p>` +
    (new Date().toLocaleString("en-GB", { timeZone: forecast.timezone }) !== new Date().toLocaleString("en-GB")
      ? `<p class="muted small">${L(`Times below are local to ${esc(placeName(data.place, false).split(",")[0])}.`, `Aşağıdaki saatler ${esc(placeName(data.place, false).split(",")[0])} yerel saatidir.`)}</p>` : "") +
    tonight + report(L("Tomorrow morning,", "Yarın sabah"), forecast.daily.sunrise[1], "sunrise") +
    row(L("Sky", "Gökyüzü"), `${SKY(c.weather_code)} (${c.cloud_cover}%)`) +
    row(L("Precipitation", "Yağış"), `${c.precipitation} mm`) +
    (c.visibility != null ? row(L("Visibility", "Görüş"), `${Math.round(c.visibility / 1000)} km`) : "") +
    row(L("Wind / gusts", "Rüzgâr / hamle"), `${Math.round(c.wind_speed_10m)} / ${Math.round(c.wind_gusts_10m)} ${L("km/h", "km/sa")}`) +
    row(L("Sunrise / sunset", "Gün doğumu / batımı"), `${at(rise)} / ${at(sunset)}`);
}

let weatherRequest = 0;
async function loadWeather() {
  const mine = ++weatherRequest, place = data.place;
  forecast = null;
  $("weather").textContent = "";
  if (!place) return;
  $("weather").textContent = L("Loading forecast…", "Hava durumu yükleniyor…");
  try {
    const result = await getJSON(`https://api.open-meteo.com/v1/forecast?latitude=${place.lat}&longitude=${place.lon}` +
      "&current=temperature_2m,weather_code,cloud_cover,precipitation,visibility,wind_speed_10m,wind_gusts_10m" +
      "&hourly=cloud_cover,precipitation_probability,weather_code&daily=sunrise,sunset&forecast_days=2&timezone=auto&timeformat=unixtime");
    if (mine !== weatherRequest) return; // a newer place was chosen
    forecast = result;
    blend(showWeather);
  } catch {
    if (mine === weatherRequest) $("weather").textContent = L("Could not load the forecast. Set the place again to retry.", "Hava durumu alınamadı. Yeniden denemek için konumu tekrar ayarlayın.");
  }
}

function setPlace(place) {
  data.place = place;
  save();
  setSpots([]);
  loadWeather();
}

// OpenStreetMap knows cities by their names in many languages, so "İzmir", "Londra" and "London"
// all work. It sends back both the English and Turkish names, and they are kept so that switching
// language needs no new search. Open-Meteo is the second try.
async function findCity(text) {
  const q = encodeURIComponent(text);
  try {
    const [hit] = await getJSON(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&featureType=settlement&addressdetails=1&namedetails=1&accept-language=${lang}&q=${q}`);
    if (hit) {
      const n = hit.namedetails || {}, local = n.name || hit.name || text;
      return { name: hit.name || local, names: { en: n["name:en"] || local, tr: n["name:tr"] || local },
        country: hit.address?.country_code?.toUpperCase(), lat: +hit.lat, lon: +hit.lon };
    }
  } catch {}
  const found = (await getJSON(`https://geocoding-api.open-meteo.com/v1/search?count=1&language=${lang}&name=${q}`)).results?.[0];
  return found && { name: found.name, country: found.country_code, lat: found.latitude, lon: found.longitude };
}
// "Kopenhag, Danimarka" or "Copenhagen, Denmark". The browser knows country names itself.
function placeName(place, withCountry = true) {
  if (place.name === "Your location") return L("Your location", "Konumunuz");
  const city = place.names?.[lang] || place.name;
  let country = "";
  if (withCountry && place.country) try { country = new Intl.DisplayNames([lang], { type: "region" }).of(place.country); } catch {}
  return [city, country].filter(Boolean).join(", ");
}
$("placeForm").onsubmit = async (e) => {
  e.preventDefault();
  $("weather").textContent = L("Looking up the city…", "Şehir aranıyor…");
  try {
    const place = await findCity($("city").value.trim());
    if (!place) { $("weather").textContent = L("No city by that name.", "Bu adda bir şehir bulunamadı."); return; }
    $("city").value = "";
    setPlace(place);
  } catch { $("weather").textContent = L("Could not search. Check your connection.", "Arama yapılamadı. Bağlantınızı kontrol edin."); }
};

$("locate").onclick = () => {
  if (!navigator.geolocation) { $("weather").textContent = L("Location is not available. Type a city instead.", "Konum kullanılamıyor. Bir şehir yazın."); return; }
  $("weather").textContent = L("Finding you…", "Konumunuz bulunuyor…");
  navigator.geolocation.getCurrentPosition(
    // Rounded to about 1 km before it is saved or sent.
    ({ coords }) => setPlace({ name: "Your location", lat: +coords.latitude.toFixed(2), lon: +coords.longitude.toFixed(2) }),
    () => { $("weather").textContent = L("Location was not shared. Type a city instead.", "Konum paylaşılmadı. Bir şehir yazın."); },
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
  if (!place) { setSpots([`<li>${L("Set a city or location under Today first.", "Önce Bugün bölümünden bir şehir veya konum ayarlayın.")}</li>`]); return; }
  setSpots([`<li>${L("Searching…", "Aranıyor…")}</li>`]);
  markKind(kind);
  const mine = spotRequest; // a newer choice or place cancels this one
  try {
    const spots = await getSpots(place);
    if (mine !== spotRequest) return;
    const far = (s) => Math.hypot(s.lat - place.lat, (s.lon - place.lon) * Math.cos((place.lat * Math.PI) / 180));
    const found = spots.filter((s) => s.kind === kind).sort((a, b) => far(a) - far(b));
    if (!found.length) { setSpots([`<li>${L(`No named ${kind.toLowerCase()}s within 5 km.`, `5 km içinde adı olan ${{ Viewpoint: "manzara noktası", Landmark: "tarihi yer", Park: "park" }[kind]} yok.`)}</li>`]); markKind(kind); return; }
    spotAll = found;
    showSpots();
  } catch { if (mine === spotRequest) setSpots([`<li>${L("The map service did not answer. Try again in a minute.", "Harita servisi yanıt vermedi. Bir dakika sonra tekrar deneyin.")}</li>`]); }
};

// Range only counts up: no targets, no streaks.
function renderRange() {
  const span = period();
  const photos = Object.values(demo || data.photos).filter((p) => inPeriod(p.date, span));
  const distinct = (k) => new Set(photos.map((p) => p[k]).filter((v) => v != null)).size;
  const names = { "1d": "today", "1w": "in the last 7 days", "1m": "in the last 30 days", "1y": "in the last 12 months", all: "over all time", custom: "in your chosen dates" };
  const adlar = { "1d": "Bugün", "1w": "Son 7 günde", "1m": "Son 30 günde", "1y": "Son 12 ayda", all: "Tüm zamanlarda", custom: "Seçilen tarihlerde" };
  $("rangeNote").textContent = L(`Variety you explored ${names[scope]}.`, `${adlar[scope]} keşfettiğiniz çeşitlilik.`);
  $("range").innerHTML = row(L("Focal lengths", "Odak uzaklıkları"), distinct("focal")) + row(L("Hours of the day", "Günün saatleri"), distinct("hour")) +
    row(L("Days out with a camera", "Kamerayla çıkılan günler"), distinct("date"));
}

// ---------- note pages ----------
let notePage = 0;
function showNote() {
  // Notes saved by earlier versions become the first page.
  if (!Array.isArray(data.pages) || !data.pages.length) data.pages = [""];
  if (data.notes) { data.pages = [data.notes, ...data.pages.filter((p) => p && p !== data.notes)]; data.notes = ""; save(); }
  notePage = Math.max(0, Math.min(notePage, data.pages.length - 1));
  $("notes").value = data.pages[notePage];
  $("noteText").textContent = L(`Page ${notePage + 1} of ${data.pages.length}`, `Sayfa ${notePage + 1} / ${data.pages.length}`);
  $("prevNote").disabled = notePage === 0;
  $("nextNote").disabled = notePage === data.pages.length - 1;
  $("deleteNote").disabled = data.pages.length === 1 && !data.pages[0];
}
$("notes").oninput = () => { data.pages[notePage] = $("notes").value; $("deleteNote").disabled = false; save(); };
$("prevNote").onclick = () => { notePage--; showNote(); };
$("nextNote").onclick = () => { notePage++; showNote(); };
$("addNote").onclick = () => { data.pages.push(""); notePage = data.pages.length - 1; save(); showNote(); $("notes").focus(); };
$("deleteNote").onclick = () => {
  if (data.pages[notePage] && !confirm(L("Delete this page of notes?", "Bu not sayfası silinsin mi?"))) return;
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
