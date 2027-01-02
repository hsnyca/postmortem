// English and Turkish. The page is written in English; this file holds the Turkish.
let lang = "en";
try { lang = localStorage.getItem("postmortem.v1.lang") === "tr" ? "tr" : "en"; } catch {}
// For text made by the scripts.
const L = (en, tr) => (lang === "tr" ? tr : en);
const locale = () => L("en-GB", "tr-TR");

// For text written in index.html, keyed by the English.
const TR = {
  "Today": "Bugün", "City": "Şehir", "Set": "Ayarla", "Use my location": "Konumumu kullan",
  "Your place is sent to Open-Meteo and OpenStreetMap.": "Konumunuz Open-Meteo ve OpenStreetMap'e gönderilir.",
  "Nearby spots": "Yakındaki yerler", "Views": "Manzara", "Landmarks": "Tarihi", "Parks": "Parklar",
  "Previous results": "Önceki sonuçlar", "Next results": "Sonraki sonuçlar",
  "Map data © OpenStreetMap contributors. A listing does not mean drones are allowed.": "Harita verisi © OpenStreetMap katkıcıları. Listede olması drone uçurmanın serbest olduğu anlamına gelmez.",
  "What your camera says you did. Photos are read on this device and never uploaded.": "Kameranız neler yaptığınızı anlatıyor. Fotoğraflar bu cihazda okunur, hiçbir yere yüklenmez.",
  "Add photos": "Fotoğraf ekle", "Drop originals here. JPEG works best; RAW support varies.": "Orijinalleri buraya bırakın. En iyisi JPEG; RAW desteği değişir.",
  "Choose photos": "Fotoğraf seç", "OK": "Tamam", "No photos yet.": "Henüz fotoğraf yok.", "Look around with sample data": "Örnek verilerle göz atın",
  "Sample data (": "Örnek veri (", "), not saved.": "), kaydedilmez.", "Try another": "Başka dene", "Exit": "Çık",
  "Your history lives only in this browser. Save a copy?": "Geçmişiniz yalnızca bu tarayıcıda duruyor. Bir kopya kaydedilsin mi?",
  "Back up": "Yedekle", "Later": "Sonra", "All": "Tümü", "Camera": "Kamera", "Drone": "Drone", "Time period": "Zaman aralığı",
  "1D": "1G", "1W": "1H", "1M": "1A", "1Y": "1Y", "Custom": "Özel", "From": "Başlangıç", "To": "Bitiş", "Choose a date": "Tarih seçin",
  "Your most used settings. Tap one to see it over time.": "En çok kullandığınız ayarlar. Zaman içindeki değişimini görmek için birine dokunun.",
  "Zoomed period": "Yakınlaştırılan dönem", "Show as": "Gösterim", "Count": "Adet", "Share": "Oran", "Devices": "Cihazlar",
  "Tick the devices to include. Counts cover all your photos, whatever period is selected. Tap a type if a device was sorted wrongly.": "Dahil edilecek cihazları işaretleyin. Sayılar, seçili dönemden bağımsız olarak tüm fotoğraflarınızı kapsar. Bir cihaz yanlış sınıflandıysa türüne dokunun.",
  "Show all": "Tümünü göster", "Clear all": "Tümünü kaldır", "Range": "Çeşitlilik", "Quest": "Görev", "On foot": "Yürüyüş",
  "Roll a quest": "Görev al", "Done it": "Yaptım", "Notes": "Notlar", "Shot ideas, places, things to try": "Çekim fikirleri, yerler, denenecekler",
  "Previous page": "Önceki sayfa", "Next page": "Sonraki sayfa", "Add page": "Sayfa ekle", "Delete page": "Sayfayı sil",
  "Options": "Seçenekler", "Open options": "Seçenekleri aç", "Restore": "Geri yükle", "Erase data…": "Verileri sil…", "Erase data": "Verileri sil",
  "Tick what to erase. It cannot be undone, so back up first if unsure.": "Silinecekleri işaretleyin. Geri alınamaz; emin değilseniz önce yedekleyin.",
  "Photos": "Fotoğraflar", "Which photos": "Hangi fotoğraflar", "All photos": "Tüm fotoğraflar", "Last 7 days": "Son 7 gün", "Last 30 days": "Son 30 gün",
  "Last 12 months": "Son 12 ay", "Older than 12 months": "12 aydan eski", "Chosen dates": "Seçilen tarihler", "Quests and achievements": "Görevler ve başarılar",
  "Your themes": "Temalarınız", "Saved city and weather": "Kayıtlı şehir ve hava durumu", "Everything": "Her şey", "Erase selected": "Seçilenleri sil",
  "RAW and JPEG": "RAW ve JPEG", "A RAW file and its JPEG with the same name, camera and minute count as one photo.": "Aynı ada, kameraya ve dakikaya sahip bir RAW dosyası ile JPEG'i tek fotoğraf sayılır.",
  "Colour": "Renk", "Colour theme": "Renk teması", "Turquoise": "Turkuaz", "Rose": "Pembe", "Plum": "Mürdüm", "Terracotta": "Kiremit", "Lime": "Fıstık yeşili",
  "New theme": "Yeni tema", "Edit": "Düzenle", "Delete": "Sil", "Ideas": "Fikirler", "Memories": "Anılar", "Legend": "Açıklamalar", "Animation": "Animasyon",
  "Welcome": "Hoş geldiniz", "Add photos.": "Fotoğraf ekleyin.", "They are read on this device and never uploaded.": "Bu cihazda okunur, hiçbir yere yüklenmez.",
  "Tap a setting": "Bir ayara dokunun", "to see how it changes over time.": "ve zaman içinde nasıl değiştiğini görün.",
  "Tap a bar": "Bir sütuna dokunun", "to zoom in, from years down to hours.": "ve yıllardan saatlere kadar yakınlaşın.", "Got it": "Anladım",
  "How this app counts and estimates things.": "Uygulamanın nasıl saydığı ve tahmin ettiği.",
  "Outing": "Çekim turu", "A run of photos with no break longer than an hour. Its length runs from the first shot to the last. “Typical” is the middle outing.": "Arasında bir saatten uzun boşluk olmayan fotoğraflar. Süresi ilk kareden son kareye kadardır. “Tipik”, ortadaki turdur.",
  "Most used": "En çok kullanılan", "The single most frequent value in the chosen period and device filter.": "Seçili dönem ve cihazlarda en sık görülen değer.",
  "Graph": "Grafik", "Bar height is the number of photos. Share makes every bar full height, to compare the mix between periods. With more than five values, the four most used are shown and the rest become “Other”.": "Sütun yüksekliği fotoğraf sayısıdır. Oran, dönemler arasındaki dağılımı karşılaştırmak için her sütunu tam boy yapar. Beşten fazla değer varsa en çok kullanılan dördü gösterilir, kalanı “Diğer” olur.",
  "Zooming in": "Yakınlaştırma", "Open a year to see its months, a month for its days, a day for its hours. Click a bar, or tap it and then Open. The whole page follows; use the trail beside the graph title to go back.": "Aylarını görmek için bir yılı, günlerini görmek için bir ayı, saatlerini görmek için bir günü açın. Sütuna tıklayın ya da dokunup Aç'ı seçin. Tüm sayfa buna uyar; geri dönmek için grafik başlığının yanındaki izi kullanın.",
  "Month or year": "Ay mı yıl mı", "Long histories switch to years: beyond three years, or sooner on a narrow screen.": "Uzun geçmişler yıllara geçer: üç yıldan sonra, dar ekranda daha erken.",
  "Focal length": "Odak uzaklığı", "The lens value recorded in the file. If the file also gives a 35 mm equivalent that differs, it follows after ≈.": "Dosyaya kaydedilen lens değeri. Dosyada bundan farklı bir 35 mm eşdeğeri de varsa ≈ işaretinden sonra gösterilir.",
  "Time": "Saat", "The capturing device’s clock, with no time zone conversion. Photos are counted by the hour.": "Çeken cihazın saati; saat dilimi dönüşümü yapılmaz. Fotoğraflar saat saat sayılır.",
  "Altitude": "İrtifa", "Height relative to the take-off point as the drone recorded it, not above the ground below.": "Drone'un kaydettiği, kalkış noktasına göre yükseklik; altındaki zemine göre değil.",
  "Golden hour": "Altın saat", "Estimated as the hour before sunset, not calculated from sun angle. The morning report covers the hour after sunrise.": "Güneş açısından hesaplanmaz; gün batımından önceki saat olarak alınır. Sabah bilgisi gün doğumundan sonraki saati kapsar.",
  "Camera or drone": "Kamera mı drone mu", "Guessed from the model name; phones count as cameras. Correct it under the Devices panel. With several devices, tick which to include in the Devices panel under the graph.": "Model adından tahmin edilir; telefonlar kamera sayılır. Cihazlar panelinden düzeltebilirsiniz. Birden çok cihaz varsa grafiğin altındaki Cihazlar panelinden hangilerinin dahil olacağını seçin.",
  "Distinct focal lengths, hours and shooting days. Variety, not a score.": "Farklı odak uzaklıkları, saatler ve çekim günleri. Puan değil, çeşitlilik.",
  "Based on the last 30 days if they hold 10 photos or more, otherwise everything.": "Son 30 günde 10 veya daha fazla fotoğraf varsa onlara, yoksa tümüne dayanır.",
  "The same date in an earlier year, or failing that within three days of it.": "Önceki bir yılın aynı günü; yoksa o günün üç gün çevresi.",
  "Backup reminder": "Yedek hatırlatıcı", "Appears after a week without any backup, or a month after your last one if you have added photos since. “Later” hides it for a week.": "Hiç yedek yoksa bir hafta sonra, varsa son yedekten bir ay sonra (yeni fotoğraf eklediyseniz) görünür. “Sonra” bir hafta gizler.",
  "Show the welcome again": "Karşılama ekranını yeniden göster", "Close": "Kapat",
  "Custom theme": "Özel tema", "Your theme": "Temanız", "Name": "Ad", "Accent": "Vurgu", "Background": "Arka plan", "Panels": "Paneller", "Save": "Kaydet", "Cancel": "Vazgeç",
  "Changelog": "Sürüm notları",
  // release notes
  "Big imports are saved as they go. Your data is better protected. The photo reader now comes with the app.": "Büyük içe aktarmalar ilerledikçe kaydediliyor. Verileriniz daha iyi korunuyor. Fotoğraf okuyucu artık uygulamayla birlikte geliyor.",
  "Faster focal length graph. Dates from unset camera clocks are ignored.": "Odak uzaklığı grafiği hızlandı. Ayarlanmamış kamera saatinden gelen tarihler yok sayılıyor.",
  "Erase photos by device. The page opens at the top.": "Fotoğrafları cihaza göre silme. Sayfa en üstten açılıyor.",
  "Fixed a black screen on slow loads. Windows and language switching fade.": "Yavaş yüklemede oluşan siyah ekran düzeltildi. Pencereler ve dil değişimi yumuşak geçişli.",
  "Room for far more photos. 35 mm equivalent shown where it differs.": "Çok daha fazla fotoğrafa yer. Farklıysa 35 mm eşdeğeri gösteriliyor.",
  "Choose what to erase. RAW+JPEG pairs count once, tidier camera names.": "Neyin silineceğini seçin. RAW+JPEG çiftleri bir kez sayılıyor, kamera adları daha düzgün.",
  "Reads more RAW files, including Fujifilm RAF. Messages can be dismissed.": "Fujifilm RAF dahil daha çok RAW dosyası okunuyor. İletiler kapatılabiliyor.",
  "Release notes and city names follow the language.": "Sürüm notları ve şehir adları seçilen dile uyuyor.",
  "Turkish language, animation switch, city names in any language.": "Türkçe dil desteği, animasyon düğmesi, her dilde şehir adı.",
  "Graph box fits its content; smoother scrolling on phones.": "Grafik kutusu içeriğine göre boyutlanıyor; telefonda daha akıcı kaydırma.",
  "Softer transitions everywhere, tidier empty graph.": "Her yerde daha yumuşak geçişler, daha derli toplu boş grafik.",
  "Calmer, smoother transitions.": "Daha sakin, daha akıcı geçişler.",
  "Gentle animations, tidier graph header.": "Hafif animasyonlar, daha düzenli grafik başlığı.",
  "Simpler graph, percentages in the list.": "Daha sade grafik, listede yüzdeler.",
  "Welcome note, backup reminder, Lime theme.": "Karşılama notu, yedek hatırlatıcı, Fıstık yeşili teması.",
  "Open a bar to zoom in. Totals removed.": "Sütuna dokunarak yakınlaşma. Toplamlar kaldırıldı.",
  "Easier to read graph colours.": "Daha kolay okunan grafik renkleri.",
  "Graph colours follow your theme.": "Grafik renkleri temaya uyuyor.",
  "Graph types, count or share, clearer colours.": "Grafik türleri, adet veya oran, daha net renkler.",
  "Device choices moved to the Devices panel.": "Cihaz seçimi Cihazlar paneline taşındı.",
  "Device list moved under the photo count.": "Cihaz listesi fotoğraf sayısının altına taşındı.",
  "Pick individual devices, matching pop-ups.": "Cihazları tek tek seçme, uyumlu açılır pencereler.",
  "Cleaner graph scale, title nudged down.": "Daha temiz grafik ölçeği, başlık biraz aşağıda.",
  "Title lined up, another sample on demand, tidier changelog.": "Hizalı başlık, istenince yeni örnek, daha düzenli sürüm notları.",
  "Varied sample data, neater graph tapping.": "Çeşitli örnek veriler, grafikte daha rahat dokunma.",
  "Browse all nearby spots, tap graph bars for details.": "Yakındaki tüm yerlere göz atma, ayrıntı için sütunlara dokunma.",
  "Even buttons, neater boxes on small screens.": "Eşit düğmeler, küçük ekranlarda daha düzgün kutular.",
  "Fuller graphs with photo counts.": "Fotoğraf sayılarıyla daha dolu grafikler.",
  "Legend, spots by type, ideas and memories moved down.": "Açıklamalar, türe göre yerler; fikirler ve anılar aşağıda.",
  "Updates no longer mix old and new files.": "Güncellemeler artık eski ve yeni dosyaları karıştırmıyor.",
  "Ideas show more reliably, updates arrive sooner.": "Fikirler daha düzenli görünüyor, güncellemeler daha çabuk geliyor.",
  "Outings, orientation, spots and weather shown right away.": "Çekim turları, yön, yerler ve hava durumu hemen görünüyor.",
  "Graphs show only settings you really used.": "Grafikler yalnızca gerçekten kullandığınız ayarları gösteriyor.",
  "Bottom bar, optional ideas and memories.": "Alt çubuk, isteğe bağlı fikirler ve anılar.",
  "Plainer light report, better phone display.": "Daha sade ışık bilgisi, telefonda daha iyi görünüm.",
  "Light report, On this day, install on a phone.": "Işık bilgisi, “Bugün geçmişte”, telefona yükleme.",
  "Yearly view for long histories, quests stay put.": "Uzun geçmişler için yıllık görünüm, görevler yerinde kalıyor.",
  "Shorter quests, ranges only when needed.": "Daha kısa görevler, aralıklar yalnızca gerektiğinde.",
  "Achievements, note pages, grouped settings.": "Başarılar, not sayfaları, gruplanmış ayarlar.",
  "Custom themes, themed calendar, grouped spots.": "Özel temalar, temaya uyan takvim, gruplanmış yerler.",
  "Flat background, steady stat boxes.": "Düz arka plan, sabit istatistik kutuları.",
  "Turquoise by default, wider stats, smoother background.": "Varsayılan turkuaz, daha geniş istatistikler, daha yumuşak arka plan.",
  "Time periods, spot history, more quests, colour themes.": "Zaman aralıkları, yer geçmişi, daha çok görev, renk temaları.",
  "Spots under Today, centred stats, cleaner background.": "Yerler Bugün'ün altında, ortalanmış istatistikler, daha temiz arka plan.",
  "Panels moved to the edges. Nearby spots in pages.": "Paneller kenarlara taşındı. Yakındaki yerler sayfalara ayrıldı.",
  "Side panels: today, spots, quests, range, notes.": "Yan paneller: bugün, yerler, görevler, çeşitlilik, notlar.",
  "First release: photo settings, graphs and quests.": "İlk sürüm: fotoğraf ayarları, grafikler ve görevler.",
};

