# Rencana Eksekusi Revisi Admin (`ada yg kurang` & `X`)

**Status:** **Task 1–4 selesai dan terverifikasi** (1 Desember 2026) — implementasi, review kode, uji Node `.cjs`, uji browser Edge headless, dan sinkronisasi dokumentasi tuntas.  
**Keputusan Pengguna Terkonfirmasi:**
- **(A1) Teks kapasitas Pesanan Offline (`#offline-menu-capacity`):** Memakai Opsi A **`"Sisa kuota dapur: <N> porsi"`**.
- **(A2) Cakupan konfirmasi & perbaikan popup:** Terapkan seluruh penambahan `confirmDialog()` pada 4 form/aksi (`reject`, `offer_reschedule`, `#late-record-form`, `#late-follow-form`) beserta perbaikan popup (`Escape`/race guard `confirmDialog()`, pesan & tipe `danger` untuk `tidak_valid`, proteksi double-submit), sedangkan `check_item` (checkbox per item menu) dibiarkan langsung simpan karena tombol `Tandai selesai & kirim` sudah memiliki `confirmDialog()`.

**Cakupan:** Hanya item role **Admin** dari spreadsheet **Kumpulan REVISI** (`Sheet1`) dengan status **`X`** dan **`ada yg kurang`**:
1. **Admin Hasil uji coba (`X`)** — Teks kapasitas dapur di sebelah `Pilih menu` pada form Pesanan Offline (`public/admin/orders.php`, `public/admin/assets/admin.js`).
2. **Admin Pk.Unggul #1 #1 (`ada yg kurang`)** — Peringatan verifikasi keputusan (*confirmation dialog* FE) pada aksi mutasi Admin & audit bug popup/dialog (`public/admin/assets/admin.js`, `public/admin/assets/late-payments.js`). *(Kedua popup crosscheck di sisi Pelanggan — batal pesanan & tolak tawaran jadwal — sudah dikonfirmasi pengguna tidak perlu diubah dan dikecualikan.)*

---

## 1. Temuan Audit Aktual pada Kode

### Item 1 — Admin Hasil uji coba (`X`): Teks Kapasitas di Pesanan Offline

- **Lokasi kode:**
  - `public/admin/orders.php:153`: `<div class="row-between"><b>Pilih menu</b><span id="offline-menu-capacity" class="muted"></span></div>`
  - `public/admin/assets/admin.js:730-737`:
    ```js
    const data = await api("api/products.php?tgl_kirim=" + encodeURIComponent(deliveryDate.value));
    offlineProducts = data.items;
    const kitchenMaximum = Math.floor(
        offlineProducts.reduce((sum, product) => sum + Number(product.kuota), 0) * 0.8,
    );
    const kitchenUsed = offlineProducts.reduce((sum, product) => sum + Number(product.terpakai), 0);
    $("#offline-menu-capacity").textContent = "Sisa dapur " +
        Math.max(0, kitchenMaximum - kitchenUsed).toLocaleString("id-ID") + " porsi";
    ```
  - *(Catatan: tidak ditemukan typo `"Sisa ddapur"` di seluruh repositori. String serupa hanya ada di kode legacy `public/assets/js/app.js:441` yang tidak dimuat oleh `public/admin/partials/layout.php`.)*
- **Makna angka yang sebenarnya dihitung (`admin.js:732-737`, `public/admin/api/products.php:200-216`, `app/daily-quota.php:34-37, 81-147`):**
  - `kitchenMaximum = Math.floor(sum(product.kuota) * 0.8)` = kapasitas maksimal dapur 80% pada tanggal kirim terpilih (`0` saat hari libur).
  - `kitchenUsed = sum(product.terpakai)` = total porsi aktif lintas semua produk pada tanggal kirim terpilih.
  - `Math.max(0, kitchenMaximum - kitchenUsed)` = **sisa kuota/kapasitas dapur harian** (bukan kapasitas total `kitchenMaximum`, dan bukan sisa per menu karena tiap baris menu sudah menampilkan `sisa ${Number(product.sisa)}` di `admin.js:690`).
