-- Hapus seluruh data dan tabel dari alur notifikasi perubahan menu yang sudah diganti.
-- Hapus tabel penghubung antara notifikasi lama dan pesanan.
DROP TABLE IF EXISTS pemberitahuan_perubahan_menu_pesanan;
-- Hapus tabel pilihan/opsi notifikasi perubahan menu lama.
DROP TABLE IF EXISTS pemberitahuan_perubahan_menu_opsi;
-- Hapus tabel utama notifikasi perubahan menu lama.
DROP TABLE IF EXISTS pemberitahuan_perubahan_menu;
