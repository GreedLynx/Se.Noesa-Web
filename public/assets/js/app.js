// Membantu memilih satu elemen atau kumpulan elemen HTML berdasarkan selector.
const $ = (s, r = document) => r.querySelector(s),
    $$ = (s, r = document) => [...r.querySelectorAll(s)];
// Memformat angka harga ke mata uang rupiah.
const rp = (n) => "Rp " + Number(n).toLocaleString("id-ID");
// Mengubah teks menjadi teks HTML aman untuk mencegah markup tak tepercaya.
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
);
// Menentukan jalur gambar produk atau gambar bawaan yang aman untuk ditampilkan.
const productImage = (value) => {
    const raw = String(value || "");
    // Foto upload memakai path uploads/products; nama file dibatasi agar path tidak bisa keluar dari folder upload.
    if (/^uploads\/products\/[a-z0-9][a-z0-9._-]*\.(jpg|png|webp)$/i.test(raw)) return appPrefix + raw;
    // Path lama hanya boleh menyumbang nama file; karakter pemisah direktori dibuang.
    const file = raw.replace(/[^a-zA-Z0-9_.-]/g, "");
    return appPrefix + "assets/img/produk/" + (file || "NK-01.png");
};
const page = document.body.dataset.page;
const appPrefix = /\/(owner|pelanggan)\//.test(location.pathname) ? "../" : "";
if (document.body.dataset.role === "owner") {
    const toggle = $(".owner-menu-toggle");
    const navigation = $("#owner-navigation");
    const backdrop = $(".owner-sidebar-backdrop");
    if (navigation) navigation.inert = window.innerWidth < 900;
    // Menutup navigasi samping Owner dan memulihkan status aksesibilitasnya.
    const closeOwnerMenu = () => {
        navigation?.classList.remove("open");
        backdrop?.classList.remove("open");
        toggle?.setAttribute("aria-expanded", "false");
        toggle?.setAttribute("aria-label", "Buka menu");
        document.body.classList.remove("owner-menu-open");
        if (navigation) navigation.inert = window.innerWidth < 900;
    };
    // Membuka navigasi samping Owner dan mengumumkan status terbukanya.
    const openOwnerMenu = () => {
        if (navigation) navigation.inert = false;
        navigation?.classList.add("open");
        backdrop?.classList.add("open");
        toggle?.setAttribute("aria-expanded", "true");
        toggle?.setAttribute("aria-label", "Tutup menu");
        document.body.classList.add("owner-menu-open");
    };
    toggle?.addEventListener("click", () => {
        navigation?.classList.contains("open") ? closeOwnerMenu() : openOwnerMenu();
    });
    backdrop?.addEventListener("click", closeOwnerMenu);
    navigation?.querySelectorAll("a:not(.owner-brand)").forEach((link) =>
        link.addEventListener("click", closeOwnerMenu),
    );
    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape") closeOwnerMenu();
    });
    window.addEventListener("resize", () => {
        if (window.innerWidth >= 900) closeOwnerMenu();
    });
}

// Token CSRF dari meta tag layout; hanya dilampirkan pada permintaan mutasi (D1).
const csrfToken = () =>
    document.querySelector('meta[name="csrf-token"]')?.content || "";
// Menyusun header keamanan hanya untuk permintaan yang mengubah data.
const csrfHeaders = (opt = {}) =>
    opt.method && opt.method.toUpperCase() !== "GET"
        ? { "X-CSRF-Token": csrfToken() }
        : {};
// Mengirim permintaan API, menambahkan token keamanan, dan menangani respons server.
async function api(url, opt = {}) {
    if (!opt.method && $('#quota-date') && /^api\/(products|orders)\.php/.test(url))
        url += (url.includes('?') ? '&' : '?') + 'tgl_kirim=' + encodeURIComponent($('#quota-date').value);
    // Browser menetapkan boundary multipart sendiri; body lain dikirim sebagai JSON.
    const multipart = opt.body instanceof FormData;
    const r = await fetch(url, {
        headers: {
            ...(multipart ? {} : { "Content-Type": "application/json" }),
            ...csrfHeaders(opt),
            ...(opt.headers || {}),
        },
        ...opt,
        body: opt.body ? (multipart ? opt.body : JSON.stringify(opt.body)) : undefined,
    });
    const d = await r
        .json()
        .catch (() => ({ error: "Respon server tidak valid" }));
    if (r.status === 401 && page !== "login") {
        location.href = appPrefix + "login.php";
        return Promise.reject();
    }
    if (!r.ok) throw Object.assign(new Error(d.error || "Terjadi kesalahan"), d);
    return d;
}
// Menampilkan pesan singkat di notifikasi layar.
function toast(m) {
    const t = $("#toast");
    t.textContent = m;
    t.classList.add("on");
    setTimeout(() => t.classList.remove("on"), 2200);
}
if ($('#quota-date')) $('#quota-date').onchange = () => {
    const url = new URL(location.href);
    url.searchParams.set('tgl_kirim', $('#quota-date').value);
    location.href = url.href
};