- **Analisis opsi teks dari catatan spreadsheet (`"Kuota dapur : ..."` vs `"Sisa porsi ..."`):**
  - `"Kuota dapur : ... porsi"` sesuai redaksi pertama catatan revisi, tetapi berisiko terbaca sebagai kapasitas total harian (`kitchenMaximum`), bukan sisa.
  - `"Sisa porsi ..."` tanpa kata `dapur` berisiko tertukar dengan sisa per item menu di bawahnya.
  - Redaksi yang paling akurat secara semantik adalah **`"Sisa kuota dapur: ... porsi"`** (atau memilih di antara opsi catatan pengguna — lihat Bagian 2).

### Item 2 — Admin Pk.Unggul #1 #1 (`ada yg kurang`): Verifikasi Keputusan (FE) & Audit Popup

- **Mekanisme utama:** Halaman Admin memakai `<dialog id="app-confirm-dialog">` (`public/admin/partials/layout.php:100-110`) melalui `confirmDialog(title, message, confirmLabel, type, messageHtml)` (`public/admin/assets/admin.js:115-161`), tanpa panggilan `window.confirm()` langsung (kecuali fallback `admin.js:118` bila elemen `#app-confirm-dialog` tidak ada di DOM).

#### A. Aksi mutasi Admin yang SUDAH memakai `confirmDialog()`
1. **Logout** (`public/admin/partials/layout.php:54`, `admin.js:355-374`)
2. **Hapus tanggal libur** (`schedules.php:36`, `admin.js:238-248`, `type: "danger"`)
3. **Simpan/Edit tanggal libur** (`schedules.php:40-79`, `admin.js:272-316`, menampilkan pratinjau pesanan terdampak)
4. **Buat pesanan offline / Dine-in** (`orders.php:116-164`, `admin.js:761-802`)
5. **Hapus produk** (`products.php:60`, `admin.js:867-889`, `type: "danger"`)
6. **Hapus 1 kuota khusus / kembali ke default** (`products.php:171`, `admin.js:916-941`, `type: "danger"`)
7. **Simpan / Reset rentang kuota harian** (`products.php:151-154`, `admin.js:1008-1046`, `type: "danger"` untuk reset)
8. **Tambah / Edit produk** (`products.php:66-188`, `admin.js:1055-1106`)
9. **Tandai pembatalan sudah ditinjau (`review_cancellation`)** (`order-detail.php:58-60`, `admin.js:1336-1345`)
10. **Verifikasi / konfirmasi pembayaran (`validate`)** (`order-detail.php:65-68`, `admin.js:1375-1383`)
11. **Tandai selesai & kirim (`complete`)** (`order-detail.php:69-72`, `admin.js:1384-1395`)
12. **Unggah foto kiriman (`upload_dispatch`)** (`admin.js:1455-1494`)
13. **Verifikasi pembayaran terlambat (`verify`)** (`public/admin/assets/late-payments.js:119-122, 139-151`) — *ada bug teks & tipe pada tombol `tidak_valid`*
14. **Notifikasi perubahan menu (`create`, `confirm`, `reject_replacement`, `settle_difference`, `complete_follow_up`)** (`public/assets/js/menu-notifications.js:428, 669`).

