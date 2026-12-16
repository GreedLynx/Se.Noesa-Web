(() => {
    "use strict";
    const list = document.getElementById("holiday-notification-list");
    if (!list) return;

    const limit = 20;
    const search = document.getElementById("notification-search");
    const statusFilter = document.getElementById("notification-status");
    const typeFilter = document.getElementById("notification-type");
    const range = document.getElementById("notification-range");
    const previous = document.getElementById("notification-prev");
    const next = document.getElementById("notification-next");
    let offset = 0;
    let total = 0;
    let searchTimer;

    // Meng-escape teks sebelum dimasukkan ke markup notifikasi.
    const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    })[char]);
    // Memformat tanggal notifikasi dengan atau tanpa jam dalam zona Jakarta.
    const formatDate = (value, withTime = false) => {
        if (!value) return "—";
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return escapeHtml(value);
        return date.toLocaleString("id-ID", withTime ? {
            day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta",
        } : { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });
    };
    // Memformat nominal pesanan ke bentuk rupiah.
    const money = (value) => `Rp ${Number(value || 0).toLocaleString("id-ID")}`;
    // Mengubah status notifikasi menjadi kelas CSS dan teks yang dapat dibaca.
    const statusInfo = (status) => ({
        menunggu_respons: ["pending", "Perlu respons"],
        dijadwalkan_ulang: ["success", "Jadwal dipindahkan"],
        diganti: ["success", "Menu diganti"],
        refund_via_whatsapp: ["info", "Refund via WhatsApp"],
        dibatalkan_timeout: ["muted", "Dibatalkan otomatis"],
        pesanan_dibatalkan: ["muted", "Pesanan dibatalkan"],
        ditarik: ["muted", "Pemberitahuan ditarik"],
    })[status] || ["muted", "Status tidak diketahui"];
    // Mengubah kode status pesanan menjadi label untuk kartu notifikasi.
    const orderStatus = (status) => ({
        menunggu_pembayaran: "Menunggu pembayaran",
        menunggu_validasi: "Menunggu verifikasi",
        diproses: "Diproses",
        selesai: "Selesai",
        diterima: "Diterima pelanggan",
        ditolak: "Ditolak",
        dibatalkan: "Dibatalkan",
    })[status] || "—";

    // Memperbarui angka ringkasan notifikasi pada kartu statistik.
    function renderStats(summary = {}) {
        for (const key of ["total", "pending", "rescheduled", "recent"]) {
            const value = document.querySelector(`[data-stat="${key}"]`);
            if (value) value.textContent = Number(summary[key] || 0).toLocaleString("id-ID");
        }
    }

    // Membuat markup satu notifikasi beserta status dan detail pesanan terkait.
    function renderItem(item) {
        const [statusClass, statusLabel] = statusInfo(item.status);
        const pending = item.status === "menunggu_respons";
        const kind = item.jenis === "stok_habis" ? "Stok habis" : "Libur";
        const detail = pending
            ? `Respons ditunggu sampai ${formatDate(item.berlaku_sampai, true)} WIB`
            : item.direspons_at ? `Ditindaklanjuti ${formatDate(item.direspons_at, true)} WIB` : "Tidak perlu tindak lanjut";
        const recent = item.dibuat_at && Date.now() - new Date(item.dibuat_at).getTime() < 7 * 24 * 60 * 60 * 1000;
        return `<article class="notification-entry">
            <div class="notification-entry-top">
                <div class="notification-order"><a href="order-detail.php?id=${Number(item.pesanan_id)}">${escapeHtml(item.kode || "Pesanan")}</a>
                    ${recent ? '<span class="notification-new">Baru</span>' : ""}</div>
                <span class="notification-status ${statusClass}">${statusLabel}</span>
            </div>
            <div class="notification-entry-details">
                <div><small>Pelanggan</small><b>${escapeHtml(item.nama_pemesan || "Pelanggan")}</b><span>${escapeHtml(item.telepon_penerima || "Kontak tidak tersedia")}</span></div>
                <div><small>${kind}${item.nama_produk ? " · " + escapeHtml(item.nama_produk) + " (" + Number(item.qty || 0) + " porsi)" : ""}</small><b>${formatDate(item.tanggal_asal)}</b><span>${orderStatus(item.status_pesanan)} · ${item.sumber === "offline" ? "Pesanan offline" : "Pesanan online"}</span></div>
                <div><small>Waktu pemberitahuan</small><b>${formatDate(item.dibuat_at, true)} WIB</b><span>${escapeHtml(detail)}</span></div>
                <div><small>Total pesanan</small><b>${money(item.total)}</b><span>${escapeHtml(item.tanggal_baru ? `Tanggal baru ${formatDate(item.tanggal_baru)}` : item.nama_pengganti ? `Pengganti: ${item.nama_pengganti}` : "")}${item.perlu_penyesuaian_pembayaran && item.selisih_total ? `<br>${Number(item.selisih_total) > 0 ? "Kurang bayar" : "Kelebihan bayar"}: ${money(Math.abs(Number(item.selisih_total)))} · tindak lanjut WhatsApp` : ""}</span></div>
            </div>
        </article>`;
    }

    // Mengambil notifikasi sesuai filter dan halaman, lalu memperbarui daftar.
    async function load() {
        list.innerHTML = '<p class="notification-empty">Memuat riwayat notifikasi…</p>';
        const params = new URLSearchParams({
            limit: String(limit),
            offset: String(offset),
            q: search.value.trim(),
            status: statusFilter.value,
            jenis: typeFilter.value,
        });
        try {
            const data = await api(`api/holiday-notifications.php?${params}`);
            total = Number(data.total || 0);
            renderStats(data.summary);
            list.innerHTML = data.items.length
                ? data.items.map(renderItem).join("")
                : '<div class="notification-empty"><b>Belum ada notifikasi</b><span>Pemberitahuan libur dan stok habis yang berdampak pada pesanan akan tercatat di sini.</span></div>';
            const start = total ? offset + 1 : 0;
            const end = Math.min(offset + data.items.length, total);
            range.textContent = `Menampilkan ${start}–${end} dari ${total} notifikasi`;
            previous.disabled = offset === 0;
            next.disabled = offset + limit >= total;
        } catch (error) {
            list.innerHTML = `<p class="notification-empty notification-error" role="alert">${escapeHtml(error.message)}</p>`;
            range.textContent = "";
            previous.disabled = true;
            next.disabled = true;
        }
    }

    // Tunda pencarian sampai pengguna berhenti mengetik dan mulai lagi dari halaman pertama.
    search.addEventListener("input", () => {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(() => { offset = 0; load(); }, 250);
    });
    document.getElementById("notification-filters")?.addEventListener("submit", (event) => {
        event.preventDefault();
        clearTimeout(searchTimer);
        offset = 0;
        load();
    });
    statusFilter.addEventListener("change", () => { offset = 0; load(); });
    typeFilter.addEventListener("change", () => { offset = 0; load(); });
    document.getElementById("notification-refresh")?.addEventListener("click", load);
    previous.addEventListener("click", () => { offset = Math.max(0, offset - limit); load(); });
    next.addEventListener("click", () => { if (offset + limit < total) { offset += limit; load(); } });
    load();
})();
