const paymentForm = document.querySelector("#payment-method-form");
if (paymentForm) {
    const list = document.querySelector("#payment-method-list");
    const preview = document.querySelector("#payment-preview");
    const error = document.querySelector("#payment-form-error");
    let currentImage = "";
    // Memastikan gambar metode pembayaran memakai format dan jalur yang diizinkan.
    const safeImage = (path) => /^uploads\/payment-methods\/method-[a-f0-9]+\.(?:jpg|png|webp)$/i.test(String(path || "")) ? "../" + path : "";

    // Mengambil metode pembayaran lalu menampilkan daftar tanpa aksi edit, status, atau hapus.
    const loadMethods = async () => {
        try {
            const data = await api("api/payments.php");
            list.innerHTML = data.items.length ? data.items.map((item) => {
                const isActive = item.aktif === true;
                const image = safeImage(item.gambar);
                return `<article class="card payment-method-item"><div class="payment-method-image">${image ? `<img src="${image}" alt="${esc(item.nama)}">` : ""}</div><div class="payment-method-copy"><span class="payment-state ${isActive ? "active" : "inactive"}">${isActive ? "Aktif" : "Disembunyikan"}</span><h3>${esc(item.nama)}</h3><small>Metode pembayaran #${Number(item.id)}</small></div></article>`;
            }).join("") : `<div class="card center">Belum ada metode pembayaran. Tambahkan QRIS toko untuk menampilkannya kepada pelanggan.</div>`;

            const current = data.items.find((item) => /qris/i.test(item.nama));
            const submit = paymentForm.querySelector('[type="submit"]');
            if (current) {
                paymentForm.elements.id.value = current.id;
                paymentForm.elements.nama.value = current.nama;
                currentImage = current.gambar;
                document.querySelector("#payment-form-title").textContent = "Ganti QRIS";
                submit.textContent = "Simpan QRIS baru";
                preview.innerHTML = safeImage(current.gambar) ? `<img src="${safeImage(current.gambar)}" alt="QRIS saat ini">` : "<span>Pratinjau QR / instruksi pembayaran</span>";
            } else {
                paymentForm.elements.id.value = "";
                paymentForm.elements.nama.value = "QRIS";
                currentImage = "";
                document.querySelector("#payment-form-title").textContent = "Tambah QRIS";
                submit.textContent = "Simpan QRIS";
                preview.innerHTML = "<span>Pratinjau QR / instruksi pembayaran</span>";
            }
        } catch (e) {
            list.innerHTML = `<div class="card center payment-form-error">${esc(e.message)}</div>`;

        }

    };

    // Pratinjau memakai URL lokal browser; file baru dikirim saat formulir disimpan.
    paymentForm.elements.gambar.onchange = () => {
        const file = paymentForm.elements.gambar.files[0];
        if (!file) { preview.innerHTML = currentImage && safeImage(currentImage) ? `<img src="${safeImage(currentImage)}" alt="Pratinjau metode pembayaran">` : "<span>Pratinjau QR / instruksi pembayaran</span>";
        return;

        }
        const url = URL.createObjectURL(file);
        preview.innerHTML = `<img src="${url}" alt="Pratinjau gambar pembayaran">`;

    };
    // Mengosongkan formulir; daftar akan memilih metode terbaru untuk penggantian.
    const resetForm = () => { paymentForm.reset();
    paymentForm.elements.id.value = "";
    paymentForm.elements.gambar.required = true;
    document.querySelector("#payment-form-title").textContent = "Tambah QRIS";
    paymentForm.querySelector('[type="submit"]').textContent = "Simpan QRIS";
    currentImage = "";
    error.textContent = "";
    preview.innerHTML = "<span>Pratinjau QR / instruksi pembayaran</span>";

    };
    // Kirim gambar sebagai multipart dan kunci tombol sampai penyimpanan serta pemuatan ulang selesai.
    paymentForm.onsubmit = async (event) => {
        event.preventDefault();
        error.textContent = "";
        const submit = paymentForm.querySelector('[type="submit"]');
        submit.disabled = true;
        const form = new FormData(paymentForm);
        form.set("action", "save");
        form.set("aktif", "1");
        try {
            await api("api/payments.php", {method:"POST",body:form});
            toast("Metode pembayaran tersimpan");
            resetForm();
            await loadMethods();
        } catch (e) {
            error.textContent = e.message;
        } finally {
            submit.disabled = false;

        }

    };
    loadMethods();
}