// Quests are saved in English and translated only when shown. Ones you write yourself stay as written.
const QUESTS_TR = {
  "Photograph something that looks like a face.": "Yüze benzeyen bir şey fotoğraflayın.",
  "Follow one colour for ten minutes.": "On dakika boyunca tek bir rengi takip edin.",
  "Find a reflection that beats the real thing.": "Aslından daha güzel bir yansıma bulun.",
  "Shoot a scene from knee height.": "Bir sahneyi diz hizasından çekin.",
  "Find a door with a personality.": "Karakteri olan bir kapı bulun.",
  "Capture a shadow without its owner.": "Sahibi görünmeyen bir gölge yakalayın.",
  "Photograph the oldest electronics you can find.": "Bulabildiğiniz en eski elektronik aleti çekin.",
  "Find a pattern, then what breaks it.": "Bir desen bulun, sonra onu bozan şeyi.",
  "Make a tangle of cables look beautiful.": "Bir kablo yumağını güzel gösterin.",
  "Take a turn you usually walk past.": "Hep yanından geçtiğiniz bir köşeden dönün.",
  "Frame something inside something else.": "Bir şeyi başka bir şeyin içinden çerçeveleyin.",
  "Photograph a sound, however you like.": "Bir sesi fotoğraflayın, nasıl isterseniz.",
  "Find something tiny that looks huge.": "Kocaman görünen minicik bir şey bulun.",
  "Shoot ten frames at one focal length.": "Tek odak uzaklığında on kare çekin.",
  "Catch an animal that is unimpressed by you.": "Sizi hiç umursamayan bir hayvan fotoğraflayın.",
  "Find the best light within fifty steps.": "Elli adım içindeki en güzel ışığı bulun.",
  "Find a letter hiding in the architecture.": "Mimaride saklanan bir harf bulun.",
  "Match two unrelated things by shape or colour.": "İlgisiz iki şeyi şekil veya renkle eşleştirin.",
  "Make something boring look like a film still.": "Sıkıcı bir şeyi film karesi gibi gösterin.",
  "Give the loneliest object a portrait.": "En yalnız nesnenin portresini çekin.",
  "Shoot through glass, leaves, a fence or steam.": "Cam, yaprak, çit ya da buharın ardından çekin.",
  "Find a number that means something to you.": "Sizin için anlamı olan bir sayı bulun.",
  "Photograph the future as the past imagined it.": "Geçmişin hayal ettiği geleceği fotoğraflayın.",
  "Look up. Fill the frame mostly with sky.": "Yukarı bakın. Karenin çoğunu gökyüzü yapın.",
  "Find nature winning against concrete.": "Doğanın betona galip geldiği bir yer bulun.",
  "Capture movement and stillness together.": "Hareketi ve durgunluğu aynı karede yakalayın.",
  "Hunt for a perfect circle.": "Kusursuz bir daire avlayın.",
  "Shoot a junction box as if it were sculpture.": "Bir elektrik kutusunu heykel gibi çekin.",
  "Find a handmade sign with real character.": "Karakterli, el yapımı bir tabela bulun.",
  "Tell a tiny story in exactly three photos.": "Tam üç fotoğrafla minik bir hikâye anlatın.",
  "Find a shape that only exists from above.": "Yalnızca yukarıdan görülen bir şekil bulun.",
  "Shoot a long shadow from straight above.": "Uzun bir gölgeyi tam tepeden çekin.",
  "Find the line where two textures meet.": "İki dokunun birleştiği çizgiyi bulun.",
  "Make a familiar place look like a map.": "Tanıdık bir yeri harita gibi gösterin.",
  "Look straight down and find symmetry.": "Dimdik aşağı bakıp simetri bulun.",
  "One colour field, one interruption.": "Tek renkli bir alan, tek bir kesinti.",
  "Let a path lead the frame.": "Kareyi bir yol yönlendirsin.",
  "Make something large look like a circuit board.": "Büyük bir şeyi devre kartı gibi gösterin.",
  "Catch the pattern water makes at an edge.": "Suyun kıyıda çizdiği deseni yakalayın.",
  "Find a rooftop or field that looks abstract.": "Soyut görünen bir çatı ya da tarla bulun.",
  "Shoot one subject from low and from high.": "Aynı konuyu alçaktan ve yüksekten çekin.",
  "Find a grid with one square that disobeys.": "Bir karesi kurala uymayan bir ızgara bulun.",
};
const questLine = (text) => (lang === "tr" && QUESTS_TR[text]) || text;
// Made-up device names in the sample data.
const DEVICES_TR = { "Sample mirrorless": "Örnek aynasız", "Sample compact": "Örnek kompakt", "Sample phone": "Örnek telefon",
  "DJI (sample mini)": "DJI (örnek mini)", "DJI (sample air)": "DJI (örnek air)", "DJI (sample FPV)": "DJI (örnek FPV)", "Unknown device": "Bilinmeyen cihaz" };
const deviceName = (d) => (lang === "tr" && DEVICES_TR[d]) || d;

// Remember the English that came with the page, so it can be switched back and forth.
const translatable = [];
{
  const add = (english, put) => { const key = english.trim().replace(/\s+/g, " "); if (TR[key]) translatable.push({ english, key, put }); };
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node; (node = walk.nextNode()); ) {
    if (node.parentElement.closest("script, #gift")) continue; // the birthday message is yours
    add(node.nodeValue, ((n) => (v) => (n.nodeValue = v))(node));
  }
  for (const el of document.body.querySelectorAll("[title], [placeholder], [aria-label]"))
    for (const name of ["title", "placeholder", "aria-label"])
      if (el.hasAttribute(name)) add(el.getAttribute(name), (v) => el.setAttribute(name, v));
}
function applyLanguage() {
  document.documentElement.lang = lang;
  for (const { english, key, put } of translatable)
    put(lang === "tr" ? english.match(/^\s*/)[0] + TR[key] + english.match(/\s*$/)[0] : english);
}
applyLanguage();
