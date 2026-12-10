# Rencana Eksekusi Revisi Pelanggan (`ada yg kurang`)

**Status:** **Task 1–3 selesai dan terverifikasi** (1 Desember 2026) — implementasi, uji Node `.cjs`, uji browser Edge headless, dan pembaruan dokumentasi tuntas.
**Cakupan Batch 1 (Arahan Pengguna):** Hanya menuntaskan item Pelanggan berstatus **`ada yg kurang`**. Item berstatus `Perubahan`, `under review`, `Done`, dan temuan di luar `ada yg kurang` dicatat sebagai referensi *out-of-scope* untuk batch berikutnya.

---

## 1. Ringkasan Klasifikasi Audit

### A. Sudah Selesai / Lulus (Tidak Perlu Perubahan Kode)

| Item | Deskripsi | Bukti Kode & Verifikasi | Status |
| --- | --- | --- | --- |
| **Customer Hasil uji coba #4** (`ada yg kurang`) | Indikasi alur pemesanan saat pembayaran / menunggu verifikasi pada detail riwayat pelanggan | - `public/pelanggan/assets/customer.js:531-547`: `statusLabels.menunggu_validasi = 'Menunggu verifikasi'`; `statusProgress()` mengembalikan `complete = 3` untuk `menunggu_validasi` (`L544`, menandai **Pesanan**, **Pembayaran**, dan **Verifikasi** saat menunggu verifikasi Admin, karena validasi Admin langsung mengubah status ke `diproses` dengan `complete = 4`).<br>- `public/pelanggan/assets/customer.js:794-796`: merender badge `.status-label` + `statusProgress(d.status)`.<br>- `public/pelanggan/assets/customer.css:1033-1064`: gaya `.detail-status-line` dan `.detail-step.done`.<br>- `public/pelanggan/riwayat.php:15`: tab filter `Menunggu verifikasi`.<br>- `public/pelanggan/api/orders.php:234-240, 380-381`: status & izin upload.<br>- `node scripts/pelanggan/test-customer-status-progress.cjs` & `node scripts/pelanggan/test-customer-revisions-browser.cjs ... --payment --progress` (`320x900`, `390x900`, `1280x900`): **PASS**. | **Already Done / Updated** |
| **Admin Pk.Unggul #1 #1** crosscheck customer (`ada yg kurang`) | Popup batalkan pesanan & popup tolak tawaran jadwal pada sisi Pelanggan | - `public/pelanggan/assets/customer.js:72-87, 882-900` & `public/pelanggan/assets/customer.css:629-636`: `#cancel-order-btn` membuka `<dialog class="customer-dialog cancel-order-dialog">` (`confirmCancelOrder`, mendukung klik backdrop & `Escape`).<br>- `public/pelanggan/assets/customer.js:856-879`: `#accept-reschedule` / `#reject-reschedule` memakai dialog `confirm(...)` dengan validasi versi tawaran.<br>- `public/pelanggan/api/orders.php:30-131` & `app/order-cancellation.php:3-14`: guard H-2 WIB & transaksi lock.<br>- `node scripts/pelanggan/test-order-cancellation-ui.cjs`: **PASS**.<br>- **Konfirmasi pengguna:** Kedua popup sudah sesuai dan **tidak perlu diubah**. | **Already Done / Excluded** |

### B. Celah Aktual yang Masih Harus Dikerjakan (In-Scope)

| Item | Deskripsi | Bukti Celah di Kode | Target File |
| --- | --- | --- | --- |
| **Customer Hasil uji coba #10** (`ada yg kurang`) | Box **Info pemesanan** di atas box pemilihan tanggal + keterangan **Pemesanan minimal H-7** | 1. `public/pelanggan/index.php:9-25`: `<section class="catalog-intro">` (`L9-15`) langsung diikuti `<section class="date-panel date-panel--delivery">` (`L16-25`) tanpa box **Info pemesanan** di atasnya.<br>2. `public/pelanggan/partials/layout.php:129-138`: `.catalog-policy` saat ini hanya berada di dalam `#checkout-dialog` sebelum `<label for="checkout-date">` dengan 2 butir teks (`Pastikan tanggal kirim...` & `Kuota menu...`) dan **belum** mencantumkan keterangan **`Pemesanan minimal H-7`**.<br>3. `public/pelanggan/assets/customer.js:487, 996-997`: `#schedule-note` diisi teks `Pemesanan minimal 7 hari sebelumnya` di `openCheckout()`, tetapi langsung disembunyikan pada `DOMContentLoaded` (`scheduleNote.style.display = 'none'` di `L997`).<br>4. `public/pelanggan/assets/customer.css:2023-2055`: kelas `.catalog-policy` sudah tersedia (`::before { content:'Info pemesanan: '; }`) dengan latar solid `--soft` (`#edf3ed`).<br>5. `scripts/pelanggan/test-customer-revisions-browser.cjs:121-124`: saat ini mengasumsikan `document.querySelectorAll('.catalog-policy').length === 1` di semua 3 halaman (`catalog`, `history`, `notifications`) sebelum `label[for="checkout-date"]`, sehingga perlu diselaraskan ketika box info ditambahkan di katalog. | `public/pelanggan/index.php`, `public/pelanggan/partials/layout.php`, `public/pelanggan/assets/customer.css`, `scripts/pelanggan/test-customer-revisions-browser.cjs` |

