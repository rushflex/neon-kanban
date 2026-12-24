<div align="center">

# 🗂️ Neon Kanban

**Sürükle-bırak destekli, çevrimdışı çalışan, verilerini yalnızca tarayıcında saklayan neon cyberpunk görev panosu (PWA).**

[![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)](#)
[![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)](#)
[![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)](#)
[![PWA](https://img.shields.io/badge/PWA-çevrimdışı%20hazır-7C3AED?style=for-the-badge&labelColor=0D1117)](#-pwa--çevrimdışı)
[![Test](https://img.shields.io/badge/test-17%20geçti-3DF5A5?style=for-the-badge&labelColor=0D1117)](#-testler)
[![Lisans](https://img.shields.io/badge/lisans-MIT-FF2BD6?style=for-the-badge&labelColor=0D1117)](LICENSE)

[🎯 Canlı Demo](https://rushflex.github.io/neon-kanban/) · [📦 GitHub](https://github.com/rushflex/neon-kanban) · [👤 Rush Flex](https://github.com/rushflex)

<img src="ekran-goruntusu.png" alt="Neon Kanban görev panosu" width="100%" />

</div>

## ✨ Özellikler

- **Üç sütunlu pano** — Yapılacak, Devam Ediyor, Tamamlandı; her sütun kendi neon rengine sahip.
- **Sürükle & bırak** — kartları sütunlar arasında ya da aynı sütun içinde istediğin yere bırak; mavi ışıklı bırakma çizgisi hedefi gösterir.
- **Klavye ve dokunmatik için ok butonları** — her kartta önceki / sonraki sütuna taşıma butonları var; HTML5 sürükleme desteklemeyen cihazlarda da pano kullanılabilir.
- **Yeni görev & düzenleme diyaloğu** — başlık (80 karakter), not (240 karakter), öncelik (Düşük / Normal / Yüksek) ve sütun seçimi; boş başlık anında uyarıyla engellenir.
- **Öncelik işaretleri** — kartın sol kenarında renkli şerit ve rozet: Yüksek kırmızı, Normal cyan, Düşük gri.
- **Arama & filtre** — başlık ve notta Türkçe büyük/küçük harf duyarsız arama (`İ`/`i`, `I`/`ı`), önceliğe göre filtreleme; sütun sayaçları `eşleşen/toplam` gösterir.
- **İlerleme çubuğu** — tamamlanan / toplam görev sayısı ve yüzde; üstte toplam, devam eden, tamamlanan istatistikleri.
- **Geri alınabilir silme** — silinen görev ve "Tamamlananları temizle" işlemi toast üzerindeki **Geri al** butonuyla eski konumuna geri getirilir.
- **Otomatik kayıt** — her değişiklik `localStorage`'a yazılır; sekmeyi kapatsan da pano yerinde kalır. Aynı anda açık diğer sekmeler `storage` olayıyla eşitlenir.
- **Çevrimdışı PWA** — `manifest.webmanifest` + service worker; uygulama kabuğu önbelleğe alınır, internet olmadan da açılır ve kullanılır.
- **Erişilebilirlik** — anlamsal başlıklar, `role="list"` / `listitem`, etiketli alanlar, `aria-live` toast'lar, odak halkaları, karta Enter/Space ile düzenleme, "Panoya geç" bağlantısı.
- **Sıfır bağımlılık** — framework yok, build adımı yok; tek harici kaynak isteğe bağlı Google Fonts (internet yoksa sistem yazı tiplerine düşer).
- **Veriler sende kalır** — hiçbir sunucuya istek atılmaz; tüm görevler yalnızca senin tarayıcında durur.

## 🚀 Canlıda

**https://rushflex.github.io/neon-kanban/**

Chrome / Edge'de adres çubuğundaki **Yükle** simgesiyle ya da Android'de "Ana ekrana ekle" ile uygulama gibi de kurabilirsin.

## 📴 PWA & çevrimdışı

| Dosya | Görev |
| --- | --- |
| `manifest.webmanifest` | Uygulama adı, tema rengi (`#070a12`), `standalone` görünüm, 192 & 512 px ikonlar (maskable dahil) |
| `sw.js` | `neon-kanban-v1.0.0` önbelleği; kurulumda uygulama kabuğunu precache eder, gezinmelerde önce ağı dener, olmazsa önbellekteki `index.html`'i döndürür |
| `icons/` | `icon-192.png`, `icon-512.png`, `apple-touch-icon.png`, `favicon.svg` |

- Service worker yalnızca `http(s)` üzerinde kayıt olur (`file://` ile açıldığında atlanır).
- Fontlar dış kaynaklı olduğu için çevrimdışıyken Google Fonts yüklenmez; sistem yazı tipleri devreye girer, işlevsellik etkilenmez.
- Yeni sürüm yayınlarken `sw.js` içindeki `CACHE_NAME` değerini artırman yeterli; eski `neon-kanban-*` önbellekleri etkinleştirme sırasında silinir.

## 🧠 Durum yönetimi (`KanbanStore`)

Tüm iş mantığı `assets/js/store.js` içinde saf fonksiyonlar olarak durur (UMD: tarayıcıda `window.KanbanStore`, Node'da `require`). Girdi dizileri değiştirilmez; her fonksiyon yeni dizi döndürür.

| Fonksiyon | Açıklama |
| --- | --- |
| `createTask(input, now?)` | Boş başlığı reddeder, alanları temizler/kırpar, varsayılanları uygular |
| `addTask(tasks, input)` | Listeye yeni görev ekler |
| `updateTask(tasks, id, patch)` | Başlık / not / önceliği günceller |
| `removeTask(tasks, id)` | Görevi siler |
| `moveTask(tasks, id, toStatus, beforeId?)` | Sütun değiştirir; `beforeId` hedef sütundaysa önüne, değilse sütun sonuna ekler. Tamamlanan sütununa girerken `completedAt` atanır, çıkarken temizlenir |
| `restoreTask(tasks, task, index)` | Silinen görevi eski konumuna geri koyar (geri al) |
| `removeCompleted(tasks)` | Tamamlananları kaldırır, `{ tasks, removed }` döndürür |
| `filterTasks(tasks, { query, priority })` | Türkçe harf duyarsız arama + öncelik filtresi |
| `countByStatus(tasks)` / `getProgress(tasks)` | Sütun sayıları / `{ total, done, percent }` |
| `parseTasks(json, now?)` | Bozuk JSON ve geçersiz kayıtları eleyip güvenli dizi döndürür (geçersizse `null`) |
| `seedTasks(now?)` | İlk açılış için örnek görevler |

```js
const S = require('./assets/js/store.js');

let tasks = S.addTask([], { title: 'README yaz', priority: 'high' });
tasks = S.moveTask(tasks, tasks[0].id, 'done');   // completedAt atanır
S.getProgress(tasks);                              // { total: 1, done: 1, percent: 100 }
```

## 🧪 Testler

```bash
node --test tests/
# veya
npm test
```

17 birim testi; görev oluşturma/doğrulama, güncelleme, silme, sütun taşıma ve sıralama, `completedAt` davranışı, geri alma, tamamlananları temizleme, Türkçe arama, filtreler, ilerleme hesabı, bozuk JSON ayrıştırma ve örnek veriyi kapsar.

## 🗂️ Dosya yapısı

```
neon-kanban/
├── index.html
├── manifest.webmanifest
├── sw.js                       # Service worker (çevrimdışı önbellek)
├── assets/
│   ├── css/style.css
│   └── js/
│       ├── store.js            # Saf durum yönetimi (UMD)
│       └── app.js              # Arayüz, sürükle-bırak, diyalog, toast
├── icons/
│   ├── favicon.svg
│   ├── icon-192.png
│   ├── icon-512.png
│   └── apple-touch-icon.png
├── tests/store.test.js         # 17 birim testi (node:test)
├── package.json
├── ekran-goruntusu.png
├── LICENSE
└── README.md
```

## 🖥️ Yerelde çalıştırma

Service worker'ı test etmek için basit bir yerel sunucu yeterli:

```bash
python -m http.server 8080
# veya
npx serve .
```

Ardından `http://localhost:8080` adresini aç. Sunucu olmadan `index.html` dosyasına çift tıklamak da çalışır (çevrimdışı önbellek devre dışı kalır).

## 🎨 Özelleştirme

- **Renkler:** `assets/css/style.css` → `:root` değişkenleri (`--cyan`, `--pink`, `--violet`, `--green`, `--red`).
- **Sütun adları / örnek görevler:** `store.js` → `STATUS_LABELS` ve `seedTasks()`.
- **Önbellek sürümü:** `sw.js` → `CACHE_NAME`.
- **Başlık ve istatistikler:** `index.html` → `.board-head`.

## 📄 Lisans

[MIT](LICENSE) © 2026 [Rush Flex](https://github.com/rushflex)