// Memperbarui ringkasan kapasitas, pemakaian, dan sisa kuota pada halaman Owner.
function updateOwnerQuotaSummary(capacity, used, remaining) {
    const summary = $('#quota-summary');
    if (!summary) return;
    const quotaDate = $('#quota-date')?.value || '';
    const quotaLabel = quotaDate ? new Date(quotaDate + 'T00:00:00+07:00').toLocaleDateString('id-ID', {
        day: '2-digit', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta'
    }) : '';
    $('#owner-quota-date').textContent = quotaLabel ? 'Tanggal ' + quotaLabel : 'Tanggal pilihan';
    $('#owner-quota-capacity').textContent = Number(capacity).toLocaleString('id-ID');
    $('#owner-quota-used').textContent = Number(used).toLocaleString('id-ID');
    $('#owner-quota-remaining').textContent = Number(remaining).toLocaleString('id-ID');
}

// --- FUNGSI CUSTOM CONFIRM DIALOG ---
// Menampilkan dialog konfirmasi bersama dan mengembalikan pilihan pengguna.
function confirmDialog(title, message, confirmLabel = "Ya, Lanjutkan", type = "primary") {
    return new Promise((resolve) => {
        const dialog = $("#app-confirm-dialog");
        if (!dialog) return resolve(confirm(message));

        const titleEl = $("#confirm-title");
        const msgEl = $("#confirm-message");
        const btnYes = $("#confirm-yes-btn");
        const iconEl = $("#confirm-icon");

        titleEl.textContent = title;
        msgEl.textContent = message;
        btnYes.textContent = confirmLabel;

        if (type === "danger") {
            btnYes.style.background = "#a5463b";
            btnYes.style.color = "#fff";
            iconEl.style.background = "#f8e4e1";
            iconEl.style.color = "#a5463b";
            iconEl.innerHTML = '<span class="ui-icon icon-peringatan" aria-hidden="true"></span>';
        } else {
            btnYes.style.background = ""; // default (var(--g))
            btnYes.style.color = "#fff";
            iconEl.style.background = "var(--gl)";
            iconEl.style.color = "var(--gd)";
            iconEl.innerHTML = '<span class="ui-icon icon-berhasil" aria-hidden="true"></span>';
        }

        dialog.showModal();

        // Menutup dialog dan menyelesaikan Promise dengan jawaban pengguna.
        const close = (result) => {
            dialog.close();
            cleanup();
            resolve(result);
        };

        // Menutup dialog sebagai pilihan batal atau setuju.
        const onCancel = () => close(false);
        const onConfirm = () => close(true);
        const closeBtns = $$("[data-close-confirm]", dialog);

        // Melepas handler dialog setelah dialog selesai agar tidak tertinggal.
        const cleanup = () => {
            closeBtns.forEach(b => b.onclick = null);
            btnYes.onclick = null;
            dialog.onclick = null;
        };

        closeBtns.forEach(b => b.onclick = onCancel);
        btnYes.onclick = onConfirm;
        dialog.onclick = (e) => { if (e.target === dialog) onCancel(); };
    });
}
// ------------------------------------

// Memberi indeks animasi berurutan pada elemen yang muncul bertahap.
const stagger = (r) =>
    $$(".rise", r).forEach((e, i) => e.style.setProperty("--i", i));
stagger();
/* transisi antar halaman */
document.addEventListener("click", (e) => {
    const a = e.target.closest("a[href]");
    if (!a || a.target || a.href.includes("#")) return;
    e.preventDefault();
    document.body.classList.add("leave");
    setTimeout(() => (location.href = a.href), 230);
});
/* pill navigasi */
const on = $(".nav a.on");
if (on) {
    // Memposisikan penanda navigasi di bawah tautan yang sedang aktif.
    const mv = () => {
        const pill = $("#pill");
        if (matchMedia("(min-width: 900px)").matches) {
            pill.style.left = "12px";
            pill.style.top = on.offsetTop + "px";
            pill.style.width = "calc(100% - 24px)";
        } else {
            pill.style.top = "8px";
            pill.style.left = on.offsetLeft + on.offsetWidth / 2 - 35 + "px";
            pill.style.width = "70px";
        }
    };
    mv();
    addEventListener("resize", mv);
}
/* toggle password */
$$(".eye").forEach(
    (b) =>
        (b.onclick = () => {
            const i = b.previousElementSibling;
            i.type = i.type === "password" ? "text" : "password";
            b.setAttribute("aria-label", (i.type === "text" ? "Sembunyikan " : "Tampilkan ") + (i.name === "confirm" ? "konfirmasi password" : "password"));
            b.querySelector(".ui-icon")?.classList.toggle("icon-mata-tutup", i.type === "password");
            b.querySelector(".ui-icon")?.classList.toggle("icon-mata", i.type === "text");
        }),
);