### C. Item Out-of-Scope untuk Batch Ini (Audit Referensi)

Item berikut **tidak dieksekusi** pada batch `ada yg kurang` ini sesuai arahan pengguna:

- **Customer countdown pembayaran (`under review`) — Already Done:** `public/pelanggan/api/orders.php:360-362, 376, 380-381`, `app/order-expiration.php:4-129`, `public/pelanggan/assets/customer.js:789-792, 821-854, 936-938`, `public/pelanggan/assets/customer.css:934-954`, `public/pelanggan/partials/layout.php:149`. Dikonfirmasi pengguna sudah aman.
- **Mitra #6 Foto siap kirim judul — Already Done:** `public/pelanggan/assets/customer.js:715-723` merender `<h3>Selesai dan Siap Kirim</h3>` (`.dispatch-photos`, `customer.css:1151-1168`). Dikonfirmasi pengguna sudah aman.
- **Mitra #4 Background — Already Done (Ada Temuan Bug Case-Sensitivity Linux untuk Batch Berikutnya):** Pola terpasang di `public/pelanggan/assets/customer.css:157-166` (`.customer-main::after`, `opacity: .40`), `catalog-mobile.css:51-58`, dan `public/assets/css/app.css:105-112, 965`. **Catatan untuk batch deploy/Azure Linux:** nama file di disk (`public/assets/img/Pattern_Se.Noesa_Background.png` dan `Pattern_Se.Noesa.png`) memakai huruf kapital berbeda dari CSS (`Pattern_se.noesa_Background.png` di `customer.css:162` dan `Pattern_se.noesa.png` di `app.css:965`) sehingga berisiko 404 pada server Linux; selain itu `scripts/pelanggan/test-customer-revisions-browser.cjs:118-119` masih mengecek `Pattern_se.noesa.png` dan `opacity <= .08`.
- **Mitra #2 Warna tampilan (`under review`) — Blocked/Needs Decision:** Terkait `KEPUTUSAN-BISNIS-SE.NOESA.md` #14 (`PENDING`).
- **Customer `Perubahan` #7 (F7 error pembayaran) — Already Done:** `customer.js:611-620, 642-656, 801, 808-819, 909-948`; `test-customer-payment-errors.cjs` **PASS**.
- **Customer `Perubahan` #18 (F18 angka sisa `< 50%`) — Already Done:** `customer.js:279, 308-311, 326, 349-351`; `test-customer-cart-quantity.cjs` **PASS**.
- **Customer `Perubahan` #15 — Blocked/Unverified:** Pembacaan langsung Google Sheet1 (`gsheets readonly read-all`) timeout pada prompt izin; tidak ditemukan ID `F15` di dokumen lokal.

---

## 2. Batasan & Keputusan Bisnis Terkait (`KEPUTUSAN-BISNIS-SE.NOESA.md` & `AGENTS.md`)

1. **Dilarang mengubah aturan bisnis atau memfinalisasi item `PENDING`:**
   - **#14 Branding (`PENDING`):** Menghalangi perubahan palet warna/aset branding baru (Mitra #2, out-of-scope). Pemakaian kelas & token warna yang sudah ada (`--soft`, `--line`, `--green-dark` di `customer.css:1-15, 2023-2033`) diperbolehkan.
   - **#12 Status pembayaran (`PENDING`):** Label UI Pelanggan sudah memakai `Menunggu verifikasi`; **dilarang** mengubah nilai enum DB `menunggu_validasi` atau kontrak status API.
   - **#1 Refund & #2 Definisi H-2 (`PENDING`):** Tidak mengubah teks kebijakan refund maupun aturan H-2 backend (`app/order-cancellation.php`).
   - **#5 Pengingat bukti (`PENDING`) & #6 Nomor WhatsApp (`PENDING`):** Tidak menambah fitur pengingat baru atau hardcode nomor WA.