#### B. Aksi mutasi Admin yang BELUM memakai `confirmDialog()` kedua
1. **`order-detail.php:75-95` & `admin.js:1347-1374, 1397-1409` (`reject`):** Membuka `<dialog id="reject-order-dialog">` untuk mengisi alasan, lalu saat submit langsung `POST` tanpa `confirmDialog()` (berbeda dengan `#product-dialog`, `#holiday-dialog`, dan `#offline-order-dialog` yang memunculkan dialog verifikasi keputusan setelah form diisi).
2. **`order-detail.php:96-120` & `admin.js:1292-1310, 1326-1335` (`offer_reschedule`):** Membuka `<dialog id="reschedule-order-dialog">`, lalu langsung `POST` tanpa `confirmDialog()`. Padahal untuk pesanan `menunggu_validasi`, mengirim tawaran sekaligus menyatakan pembayaran valid (`#reschedule-payment-note`).
3. **`late-payments.php:19-56` & `late-payments.js:201-222` (`record`):** Submit `#late-record-form` langsung `POST` tanpa `confirmDialog()`.
4. **`late-payments.js:123-132, 172-182` (`follow_up`):** Submit `#late-follow-form` hanya memakai checkbox konfirmasi WhatsApp tanpa `confirmDialog()`, padahal opsi `lanjutkan_pesanan` mengubah status pesanan menjadi `diproses` dan opsi `refund` mencatat pengembalian dana.
5. **`admin.js:1155-1160, 1424-1451` (`check_item`):** Checkbox checklist menu langsung `POST` saat dicentang (wajar untuk progres checklist harian; tombol terminal `complete` sudah dijaga `confirmDialog()`).

#### C. Bug Popup/Dialog yang Ditemukan
1. **`confirmDialog()` menggantung saat menekan `Escape` (`public/admin/assets/admin.js:115-160`):** `dialog.showModal()` menutup dialog secara native saat `Escape` (event `cancel`/`close`), namun `confirmDialog()` hanya memasang handler pada `[data-close-confirm]`, `#confirm-yes-btn`, dan klik backdrop `dialog.onclick`. Akibatnya `onCancel()` tidak terpanggil saat `Escape`, `Promise` tidak pernah `resolve(false)`, dan handler `onclick` tertinggal.
2. **Pesan & tipe dialog salah saat menolak bukti pembayaran terlambat (`public/admin/assets/late-payments.js:143-144`):** Saat tombol `Tidak valid` (`data-late-verify="tidak_valid"`) diklik, `confirmDialog` tetap menampilkan pesan `'Pembayaran akan diverifikasi. Status pesanan tetap sampai tindak lanjut dicatat.'` dan type default `'primary'`, bukan pesan penolakan bukti dengan type `'danger'`.
3. **Proteksi double-submit minor (`admin.js:272-316` & `admin.js:1055-1106`):** `#holiday-form` dan `#product-form` tidak men-disable tombol submit selama request `POST` berlangsung setelah konfirmasi disetujui.

---

## 2. Keputusan Terkonfirmasi Pengguna (1 Desember 2026)

1. **Redaksi final teks kapasitas Pesanan Offline (`#offline-menu-capacity`):**
   - **Dipilih: Opsi A (`"Sisa kuota dapur: <N> porsi"`)** — paling akurat terhadap nilai `Math.max(0, floor(total_kuota * 80%) - total_terpakai)` (Opsi B `"Kuota dapur : <N> porsi"` dan Opsi C `"Sisa porsi <N>"` tidak dipakai).

2. **Daftar aksi Admin yang ditambahkan `confirmDialog()` verifikasi keputusan:**
   - **Disetujui seluruh 4 aksi + perbaikan popup (`A2`):** `reject`, `offer_reschedule`, `#late-record-form`, dan `#late-follow-form` ditambah `confirmDialog()`, bersama perbaikan `confirmDialog()` (`Escape`/race guard), perbaikan pesan & tipe `danger` untuk `tidak_valid`, serta proteksi double-submit pada `#holiday-form` & `#product-form`.
   - **`check_item` (checkbox per item menu):** Dibiarkan langsung simpan tanpa dialog konfirmasi tersendiri karena tombol `Tandai selesai & kirim` sudah dijaga `confirmDialog()`.

---

## 3. Batasan Teknis & Aturan Tetap (`AGENTS.md`)

