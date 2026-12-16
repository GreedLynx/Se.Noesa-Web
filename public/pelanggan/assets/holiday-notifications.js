/* Notifikasi pelanggan untuk pesanan yang terdampak tanggal libur. */
(() => {
    "use strict";
    const root = document.getElementById("holiday-notice-page");
    if (!root) return;

    const apiUrl = root.dataset.api || "api/holiday-notifications.php";
    const list = document.getElementById("holiday-notice-list");
    const totalLabel = document.getElementById("holiday-notice-total");
    const refresh = document.getElementById("holiday-notice-refresh");
    // Mengubah nilai menjadi angka valid atau nol untuk ringkasan notifikasi.
    const number = (value) => Number.isFinite(Number(value)) ? Number(value) : 0;
    // Meng-escape teks agar aman dimasukkan ke markup kartu notifikasi.
    const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    })[char]);

    // Menyamakan angka badge navigasi dengan jumlah notifikasi yang belum dibaca.
    function syncBadge(count) {
        document.querySelectorAll("[data-notif-count]").forEach((badge) => {
            const unread = Math.max(0, number(count));
            badge.textContent = String(unread);
            badge.hidden = unread === 0;
        });
    }

    // Memformat tanggal atau waktu notifikasi dalam zona waktu Jakarta.
    function dateText(value, withTime = false) {
        if (!value) return "-";
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return "-";
        return date.toLocaleString("id-ID", withTime ? {
            day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta",
        } : {
            day: "2-digit", month: "long", year: "numeric", timeZone: "Asia/Jakarta",
        });
    }

    // Menghasilkan tanggal kalender besok menurut waktu Asia/Jakarta.
    function tomorrowValue() {
        const today = new Intl.DateTimeFormat("en-CA", {
            timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit",
        }).format(new Date());
        const date = new Date(`${today}T12:00:00Z`);
        date.setUTCDate(date.getUTCDate() + 1);
        return date.toISOString().slice(0, 10);
    }

    // Menyusun keterangan status dan tindakan pelanggan untuk satu notifikasi.
    function statusText(item) {
        switch (item.status) {
            case "dijadwalkan_ulang": return `Jadwal pesanan dipindahkan ke ${dateText(item.tanggal_baru)}.`;
            case "refund_via_whatsapp": return "Pesanan dibatalkan. Permintaan refund diteruskan ke Admin melalui WhatsApp.";
            case "diganti": {
                const difference = Number(item.selisih_total || 0);
                if (item.perlu_penyesuaian_pembayaran && difference > 0) return `Menu diganti menjadi ${item.nama_pengganti || "menu pilihan"}. Kekurangan ${money(difference)} akan ditindaklanjuti Admin melalui WhatsApp.`;
                if (item.perlu_penyesuaian_pembayaran && difference < 0) return `Menu diganti menjadi ${item.nama_pengganti || "menu pilihan"}. Kelebihan ${money(Math.abs(difference))} akan ditindaklanjuti Admin sebagai refund melalui WhatsApp.`;
                return `Menu diganti menjadi ${item.nama_pengganti || "menu pilihan"}. Total pesanan diperbarui.`;
            }
            case "dibatalkan_timeout": return "Pesanan dibatalkan otomatis karena tidak ada respons dalam 24 jam.";
            case "pesanan_dibatalkan": return "Pesanan sudah dibatalkan; pemberitahuan ini tidak perlu ditindaklanjuti.";
            case "ditarik": return "Admin memperbarui jadwal libur. Pemberitahuan ini tidak lagi berlaku.";
            default: return "Pilih tanggal baru atau hubungi Admin soal refund.";
        }
    }

    // Membuat kartu notifikasi libur dan pilihan respons pelanggan.
    function card(item, index) {
        if (item.jenis === "stok_habis") return stockCard(item, index);
        const pending = item.status === "menunggu_respons";
        const message = pending
            ? `Tanggal kirim ${dateText(item.tanggal_asal)} terdampak jadwal libur. Pilih salah satu tindak lanjut di bawah.`
            : statusText(item);
        const paymentNote = item.status_pesanan === "diproses"
            ? "Pembayaran sudah diproses; Admin akan menindaklanjuti refund melalui WhatsApp."
            : item.ada_bukti_bayar
                ? "Bukti pembayaran menunggu verifikasi. Admin akan mengecek pembayaran saat kamu menghubungi."
                : "Jika belum membayar, pesanan cukup dibatalkan dan tidak ada refund yang perlu diproses.";
        const state = pending
            ? `<div class="holiday-notice-deadline">Batas respons <b>${escapeHtml(dateText(item.berlaku_sampai, true))} WIB</b></div>
                <form class="holiday-reschedule-form" data-reschedule="${number(item.id)}">
                    <label for="holiday-date-${number(item.id)}">Ganti tanggal kirim</label>
                    <div class="holiday-reschedule-controls">
                        <input id="holiday-date-${number(item.id)}" name="tanggal_baru" type="date" min="${tomorrowValue()}" required>
                        <button type="submit" class="customer-button primary">Simpan tanggal</button>
                    </div>
                    <small class="field-hint">Tanggal libur dan kuota diperiksa sebelum jadwal berubah.</small>
                    <p class="form-error" data-error role="alert"></p>
                </form>
                <div class="holiday-refund-action">
                    <p>Memilih ini membatalkan pesanan lalu membuka WhatsApp Admin. ${escapeHtml(paymentNote)}</p>
                    <button type="button" class="customer-button secondary" data-refund="${number(item.id)}">Hubungi Admin soal refund</button>
                </div>`
            : `<p class="holiday-notice-result">${escapeHtml(statusText(item))}</p>`;
        return `<article class="holiday-notice-card${!item.dibaca_at && pending ? " unread" : ""}" style="--i:${index}">
            <div class="holiday-notice-card-head">
                <div><span class="eyebrow">PESANAN TERDAMPAK</span><b>${escapeHtml(item.kode || "-")}</b>
                    <small>Tanggal kirim: ${escapeHtml(dateText(item.tanggal_asal))}</small></div>
                <span class="holiday-notice-state ${pending ? "pending" : "complete"}">${pending ? "Perlu respons" : "Sudah diproses"}</span>
            </div>
            <p class="holiday-notice-message">${escapeHtml(message)}</p>
            ${state}
        </article>`;
    }

    // Memformat total pesanan sebagai nominal rupiah.
    const money = value => `Rp ${number(value).toLocaleString("id-ID")}`;
    // Membuat kartu pemberitahuan stok habis untuk menu pada pesanan.
    function stockCard(item, index) {
        const pending = item.status === "menunggu_respons";
        const choices = (item.pilihan_menu || []).map(choice => `<option value="${number(choice.id)}" data-total="${number(choice.total_baru)}" data-difference="${number(choice.selisih_total)}">${escapeHtml(choice.nama)} · ${money(choice.total_baru)}</option>`).join("");
        const state = pending ? `<div class="holiday-notice-deadline">Batas respons <b>${escapeHtml(dateText(item.berlaku_sampai, true))} WIB</b></div>
            <form class="stock-replace-form" data-stock-replace="${number(item.id)}" data-payment-submitted="${item.status_pesanan !== "menunggu_pembayaran" || item.ada_bukti_bayar ? "1" : "0"}">
                <label for="stock-menu-${number(item.id)}">Ganti menu (${number(item.qty)} porsi)</label>
                ${choices ? `<select id="stock-menu-${number(item.id)}" name="produk_pengganti_id" required><option value="">Pilih menu pengganti</option>${choices}</select>
                    <p class="stock-total-preview" data-total-preview>Pilih menu untuk melihat total baru.</p>
                    <button type="submit" class="customer-button primary">Setujui menu dan total</button>` : `<p class="holiday-notice-result">Belum ada menu lain dengan stok cukup untuk tanggal ini.</p>`}
                <p class="form-error" data-error role="alert"></p>
            </form>
            <div class="holiday-refund-action"><p>Jika tidak ingin mengganti menu, batalkan pesanan dan hubungi Admin soal refund.</p>
                <button type="button" class="customer-button secondary" data-stock-refund="${number(item.id)}">Batalkan dan hubungi Admin</button></div>`
            : `<p class="holiday-notice-result">${escapeHtml(statusText(item))}</p>`;
        return `<article class="holiday-notice-card stock-notice-card${!item.dibaca_at && pending ? " unread" : ""}" style="--i:${index}">
            <div class="holiday-notice-card-head"><div><span class="eyebrow">STOK HABIS · PESANAN TERDAMPAK</span><b>${escapeHtml(item.kode || "-")}</b>
                <small>${escapeHtml(item.nama_produk)} · ${number(item.qty)} porsi · kirim ${escapeHtml(dateText(item.tanggal_asal))}</small></div>
                <span class="holiday-notice-state ${pending ? "pending" : "complete"}">${pending ? "Perlu respons" : "Sudah diproses"}</span></div>
            ${pending ? `<p class="holiday-notice-message">Menu yang kamu pesan tidak tersedia pada tanggal kirim tersebut. Pilih pengganti yang tersedia atau hubungi Admin.</p>` : ""}${state}</article>`;
    }

    // Mengambil notifikasi pelanggan, memperbarui badge, lalu menggambar daftar.
    async function load() {
        list.innerHTML = '<p class="holiday-notice-empty">Memuat pemberitahuan…</p>';
        try {
            const [data, stockData] = await Promise.all([api(`${apiUrl}?action=list`), api("api/stock-notifications.php")]);
            const items = [...(Array.isArray(data.items) ? data.items : []), ...(Array.isArray(stockData.items) ? stockData.items.map(item => ({ ...item, jenis: "stok_habis" })) : [])]
                .sort((a, b) => new Date(b.dibuat_at) - new Date(a.dibuat_at));
            if (totalLabel) totalLabel.textContent = `${items.length} pemberitahuan`;
            list.innerHTML = items.length
                ? items.map(card).join("")
                : '<p class="holiday-notice-empty">Belum ada pesanan yang terdampak jadwal libur atau stok habis.</p>';
            let holidayUnread = number(data.belum_dibaca);
            let stockUnread = number(stockData.belum_dibaca);
            syncBadge(holidayUnread + stockUnread);
            if (items.some((item) => item.status === "menunggu_respons" && !item.dibaca_at)) {
                try {
                    const result = await api(apiUrl, { method: "POST", body: { action: "read_all" } });
                    holidayUnread = number(result.belum_dibaca);
                    list.querySelectorAll(".holiday-notice-card.unread").forEach((item) => item.classList.remove("unread"));
                } catch (_) { /* Daftar tetap terbaca bila penanda dibaca gagal. */ }
            }
            if (items.some(item => item.jenis === "stok_habis" && item.status === "menunggu_respons" && !item.dibaca_at)) {
                try { const result = await api("api/stock-notifications.php", { method: "POST", body: { action: "read_all" } }); stockUnread = number(result.belum_dibaca); } catch (_) { /* Penanda baca tidak menghalangi respons pelanggan. */ }
            }
            syncBadge(holidayUnread + stockUnread);
        } catch (error) {
            if (totalLabel) totalLabel.textContent = "";
            list.innerHTML = `<p class="holiday-notice-empty" role="alert">${escapeHtml(error.message)}</p>`;
        }
    }

    list.addEventListener("submit", async (event) => {
        const stockForm = event.target.closest("[data-stock-replace]");
        if (stockForm) {
            event.preventDefault();
            const select = stockForm.elements.produk_pengganti_id;
            if (!select || !select.value) return;
            const option = select.selectedOptions[0];
            const total = number(option.dataset.total);
            const difference = number(option.dataset.difference);
            const paymentSubmitted = stockForm.dataset.paymentSubmitted === "1";
            const differenceNote = difference === 0 ? "Tidak ada selisih pembayaran."
                : difference > 0 ? `Total bertambah ${money(difference)}${paymentSubmitted ? "; Admin akan menghubungi soal kekurangan pembayaran." : "; bayar sesuai total baru."}`
                    : `Total berkurang ${money(Math.abs(difference))}${paymentSubmitted ? "; Admin akan menindaklanjuti kelebihan pembayaran/refund." : "; bayar sesuai total baru."}`;
            const confirmed = await confirmDialog("Konfirmasi Ganti Menu", `Setujui ${option.textContent.split(" · ")[0]} untuk pesanan ini? Total baru ${money(total)}. ${differenceNote}`, "Ya, Ganti Menu");
            if (!confirmed) return;
            const button = stockForm.querySelector('button[type="submit"]');
            const error = stockForm.querySelector("[data-error]");
            button.disabled = true; error.textContent = "";
            try {
                const result = await api("api/stock-notifications.php", { method: "POST", body: { action: "replace", id: number(stockForm.dataset.stockReplace), produk_pengganti_id: number(select.value) } });
                if (result.whatsapp_url) { location.assign(result.whatsapp_url); return; }
                toast("Menu pesanan berhasil diganti"); await load();
            }
            catch (failure) { error.textContent = failure.message; button.disabled = false; }
            return;
        }
        const form = event.target.closest("[data-reschedule]");
        if (!form) return;
        event.preventDefault();
        const button = form.querySelector('button[type="submit"]');
        const error = form.querySelector("[data-error]");
        error.textContent = "";
        if (!form.elements.tanggal_baru.value) {
            error.textContent = "Pilih tanggal baru terlebih dahulu.";
            return;
        }
        button.disabled = true;
        button.textContent = "Menyimpan…";
        try {
            await api(apiUrl, { method: "POST", body: {
                action: "reschedule", id: number(form.dataset.reschedule), tanggal_baru: form.elements.tanggal_baru.value,
            }});
            toast("Tanggal pesanan berhasil diganti");
            await load();
        } catch (failure) {
            error.textContent = failure.message;
            button.disabled = false;
            button.textContent = "Simpan tanggal";
        }
    });

    // Selisih total mengikuti menu pilihan; tindak lanjut berbeda bila bukti pembayaran sudah dikirim.
    list.addEventListener("change", event => {
        const select = event.target.closest("[data-stock-replace] select");
        if (!select) return;
        const option = select.selectedOptions[0];
        const preview = select.closest("form").querySelector("[data-total-preview]");
        if (preview) {
            if (!option?.value) { preview.textContent = "Pilih menu untuk melihat total baru."; return; }
            const difference = number(option.dataset.difference);
            const paymentSubmitted = select.closest("form").dataset.paymentSubmitted === "1";
            const note = difference === 0 ? "Tidak ada selisih pembayaran."
                : difference > 0 ? `Tambahan ${money(difference)}${paymentSubmitted ? " akan ditindaklanjuti Admin melalui WhatsApp." : " masuk ke total yang perlu dibayar."}`
                    : `Kelebihan ${money(Math.abs(difference))}${paymentSubmitted ? " akan ditindaklanjuti Admin sebagai refund melalui WhatsApp." : " mengurangi total yang perlu dibayar."}`;
            preview.innerHTML = `Total baru: <b>${money(option.dataset.total)}</b><br><small>${note}</small>`;
        }
    });

    // URL WhatsApp refund diminta ke server agar mengacu pada pesanan dan notifikasi yang sah.
    list.addEventListener("click", async (event) => {
        const button = event.target.closest("[data-refund]");
        const stockRefund = event.target.closest("[data-stock-refund]");
        if (!button && !stockRefund) return;
        if (stockRefund) {
            stockRefund.disabled = true;
            try { const result = await api("api/stock-notifications.php", { method: "POST", body: { action: "refund_whatsapp", id: number(stockRefund.dataset.stockRefund) } }); location.assign(result.whatsapp_url); }
            catch (failure) { const error = stockRefund.closest(".holiday-notice-card")?.querySelector("[data-error]"); if (error) error.textContent = failure.message; stockRefund.disabled = false; }
            return;
        }
        button.disabled = true;
        button.textContent = "Membuka WhatsApp…";
        try {
            const result = await api(apiUrl, { method: "POST", body: { action: "refund_whatsapp", id: number(button.dataset.refund) } });
            syncBadge(result.belum_dibaca);
            location.assign(result.whatsapp_url);
        } catch (failure) {
            const error = button.closest(".holiday-notice-card")?.querySelector("[data-error]");
            if (error) error.textContent = failure.message;
            button.disabled = false;
            button.textContent = "Hubungi Admin soal refund";
        }
    });

    refresh?.addEventListener("click", load);
    load();
})();