2. **Aturan tetap `AGENTS.md`:**
   - Penulisan merek pada UI Pelanggan tetap lowercase `se.noesa`.
   - Gunakan istilah **porsi** (bukan `pax`/`box`/`paket`).
   - Batas pemesanan minimal **H-7** (`Asia/Jakarta`) dan minimal **4 porsi** tetap berlaku (tidak mengubah API/validasi backend).
   - Belum ada Bootstrap pada branch ini; gunakan HTML/CSS native sesuai `customer.css` & `catalog-mobile.css`.
   - **Dilarang** membaca, membuat, atau mengubah `.env`, serta dilarang menjalankan perintah DB destruktif.

---

## 3. Rincian Tugas Implementasi (Non-Overlapping File Ownership)

Seluruh sisa pekerjaan untuk **Customer Hasil uji coba #10** dipecah menjadi 3 tugas dengan kepemilikan file yang terpisah sepenuhnya:

### Task 1 — Tambah Box Info Pemesanan + Keterangan Minimal H-7 di Katalog & Selaraskan Checkout
- **Pemilik file:** `public/pelanggan/index.php`, `public/pelanggan/partials/layout.php`, `public/pelanggan/assets/customer.css`
- **Lingkup perubahan:**
  1. **`public/pelanggan/index.php` (antara L15 `</section>` penutup `.catalog-intro` dan L16 `<section class="date-panel date-panel--delivery">`):**
     - Tambahkan elemen `<section class="catalog-policy catalog-policy--catalog" aria-label="Info pemesanan">` tepat di atas `<section class="date-panel date-panel--delivery">`:
       ```html
       <section class="catalog-policy catalog-policy--catalog" aria-label="Info pemesanan">
           <ul>
               <li>Pemesanan minimal H-7 (7 hari sebelum tanggal pengiriman).</li>
               <li>Pastikan tanggal kirim dan jumlah porsi sesuai kebutuhan acara.</li>
               <li>Kuota menu mengikuti tanggal pengiriman yang dipilih.</li>
           </ul>
       </section>
       ```
  2. **`public/pelanggan/partials/layout.php` (L129-134, di dalam `#checkout-dialog` sebelum `<label for="checkout-date">`):**
     - Pertahankan `.catalog-policy` di `#checkout-dialog` agar aturan revisi sebelumnya (`F13`: info sebelum tanggal checkout) tetap terjaga, dan tambahkan butir pertama `<li>Pemesanan minimal H-7 (7 hari sebelum tanggal pengiriman).</li>` agar konsisten dengan katalog.
  3. **`public/pelanggan/assets/customer.css` (L231-232 dan L2023-2055):**
     - Tambahkan `body[data-page="catalog"] .catalog-policy` pada aturan `width: 100%; min-width: 0;` (`L231-232`) agar sejajar penuh dengan `.catalog-intro` dan `.date-panel--delivery` pada viewport desktop maupun mobile.
     - Pastikan `.catalog-policy--catalog` memiliki jarak bawah yang rapi sebelum `.date-panel--delivery` (mis. `margin: 0 0 16px` desktop, `0 0 12px` pada `@media(max-width:700px)`) dan latar solid (`background: var(--soft)`) tetap terbaca jelas di atas pola `.customer-main::after`.
- **Kriteria penerimaan:**
  - Di halaman katalog (`public/pelanggan/index.php`), box **Info pemesanan** tampil tepat di atas box pemilihan tanggal pengiriman (`.date-panel--delivery`) pada desktop (`1280px`) dan mobile (`390px`, `320px`).
  - Box **Info pemesanan** di katalog (dan di `#checkout-dialog`) secara eksplisit memuat teks **`Pemesanan minimal H-7`**.
  - Tidak ada horizontal overflow (`document.documentElement.scrollWidth <= window.innerWidth`) dan tidak menimpa komponen lain di `320px`, `390px`, atau `1280px`.
  - Tidak mengubah kontrak API, logika kalender `date-picker.js`, atau validasi `H-7` server.