- Backend/API (`public/admin/api/*.php`, `app/*.php`), skema database, dan `.env` **tidak diubah** dan `.env` tidak boleh dibaca/disentuh.
- Istilah satuan tetap **porsi** (bukan `pax`/`box`/`paket`).
- Perubahan pada `confirmDialog()` dan `orderDetail()` wajib menjaga kompatibilitas test VM yang sudah ada (`scripts/admin/test-admin-order-detail.cjs`, `scripts/admin/test-holidays.cjs`, `scripts/admin/test-quota-ui.cjs`) — gunakan optional chaining (`dialog.addEventListener?.(...)` / `dialog.removeEventListener?.(...)`) agar stub minimal di VM tetap berjalan.
- Hindari menumpuk dua modal bertingkat yang membingungkan: saat `reject` atau `offer_reschedule` membuka `confirmDialog()` setelah form disubmit, tutup atau biarkan form dialog rapi agar tombol kembali/Escape tetap konsisten dan bila admin memilih `Batal` di `confirmDialog`, form tetap aman untuk diedit ulang atau ditutup bersih.

---

## 4. Rincian Tugas Implementasi & Pengujian (Non-Overlapping File Ownership)

### Task 1 — Perbaikan `confirmDialog()`, Teks Pesanan Offline, & Konfirmasi Detail Pesanan
- **Pemilik file:** `public/admin/assets/admin.js`
- **Lingkup perubahan:**
  1. **Teks kapasitas Pesanan Offline (`admin.js:736-737`):** Ganti `"Sisa dapur "` menjadi redaksi yang dikonfirmasi pengguna pada Bagian 2 #1 (default rancangan: `"Sisa kuota dapur: "` + jumlah + `" porsi"`).
  2. **Perbaikan `Escape` & cleanup pada `confirmDialog()` (`admin.js:115-160`):**
     - Pasang listener `cancel` (panggil `event.preventDefault(); onCancel();` dengan guard `dialog.addEventListener?.(...)`) dan jaga agar penutupan lewat `Escape` selalu menyelesaikan `Promise` dengan `false` serta membersihkan seluruh event listener (`cleanup()`).
     - Pastikan `close()` tidak melempar error bila `dialog.open === false`.
  3. **Tambahkan `confirmDialog()` pada `offer_reschedule` & `reject` (`admin.js:1292-1409`):**
     - Pada `rescheduleForm.onsubmit` (`L1292`): setelah validasi field, panggil `confirmDialog("Kirim Tawaran Jadwal", ..., "Ya, Kirim", "primary")` sebelum `POST` (sertakan keterangan jika `o.status === "menunggu_validasi"` bahwa pembayaran dianggap valid). Jika ditolak, tetap biarkan `#reschedule-order-dialog` siap diperbaiki dan pastikan tombol submit tidak terkunci.
     - Pada aksi `reject` (`L1347-1374, 1397-1409`): setelah `rejectionNote` diterima dari `#reject-order-dialog` (dan dialog alasan ditutup), panggil `confirmDialog("Tolak Pembayaran", "Tolak pembayaran pesanan ini? Alasan penolakan akan dikirim ke pelanggan.", "Ya, Tolak", "danger")` sebelum `POST`.
  4. **Proteksi double-submit (`admin.js:272-316, 1055-1106`):** Disable tombol submit pada `#holiday-form` dan `#product-form` selama `POST` berlangsung setelah `confirmDialog()` disetujui, lalu aktifkan kembali pada `catch`.
- **Kriteria penerimaan:**
  - `#offline-menu-capacity` menampilkan redaksi final sesuai keputusan pengguna dan angka sisa kapasitas dapur yang akurat.
  - Menekan `Escape` pada `#app-confirm-dialog` selalu mengembalikan `false` dan tidak menyisakan listener aktif.
  - Aksi `offer_reschedule` dan `reject` tidak mengirim `POST` jika `confirmDialog()` dibatalkan.
  - Tidak ada perubahan kontrak endpoint PHP/JSON.

