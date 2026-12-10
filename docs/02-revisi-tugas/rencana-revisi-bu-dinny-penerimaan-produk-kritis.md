# Rencana Revisi Bu Dinny: Penerimaan Pesanan dan Produk Kritis

## Tujuan utama

Pelanggan dapat mengonfirmasi penerimaan pesanan dari riwayat dan melihat hasilnya setelah halaman dimuat ulang. Admin dan Owner dapat melihat penanda produk kritis berdasarkan tanggal jika aturan opsional itu disetujui.

Status rencana (3 Desember 2026): poin 2 sudah diimplementasikan dan diverifikasi di branch `feature/konfirmasi-penerimaan`. Migrasi `029_order_receipt_confirmation.sql` lulus uji PostgreSQL terisolasi. Pengguna mengonfirmasi migrasi berhasil diterapkan di Supabase dan fitur konfirmasi penerimaan berhasil digunakan di `senosa.my.id`. Sumber: [Revisi Bu Dinny](https://app.notion.com/p/42a2239784028066b00ecadc5a4645ce). Penyesuaian jam pengiriman sudah tersedia.

Keputusan pengguna: **poin 3 ditunda** sampai ada arahan baru. Fase 3 disimpan sebagai referensi dan dikeluarkan dari cakupan eksekusi saat ini. Konfirmasi penerimaan tetap mengikuti rencana dan prasyaratnya.

## Fase 0 — Temuan dan keputusan

> **Kontribusi ke tujuan:** memastikan alur penerimaan memakai API yang sudah tersedia dan penanda kritis memakai tanggal yang dimaksud tim.

- Gunakan `POST pelanggan/api/orders.php` dengan `{action: 'confirm_received', id}`, dan `GET ...?id=...` dengan `can_confirm_received`. Handler sudah memeriksa sesi, CSRF, pemilik pesanan, dan status `selesai` dalam UPDATE bersyarat. Pola panggilan dan muat ulang detail tersedia di `public/pelanggan/assets/customer.js` (`api()`, `openHistoryDetail()`, dan aksi di detail riwayat).
- `database/schema.sql` mengenali `diterima`, sedangkan CHECK pada migrasi `016_order_cancellation.sql` dan `018_payment_deadline.sql` belum memuatnya. `daily_reserved_clause()` dan VIEW laporan masih mengandalkan `selesai`. Telusuri juga filter, penghitung, foto kiriman, dan laporan pendapatan pada Admin serta Owner sebelum mengaktifkan tombol.
- `GET admin/api/products.php` dan `GET owner/api/products.php` memakai snapshot kuota pada tanggal terpilih. Kondisi kritis saat ini ialah kuota efektif nol atau sisa maksimal 20%, dengan pengecualian tanggal libur. `produk` belum memiliki tanggal kedaluwarsa. Lihat `docs/01-spesifikasi/api.md`, `database.md`, `aturan-bisnis.md`, dan `docs/00-panduan/peta-kode.md`.
- Tim menyetujui perubahan CHECK melalui migrasi baru. `diterima` adalah tahap setelah `selesai` dan tetap dihitung sebagai pesanan selesai untuk kuota, rekap, dan pendapatan. Waktu konfirmasi memakai `status_updated_at` karena `diterima` adalah status terminal.
- Tampilan Admin dan Owner disetujui: kedua status masuk tab **Selesai**. Kartu berlabel **Selesai** sebelum konfirmasi dan **✓ Diterima** sesudahnya. Detail menampilkan “Menunggu konfirmasi penerimaan” untuk pesanan yang bisa dikonfirmasi, atau waktu konfirmasi pelanggan dalam WIB setelah diterima. Tidak perlu tab terpisah. Untuk pesanan offline tanpa akun pemesan, gunakan label **Selesai** tanpa keterangan menunggu. Jika waktu konfirmasi perlu tetap akurat setelah perubahan lain, sepakati sumber waktunya sebelum implementasi.
- Keputusan sebelum implementasi poin 3: pastikan arti “melewati tanggal”: **tanggal kuota/pengiriman yang dipilih** atau **tanggal kedaluwarsa produk/batch**. Konfirmasi titik batas WIB, status tepat pada tanggal tersebut, kaitan dengan tanggal libur, serta apakah penanda hanya informatif. Usulan awal: penanda informatif agar tidak mengubah aturan jual. Tahap opsional menunggu jawaban ini dan dapat berjalan terpisah dari poin 2.

## Fase 1 — Siapkan status penerimaan dan lindungi laporan

> **Kontribusi ke tujuan:** konfirmasi dapat tersimpan di database lama dan baru tanpa mengubah pemakaian kuota atau laporan pesanan selesai.

1. Setelah persetujuan tim, gunakan pola CHECK dari migrasi `018_payment_deadline.sql` untuk migrasi baru yang menerima `diterima` tanpa mengubah data lama. Periksa ledger berdasarkan nama file lengkap dan sinkronkan skema instalasi kosong. Gunakan pola VIEW yang berlaku untuk mempertahankan laporan kuota dan produksi.
2. Pertahankan UPDATE atomik milik pelanggan di `public/pelanggan/api/orders.php`. Audit `daily_reserved_clause()` di `app/daily-quota.php`, kondisi `status = 'selesai'` di dashboard Admin/Owner, daftar/detail dan akses foto. Sertakan `diterima` ketika query itu menghitung hasil pesanan selesai. Pertahankan status khusus ketika query mengatur aksi yang hanya sah untuk `selesai`.
3. Verifikasi di PostgreSQL terisolasi: migrasi dari CHECK lama, status historis tetap sah, pesanan `selesai` berubah tepat satu kali walaupun ada klik ganda, ID milik pelanggan lain tidak berubah, dan angka laporan serta kuota sebelum/sesudah sama. Pastikan foto kiriman dan bukti tetap dapat dilihat.

## Fase 2 — Tambahkan konfirmasi di riwayat Pelanggan

> **Kontribusi ke tujuan:** pelanggan melihat kapan konfirmasi tersedia dan dapat mengirimkannya dari detail pesanan.

1. Ikuti pola aksi di `openHistoryDetail()` pada `public/pelanggan/assets/customer.js`. Tampilkan tombol **Konfirmasi Pesanan Diterima** ketika respons detail mengizinkan, gunakan dialog konfirmasi yang sudah ada bila dapat dipakai, dan kirim tindakan melalui `api()` dengan CSRF. Nonaktifkan tombol selama permintaan berjalan.
2. Segarkan daftar dan detail setelah berhasil. Tambahkan label **Diterima** dan tampilkan alur progres yang sudah selesai. Selaraskan filter riwayat agar pesanan tetap mudah ditemukan setelah perpindahan status. Jika gagal, tampilkan pesan dan izinkan coba lagi. Ikuti pola aktor dan tampilan yang ada agar Owner tetap hanya baca.
3. Tambahkan cakupan pada `scripts/pelanggan/test-customer-status-progress.cjs` dan fixture browser riwayat. Uji tombol pada `selesai`, pembatalan dialog, satu POST per klik ganda, kegagalan API, refresh setelah sukses, foto yang tetap tampil, dan tombol yang hilang pada `diterima`. Server tetap menentukan izin.

## Fase 3 — Penanda produk kritis (ditunda)

> **Kontribusi ke tujuan:** Admin dan Owner melihat alasan yang sama saat suatu produk masuk kategori kritis.

1. Jika acuannya tanggal kuota/pengiriman, pakai tanggal snapshot dan pembanding tanggal WIB. Tulis aturan eksplisit untuk tanggal lampau, hari ini, tanggal mendatang, dan tanggal libur. Jalur ini tidak membutuhkan kolom baru.
2. Jika acuannya kedaluwarsa produk/batch, pastikan granulasinya sebelum memilih bentuk penyimpanan. Minta persetujuan tim untuk migrasi dan UI input Admin jika memang diperlukan. Tetapkan perlakuan produk lama tanpa tanggal dan model batch jika satu produk dapat memiliki beberapa tanggal. Tanggal kuota dan tanggal pembuatan produk perlu tetap memiliki makna masing-masing.
3. Pakai aturan yang sama untuk daftar, filter dan hitungan “Kritis” pada kedua role. Gunakan snapshot `app/daily-quota.php` serta pola filter di endpoint Admin/Owner, dengan alasan yang sesuai aturan terpilih. Verifikasi ambang 20%, kuota nol, tanggal tepat di batas WIB, data tanpa tanggal jika berlaku, tanggal libur, dan hasil yang konsisten pada kedua role. Jangan menonaktifkan produk atau mengubah checkout hanya karena penanda ini.

## Fase 4 — Verifikasi akhir dan dokumentasi

> **Kontribusi ke tujuan:** hasil dapat diverifikasi dari UI, API, dan laporan pada data yang sama.

- Jalankan lint PHP/JS, uji riwayat dan regresi browser desktop/mobile, serta uji transaksi dan migrasi pada PostgreSQL uji terisolasi. Jangan memakai `.env`, `schema.sql` untuk database berisi data, atau migrasi uji terhadap database aplikasi. Setelah perubahan kuota/hak akses, minta review reviewer sesuai `AGENTS.md`.
- Perbarui spesifikasi API, database, aturan bisnis, peta kode, dan handoff sesuai hasil. Catat dengan jelas bagian opsional yang masih menunggu keputusan atau pengujian. Centang revisi setelah kriteria penerimaan terbukti dan pembaruan tracker diminta.

Hasil uji: `test-order-cancellation.php --receipt-only` lulus di PostgreSQL 15 terisolasi, mencakup hak akses, konfirmasi paralel, foto, filter, kuota, rekap dan omzet Owner. Tes Edge Pelanggan (`--receipt`) lulus di 320/390/1280 piksel. Suite detail Admin dan suite Owner lulus. Suite pembatalan penuh gagal pada upload usia 59:59 dengan hasil yang sama pada baseline. `test-quota-ui.cjs` juga masih gagal pada hint katalog yang sudah hilang di baseline.