### Task 2 — Penyelarasan Uji Browser & Verifikasi Regresi Pelanggan
- **Pemilik file:** `scripts/pelanggan/test-customer-revisions-browser.cjs` *(bergantung pada Task 1 selesai lebih dulu atau dikerjakan setelah markup final disepakati)*
- **Lingkup perubahan:**
  1. **`scripts/pelanggan/test-customer-revisions-browser.cjs` (L121-124):**
     - Perbarui asersi agar membedakan dua lokasi `.catalog-policy` secara eksplisit tanpa melonggarkan pengecekan:
       - Khusus `document.body.dataset.page === 'catalog'`: pastikan terdapat tepat 1 `.catalog-policy--catalog` (di `.customer-content`), posisinya berada sebelum `.date-panel--delivery` (`compareDocumentPosition` -> `Node.DOCUMENT_POSITION_FOLLOWING`), dan `innerText` memuat `Pemesanan minimal H-7`.
       - Untuk semua halaman (`catalog`, `history`, `notifications`): pastikan `#checkout-dialog .catalog-policy` berjumlah `1`, berada sebelum `label[for="checkout-date"]`, dan memuat `Pemesanan minimal H-7`.
  2. Jangan mengubah asersi lain di luar `.catalog-policy` (catatan pra-ada `Pattern_se.noesa.png` / `opacity <= .08` di `L118-119` tetap dilaporkan sebagai temuan terpisah di luar scope batch ini).
- **Kriteria penerimaan:**
  - Seluruh pemeriksaan sintaks dan test unit/VM Node lulus (`exit 0`).
  - Browser check Edge headless pada halaman katalog & checkout lulus untuk asersi posisi `.catalog-policy--catalog` sebelum `.date-panel--delivery`, teks `Pemesanan minimal H-7`, dan bebas overflow pada `320px`, `390px`, `1280px`.

### Task 3 — Sinkronisasi Dokumentasi & Handoff (`AGENTS.md` §4)
- **Pemilik file:** `docs/00-panduan/peta-kode.md`, `docs/01-spesifikasi/api.md`, `docs/00-panduan/HANDOFF.md` *(dijalankan setelah Task 1 & 2 terverifikasi)*
- **Lingkup perubahan:**
  1. `docs/00-panduan/peta-kode.md`: Perbarui bagian `Identitas, checkout, dan background Pelanggan` (`L27`) untuk mencatat bahwa `.catalog-policy` (`Info pemesanan`, termasuk keterangan `Pemesanan minimal H-7`) juga tampil di `public/pelanggan/index.php` tepat di atas `.date-panel--delivery` selain sebelum `#checkout-date`.
  2. `docs/01-spesifikasi/api.md`: Perbarui paragraf awal (`L5-7`) agar mencerminkan posisi box info pemesanan di katalog di atas pemilih tanggal serta di checkout sebelum tanggal kirim (tanpa perubahan endpoint/payload).
  3. `docs/00-panduan/HANDOFF.md`: Tambahkan entri terbaru di baris paling atas sesuai hasil implementasi dan verifikasi yang benar-benar lulus.
- **Kriteria penerimaan:**
  - Tidak ada dokumen plan baru yang diletakkan di root `docs/`.
  - Handoff hanya mencatat hasil perintah/test yang dijalankan setelah edit terakhir.

---

## 4. Perintah Verifikasi (Wajib Dijalankan Setelah Edit Terakhir)

1. **Sintaks PHP & JavaScript serta kebersihan diff:**
   ```powershell
   php -l public/pelanggan/index.php
   php -l public/pelanggan/partials/layout.php
   node --check public/pelanggan/assets/customer.js
   node --check scripts/pelanggan/test-customer-revisions-browser.cjs
   git diff --check
   ```
2. **Suite Uji Regresi Pelanggan (Node `.cjs`):**
   ```powershell
   node scripts/pelanggan/test-customer-status-progress.cjs
   node scripts/pelanggan/test-order-cancellation-ui.cjs
   node scripts/pelanggan/test-customer-payment-errors.cjs
   node scripts/pelanggan/test-customer-cart-quantity.cjs
   node scripts/admin/test-quota-ui.cjs
   node scripts/shared/test-icons.cjs
   node scripts/shared/test-date-picker.cjs
   ```