### Task 2 — Perbaikan Konfirmasi & Bug Dialog Pembayaran Terlambat
- **Pemilik file:** `public/admin/assets/late-payments.js`
- **Lingkup perubahan:**
  1. **Perbaiki dialog penolakan verifikasi (`late-payments.js:143-144`):** Saat `status === 'tidak_valid'`, panggil `confirmDialog('Tolak bukti pembayaran', 'Bukti pembayaran akan ditandai tidak valid dan tidak dapat dilanjutkan.', 'Ya, Tolak', 'danger')`, sedangkan untuk `'terverifikasi'` pertahankan pesan verifikasi dan `type: 'primary'`.
  2. **Tambahkan `confirmDialog()` pada `#late-record-form` (`late-payments.js:201-222`):** Setelah validasi pilihan `#late-order`, minta konfirmasi sebelum upload/catat (`confirmDialog('Catat Pembayaran Terlambat', 'Simpan catatan bukti pembayaran terlambat untuk diverifikasi?', 'Ya, Simpan', 'primary')`) dan disable tombol submit selama `POST` berjalan.
  3. **Tambahkan `confirmDialog()` pada `#late-follow-form` (`late-payments.js:172-182`):** Minta konfirmasi sebelum `POST` tindak lanjut (sesuaikan pesan bila `tindak_lanjut === 'lanjutkan_pesanan'` karena akan mengubah status pesanan menjadi `diproses`) dan disable tombol submit selama `POST` berjalan.
- **Kriteria penerimaan:**
  - Tombol `Tidak valid` memunculkan konfirmasi berjenis `danger` dengan teks penolakan yang tepat.
  - Submit `#late-record-form` dan `#late-follow-form` meminta konfirmasi dan tidak mengirim `POST` jika dibatalkan.

### Task 3 — Pembaruan & Penambahan Uji Regresi (`.cjs` & Edge Headless)
- **Pemilik file:** `scripts/admin/test-admin-order-detail.cjs`, `scripts/admin/test-admin-revisions.cjs` *(skrip baru)*
- **Lingkup perubahan:**
  1. **`scripts/admin/test-admin-order-detail.cjs`:** Tambah asersi bahwa `offer_reschedule` memanggil `confirmDialog` (menguji kasus `confirmed = false` tidak mengirim `POST` serta `confirmed = true` mengirim `POST`).
  2. **`scripts/admin/test-admin-revisions.cjs` (baru):**
     - Uji VM `confirmDialog()`: tutup dengan `Escape` (`cancel` event), klik backdrop, dan klik tombol batal/ya semuanya me-resolve `Promise` dengan nilai boolean yang tepat dan membersihkan listener.
     - Uji VM `ordersPage()` -> `loadOfflineProducts()`: verifikasi `#offline-menu-capacity` merender redaksi baru yang disepakati dengan perhitungan `Math.max(0, Math.floor(sum(kuota) * 0.8) - sum(terpakai))`.
     - Uji VM `late-payments.js`: verifikasi `[data-late-verify="tidak_valid"]` memakai pesan penolakan + `type: "danger"`, serta `#late-record-form` dan `#late-follow-form` meminta `confirmDialog()` sebelum `POST`.
     - Uji browser Edge headless (`msedge.exe`, opsional dengan argumen path Edge seperti `test-customer-revisions-browser.cjs`): render DOM halaman `orders` (dialog Pesanan Offline & `#offline-menu-capacity` tanpa overflow di `1280x900` dan `390x900`), `order-detail`, dan `late-payments`, serta cek `confirmDialog` + tombol `Escape`.
- **Kriteria penerimaan:**
  - Seluruh `.cjs` suite Admin (lama + baru) lulus (`exit 0`) tanpa melonggarkan asersi existing.
  - Browser check Edge headless lulus pada desktop `1280x900` dan mobile `390x900`.

