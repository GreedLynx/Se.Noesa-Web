# Tindak lanjut QA Dots — 15 Desember 2026

Sumber: laporan `Catatan-QA-se.noesa.md` dari Dots. Laporan mencakup observasi live tanpa membuat pesanan dan pengujian HTTP lokal pada database dummy. Angka 35 pemeriksaan HTTP dari Dots tidak dihitung sebagai pengujian ulang agent.

| Temuan | Perbaikan | Verifikasi dan status |
| --- | --- | --- |
| Alasan penolakan hilang dari detail Pelanggan | Tambahkan `alasan_penolakan` ke query detail, pertahankan filter pemilik dan role | Selesai: lint PHP, enam kasus endpoint mock, dan review lulus |
| Snapshot skema bertabrakan dengan migrasi | Setup kosong memakai `migrate.php --init`: baseline inti lalu seluruh migrasi, tanpa menebak ledger | Selesai: review, 14 pemeriksaan bootstrap PostgreSQL 15 terisolasi, 13 pemeriksaan CSRF/sesi, dan 20 pemeriksaan penerimaan pesanan lulus |
| Nomor pendaftaran semua nol diterima | Validasi server 8-15 digit, tolak digit sama berulang/karakter tidak sesuai, simpan tanpa pemisah | Selesai: lint PHP, 19 kasus endpoint mock, dan review lulus |
| Tanggal Menu kembali ke default | Simpan pilihan dalam `sessionStorage` satu tab, pulihkan sebelum fetch, periksa minimum H+7 | Selesai: uji VM tanggal, pemulihan checkout, sintaks JavaScript, dan review lulus |
| Label detail menyiratkan checkout langsung | Ubah label awal dan pembaruan jumlah menjadi `Tambah ke Keranjang` | Selesai: sintaks JavaScript lulus |

Pengujian browser Edge belum terverifikasi: kasus pertama timeout di sandbox. Fixture keranjang lama juga gagal pada baseline sebelum perubahan; perbaikannya tidak dimasukkan ke tugas ini. Tidak menguji OTP email, pembayaran sungguhan, atau database hosting. Validasi telepon memeriksa pola, bukan kepemilikan atau keaktifan nomor.

Harness lama `scripts/admin/test-offline-order.php` masih memakai snapshot dan subset migrasi 005/008/019, sehingga perlu penyesuaian terpisah sebelum hasilnya dapat dihitung sebagai regresi setup baru. Tidak dijalankan pada tugas ini.
