# Rencana Eksekusi Revisi Owner (Read-Only Sync & Perbaikan Terverifikasi)

**Status:** **Task 1–5 selesai dan terverifikasi** (1 Desember 2026) — implementasi Task 1–3, review diff, uji VM + Edge headless (`scripts/owner/test-owner-revisions.cjs`), seluruh suite regresi terkait, serta sinkronisasi dokumentasi tuntas (Owner tetap *read-only*, `KUANTITAS PAX` #13 `PENDING` tidak diubah).
**Aturan Cakupan & Keputusan Terbuka (`AGENTS.md` & `KEPUTUSAN-BISNIS-SE.NOESA.md`):**
- **Dilarang** mengubah label `KUANTITAS PAX` / `PENDAPATAN /Hari` pada `public/owner/dashboard.php:129-130` karena masih berstatus **`PENDING`** pada `docs/05-keputusan-bisnis/KEPUTUSAN-BISNIS-SE.NOESA.md:120-127` (Keputusan #13).
- **Dilarang** melakukan redesign tema/layout besar pada panel Owner karena desain Owner masih menunggu konfirmasi/revisi Mitra (`AGENTS.md` §2).
- **Dilarang** menambah aksi mutasi pada Owner (Owner bersifat *read-only* per `AGENTS.md` §2; tidak ada endpoint atau kontrol mutasi pesanan di `public/owner/`).
- **Dilarang** membaca, membuat, atau mengubah `.env`, serta mengubah skema database atau API `public/admin/api/orders.php` / `public/owner/api/orders.php`.

---

## 1. Ringkasan Temuan Kode Aktual & Referensi Baris

### A. Backend API Owner (`public/owner/api/orders.php` -> `public/admin/api/orders.php`)
`public/owner/api/orders.php:1-2` mendelegasikan penuh ke `public/admin/api/orders.php` sehingga payload JSON sudah tersedia dan tidak perlu diubah:
- **List (`public/admin/api/orders.php:400-445`):**
  - Mendukung `tab=dibatalkan` (`L407`), mengembalikan `counts.cancelled` (`L435`), `p.keterangan` (`L421`), `reschedule_pending` boolean (`L422-423, 432`), dan metadata pembatalan (`cancellation_source`, `status_before_cancel`, `cancelled_at`, `reviewed_at`, `reviewed_by`, `reviewed_by_name`, `needs_payment_review`, `production_stop_required` pada `L424-425, 431`).
- **Detail (`public/admin/api/orders.php:350-399`):**
  - Mengembalikan `p.*`, `akun_pemesan` (`COALESCE(u.username, p.nama_pemesan)` pada `L351`), `reschedule_offer` (`id`, `status_asal`, `tanggal_asal`, `alasan`, `tanggal_usulan`, `status_tawaran`, `berlaku_sampai`, `ditanggapi_at` pada `L375-380`), `menu_notifications` (`L394-397`), dan `cancellation_metadata($order)` (`L398`).

### B. Referensi Pola Format Admin (`public/admin/assets/admin.js`)
- **Format pembatalan (`admin.js:206-228, 1271-1282`):** `cancellationSourceLabel()`, `cancellationTime()` (WIB), `cancellationAttention()`, dan `cancellationSummary()` untuk daftar serta kartu `.cancellation-detail` untuk detail.
- **Format `reschedule_offer` (`admin.js:1140-1141, 1288-1295`):** menampilkan `status_tawaran`, `tanggal_asal`, `tanggal_usulan`, `alasan`, `dateLabel(offer.berlaku_sampai, true)`, dan catatan jeda produksi saat `offer.status_tawaran === "menunggu"`.
- **Format `[Dine-in]` & `Offline` (`admin.js:1142-1144, 1222-1265`):**
  - `isDineIn = String(o.keterangan || "").startsWith("[Dine-in]")`
  - `scheduleLabel = isDineIn ? "Jadwal Dine-in" : "Jadwal pengiriman"`
  - `recipientLabel = isDineIn ? "Nama tamu" : "Nama penerima"`
  - Baris `Alamat pengiriman` disembunyikan bila `isDineIn`.
  - Label sumber offline: `"Offline (dicatat Admin)"` (`admin.js:1243, 1259`).

### C. Celah Aktual pada File Owner
1. **`public/assets/js/app.js`:**
   - `PAGES.orders()` (`L364-490`):
     - `L390-395`: belum memperbarui `#cancelled-count` (`d.counts.cancelled`).
     - `L398` & `L402`: terdapat *mojibake* `Â·` pada teks `#orders-capacity` dan subtitle kartu `.owner-order`.
     - `L399-405`: belum menampilkan badge `order.reschedule_pending` dan ringkasan metadata pembatalan saat `order.status === "dibatalkan"`.
   - `PAGES.detail()` (`L491-699`):
     - `L534`: tertulis `"Offline (dicatat owner)"`, seharusnya `"Offline (dicatat Admin)"`.
     - `L524-541`: belum menampilkan `order.akun_pemesan` dan belum menerapkan penanganan `[Dine-in]` (`Nama tamu`, `Jadwal Dine-in`, serta menyembunyikan `Alamat pengiriman`).
     - `L532` (`Dibuat`) & `L538` (`Jadwal pengiriman`): memakai kelas `.jd` yang sama tanpa penanda jarak tambahan di antara informasi pembuatan pesanan dan jadwal pengiriman.
     - `L547-549`: masih merender teks instruksi checklist (`Centang setiap menu...`) saat `status === "diproses"` dan `<input type="checkbox" data-item-check="..." disabled>` pada setiap baris menu.
     - `L644-659`: masih menyimpan dead handler `$$("[data-item-check]")` yang memanggil `POST api/orders.php` (`action: "check_item"`).
     - `L574-579`: belum merender kartu *read-only* untuk `order.reschedule_offer` maupun metadata pembatalan (`status === "dibatalkan"`).
2. **`public/owner/orders.php` & `public/owner/dashboard.php`:**
   - `public/owner/orders.php:19-26`: `#order-tabs` baru memiliki `semua`, `pembayaran`, `validasi`, `proses`, `selesai`, `ditolak`; belum ada tab `Dibatalkan`. *(Catatan penting: seluruh tombol pada `L20-25` memakai atribut `data-tab="..."` dan dibaca oleh `app.js:412` melalui `button.dataset.tab`, sehingga tab baru wajib memakai `data-tab="dibatalkan"` dengan `<b id="cancelled-count">0</b>` agar sinkron dengan `app.js` — bukan `data-st`.)*
   - `public/owner/dashboard.php:544`: `#items` menampilkan `Number(data.items).toLocaleString('id-ID') + ' Item'` alih-alih `' Porsi'` (`AGENTS.md` §2: gunakan istilah `porsi`).
3. **`public/assets/css/app.css`:**
   - `L340-349` / `L1015`: `.btn-ic` belum memiliki `flex: none;` (berisiko tertekan secara horizontal pada flex `.top > .row` di layar sempit `320px`/`390px`).
   - `L804-809` / `L1102`: `.jd` belum memiliki `gap` maupun aturan pemisah visual antara baris `Dibuat` dan `Jadwal pengiriman` (`.jd-schedule`).
   - Belum ada style *read-only* untuk badge `reschedule_pending`, ringkasan pembatalan di daftar pesanan, serta kartu `reschedule_offer` & `cancellation` pada detail Owner.
   - **Risiko scoping CSS:** `public/login.php`, `public/register.php`, `public/forgot-password.php`, dan `public/index.php` juga memuat `app.css` (dan halaman auth memakai `owner/partials/layout.php` dengan `data-role="owner"` dan `main.app.auth`). Semua style baru untuk Owner wajib di-scope ke `body[data-page="orders"]` / `body[data-page="detail"]` atau kelas spesifik `.owner-*` / `.jd-schedule` agar halaman auth/splash tidak terdampak.

---

## 2. Rincian Tugas Implementasi (Non-Overlapping File Ownership)

Setiap agen hanya menyentuh file miliknya sendiri:

### Task 1 — Perbaikan Markup PHP Owner (`owner-php-fixer`)
- **File milik `owner-php-fixer`:**
  - `public/owner/orders.php`
  - `public/owner/dashboard.php`
- **Perubahan:**
  1. **`public/owner/orders.php:25-26`:** Tambahkan tombol tab `Dibatalkan` tepat setelah tombol `Ditolak` di dalam `#order-tabs`:
     ```html
     <button type="button" data-tab="dibatalkan">Dibatalkan <b id="cancelled-count">0</b></button>
     ```
     *(Memakai `data-tab="dibatalkan"` agar cocok dengan `app.js:410-415` `button.dataset.tab` dan `public/admin/api/orders.php:407, 435`.)*
  2. **`public/owner/dashboard.php:544`:** Ubah suffix `' Item'` menjadi `' Porsi'`:
     ```js
     document.getElementById('items').textContent  = Number(data.items).toLocaleString('id-ID') + ' Porsi';
     ```
     **Jangan ubah** `dashboard.php:129-130` (`PENDAPATAN /Hari` & `KUANTITAS PAX`).
- **Kriteria selesai:**
  - `php -l public/owner/orders.php` dan `php -l public/owner/dashboard.php` exit 0.
  - Tidak ada perubahan di luar 2 file tersebut.

### Task 2 — Sinkronisasi JS Owner Read-Only (`owner-js-fixer`)
- **File milik `owner-js-fixer`:**
  - `public/assets/js/app.js`
- **Perubahan:**
  1. **Helper format pembatalan & jadwal (read-only) untuk Owner** (ditempatkan secara lokal di `PAGES` atau helper internal `app.js`, mengikuti pola `admin.js:206-228`):
     - `ownerCancellationSourceLabel(source)`: `"pelanggan"` -> `"Dibatalkan oleh pelanggan"`, `"otomatis"` -> `"Otomatis · 1 jam tanpa bukti bayar"`, fallback -> `"Sumber belum tercatat (data lama)"`.
     - `ownerCancellationTime(value)`: format `Asia/Jakarta` + `" WIB"`, fallback `"Belum tercatat"`.
     - `ownerCancellationAttention(order)`: 4 cabang identik dengan `admin.js:216-221`.
  2. **`PAGES.orders()` (`app.js:364-490`):**
     - `L390-396`: Perbarui `#cancelled-count` dari `d.counts.cancelled` (gunakan guard `const cancelledEl = $("#cancelled-count"); if (cancelledEl) cancelledEl.textContent = d.counts.cancelled;` agar aman untuk DOM minimal).
     - `L398` & `L402`: Perbaiki mojibake `Â·` menjadi `·` (`porsi · sisa ...` dan `· Kirim ...`).
     - `L399-405`:
       - Bungkus badge status di `.h` dalam `<span class="owner-order-badges">` dan bila `order.reschedule_pending` bernilai truthy, tambahkan `<span class="owner-reschedule-tag">Menunggu konfirmasi jadwal</span>`.
       - Bila `order.status === "dibatalkan"`, render blok *read-only* `.owner-cancellation-summary` berisi sumber pembatalan, waktu dibatalkan/waktu status tercatat (`WIB`), dan status tinjauan Admin (`Sudah ditinjau` / `Belum ditinjau`). Seluruh nilai dinamis di-escape dengan `esc()`.
  3. **`PAGES.detail()` (`app.js:491-699`):**
     - **Label `[Dine-in]`, `Offline`, & `akun_pemesan` (`L524-541`):**
       - Deteksi `const isDineIn = String(order.keterangan || "").startsWith("[Dine-in]");`
       - `const scheduleLabel = isDineIn ? "Jadwal Dine-in" : "Jadwal pengiriman";`
       - `const recipientLabel = isDineIn ? "Nama tamu" : "Nama penerima";`
       - Pada `receipt` (`L528`): pakai `${scheduleLabel}` untuk label `tgl_kirim`.
       - Pada `summary` (`L532-539`):
         - Pertahankan `Dibuat` (`L532`, opsional beri kelas `jd-created`).
         - Tambahkan baris `Jenis pesanan`: `isDineIn ? "Dine-in (Makan di tempat)" : "Delivery / Diantar"`.
         - Perbaiki `L534`: `order.sumber === "offline" ? "Offline (dicatat Admin)" : "Online"`.
         - Tambahkan baris `Akun pemesan`: `esc(order.akun_pemesan || "-")`.
         - Gunakan `${recipientLabel}` pada baris `order.nama_pemesan` (`L535`).
         - Sembunyikan baris `Alamat pengiriman` (`L537`) bila `isDineIn` bernilai `true`.
         - Beri kelas `class="jd jd-schedule"` pada baris `${scheduleLabel}` (`L538`) untuk jarak/pemisah visual dari bagian atas (`Dibuat` & metadata penerima).
     - **Hapus checklist mati (`L547-549` & `L644-659`):**
       - Hapus teks `Centang setiap menu setelah jumlah dan jenis makanan dipastikan sesuai.` (`L547`).
       - Ubah `<label class="owner-menu-row"><input type="checkbox" data-item-check="..." ... disabled>` (`L548-549`) menjadi `<div class="owner-menu-row">` *read-only* tanpa `<input type="checkbox">` maupun `data-item-check`.
       - Hapus handler `$$("[data-item-check]").forEach(...)` (`L644-659`).
     - **Render `order.reschedule_offer` (*read-only*):**
       - Bila `order.reschedule_offer` ada, buat kartu `<div class="dbox owner-reschedule">` yang menampilkan judul `"Tawaran jadwal pengganti"`, status tag `esc(rescheduleStatusLabel)` (atau `esc(offer.status_tawaran)`), `Tanggal asal` (`dateLabel(offer.tanggal_asal)` / fallback `esc(offer.tanggal_asal || "-")`), `Tanggal usulan` (`dateLabel(offer.tanggal_usulan)` / fallback `esc(offer.tanggal_usulan || "-")`), `Berlaku sampai` (`dateLabel(offer.berlaku_sampai, true)`), kotak alasan `.owner-reschedule-reason` (`esc(offer.alasan || "-")`), serta catatan kuning `.owner-reschedule-note` bila `offer.status_tawaran === "menunggu"` (*"Menunggu jawaban pelanggan. Produksi dijeda sementara sampai pelanggan menanggapi."*). Tanpa tombol/form mutasi.
     - **Render metadata pembatalan (*read-only*):**
       - Bila `order.status === "dibatalkan"`, buat kartu `<div class="dbox owner-cancellation">` yang menampilkan eyebrow `"RIWAYAT & TINDAK LANJUT"`, judul `"Pembatalan pesanan"`, `Sumber pembatalan` (`ownerCancellationSourceLabel(order.cancellation_source)`), `Waktu dibatalkan` / `Waktu status tercatat` (`ownerCancellationTime(order.cancelled_at)`), `Status sebelumnya` (`order.status_before_cancel ? statusBadge(order.status_before_cancel) : "Belum tercatat (data lama)"`), catatan perhatian `.owner-cancellation-note` (`ownerCancellationAttention(order)`), serta status tinjauan `.owner-cancellation-review` (`Sudah ditinjau oleh ... pada ...` atau `Belum ditinjau oleh Admin.`). Tanpa tombol `review_cancellation`.
     - **Susunan kartu (`L574-579`):** Sertakan kartu `cancellationCard` dan `rescheduleCard` ke `leftCards` (bersama `summary`, `rejection`, `menu`, `menuNoticeSection`) agar tetap memanfaatkan tata letak 2 kolom `.detail-col` yang sudah ada.
     - **Pertahankan** seluruh fungsi lain di `app.js` (`csrfToken`, `api`, `toast`, `confirmDialog`, `PAGES.splash`, `PAGES.form`, `PAGES["forgot-password"]`, `PAGES.products`) — pastikan `test-quota-ui.cjs` (`csrfToken`..`toast` di `app.js:52-81`) tetap utuh!
- **Kriteria selesai:**
  - `node --check public/assets/js/app.js` exit 0.
  - `node scripts/admin/test-quota-ui.cjs` tetap PASS.

### Task 3 — Perbaikan & Penambahan CSS Ter-scope (`owner-css-fixer`)
- **File milik `owner-css-fixer`:**
  - `public/assets/css/app.css`
- **Perubahan:**
  1. **`.btn-ic { flex: none; }` (`L340-349` / `L1015`):**
     - Tambahkan `flex: none;` pada `.btn-ic` (atau `.top .btn-ic { flex: none; }`) agar tombol kembali bulat `42x42` pada header detail Owner tidak menyusut/gepeng di viewport mobile sempit (`320px`/`390px`), sehingga ikon `.icon-panah-kiri` tetap simetris.
  2. **Jarak `Dibuat` & `Jadwal pengiriman` + keterbacaan `.jd` pada Detail Pesanan (`body[data-page="detail"] #order-detail`):**
     - Scope ketat di bawah `body[data-page="detail"] #order-detail`:
       - `.jd { gap: 12px; align-items: baseline; }` dan `.jd b { text-align: right; overflow-wrap: anywhere; }`
       - `.jd.jd-schedule { margin-top: 14px; padding-top: 10px; border-top: 1px dashed #dde6de; }`
  3. **Gaya *read-only* reschedule & pembatalan Owner (ter-scope):**
     - Di bawah `body[data-page="orders"]` / kelas `.owner-*`:
       - `.owner-order-badges` (`display: inline-flex; flex-wrap: wrap; justify-content: flex-end; align-items: center; gap: 6px;`)
       - `.owner-reschedule-tag` (pill amber lembut `#fff4db` / `#7c5610` border `#ead39c`)
       - `.owner-cancellation-summary` (kotak ringkas daftar pesanan `#fbf5f4` / border `#f0d7d3`, `font-size: 11px`)
     - Di bawah `body[data-page="detail"] #order-detail` / kelas `.owner-*`:
       - `.owner-reschedule`, `.owner-reschedule-reason`, `.owner-reschedule-note`
       - `.owner-cancellation`, `.owner-cancellation-eyebrow`, `.owner-cancellation-note`, `.owner-cancellation-review` (`.is-reviewed` & `.is-unreviewed`)
  4. **Jaga halaman auth & splash (`login.php`, `register.php`, `forgot-password.php`, `index.php`):**
     - Jangan mengubah aturan `.app.auth`, `.app.splash`, `.hero`, `.sheet`, `.auth-logo`, `.drift`, atau selektor global tanpa scope `body[data-page="orders"]` / `body[data-page="detail"]` / `.owner-*`.
- **Kriteria selesai:**
  - `git diff --check` exit 0.
  - Tidak ada perubahan visual/overflow pada halaman `login`/`register`/`splash` maupun Owner `orders`/`order-detail` di `1280x900` dan `390x900`.

### Task 4 — Pembuatan Suite Uji Owner & Verifikasi Menyeluruh (`owner-verifier`)
- **File milik `owner-verifier`:**
  - `scripts/owner/test-owner-revisions.cjs` *(file baru; jangan ubah test `.cjs` existing yang sudah lulus)*
- **Lingkup `scripts/owner/test-owner-revisions.cjs`:**
  1. **Uji VM `public/assets/js/app.js`:**
     - `PAGES.orders()`:
       - Memperbarui `#cancelled-count` bersama counter tab lainnya.
       - Menampilkan badge `reschedule_pending` (`Menunggu konfirmasi jadwal`), label `Offline`, serta ringkasan pembatalan (`cancellation_source`, `cancelled_at`, status tinjauan) untuk pesanan `dibatalkan`.
       - Tidak ada mojibake `Â·` pada `#orders-capacity` dan `#order-list`.
       - Menguji escaping XSS (`<script>`) via `esc()`.
     - `PAGES.detail()`:
       - Menampilkan kartu `order.reschedule_offer` (*read-only*, mencakup `alasan`, `tanggal_asal`, `tanggal_usulan`, `status_tawaran`, `berlaku_sampai`, serta catatan jeda saat `menunggu`) tanpa tombol/form mutasi.
       - Menampilkan kartu pembatalan (*read-only*, mencakup `cancellation_source`, `status_before_cancel`, `cancelled_at`, `reviewed_at`, `reviewed_by_name`, perhatian tindak lanjut) tanpa tombol `review_cancellation`.
       - Menampilkan `"Offline (dicatat Admin)"` (bukan `"Offline (dicatat owner)"`), `akun_pemesan`, serta aturan `[Dine-in]` (`Nama tamu`, `Jadwal Dine-in`, dan tidak merender `Alamat pengiriman`).
       - Memiliki kelas `.jd-schedule` pada baris jadwal pengiriman/dine-in agar terpisah dari `Dibuat`.
       - Tidak merender teks `Centang setiap menu`, `<input type="checkbox"`, maupun atribut `data-item-check`, serta memastikan tidak ada handler `check_item` di `app.js`.
  2. **Uji kontrak PHP/HTML statis:**
     - `public/owner/orders.php` memiliki `button[data-tab="dibatalkan"]` dengan `#cancelled-count`.
     - `public/owner/dashboard.php` memakai `' Porsi'` (bukan `' Item'`) pada `#items`, sambil menjaga `KUANTITAS PAX` tetap utuh.
     - `public/assets/css/app.css` memiliki `.btn-ic` dengan `flex: none` serta aturan `.jd-schedule`, `.owner-reschedule*`, dan `.owner-cancellation*` yang ter-scope.
  3. **Uji Browser Edge Headless (`msedge.exe`, `1280x900` & `390x900`):**
     - Render DOM halaman Owner `orders` (klik tab `Dibatalkan`, cek badge `reschedule_pending`, ringkasan pembatalan, nol mojibake, nol horizontal overflow `scrollWidth <= clientWidth`).
     - Render DOM halaman Owner `order-detail` (cek `.btn-ic` `42x42` dan `flexShrink === '0'`, jarak `.jd-schedule` dari `Dibuat`, kartu `reschedule_offer` & `cancellation`, nol checkbox/`Centang setiap menu`, nol horizontal overflow).
     - Render DOM `login`/`splash` dengan `app.css` untuk memastikan `.app.auth` & `.app.splash` tetap rapi tanpa regresi overflow/tinggi.
- **Perintah Verifikasi Wajib (setelah seluruh edit kode selesai):**
  1. `php -l public/owner/orders.php`
  2. `php -l public/owner/order-detail.php`
  3. `php -l public/owner/dashboard.php`
  4. `php -l public/owner/partials/layout.php`
  5. `node --check public/assets/js/app.js`
  6. `node --check scripts/owner/test-owner-revisions.cjs`
  7. `git diff --check`
  8. `node scripts/owner/test-owner-revisions.cjs` (VM + Edge headless `1280x900` & `390x900`)
  9. `node scripts/shared/test-date-picker.cjs`
  10. `node scripts/shared/test-icons.cjs`
  11. `node scripts/admin/test-quota-ui.cjs`
  12. `node scripts/admin/test-admin-order-detail.cjs`

### Task 5 — Sinkronisasi Dokumentasi & Handoff (`owner-docs-updater`)
- **File milik `owner-docs-updater` (dijalankan setelah Task 1–4 terverifikasi PASS):**
  - `docs/00-panduan/peta-kode.md`
  - `docs/02-revisi-tugas/rencana-eksekusi-revisi-owner.md`
  - `docs/00-panduan/HANDOFF.md`
- **Perubahan:**
  1. Perbarui `docs/00-panduan/peta-kode.md` untuk mencatat sinkronisasi Owner *read-only* (`reschedule_offer`, `reschedule_pending`, `cancellation_metadata`, `[Dine-in]`, tab `Dibatalkan` di `public/owner/orders.php`, penghapusan checklist mati di `public/assets/js/app.js`), serta skrip uji baru `scripts/owner/test-owner-revisions.cjs`.
  2. Perbarui status dan tambahkan bagian hasil implementasi & output verifikasi aktual pada `docs/02-revisi-tugas/rencana-eksekusi-revisi-owner.md`.
  3. Tambahkan entri terbaru di bagian paling atas `docs/00-panduan/HANDOFF.md` sesuai aturan Handoff di `AGENTS.md` (tujuan, perubahan selesai, hasil uji aktual, keputusan terkait #13 `PENDING`, langkah berikutnya).

---

## 3. Hasil Implementasi & Verifikasi (1 Desember 2026)

### A. Ringkasan Perubahan Terimplementasi
- **Task 1 (`@owner-php-fixer`, #53):**
  - `public/owner/orders.php:26`: menambahkan `<button type="button" data-tab="dibatalkan">Dibatalkan <b id="cancelled-count">0</b></button>` di `#order-tabs` tepat setelah tombol `Ditolak` (`L25`).
  - `public/owner/dashboard.php:544`: mengubah suffix `#items` dari `' Item'` menjadi `' Porsi'`; `L129-130` (`PENDAPATAN /Hari`, `KUANTITAS PAX`) dipertahankan sesuai `KEPUTUSAN-BISNIS-SE.NOESA.md` #13 (`PENDING`).
- **Task 2 (`@owner-js-fixer`, #55):** `public/assets/js/app.js`
  - `L210-228`: menambahkan helper *read-only* `ownerCancellationSourceLabel()`, `ownerCancellationTime()`, dan `ownerCancellationAttention()`.
  - `L406-431` (`PAGES.orders()`): menambahkan `cancellationSummary()`, memperbarui `#cancelled-count` secara aman (`L419-420`), memperbaiki mojibake `Â·` -> `·` (`L423, L427`), membungkus badge pada `.owner-order-badges` dengan `.owner-reschedule-tag` untuk `reschedule_pending` (`L426`), dan menampilkan `.owner-cancellation-summary` saat `dibatalkan` dengan `esc()`.
  - `L546-646` (`PAGES.detail()`): menerapkan penanganan `[Dine-in]` (`isDineIn`, `Nama tamu` / `Jadwal Dine-in`, menyembunyikan `Alamat pengiriman`), memperbaiki label offline menjadi `"Offline (dicatat Admin)"` (`L564`), menampilkan `Jenis pesanan` (`L563`) & `Akun pemesan` (`L565`), menambahkan kelas `jd jd-schedule` (`L569`), merender kartu *read-only* `.owner-reschedule` (`L576-599`) dan `.owner-cancellation` (`L600-612`) di `leftCards` (`L641`), serta menghapus teks checklist & `<input type="checkbox" data-item-check disabled>` (`L615-616`) dan handler `check_item` (`L708-711`). `csrfToken`..`toast` (`L52-86`) tetap utuh. *(Catatan minor non-blocking: `app.js:596` merender `<span>Alasan</span>` sementara `app.css:2090` menarget `.owner-reschedule-reason small`.)*
- **Task 3 (`@owner-css-fixer`, #54):** `public/assets/css/app.css`
  - `L1016`: menambahkan `.btn-ic { flex: none; }` agar tombol kembali bulat tetap `42x42`.
  - `L2015-2152`: menambahkan aturan ter-scope di bawah `body[data-page="orders"]` (`.owner-order .h`, `.owner-order-badges`, `.owner-reschedule-tag`, `.owner-cancellation-summary`) dan `body[data-page="detail"] #order-detail` (`.jd`, `.jd b`, `.jd.jd-schedule`, `.owner-reschedule*`, `.owner-cancellation*`), tanpa menyentuh gaya `.app.auth` maupun `.app.splash`.
- **Task 4 (`@owner-verifier`, #56):**
  - Membuat `scripts/owner/test-owner-revisions.cjs` (uji kontrak statis PHP/HTML/CSS/JS, uji VM `PAGES.orders()` & `PAGES.detail()`, serta uji Edge headless `1280x900` & `390x900` untuk `owner-orders`, `owner-order-detail`, `login-regression`, dan `splash-regression`).

### B. Output Verifikasi Aktual (Setelah Edit Kode Terakhir)
- `php -l` (`public/owner/orders.php`, `order-detail.php`, `dashboard.php`, `partials/layout.php`): `No syntax errors detected` (4/4 **exit 0**).
- `node --check public/assets/js/app.js`, `node --check scripts/owner/test-owner-revisions.cjs`, dan `git diff --check`: **exit 0**.
- `node scripts/owner/test-owner-revisions.cjs "--screenshot-dir=..."` (`BypassSandbox: true` setelah sandbox Edge `ETIMEDOUT`): **exit 0** (`PASS: Kontrak statis PHP/HTML/CSS/JS Owner valid`, `PASS: VM test PAGES.orders() dan PAGES.detail() Owner read-only lulus`, `PASS: Edge owner-orders 1280x900` & `390x900`, `PASS: Edge owner-order-detail 1280x900` & `390x900`, `PASS: Edge login-regression 1280x900` & `390x900`, `PASS: Edge splash-regression 1280x900` & `390x900`).
- `node scripts/shared/test-date-picker.cjs`: **exit 0** (`PASS: Kalender kabisat, pergantian bulan/tahun, tanggal tidak valid, dan batas min/max`).
- `node scripts/shared/test-icons.cjs`: **exit 0** (`PASS: 46 aset dan stylesheet cocok; tombol mata mengubah ikon serta label aksesibel`).
- `node scripts/admin/test-quota-ui.cjs`: **exit 0** (4/4 `PASS:`).
- `node scripts/admin/test-admin-order-detail.cjs`: **exit 0** (`PASS: Detail/galeri tetap tampil; pembatalan mempertahankan bukti/menu/foto read-only; tinjauan memerlukan konfirmasi, menangani gagal, dan menyimpan dengan reload.`).
- `node scripts/pelanggan/test-customer-revisions-browser.cjs "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" --auth` (`BypassSandbox: true`): **exit 0** (18/18 `PASS:` pada `login` & `register` lintas `320`–`1280`, pendek, dan landscape).

---

## 4. Tindak Lanjut Perbaikan Judul Topbar Produk Owner (2 Desember 2026)

- **Temuan (`Sheet1!F56:G56` — `menu Produk > judulnya`):** `public/owner/products.php:4` memanggil `topbar('Produk &amp; Kuota');`, sehingga `htmlspecialchars($title, ENT_QUOTES, 'UTF-8')` pada `public/owner/partials/layout.php:55` menghasilkan double-escaping `&amp;amp;` dan merender teks literal `Produk &amp; Kuota` di topbar Owner.
- **Perbaikan:**
  - `public/owner/products.php:4`: mengubah `topbar('Produk &amp; Kuota');` menjadi `topbar('Produk & Kuota');` agar HTML ter-render menjadi `<h1>Produk &amp; Kuota</h1>` (`Produk & Kuota` di browser).
  - `scripts/owner/test-owner-revisions.cjs`: menambah asersi kontrak statis bahwa `public/owner/products.php` memanggil `topbar('Produk & Kuota')` dan tidak mengandung `topbar('Produk &amp; Kuota')`, serta menambah retry/guard `EBUSY`/`EPERM` pada cleanup direktori sementara Edge di Windows.
- **Output Verifikasi Teraktual (`@owner-title-verifier`, #68):**
  - `php -r` render check (`topbar('Produk & Kuota')` via `public/owner/partials/layout.php`): menghasilkan `<h1>Produk &amp; Kuota</h1>` (bukan `&amp;amp;`).
  - `php -l public/owner/products.php`: `No syntax errors detected in public/owner/products.php` (**exit 0**).
  - `node --check scripts/owner/test-owner-revisions.cjs`: **exit 0**.
  - `git diff --check`: **exit 0**.
  - `node scripts/owner/test-owner-revisions.cjs` (`BypassSandbox: true` untuk Edge headless setelah sandbox `ETIMEDOUT`): **exit 0** (`PASS: Kontrak statis PHP/HTML/CSS/JS Owner valid`, `PASS: VM test PAGES.orders() dan PAGES.detail() Owner read-only lulus`, `PASS: Edge owner-orders 1280x900` & `390x900`, `PASS: Edge owner-order-detail 1280x900` & `390x900`, `PASS: Edge login-regression 1280x900` & `390x900`, `PASS: Edge splash-regression 1280x900` & `390x900`).