### Task 4 — Sinkronisasi Dokumentasi & Handoff (`AGENTS.md` §4)
- **Pemilik file:** `docs/00-panduan/peta-kode.md`, `docs/02-revisi-tugas/rencana-eksekusi-revisi-admin.md`, `docs/00-panduan/HANDOFF.md` *(dijalankan setelah Task 1–3 terverifikasi)*
- **Lingkup perubahan:**
  1. Perbarui `docs/00-panduan/peta-kode.md` bila ada penyesuaian perilaku dialog konfirmasi Admin atau penambahan skrip uji `scripts/admin/test-admin-revisions.cjs`.
  2. Catat hasil implementasi, file/baris berubah, dan output verifikasi aktual pada bagian hasil di `docs/02-revisi-tugas/rencana-eksekusi-revisi-admin.md` dan entri teratas `docs/00-panduan/HANDOFF.md`.

---

## 5. Perintah Verifikasi (Wajib Dijalankan Setelah Edit Terakhir)

1. **Sintaks PHP, JavaScript, dan kebersihan diff:**
   ```powershell
   php -l public/admin/orders.php
   php -l public/admin/order-detail.php
   php -l public/admin/late-payments.php
   php -l public/admin/products.php
   php -l public/admin/schedules.php
   php -l public/admin/dashboard.php
   php -l public/admin/partials/layout.php
   node --check public/admin/assets/admin.js
   node --check public/admin/assets/late-payments.js
   node --check scripts/admin/test-admin-order-detail.cjs
   node --check scripts/admin/test-admin-revisions.cjs
   git diff --check
   ```
2. **Suite Uji Regresi Admin (Node `.cjs`):**
   ```powershell
   node scripts/admin/test-admin-order-detail.cjs
   node scripts/admin/test-admin-dashboard.cjs
   node scripts/admin/test-admin-back-navigation.cjs
   node scripts/admin/test-admin-late-payment-search.cjs
   node scripts/admin/test-admin-completed-order-sort.cjs
   node scripts/admin/test-holidays.cjs
   node scripts/admin/test-quota-ui.cjs
   node scripts/admin/test-admin-revisions.cjs
   ```
3. **Verifikasi Browser Edge Headless (`msedge.exe`):**
   ```powershell
   node scripts/admin/test-admin-revisions.cjs "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
   node scripts/shared/test-date-picker.cjs "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
   ```
   *(Catatan: pada Windows sandbox, `spawnSync msedge.exe` dapat mengalami `ETIMEDOUT` sehingga verifikasi Edge headless perlu dijalankan dengan `BypassSandbox: true` atau di host.)*

---

## 6. Rekomendasi Pembagian Worker Eksekusi

| Worker | Tugas | File yang Dimiliki (Eksklusif) | Ketergantungan |
| --- | --- | --- | --- |
| **`admin-js-fixer`** | Task 1 (`admin.js`: kapasitas offline, `confirmDialog` Escape fix, konfirmasi `reject`/`offer_reschedule`, anti double-submit) | `public/admin/assets/admin.js` | Menunggu konfirmasi user pada Bagian 2 |
| **`late-payment-fixer`** | Task 2 (`late-payments.js`: fix `tidak_valid` danger/pesan + konfirmasi `#late-record-form` & `#late-follow-form`) | `public/admin/assets/late-payments.js` | Menunggu konfirmasi user pada Bagian 2 (paralel dengan `admin-js-fixer`) |
| **`admin-verifier`** | Task 3 (`test-admin-order-detail.cjs`, `test-admin-revisions.cjs`, seluruh `php -l`, `node --check`, `.cjs` suite, Edge headless) | `scripts/admin/test-admin-order-detail.cjs`, `scripts/admin/test-admin-revisions.cjs` | Mulai setelah `admin-js-fixer` & `late-payment-fixer` selesai |
| **`docs-updater`** | Task 4 (update `peta-kode.md`, hasil di `rencana-eksekusi-revisi-admin.md`, dan `HANDOFF.md`) | `docs/00-panduan/peta-kode.md`, `docs/02-revisi-tugas/rencana-eksekusi-revisi-admin.md`, `docs/00-panduan/HANDOFF.md` | Mulai setelah `admin-verifier` melapor PASS |