3. **Verifikasi Browser Edge Headless (`msedge.exe`):**
   ```powershell
   node scripts/shared/test-date-picker.cjs "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
   node scripts/pelanggan/test-customer-revisions-browser.cjs "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" --delivery-time
   ```
   *(Catatan lingkungan: di sandbox, `spawnSync msedge.exe` dapat mengalami `ETIMEDOUT`; jika terblokir sandbox, jalankan verifikasi `msedge.exe` di luar sandbox sesuai persetujuan atau laporkan status terpisah antara test Node non-browser yang PASS dan browser check yang memerlukan eksekusi host.)*
   - Tambahkan pula verifikasi DOM/CSS render pada `catalog` (`320x900`, `390x900`, `1280x900`) untuk memastikan `.catalog-policy--catalog` berada di atas `.date-panel--delivery`, memuat `Pemesanan minimal H-7`, dan `scrollWidth <= innerWidth`.

---

## 5. Rekomendasi Pembagian Worker Eksekusi

| Worker | Tugas | File yang Dimiliki (Eksklusif) | Ketergantungan |
| --- | --- | --- | --- |
| **`ui-implementer`** | Task 1 (Box info pemesanan + H-7 di katalog & checkout + CSS) | `public/pelanggan/index.php`, `public/pelanggan/partials/layout.php`, `public/pelanggan/assets/customer.css` | Dapat langsung mulai |
| **`verifier-tests`** | Task 2 (Selaraskan `test-customer-revisions-browser.cjs` + jalankan `php -l`, `node --check`, seluruh `.cjs`, dan cek Edge headless) | `scripts/pelanggan/test-customer-revisions-browser.cjs` | Mulai setelah `ui-implementer` selesai Task 1 |
| **`doc-sync`** *(atau koordinator setelah verifikasi lulus)* | Task 3 (Update `peta-kode.md`, `api.md`, `HANDOFF.md`) | `docs/00-panduan/peta-kode.md`, `docs/01-spesifikasi/api.md`, `docs/00-panduan/HANDOFF.md` | Mulai setelah `verifier-tests` melapor PASS |

---

## 6. Hasil Eksekusi & Verifikasi (1 Desember 2026)

- **Task 1 (`@ui-implementer`, selesai):**
  - `public/pelanggan/index.php:16-22`: menambahkan `<section class="catalog-policy catalog-policy--catalog" aria-label="Info pemesanan">` tepat di atas `<section class="date-panel date-panel--delivery">` (`L23`) dengan butir pertama `Pemesanan minimal H-7 (7 hari sebelum tanggal pengiriman).`.
  - `public/pelanggan/partials/layout.php:129-135`: menambahkan `<li>Pemesanan minimal H-7 (7 hari sebelum tanggal pengiriman).</li>` sebagai butir pertama di `.catalog-policy` dalam `#checkout-dialog` sebelum `label[for="checkout-date"]`.
  - `public/pelanggan/assets/customer.css:231-233, 2050-2064`: menambahkan `body[data-page="catalog"] .catalog-policy` ke aturan `width: 100%; min-width: 0;` dan gaya `.catalog-policy--catalog` (`margin: 0 0 16px`, `0 0 12px` pada `@media(max-width:700px)`, `background: var(--soft)`).
- **Task 2 (`@verifier`, selesai & PASS):**
  - `scripts/pelanggan/test-customer-revisions-browser.cjs:121-133`: memperbarui asersi `.catalog-policy--catalog` (khusus `catalog`) dan `#checkout-dialog .catalog-policy` (seluruh halaman Pelanggan) tanpa melonggarkan asersi lain.
  - **Lint & diff:** `php -l` (`public/pelanggan/index.php`, `public/pelanggan/partials/layout.php`), `node --check` (`public/pelanggan/assets/customer.js`, `scripts/pelanggan/test-customer-revisions-browser.cjs`), dan `git diff --check` seluruhnya **exit 0**.
  - **Suite Node `.cjs` (7/7 PASS, exit 0):** `test-customer-status-progress.cjs`, `test-order-cancellation-ui.cjs`, `test-customer-payment-errors.cjs`, `test-customer-cart-quantity.cjs`, `test-quota-ui.cjs`, `test-icons.cjs`, dan `test-date-picker.cjs`.
  - **Browser Edge headless (`msedge.exe`, `BypassSandbox: true`):**
    - `test-date-picker.cjs`: **9/9 PASS** (`1280px`, `390px`, `320px`).
    - `test-customer-revisions-browser.cjs --delivery-time`: **PASS** (`catalog` & `history` pada `320x900`, `390x900`, `1280x900`).
    - Cek DOM & layout katalog: `1280x900` (`scrollWidth=1265`, `policyBottom=361 <= deliveryTop=377`, `policyWidth=1057 === deliveryWidth=1057`), `390x900` (`scrollWidth=375`, `policyBottom=304 <= deliveryTop=316`, `policyWidth=347 === deliveryWidth=347`), `320x900` (`scrollWidth=305`, `policyBottom=348 <= deliveryTop=360`, `policyWidth=277 === deliveryWidth=277`); blok asersi policy `L121-133` **PASS** pada `catalog`, `history`, dan `notifications`; screenshot desktop `1280x900` dan mobile `390x900` terverifikasi tanpa overflow.