// UPDATE LOGOUT MENGGUNAKAN CONFIRM DIALOG
$$("[data-logout]").forEach(
    (b) =>
        (b.onclick = async () => {
            const confirmed = await confirmDialog(
                "Keluar Akun",
                "Apakah Anda yakin ingin keluar dari panel owner se.noesa?",
                "Ya, Keluar",
                "primary"
            );
            if (!confirmed) return;

            b.disabled = true;
            try {
                await api("api/auth.php?a=logout");
                location.href = appPrefix + "login.php";
            } catch (e) {
                b.disabled = false;
                toast("Gagal keluar: " + e.message);
            }
        }),
);
// Mengubah kode sumber pembatalan menjadi keterangan yang mudah dibaca Owner.
function ownerCancellationSourceLabel(source) {
    return source === "pelanggan"
        ? "Dibatalkan oleh pelanggan"
        : source === "otomatis"
            ? "Otomatis · 1 jam tanpa bukti bayar"
            : "Sumber belum tercatat (data lama)";
}
// Membuat label visual untuk status pesanan Owner.
function ownerOrderStatusBadge(status) {
    const labels = {
        menunggu_pembayaran: "Menunggu pembayaran",
        menunggu_validasi: "Menunggu verifikasi",
        diproses: "Sedang diproses",
        selesai: "Selesai",
        diterima: "✓ Diterima",
        ditolak: "Ditolak",
        dibatalkan: "Dibatalkan",
    };
    const completedStyle = status === "diterima" ? " selesai" : "";
    return `<span class="owner-status ${esc(status)}${completedStyle}">${labels[status] || esc(status)}</span>`;
}
// Memformat waktu perubahan status pesanan ke waktu Jakarta.
function ownerOrderStatusTime(value) {
    if (!value) return "Belum tercatat";
    return new Date(value).toLocaleString("id-ID", {
        day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta",
    }) + " WIB";
}
// Menjelaskan hal yang perlu diperiksa Owner untuk pesanan yang dibatalkan.
function ownerCancellationAttention(order) {
    if (!order.status_before_cancel) return "Riwayat lama belum mencatat status asal. Periksa detail dan bukti sebelum menentukan tindak lanjut.";
    if (order.production_stop_required) return "Prioritas: hentikan persiapan/pengiriman, lalu periksa status pembayaran.";
    if (order.needs_payment_review) return "Periksa mutasi rekening. Bukti unggahan belum memastikan pembayaran benar-benar masuk.";
    return "Periksa detail pesanan untuk memastikan tindak lanjut yang diperlukan.";
}
const PAGES = {
    splash() {
        setTimeout(() => {
            document.body.classList.add("leave");
            const next = document.body.dataset.next;
            const destinations = ["login.php", "owner/dashboard.php", "admin/dashboard.php", "pelanggan/index.php"];
            setTimeout(
                () =>
                    (location.href =
                        destinations.includes(next) ? next : "login.php"),
                230,
            );
        }, 2600);
    },
    async form() {
        const f = $("#f");
        f.onsubmit = async (e) => {
            e.preventDefault();
            const b = $(".btn-main", f),
                er = $("#err");
            er.textContent = "";
            er.classList.remove("on");
            b.disabled = true;
            b.textContent = "Memproses";
            try {
                const d = await api(f.dataset.api, {
                    method: "POST",
                    body: Object.fromEntries(new FormData(f)),
                });
                toast("Berhasil");
                setTimeout(() => {
                    document.body.classList.add("leave");
                    setTimeout(() => (location.href = d.redirect), 230);
                }, 1200);
            } catch (x) {
                er.textContent = x.message;
                void er.offsetWidth;
                er.classList.add("on");
                b.disabled = false;
                b.textContent = page === "login" ? "Login" : "Sign Up";
            }
        };
    },
    async "forgot-password"() {
        const emailForm = $("#forgot-password-form");
        const resetForm = $("#reset-password-form");
        const emailInput = emailForm.elements.email;
        const requestButton = $("#request-otp-button");
        const resendButton = $("#resend-otp-button");
        const changeEmailButton = $("#change-reset-email");
        const requestError = $("#forgot-password-error");
        const notice = $("#forgot-password-notice");
        const resetError = $("#reset-password-error");
        const otpInput = resetForm.elements.otp;
        let cooldownTimer;

        // Menampilkan pesan kesalahan pada area formulir yang dimaksud.
        const showError = (element, message) => {
            element.textContent = message;
            element.classList.add("on");
        };
        // Menghapus pesan kesalahan dari area formulir.
        const clearError = (element) => {
            element.textContent = "";
            element.classList.remove("on");
        };
        // Memulai hitung mundur sebelum tombol kirim ulang OTP bisa dipakai.
        const startCooldown = () => {
            clearInterval(cooldownTimer);
            let remaining = 60;
            resendButton.disabled = true;
            resendButton.textContent = `Kirim ulang kode (${remaining})`;
            cooldownTimer = setInterval(() => {
                remaining -= 1;
                if (remaining <= 0) {
                    clearInterval(cooldownTimer);
                    resendButton.disabled = false;
                    resendButton.textContent = "Kirim ulang kode OTP";
                } else {
                    resendButton.textContent = `Kirim ulang kode (${remaining})`;
                }
            }, 1000);
        };
        // Meminta kode OTP reset kata sandi dan mengatur tampilan formulir berikutnya.
        const requestOtp = async () => {
            clearError(requestError);
            requestButton.disabled = true;
            resendButton.disabled = true;
            try {
                const result = await api("api/password-reset.php", {
                    method: "POST",
                    body: { action: "request", email: emailInput.value },
                });
                notice.textContent = result.message;
                notice.classList.add("on");
                resetForm.hidden = false;
                emailInput.disabled = true;
                requestButton.hidden = true;
                otpInput.focus();
                startCooldown();
            } catch (error) {
                showError(requestError, error.message);
                requestButton.disabled = false;
                resendButton.disabled = false;
                resendButton.textContent = "Kirim ulang kode OTP";
            }
        };

        emailForm.onsubmit = async (event) => {
            event.preventDefault();
            await requestOtp();
        };
        otpInput.addEventListener("input", () => {
            otpInput.value = otpInput.value.replace(/\D/g, "").slice(0, 6);
        });
        resendButton.onclick = requestOtp;
        changeEmailButton.onclick = () => {
            clearInterval(cooldownTimer);
            resetForm.reset();
            resetForm.hidden = true;
            emailInput.disabled = false;
            requestButton.hidden = false;
            requestButton.disabled = false;
            resendButton.disabled = true;
            resendButton.textContent = "Kirim ulang kode (60)";
            notice.textContent = "";
            notice.classList.remove("on");
            clearError(requestError);
            clearError(resetError);
            emailInput.focus();
        };
        resetForm.onsubmit = async (event) => {
            event.preventDefault();
            clearError(resetError);
            const saveButton = resetForm.querySelector('button[type="submit"]');
            saveButton.disabled = true;
            saveButton.textContent = "Menyimpan";
            try {
                const result = await api("api/password-reset.php", {
                    method: "POST",
                    body: {
                        action: "reset",
                        email: emailInput.value,
                        ...Object.fromEntries(new FormData(resetForm)),
                    },
                });
                toast(result.message);
                setTimeout(() => {
                    document.body.classList.add("leave");
                    setTimeout(() => (location.href = "login.php"), 230);
                }, 900);
            } catch (error) {
                showError(resetError, error.message);
                saveButton.disabled = false;
                saveButton.textContent = "Simpan Password Baru";
            }
        };
    },
    async orders() {
        let tab = "semua",
            timer,
            offlineProducts = [];
        const search = $("#order-search");
        const list = $("#order-list");
        // Memformat nilai pesanan menjadi rupiah.
        const money = (value) => rp(Number(value) || 0);
        // Memformat tanggal pesanan dengan opsi untuk menyertakan waktu.
        const dateLabel = (value, withTime = false) => {
            if (!value) return "-";
            const date = new Date(value);
            return date.toLocaleString("id-ID", withTime
                ? { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }
                : { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });
        };
        // Membuat ringkasan sumber dan waktu pembatalan untuk kartu pesanan.
        const cancellationSummary = (order) => {
            if (order.status !== "dibatalkan") return "";
            return `<div class="owner-cancellation-summary"><small>${esc(ownerCancellationSourceLabel(order.cancellation_source))}</small><small>${order.cancellation_source ? "Dibatalkan: " : "Waktu status tercatat: "}${esc(ownerOrderStatusTime(order.cancelled_at))}</small><small>${order.reviewed_at ? "Sudah ditinjau" : "Belum ditinjau"}</small></div>`;
        };
        // Mengambil ulang pesanan dan menggambar daftar sesuai tab serta pencarian.
        async function load() {
            try {
                const d = await api(`api/orders.php?tab=${tab}&q=${encodeURIComponent(search.value)}`);
                $("#all-count").textContent = d.counts.total;
                $("#payment-count").textContent = d.counts.payment;
                $("#pending-count").textContent = d.counts.pending;
                $("#processing-count").textContent = d.counts.processing;
                $("#completed-count").textContent = d.counts.completed;
                $("#rejected-count").textContent = d.counts.rejected;
                const cancelledEl = $("#cancelled-count");
                if (cancelledEl) cancelledEl.textContent = d.counts.cancelled ?? 0;
                const capacity = d.capacity || { kapasitas: 0, pakai: 0 };
                updateOwnerQuotaSummary(capacity.kapasitas, capacity.pakai,
                    Math.max(0, Number(capacity.kapasitas) - Number(capacity.pakai)));
                list.innerHTML = d.items.map((order, index) =>
                    `<a class="ord owner-order" style="--i:${index}" href="order-detail.php?id=${Number(order.id)}">
                        <div class="h"><span>${esc(order.kode)}${order.sumber === "offline" ? ' <i class="owner-source">Offline</i>' : ""}</span><span class="owner-order-badges">${order.reschedule_pending ? '<span class="owner-reschedule-tag">Menunggu konfirmasi jadwal</span>' : ""}${ownerOrderStatusBadge(order.status)}</span></div>
                        <div class="b"><div><b>${esc(order.nama_pemesan)}</b><small>${esc(order.keterangan || "Tanpa catatan")} · Kirim ${esc(dateLabel(order.tgl_kirim))}</small></div><strong>${money(order.total)}</strong></div>
                        ${cancellationSummary(order)}
                        <div class="owner-order-meta"><span>${order.status_updated_at ? "Status sejak " + esc(dateLabel(order.status_updated_at, true)) : "Dibuat " + esc(dateLabel(order.created_at, true))}</span><span>Lihat detail &rarr;</span></div>
                    </a>`
                ).join("") || '<p class="empty">Tidak ada pesanan untuk filter ini.</p>';
            } catch (error) {
                list.innerHTML = `<p class="owner-error" role="alert">${esc(error.message)}</p>`;
            }
        }
        $$("#order-tabs button").forEach((button) => {
            button.onclick = () => {
                tab = button.dataset.tab;
                $$("#order-tabs button").forEach((item) => item.classList.toggle("on", item === button));
                load();
            };
        });
        search.oninput = () => {
            clearTimeout(timer);
            timer = setTimeout(load, 250);
        };

        // Owner bersifat read-only. Blok pesanan offline hanya dipasang bila
        // kontrol mutasi memang tersedia di halaman (Admin), bukan di Owner.
        const dialog = $("#offline-order-dialog");
        const form = $("#offline-order-form");
        const dateInput = $("#offline-delivery-date");
        const menuList = $("#offline-menu-list");
        const hasOfflineControls = Boolean(dialog && form && $("#new-offline-order") && dateInput && menuList);
        if (hasOfflineControls) {
            // Menghitung ulang total harga dari jumlah menu offline yang dipilih.
            const updateTotal = () => {
                const total = $$("[data-offline-qty]", menuList).reduce((sum, input) =>
                    sum + (Number(input.value) || 0) * Number(input.dataset.price), 0);
                $("#offline-order-total").textContent = money(total);
            };
            // Memuat daftar menu dan kuota tanggal untuk formulir pesanan offline Owner.
            const loadOfflineProducts = async () => {
                menuList.textContent = "Memuat menu dan kuota...";
                $("#offline-menu-capacity").textContent = "";
                try {
                    const data = await api("api/products.php?tgl_kirim=" + encodeURIComponent(dateInput.value));
                    offlineProducts = data.items;
                    $("#offline-menu-capacity").textContent = `Sisa dapur ${Number(data.kitchenRemaining).toLocaleString("id-ID")} porsi`;
                    menuList.innerHTML = offlineProducts.length ? offlineProducts.map((product) =>
                        `<label class="owner-menu-item"><span><b>${esc(product.nama)}</b><small>${money(product.harga)} Â· sisa ${Number(product.sisa).toLocaleString("id-ID")} · minimal ${Number(product.min_pesan)} porsi</small></span>
                        <input type="number" min="0" max="${Number(product.sisa)}" value="0" data-offline-qty data-product-id="${Number(product.id)}" data-price="${Number(product.harga)}" aria-label="Jumlah ${esc(product.nama)}"${Number(product.sisa) <= 0 ? " disabled" : ""}></label>`
                    ).join("") : '<p class="owner-muted">Belum ada menu yang tersedia.</p>';
                    updateTotal();
                } catch (error) {
                    menuList.textContent = error.message;
                }
            };
            $("#new-offline-order").onclick = () => {
                form.reset();
                const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
                dateInput.min = today;
                dateInput.value = today;
                form.elements.waktu_kirim.value = "12:00";
                $("#offline-order-error").textContent = "";
                dialog.showModal();
                loadOfflineProducts();
            };
            $$("[data-close-offline-order]").forEach((button) => button.onclick = () => dialog.close());
            dateInput.onchange = loadOfflineProducts;
            menuList.oninput = updateTotal;
            form.onsubmit = async (event) => {
                event.preventDefault();
                const items = $$("[data-offline-qty]", menuList)
                    .map((input) => ({ id: Number(input.dataset.productId), qty: Number(input.value) || 0 }))
                    .filter((item) => item.qty > 0);
                if (!items.length) {
                    $("#offline-order-error").textContent = "Pilih jumlah untuk setidaknya satu menu.";
                    return;
                }
                const button = $("#save-offline-order");
                button.disabled = true;
                $("#offline-order-error").textContent = "";
                try {
                    const values = Object.fromEntries(new FormData(form));
                    const result = await api("api/orders.php", {
                        method: "POST",
                        body: { ...values, action: "create_offline", items },
                    });
                    location.href = "order-detail.php?id=" + Number(result.id);
                } catch (error) {
                    $("#offline-order-error").textContent = error.message;
                    button.disabled = false;
                }
            };
        }
        load();
    },
    async detail() {
        const container = $("#order-detail");
        const id = Number(container.dataset.id);
        const readOnly = document.body.dataset.role === "owner";
        const actions = $("#detail-actions");
        // Memformat harga pada detail pesanan menjadi rupiah.
        const money = (value) => rp(Number(value) || 0);
        // Memformat tanggal detail pesanan dengan atau tanpa jam.
        const dateLabel = (value, withTime = false) => {
            if (!value) return "-";
            return new Date(value).toLocaleString("id-ID", withTime
                ? { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }
                : { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });
        };
        if (!id) {
            container.innerHTML = '<p class="owner-error">Kode pesanan tidak valid.</p>';
            return;
        }
        // Menentukan URL gambar yang aman untuk tampilan detail pesanan.
        const imageUrl = (value) => /^(https?:\/\/|\/)/i.test(value) ? value : "../" + String(value).replace(/^\.\//, "");
        // Membuat URL endpoint privat untuk menampilkan bukti pembayaran pesanan.
        const proofUrl = (path) => path ? `../admin/api/proof.php?order=${id}` : "";
        try {
            const order = await api("api/orders.php?id=" + id);
            const isDineIn = String(order.keterangan || "").startsWith("[Dine-in]");
            const scheduleLabel = isDineIn ? "Jadwal Dine-in" : "Jadwal pengiriman";
            const recipientLabel = isDineIn ? "Nama tamu" : "Nama penerima";
            const rawProof = order.bukti_bayar || "";
        const proof = rawProof
            ? `<a class="proof" href="${esc(proofUrl(rawProof))}" target="_blank" rel="noopener"><img src="${esc(proofUrl(rawProof))}" alt="Bukti transfer pelanggan" onerror="this.onerror=null;this.hidden=true;this.parentElement.insertAdjacentHTML('beforeend','<span class=&quot;owner-proof-empty&quot;>Bukti tidak dapat ditampilkan</span>')"></a>`
            : '<div class="owner-proof-empty">Belum ada bukti pembayaran</div>';
        const receipt = `<div class="dbox"><b>Data pembayaran</b>
            <div class="jd"><span>Nama pengirim</span><b>${esc(order.nama_pembayar || "-")}</b></div>
            <div class="jd"><span>Nama pemesan</span><b>${esc(order.nama_pemesan || "-")}</b></div>
            <div class="jd"><span>Nominal tagihan</span><b>${money(order.total)}</b></div>
            <div class="jd"><span>${scheduleLabel}</span><b>${esc(dateLabel(order.tgl_kirim, true))}</b></div></div>`;
        const validation = order.status === "menunggu_validasi";
        const received = order.status === "diterima";
        const statusTime = received ? ownerOrderStatusTime(order.status_updated_at)
            : (order.status_updated_at ? dateLabel(order.status_updated_at, true) : "Belum tercatat");
        const awaitingReception = order.status === "selesai" && order.sumber === "online"
            && order.akun_pemesan && order.can_confirm_received !== false;
        const summary = `<div class="dbox">
            <div class="row between"><div><small>${validation ? "VERIFIKASI PEMBAYARAN" : "DETAIL PESANAN"}</small><b class="owner-order-code">${esc(order.kode)}</b></div>${ownerOrderStatusBadge(order.status)}</div>
            <hr><div class="jd jd-created"><span>Dibuat</span><b>${esc(dateLabel(order.created_at, true))}</b></div>
            <div class="jd"><span>${received ? "Dikonfirmasi pelanggan" : "Waktu status"}</span><b>${esc(statusTime)}</b></div>
            ${awaitingReception ? '<p class="owner-muted">Menunggu konfirmasi penerimaan</p>' : ""}
            <div class="jd"><span>Jenis pesanan</span><b>${isDineIn ? "Dine-in (Makan di tempat)" : "Delivery / Diantar"}</b></div>
            <div class="jd"><span>Sumber pesanan</span><b>${order.sumber === "offline" ? "Offline (dicatat Admin)" : "Online"}</b></div>
            <div class="jd"><span>Akun pemesan</span><b>${esc(order.akun_pemesan || "-")}</b></div>
            <div class="jd"><span>${recipientLabel}</span><b>${esc(order.nama_pemesan || "-")}</b></div>
            <div class="jd"><span>Kontak penerima</span><b>${esc(order.telepon_penerima || order.phone || "-")}</b></div>
            ${isDineIn ? "" : `<div class="jd"><span>Alamat pengiriman</span><b>${esc(order.alamat_pengiriman || "-")}</b></div>`}
            <div class="jd jd-schedule"><span>${scheduleLabel}</span><b>${esc(dateLabel(order.tgl_kirim, true))}</b></div>
            <div class="jd"><span>Catatan pesanan</span><b>${esc(order.keterangan || "-")}</b></div>
            <div class="jd owner-total"><span>Total pesanan</span><b>${money(order.total)}</b></div>
        </div>`;
        const paymentProof = `<div class="dbox"><b>Bukti transfer pelanggan</b>${proof}</div>${receipt}`;
        const rejection = order.status === "ditolak" && order.alasan_penolakan
            ? `<div class="dbox owner-rejection"><b>Alasan penolakan</b><p>${esc(order.alasan_penolakan)}</p></div>` : "";
        const offer = order.reschedule_offer;
        const rescheduleLabels = {
            menunggu: "Menunggu",
            diterima: "Diterima",
            ditolak: "Ditolak",
            kedaluwarsa: "Kedaluwarsa",
            dibatalkan: "Dibatalkan",
        };
        // Memformat tanggal asal dan usulan pada kartu tawaran jadwal ulang.
        const formatOfferDate = (value) => {
            if (!value) return "-";
            const parsed = new Date(value);
            return Number.isNaN(parsed.getTime()) ? String(value) : dateLabel(value);
        };
        const rescheduleCard = offer
            ? `<div class="dbox owner-reschedule">
                <div class="row between"><b>Tawaran jadwal pengganti</b><span class="tag">${esc(rescheduleLabels[offer.status_tawaran] || offer.status_tawaran || "-")}</span></div>
                <div class="jd"><span>Tanggal asal</span><b>${esc(formatOfferDate(offer.tanggal_asal))}</b></div>
                <div class="jd"><span>Tanggal usulan</span><b>${esc(formatOfferDate(offer.tanggal_usulan))}</b></div>
                <div class="jd"><span>Berlaku sampai</span><b>${esc(dateLabel(offer.berlaku_sampai, true))}</b></div>
                ${offer.ditanggapi_at ? `<div class="jd"><span>Ditanggapi pada</span><b>${esc(dateLabel(offer.ditanggapi_at, true))}</b></div>` : ""}
                <div class="owner-reschedule-reason"><span>Alasan</span><p>${esc(offer.alasan || "-")}</p></div>
                ${offer.status_tawaran === "menunggu" ? '<p class="owner-reschedule-note">Menunggu jawaban pelanggan. Produksi dijeda sementara sampai pelanggan menanggapi.</p>' : ""}
            </div>`
            : "";
        const cancellationCard = order.status === "dibatalkan"
            ? `<div class="dbox owner-cancellation">
                <small class="owner-cancellation-eyebrow">RIWAYAT &amp; TINDAK LANJUT</small>
                <b>Pembatalan pesanan</b>
                <div class="jd"><span>Sumber pembatalan</span><b>${esc(ownerCancellationSourceLabel(order.cancellation_source))}</b></div>
                <div class="jd"><span>${order.cancellation_source ? "Waktu dibatalkan" : "Waktu status tercatat"}</span><b>${esc(ownerOrderStatusTime(order.cancelled_at))}</b></div>
                <div class="jd"><span>Status sebelumnya</span><b>${order.status_before_cancel ? ownerOrderStatusBadge(order.status_before_cancel) : "Belum tercatat (data lama)"}</b></div>
                <div class="owner-cancellation-note"><b>Yang perlu diperiksa</b><p>${esc(ownerCancellationAttention(order))}</p></div>
                <p class="owner-cancellation-review ${order.reviewed_at ? "is-reviewed" : "is-unreviewed"}">${order.reviewed_at
                    ? `Sudah ditinjau oleh <b>${esc(order.reviewed_by_name || "Admin")}</b> pada ${esc(ownerOrderStatusTime(order.reviewed_at))}.`
                    : "Belum ditinjau oleh Admin."}</p>
            </div>`
            : "";
            const menuItems = Array.isArray(order.menu) ? order.menu : [];
            const menu = `<div class="dbox"><div class="row between"><b>Daftar menu</b><span class="tag">${menuItems.length} jenis</span></div>
            ${menuItems.map((item) => `<div class="owner-menu-row">
                <span><b>${esc(item.nama)}</b><small>${Number(item.qty).toLocaleString("id-ID")} porsi · ${money(item.harga)} / porsi</small></span><strong>${money(item.subtotal)}</strong></div>`).join("") || '<p class="owner-muted">Daftar menu tidak tersedia.</p>'}
        </div>`;

        const photos = Array.isArray(order.foto_kiriman_list) ? order.foto_kiriman_list : (order.foto_kiriman ? [order.foto_kiriman] : []);
        const dispatchPhotos = photos.length
            ? `<div class="owner-dispatch-photos">${photos.map((photo) => `<a href="${esc(imageUrl(photo))}" target="_blank" rel="noopener"><img src="${esc(imageUrl(photo))}" alt="Foto makanan yang akan dikirim" onerror="this.src='../assets/img/produk/NK-01.png'"></a>`).join("")}</div>`
            : '<p class="owner-muted">Belum ada foto makanan yang diunggah.</p>';
        const dispatch = ["diproses", "selesai", "diterima"].includes(order.status)
            ? `<div class="dbox"><b>Foto makanan siap kirim</b>${dispatchPhotos}
                ${order.status === "diproses" && !readOnly ? '<form id="dispatch-photo-form" class="owner-upload"><label for="dispatch-photo">Tambah foto makanan yang akan dikirim</label><input id="dispatch-photo" name="foto_kiriman[]" type="file" accept="image/jpeg,image/png,image/webp" multiple required><small>Pilih satu atau beberapa foto JPG, PNG, atau WebP. Maksimal 2 MB per foto.</small><button class="owner-secondary">Simpan foto</button><span id="dispatch-photo-error" class="owner-error"></span></form>' : ""}
            </div>` : "";
        const leftCards = [summary, cancellationCard, validation ? "" : rejection, rescheduleCard, menu].filter(Boolean).join("");
        const rightCards = [paymentProof, dispatch].filter(Boolean).join("");
        container.innerHTML = [leftCards, rightCards]
            .filter(Boolean)
            .map((cards) => `<div class="detail-col">${cards}</div>`)
            .join("");

            if (readOnly) {
                if (actions) actions.hidden = true;
                return;
            }

            const rejectionDialog = $("#reject-order-dialog");
            const rejectionForm = $("#reject-order-form");
            const rejectionReason = $("#rejection-reason");
            const rejectionError = $("#rejection-reason-error");
            $$("[data-cancel-rejection]").forEach((button) => button.onclick = () => rejectionDialog.close());
            const availableActions = {
                menunggu_validasi: ["reject", "validate"],
                diproses: ["complete"],
            }[order.status] || [];
            if (actions) actions.hidden = !availableActions.length;
            $$("[data-order-action]").forEach((button) => {
                const action = button.dataset.orderAction;
                button.hidden = !availableActions.includes(action);
                button.onclick = async () => {
                    if (button.hidden || button.disabled) return;
                    let rejectionNote = "";
                    if (action === "reject") {
                        rejectionReason.value = "";
                        rejectionError.textContent = "";
                        rejectionDialog.showModal();
                        const submitted = await new Promise((resolve) => {
                            // Memvalidasi alasan penolakan lalu menyelesaikan dialog dengan alasannya.
                            const onSubmit = (event) => {
                                event.preventDefault();
                                const value = rejectionReason.value.trim();
                                if (!value) {
                                    rejectionError.textContent = "Alasan penolakan wajib diisi.";
                                    rejectionReason.focus();
                                    return;
                                }
                                rejectionForm.removeEventListener("submit", onSubmit);
                                rejectionDialog.removeEventListener("close", onClose);
                                rejectionDialog.close();
                                resolve(value);
                            };
                            // Menyelesaikan dialog penolakan tanpa alasan jika ditutup pengguna.
                            const onClose = () => {
                                rejectionForm.removeEventListener("submit", onSubmit);
                                resolve(null);
                            };
                            rejectionForm.addEventListener("submit", onSubmit);
                            rejectionDialog.addEventListener("close", onClose, { once: true });
                        });
                        if (submitted === null) return;
                        rejectionNote = submitted;
                    } else {
                        const confirmed = await confirmDialog(
                            action === "validate" ? "Verifikasi Pembayaran" : "Selesaikan Pesanan",
                            action === "validate"
                                ? "Verifikasi pembayaran pesanan ini? Status akan berubah menjadi Diproses."
                                : "Pesanan akan ditandai selesai dan siap dikirim. Pastikan semua menu sudah dicek dan foto makanan sudah diunggah.",
                            action === "validate" ? "Ya, Verifikasi" : "Ya, Selesaikan",
                        );
                        if (!confirmed) return;
                    }
                    button.disabled = true;
                    try {
                        await api("api/orders.php", { method: "POST", body: { id, action, ...(action === "reject" ? { alasan_penolakan: rejectionNote } : {}) } });
                        toast("Status pesanan diperbarui");
                        setTimeout(() => location.reload(), 500);
                    } catch (error) {
                        toast(error.message);
                        button.disabled = false;
                    }
                };
            });
            const upload = $("#dispatch-photo-form");
            upload?.addEventListener("submit", async (event) => {
                event.preventDefault();
                const input = $("#dispatch-photo");
                const photosToUpload = Array.from(input.files || []);
                const errorEl = $("#dispatch-photo-error");
                const button = $("button", upload);
                if (!photosToUpload.length) {
                    errorEl.textContent = "Pilih setidaknya satu foto.";
                    return;
                }
                if (photosToUpload.some((photo) => photo.size > 2 * 1024 * 1024)) {
                    errorEl.textContent = "Ukuran setiap foto maksimal 2 MB. Kecilkan foto lalu pilih kembali.";
                    return;
                }
                button.disabled = true;
                let uploadedCount = 0;
                try {
                    for (const photo of photosToUpload) {
                        const body = new FormData();
                        body.append("action", "upload_dispatch");
                        body.append("id", String(id));
                        body.append("foto_kiriman[]", photo);
                        await api("api/orders.php", { method: "POST", body });
                        uploadedCount++;
                    }
                    toast("Foto makanan tersimpan");
                    setTimeout(() => location.reload(), 450);
                } catch (error) {
                    errorEl.textContent = uploadedCount
                        ? `${uploadedCount} foto tersimpan, tetapi foto berikutnya gagal: ${error.message}`
                        : error.message;
                    button.disabled = false;
                    if (uploadedCount) setTimeout(() => location.reload(), 1800);
                }
            });
        } catch (error) {
            container.innerHTML = `<p class="owner-error" role="alert">${esc(error.message)}</p>`;
        }
    },
    async products() {
        let k = "",
            t;
        // Mengambil ulang daftar produk dan memperbarui ringkasan kuota halaman.
        async function load() {
            const d = await api(
                `api/products.php?kategori=${k}&q=${encodeURIComponent($("#q").value)}`,
            );
            $("#cs").textContent = d.count.semua;
            const quotaDate = $('#quota-date')?.value || '';
            const quotaLabel = quotaDate ? new Date(quotaDate + 'T00:00:00+07:00').toLocaleDateString('id-ID', {
                day: '2-digit', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta'
            }) : '';
            updateOwnerQuotaSummary(d.maxKitchen, d.kitchenUsed, d.kitchenRemaining);
            $("#ck").textContent = d.count.kritis;
            $("#plist").innerHTML =
                d.items
                    .map((p, i) => {
                        const pct = p.kuota>0?(p.sisa / p.kuota) * 100:0;
                        const img = p.gambar ? `<img src="../${esc(p.gambar)}" alt="${esc(p.nama)}" onerror="this.src='../assets/img/produk/NK-01.png'">` : '<img src="../assets/img/produk/NK-01.png" alt="placeholder">';
                        const unavailable = d.tanggal_libur ? "libur" : p.sisa <= 0 ? "habis" : "";
                        return `<div class="pr" style="--i:${Number(i)}">${img}<div><b>${esc(p.kode)} | ${esc(p.nama)}</b><small>${rp(p.harga)} · Kuota ${esc(quotaLabel || 'tanggal pilihan')}: ${Number(p.sisa)} dari ${Number(p.kuota)} porsi${unavailable ? " · " + unavailable : ""}</small><div class="meter${!d.tanggal_libur && pct <= 20 ? " low" : ""}"><i data-w="${pct}"></i></div></div></div>`;
                    })
                    .join("") || '<p class="empty">Produk tidak ditemukan</p>';
            requestAnimationFrame(() =>
                requestAnimationFrame(() =>
                    $$(".meter i").forEach((i) => (i.style.width = i.dataset.w + "%")),
                ),
            );
        }
        $$("#chips button").forEach(
            (b) =>
                (b.onclick = () => {
                    k = b.dataset.k;
                    $$("#chips button").forEach((x) => x.classList.toggle("on", x === b));
                    load();
                }),
        );
        $("#q").oninput = () => {
            clearTimeout(t);
            t = setTimeout(load, 300);
        };
        load();
    },
};
(page === "login" || page === "register"
    ? PAGES.form
    : PAGES[page] || (() => {}))();