---

## 7. Hasil Eksekusi & Verifikasi (1 Desember 2026)

- **Task 1 (`@admin-js-fixer`, #34 & #36 — selesai & direview):**
  - `public/admin/assets/admin.js:755-756` (`loadOfflineProducts`): mengubah label `#offline-menu-capacity` menjadi `"Sisa kuota dapur: " + Math.max(0, kitchenMaximum - kitchenUsed).toLocaleString("id-ID") + " porsi"`.
  - `public/admin/assets/admin.js:137-174` (`confirmDialog`): menambahkan guard `settled`, listener `cancel` (`Escape`, memanggil `e?.preventDefault?.(); onCancel();`), dan listener `close` dengan guard `if (!dialog.open) onCancel();` (temuan bug browser nyata dari `#35`: event `close` tertunda dari penutupan dialog sebelumnya tidak lagi membatalkan `confirmDialog()` yang baru dibuka ulang); `cleanup()` menghapus seluruh handler/listener dan `close()` menjaga `if (dialog.open !== false) dialog.close();`.
  - `public/admin/assets/admin.js:1318-1352` (`offer_reschedule` / `rescheduleForm.onsubmit`): validasi field lalu memanggil `confirmDialog("Kirim Tawaran Jadwal", ..., "Ya, Kirim", "primary")` (menegaskan untuk `o.status === "menunggu_validasi"` bahwa pembayaran dianggap valid dan bila diterima pesanan berstatus Diproses); bila dibatalkan dialog form tetap terbuka/dapat diedit dan submit tidak terkunci.
  - `public/admin/assets/admin.js:1416-1422` (`reject`): setelah alasan penolakan diisi di `#reject-order-dialog`, memanggil `confirmDialog("Tolak Pembayaran", "Tolak pembayaran pesanan ini? Alasan penolakan akan dikirim ke pelanggan.", "Ya, Tolak", "danger")` sebelum `POST`.
  - `public/admin/assets/admin.js:317-334` (`#holiday-form`) & `L1088-1128` (`#product-form`): men-disable tombol submit selama `POST` berlangsung dan mengaktifkannya kembali pada `finally`.
- **Task 2 (`@late-payment-fixer`, #33 — selesai & direview):**
  - `public/admin/assets/late-payments.js:139-167` (`[data-late-verify]`): untuk `status === 'tidak_valid'`, memanggil `confirmDialog('Tolak bukti pembayaran', 'Bukti pembayaran akan ditandai tidak valid dan tidak dapat dilanjutkan.', 'Ya, Tolak', 'danger')`; `'terverifikasi'` mempertahankan pesan verifikasi dan `'primary'`; tombol verifikasi di-disable saat `POST`.
  - `public/admin/assets/late-payments.js:188-218` (`#late-follow-form`): menjalankan `reportValidity()`, memanggil `confirmDialog('Simpan Tindak Lanjut', ...)` dengan pesan khusus untuk `lanjutkan_pesanan` (`'Lanjutkan pesanan ini? Status pesanan akan diubah menjadi diproses.'`), `pesanan_baru`, dan `refund`, serta men-disable `button[type="submit"]` pada `try/finally`.
  - `public/admin/assets/late-payments.js:238-291` (`#late-record-form`): memvalidasi `#late-order`, `nominal_dilaporkan`, `waktu_transaksi`, dan `proof` sebelum `confirmDialog('Catat Pembayaran Terlambat', 'Simpan catatan bukti pembayaran terlambat untuk diverifikasi?', 'Ya, Simpan', 'primary')`, lalu men-disable `button[type="submit"]` pada `try/finally`.
- **Task 3 (`@admin-verifier`, #39 — seluruh verifikasi lulus setelah edit kode terakhir):**
  - `scripts/admin/test-admin-order-detail.cjs:210-225`: menambahkan asersi `offer_reschedule` memanggil `confirmDialog` (`confirmed = false` membatalkan `POST` dan menjaga `#reschedule-order-dialog` tetap terbuka; `confirmed = true` mengirim `POST`).
  - `scripts/admin/test-admin-revisions.cjs`: menambahkan suite VM (`confirmDialog` `Escape`/`cancel`/guard `close`/backdrop/confirm cleanup, `ordersPage` `#offline-menu-capacity` `"Sisa kuota dapur: ... porsi"` & clamp `0`, `orderDetail` `reject` danger `confirmDialog`, serta `late-payments.js` `tidak_valid` danger dialog + `#late-follow-form` & `#late-record-form`) dan uji DOM Edge headless.
  - **`php -l` (7/7 exit 0):** `public/admin/orders.php`, `order-detail.php`, `late-payments.php`, `products.php`, `schedules.php`, `dashboard.php`, `partials/layout.php` (`No syntax errors detected`).
  - **`node --check` & `git diff --check` (exit 0):** `public/admin/assets/admin.js`, `public/admin/assets/late-payments.js`, `scripts/admin/test-admin-order-detail.cjs`, `scripts/admin/test-admin-revisions.cjs`.
  - **8/8 suite Node `.cjs` Admin PASS (exit 0):**
    - `node scripts/admin/test-admin-order-detail.cjs` -> `PASS: Detail/galeri tetap tampil; pembatalan mempertahankan bukti/menu/foto read-only; tinjauan memerlukan konfirmasi, menangani gagal, dan menyimpan dengan reload.`
    - `node scripts/admin/test-admin-dashboard.cjs` -> `PASS: dashboard survives missing/malformed production and cancellation data; valid pending cancellations expose priority and detail links`
    - `node scripts/admin/test-admin-back-navigation.cjs` -> `PASS: origin/filter round-trip, debounce, six entry links/offline, click modifiers, and PHP fallback/URL validation without DB`
    - `node scripts/admin/test-admin-late-payment-search.cjs` -> `PASS: pencarian tab dan calon pesanan; bukti multipart dan POST JSON memakai transport yang tepat`
    - `node scripts/admin/test-admin-completed-order-sort.cjs` -> `PASS: Admin completed orders sort by latest status date.`
    - `node scripts/admin/test-holidays.cjs` -> `PASS: holiday edit/add API validation and transactions (query double), form prefill/reset/error flow`
    - `node scripts/admin/test-quota-ui.cjs` -> 4 baris `PASS:`
    - `node scripts/admin/test-admin-revisions.cjs` -> 4 baris `PASS:` VM
  - **Browser Edge headless (`msedge.exe`, `BypassSandbox: true` setelah sandbox `ETIMEDOUT`):**
    - `node scripts/admin/test-admin-revisions.cjs "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" ...`: 4 `PASS:` VM + 6 `PASS:` Edge (`orders`, `order-detail`, `late-payments` pada `1280x900` & `390x900`, termasuk tangkapan layar Pesanan Offline `Sisa kuota dapur: 60 porsi`).
    - `node scripts/shared/test-date-picker.cjs "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"`: 1 `PASS:` VM + 8 `PASS:` DOM.
- **Task 4 (`@admin-planner`, selesai):**
  - `docs/00-panduan/peta-kode.md`, `docs/02-revisi-tugas/rencana-eksekusi-revisi-admin.md`, dan `docs/00-panduan/HANDOFF.md` diperbarui sesuai hasil implementasi dan verifikasi aktual.