- **Task 3 (`@planner`, selesai):**
  - `docs/00-panduan/peta-kode.md`, `docs/01-spesifikasi/api.md`, `docs/02-revisi-tugas/rencana-eksekusi-revisi-pelanggan.md`, dan `docs/00-panduan/HANDOFF.md` diperbarui sesuai hasil aktual.
- **Penyesuaian lanjutan `statusProgress('menunggu_validasi')` (`@js-fixer`, `@status-verifier`, `@docs-updater`, 1 Desember 2026):**
  - `public/pelanggan/assets/customer.js:544` (`@js-fixer`): mengubah `statusProgress(status)` untuk `status === 'menunggu_validasi'` menjadi `complete = 3` (`['Pesanan', 'Pembayaran', 'Verifikasi']` ditandai saat menunggu verifikasi Admin, karena verifikasi Admin langsung bertransisi ke `diproses` dengan `complete = 4`; status lain tetap: `menunggu_pembayaran` = 1, `diproses` = 4, `selesai` = 5, `dibatalkan`/`ditolak` tidak berubah). `node --check public/pelanggan/assets/customer.js` & `git diff --check` **exit 0**.
  - `scripts/pelanggan/test-customer-status-progress.cjs:13` & `scripts/pelanggan/test-customer-revisions-browser.cjs:174-180` (`@status-verifier`): menyelaraskan ekspektasi `menunggu_validasi` menjadi `['Pesanan', 'Pembayaran', 'Verifikasi']`.
  - **Lint & diff (`@status-verifier`):** `node --check` (`public/pelanggan/assets/customer.js`, `scripts/pelanggan/test-customer-status-progress.cjs`, `scripts/pelanggan/test-customer-revisions-browser.cjs`) dan `git diff --check` **exit 0**.
  - **Suite Node `.cjs` (`@status-verifier`, 7/7 PASS, exit 0):**
    - `node scripts/pelanggan/test-customer-status-progress.cjs` -> `PASS: bar status riwayat pelanggan mengikuti verifikasi Admin`
    - `node scripts/pelanggan/test-order-cancellation-ui.cjs` -> `PASS: Detail mengikuti izin server, tenggat upload, konfirmasi refund, dan respons tawaran jadwal`
    - `node scripts/pelanggan/test-customer-payment-errors.cjs` -> `PASS: Payment detail/method/QR failures, upload validation/conflict/session/network/JSON, duplicate guard and confirmed upload with failed refresh`
    - `node scripts/pelanggan/test-customer-cart-quantity.cjs` -> `PASS: sisa porsi, batas cart, hapus, total, dan payload checkout`
    - `node scripts/admin/test-quota-ui.cjs` -> `PASS` (`admin.js`, `app.js`, Form Admin, Pergantian tanggal)
    - `node scripts/shared/test-icons.cjs` -> `PASS: 46 aset dan stylesheet cocok; tombol mata mengubah ikon serta label aksesibel`
    - `node scripts/shared/test-date-picker.cjs` -> `PASS: Kalender kabisat, pergantian bulan/tahun, tanggal tidak valid, dan batas min/max`
  - **Browser Edge headless (`@status-verifier`, `msedge.exe`, `BypassSandbox: true` setelah `ETIMEDOUT` di sandbox):**
    - `node scripts/pelanggan/test-customer-revisions-browser.cjs "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" --payment --progress` -> **exit 0** (`PASS: history 320x900`, `PASS: history 390x900`, `PASS: history 1280x900`; screenshot `1280x900` modal detail riwayat `menunggu_validasi` dengan pill `Verifikasi` tersorot terverifikasi).
    - `node scripts/pelanggan/test-customer-revisions-browser.cjs "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" --delivery-time` -> **exit 0** (`PASS: catalog 320x900`, `PASS: catalog 390x900`, `PASS: catalog 1280x900`, `PASS: history 320x900`, `PASS: history 390x900`, `PASS: history 1280x900`).
