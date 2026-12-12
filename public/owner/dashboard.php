<?php
require __DIR__ . '/partials/layout.php';
head('Dashboard', 'dashboard');
topbar('Dashboard');
?>

<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/flatpickr/dist/flatpickr.min.css">
<script src="https://cdn.jsdelivr.net/npm/flatpickr"></script>
<script src="https://cdn.jsdelivr.net/npm/flatpickr/dist/l10n/id.js"></script>
<style>
.trend-filters {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
}
.month-filter-group {
    display: flex;
    align-items: center;
    gap: 6px;
}
.date-pill-select {
    background: #fff;
    border: 1px solid var(--line);
    border-radius: 99px;
    padding: 8px 12px;
    font-family: inherit;
    font-size: 13px;
    font-weight: 600;
    color: var(--ink);
    cursor: pointer;
    transition: all 0.2s;
    min-height: 36px;
}
.date-pill-select:hover,
.date-pill-select:focus-visible {
    border-color: var(--green);
    outline: none;
    box-shadow: 0 4px 12px rgba(81, 107, 85, 0.08);
}
.sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border: 0;
}
#calendar-mount .flatpickr-prev-month.flatpickr-disabled,
#calendar-mount .flatpickr-next-month.flatpickr-disabled {
    opacity: 0.25;
    pointer-events: none;
}
@media (max-width: 700px) {
    .trend-filters,
    .month-filter-group {
        width: 100%;
    }
    .date-pill-select {
        flex: 1;
        min-width: 0;
    }
    .chart-selection-bar {
        flex-direction: column;
        align-items: stretch;
    }
    .chart-selection-reset {
        width: 100%;
        text-align: center;
    }
}
.chart-selection-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    margin-top: 12px;
    padding: 10px 14px;
    border-radius: 12px;
    background: var(--soft);
    border: 1px solid var(--gl);
    font-size: 12px;
    color: var(--gd);
}
.chart-selection-bar[hidden] {
    display: none;
}
.chart-selection-text {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
}
.chart-selection-reset {
    padding: 6px 12px;
    border-radius: 99px;
    background: #fff;
    border: 1px solid var(--green);
    color: var(--green-dark);
    font-size: 12px;
    font-weight: 600;
    white-space: nowrap;
    transition: background 0.15s, color 0.15s;
}
.chart-selection-reset:hover,
.chart-selection-reset:focus-visible {
    background: var(--green-dark);
    color: #fff;
    outline: none;
}
</style>

<section class="rise">
    <h2 class="greet">Selamat Pagi, <span id="nama">Owner</span></h2>
    <p class="sub">Pantauan performa operasional &amp; kapasitas dapur se.noesa.</p>
</section>

<section class="hero-card rise">
    <div class="row between">
        <small id="hLabel">OMZET TERVERIFIKASI (PERIODE INI)</small>
        <span class="chip-d" id="growth">0%</span>
    </div>
    <div class="big">Rp <b id="omzet" data-count="0">0</b></div>
    <p class="ok"><span class="ui-icon icon-lunas" aria-hidden="true"></span> Pesanan Lunas</p>
    <div class="stats">
        <div><small>PENDAPATAN /Hari</small><b id="tiket">-</b></div>
        <div><small id="l2">KUANTITAS PAX</small><b id="items">-</b></div>
        <div><small>STATUS LUNAS</small><b>100% Lunas</b></div>
    </div>
</section>

<section class="card rise">
    <div class="row between dashboard-header" style="align-items: center; margin-bottom: 10px;">
        <h3>Tren Pesanan</h3>
        <div class="trend-filters">
            <div class="month-filter-group">
                <label for="filter-month" class="sr-only">Pilih Bulan</label>
                <select id="filter-month" class="date-pill-select" aria-label="Pilih bulan"></select>
                <label for="filter-year" class="sr-only">Pilih Tahun</label>
                <select id="filter-year" class="date-pill-select" aria-label="Pilih tahun"></select>
            </div>
            <div class="date-filter-pills">
                <button type="button" class="date-pill-btn" id="btn-start">
                    <span class="ui-icon icon-kalender" aria-hidden="true"></span>
                    <span id="lbl-start">-</span>
                </button>
                <span style="font-size: 12px; color: var(--muted);">s/d</span>
                <button type="button" class="date-pill-btn" id="btn-end">
                    <span class="ui-icon icon-kalender" aria-hidden="true"></span>
                    <span id="lbl-end">-</span>
                </button>
            </div>
        </div>
    </div>

    <div class="chart-wrap" id="chart-wrap">
        <div class="chart-tip" id="chart-tip"></div>
        <div class="chart-container" id="bars"></div>
    </div>
    <div class="chart-selection-bar" id="chart-selection-bar" hidden>
        <span class="chart-selection-text" id="chart-selection-text"></span>
        <button type="button" class="chart-selection-reset" id="btn-reset-selection">Tampilkan seluruh rentang</button>
    </div>
</section>

<section class="card rise">
    <div class="row between">
        <h3>Pesanan Masuk</h3>
    </div>
    <div class="num" id="orders">0 Pesanan</div>
    <div class="row between meta"><span id="tot">Total Periode</span><b>100% Lunas</b></div>
</section>

<section class="card rise">
    <div class="row between">
        <h3>Rincian Kategori</h3>
    </div>
    <div id="kat"></div>
</section>

<h3 class="sec rise">Produk Terlaris</h3>
<div id="top"></div>

<!-- MODAL KALENDER -->
<dialog id="date-modal" class="custom-date-dialog">
    <div class="date-modal-content">
        <div class="date-modal-header">
            <div>
                <p class="eyebrow">PILIH TANGGAL</p>
                <h2 id="modal-title">Tanggal kuota dapur dan produk</h2>
            </div>
            <button type="button" class="modal-close-btn" id="close-date-modal">
                <span class="ui-icon icon-tutup" aria-hidden="true"></span>
            </button>
        </div>

        <div id="calendar-mount"></div>

        <div class="date-modal-footer">
            <span class="today-indicator"><i></i> Hari ini</span>
            <button type="button" class="btn-today" id="btn-today">Ke hari ini</button>
        </div>
    </div>
</dialog>

<script>
// Menyiapkan pemilih periode dan interaksi grafik setelah halaman siap.
document.addEventListener('DOMContentLoaded', function() {
    const filterMonth   = document.getElementById('filter-month');
    const filterYear    = document.getElementById('filter-year');
    const dateModal     = document.getElementById('date-modal');
    const btnStart      = document.getElementById('btn-start');
    const btnEnd        = document.getElementById('btn-end');
    const lblStart      = document.getElementById('lbl-start');
    const lblEnd        = document.getElementById('lbl-end');
    const modalTitle    = document.getElementById('modal-title');
    const closeBtn      = document.getElementById('close-date-modal');
    const btnToday      = document.getElementById('btn-today');
    const calendarMount = document.getElementById('calendar-mount');

    const MONTH_NAMES = [
        'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
        'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
    ];
    const jakartaTodayStr = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Jakarta',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).format(new Date());
    const [todayYear, todayMonth, todayDay] = jakartaTodayStr.split('-').map(Number);
    const todayDate = new Date(todayYear, todayMonth - 1, todayDay);

    let selectedYear         = todayYear;
    let selectedMonth        = todayMonth;
    let startDate            = new Date(selectedYear, selectedMonth - 1, 1);
    let endDate              = new Date(todayDate);
    let activeTarget         = 'start';
    let picker               = null;
    let ignoreChange         = false;
    let selectedBarDate      = null;
    let activeFetchController = null;
    let latestRequestSeq     = 0;
    let renderedRangeKey     = null;

    const pad = n => String(n).padStart(2, '0');
    const fmtShort = d => d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
    const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const escHtml = str => String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    const formatYmdShort = ymdStr => {
        const parts = String(ymdStr || '').split('-').map(Number);
        if (parts.length !== 3 || parts.some(Number.isNaN)) return String(ymdStr || '');
        return fmtShort(new Date(parts[0], parts[1] - 1, parts[2]));
    };

    // Menghitung tanggal awal dan akhir untuk bulan yang dipilih.
    function getMonthBounds(year, month) {
        const firstDay = new Date(year, month - 1, 1);
        const lastDayOfMonth = new Date(year, month, 0);
        const isCurrentMonth = (year === todayYear && month === todayMonth);
        const maxDay = isCurrentMonth ? new Date(todayDate) : lastDayOfMonth;
        return { firstDay, maxDay, isCurrentMonth };
    }

    // Menyamakan pilihan bulan dan tahun dengan rentang laporan aktif.
    function syncMonthSelectors() {
        if (selectedYear > todayYear) selectedYear = todayYear;
        if (selectedYear === todayYear && selectedMonth > todayMonth) {
            selectedMonth = todayMonth;
        }
        Array.from(filterMonth.options).forEach(opt => {
            const m = Number(opt.value);
            opt.disabled = (selectedYear === todayYear && m > todayMonth);
        });
        filterYear.value  = String(selectedYear);
        filterMonth.value = String(selectedMonth);
    }

    // Mengisi dan menghubungkan pilihan bulan serta tahun pada dashboard.
    function initMonthSelectors() {
        const minYear = Math.min(2024, todayYear - 2);
        filterYear.innerHTML = '';
        for (let y = minYear; y <= todayYear; y++) {
            const opt = document.createElement('option');
            opt.value = String(y);
            opt.textContent = String(y);
            filterYear.appendChild(opt);
        }

        filterMonth.innerHTML = '';
        MONTH_NAMES.forEach((name, idx) => {
            const opt = document.createElement('option');
            opt.value = String(idx + 1);
            opt.textContent = name;
            filterMonth.appendChild(opt);
        });

        syncMonthSelectors();
    }

    // Memperbarui label periode yang tampil pada ringkasan dan grafik.
    function updateLabels() {
        lblStart.textContent = fmtShort(startDate);
        lblEnd.textContent   = fmtShort(endDate);
    }

    // Mengubah rentang laporan saat Owner memilih bulan atau tahun berbeda.
    function handleMonthChange() {
        selectedYear  = Math.min(Number(filterYear.value) || todayYear, todayYear);
        selectedMonth = Math.min(Math.max(Number(filterMonth.value) || todayMonth, 1), 12);
        syncMonthSelectors();
        const { firstDay, maxDay } = getMonthBounds(selectedYear, selectedMonth);
        startDate = new Date(firstDay);
        endDate   = new Date(maxDay);
        selectedBarDate = null;
        updateLabels();
        fetchDashboardData();
    }

    filterMonth.addEventListener('change', handleMonthChange);
    filterYear.addEventListener('change', handleMonthChange);

    // Menyiapkan pemilih rentang tanggal kustom untuk laporan dashboard.
    function initPicker() {
        if (picker) return picker;
        picker = flatpickr(calendarMount, {
            locale: "id",
            inline: true,
            disableMobile: true,
            monthSelectorType: 'static',
            dateFormat: 'Y-m-d',
            // Memperbarui tanggal pilihan dan memuat laporan setelah rentang berubah.
            onChange: function(selectedDates) {
                if (ignoreChange || !selectedDates[0]) return;
                const { firstDay, maxDay } = getMonthBounds(selectedYear, selectedMonth);
                const raw = selectedDates[0];
                const d = new Date(raw.getFullYear(), raw.getMonth(), raw.getDate());
                if (d < firstDay || d > maxDay) return;
                if (activeTarget === 'start') {
                    startDate = d;
                    if (endDate < startDate) endDate = new Date(startDate);
                } else {
                    if (d < startDate) return;
                    endDate = d;
                }
                selectedBarDate = null;
                updateLabels();
                dateModal.close();
                fetchDashboardData();
            }
        });
        return picker;
    }

    // Membuka dialog rincian yang terkait dengan elemen grafik terpilih.
    function openModal(target) {
        activeTarget = target;
        modalTitle.textContent = target === 'start' ? 'Pilih Tanggal Mulai' : 'Pilih Tanggal Selesai';
        const { firstDay, maxDay, isCurrentMonth } = getMonthBounds(selectedYear, selectedMonth);
        btnToday.hidden = !isCurrentMonth;
        dateModal.showModal();
        const p = initPicker();
        ignoreChange = true;
        p.set('minDate', null);
        p.set('maxDate', null);
        if (target === 'start') {
            p.set('minDate', firstDay);
            p.set('maxDate', maxDay);
            p.setDate(startDate, false);
            p.jumpToDate(startDate);
        } else {
            p.set('minDate', startDate);
            p.set('maxDate', maxDay);
            p.setDate(endDate, false);
            p.jumpToDate(endDate);
        }
        ignoreChange = false;
    }

    btnStart.addEventListener('click', () => openModal('start'));
    btnEnd.addEventListener('click', () => openModal('end'));
    closeBtn.addEventListener('click', () => dateModal.close());
    dateModal.addEventListener('click', (e) => {
        if (e.target === dateModal) dateModal.close();
    });

    btnToday.addEventListener('click', () => {
        const { isCurrentMonth } = getMonthBounds(selectedYear, selectedMonth);
        if (!isCurrentMonth) return;
        const today = new Date(todayDate);
        ignoreChange = true;
        picker.setDate(today, false);
        ignoreChange = false;
        if (activeTarget === 'start') {
            startDate = today;
            if (endDate < startDate) endDate = new Date(startDate);
        } else {
            endDate = today;
        }
        selectedBarDate = null;
        updateLabels();
        dateModal.close();
        fetchDashboardData();
    });

    const chartWrap         = document.getElementById('chart-wrap');
    const chartTip          = document.getElementById('chart-tip');
    const barsEl            = document.getElementById('bars');
    const hLabelEl          = document.getElementById('hLabel');
    const totEl             = document.getElementById('tot');
    const selectionBar      = document.getElementById('chart-selection-bar');
    const selectionText     = document.getElementById('chart-selection-text');
    const btnResetSelection = document.getElementById('btn-reset-selection');
    let activeCol = null;

    // Menandai kolom grafik yang dipilih dan memperbarui keterangan tanggalnya.
    function syncSelectionUI(activeDate) {
        if (activeDate) {
            const formatted = formatYmdShort(activeDate);
            hLabelEl.textContent = `OMZET TERVERIFIKASI (${formatted})`;
            totEl.textContent = `Rincian ${formatted}`;
            selectionText.innerHTML = `Menampilkan rincian: <strong>${escHtml(formatted)}</strong>`;
            selectionBar.hidden = false;
        } else {
            hLabelEl.textContent = 'OMZET TERVERIFIKASI (PERIODE INI)';
            totEl.textContent = 'Total Periode';
            selectionText.textContent = '';
            selectionBar.hidden = true;
        }

        barsEl.classList.toggle('has-selection', Boolean(activeDate));
        barsEl.querySelectorAll('.chart-col').forEach(col => {
            const isSelected = Boolean(activeDate && col.dataset.date === activeDate);
            col.classList.toggle('selected', isSelected);
            col.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
        });
    }

    // Menyembunyikan tooltip grafik dan membatalkan penanda kolom aktif.
    function hideTip() {
        chartTip.classList.remove('show');
        if (activeCol) activeCol.classList.remove('active');
        activeCol = null;
    }

    // Menampilkan tooltip nilai laporan untuk kolom grafik yang ditunjuk.
    function showTip(col) {
        if (activeCol) activeCol.classList.remove('active');
        activeCol = col;
        col.classList.add('active');

        chartTip.innerHTML = `<small>${escHtml(col.dataset.label)}</small>Rp ${Number(col.dataset.val).toLocaleString('id-ID')}`;
        const bar = col.querySelector('.chart-bar').getBoundingClientRect();
        const wrap = chartWrap.getBoundingClientRect();
        const tipW = chartTip.offsetWidth, tipH = chartTip.offsetHeight;

        const center = bar.left - wrap.left + bar.width / 2;
        const left = Math.min(Math.max(center, tipW / 2 + 2), wrap.width - tipW / 2 - 2);
        chartTip.style.setProperty('--arrow-x', (center - left + tipW / 2) + 'px');
        chartTip.style.left = (left - tipW / 2) + 'px';
        chartTip.style.top  = Math.max(0, bar.top - wrap.top - tipH - 8) + 'px';
        chartTip.classList.add('show');
    }

    // Memilih atau melepas pilihan kolom grafik berdasarkan tanggalnya.
    function toggleBarSelection(date) {
        if (!date) return;
        selectedBarDate = (selectedBarDate === date) ? null : date;
        syncSelectionUI(selectedBarDate);
        fetchDashboardData();
    }

    // Menghubungkan interaksi mouse dan keyboard ke tooltip serta pilihan grafik.
    function bindChartTooltip() {
        hideTip();
        barsEl.querySelectorAll('.chart-col').forEach(col => {
            col.addEventListener('mouseenter', () => showTip(col));
            col.addEventListener('mouseleave', hideTip);
            col.addEventListener('focus', () => showTip(col));
            col.addEventListener('blur', hideTip);
            col.addEventListener('click', (e) => {
                e.stopPropagation();
                showTip(col);
                toggleBarSelection(col.dataset.date);
            });
            col.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    e.stopPropagation();
                    showTip(col);
                    toggleBarSelection(col.dataset.date);
                }
            });
        });
    }

    btnResetSelection.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!selectedBarDate) return;
        selectedBarDate = null;
        syncSelectionUI(null);
        fetchDashboardData();
    });

    barsEl.addEventListener('scroll', hideTip, { passive: true });
    document.addEventListener('click', hideTip);

    // Mengambil laporan sesuai rentang tanggal lalu memperbarui isi dashboard Owner.
    async function fetchDashboardData() {
        const start = ymd(startDate);
        const end   = ymd(endDate);
        const rangeKey = `${start}_${end}`;
        const isSameRange = renderedRangeKey === rangeKey && barsEl.querySelector('.chart-col') !== null;

        const reqId = ++latestRequestSeq;
        if (activeFetchController) {
            activeFetchController.abort();
        }
        activeFetchController = new AbortController();
        const { signal } = activeFetchController;

        if (!isSameRange) {
            hideTip();
            barsEl.innerHTML = '<div style="width:100%;text-align:center;color:var(--muted);font-size:12px;padding:20px;">Memuat data...</div>';
            syncSelectionUI(selectedBarDate);
        } else {
            barsEl.classList.add('is-loading');
        }

        try {
            const params = new URLSearchParams({
                start_date: start,
                end_date: end
            });
            if (selectedBarDate) {
                params.set('selected', selectedBarDate);
            }

            const response = await fetch(`api/dashboard.php?${params.toString()}`, { signal });
            const data = await response.json().catch(() => null);
            if (reqId !== latestRequestSeq) return;
            if (!response.ok || !data || data.error) {
                throw new Error((data && data.error) ? data.error : ('HTTP ' + response.status));
            }

            const activeSelected = data.selected || null;
            selectedBarDate = activeSelected;

            document.getElementById('omzet').textContent  = Number(data.omzet).toLocaleString('id-ID');
            document.getElementById('tiket').textContent  = 'Rp ' + Number(data.tiket).toLocaleString('id-ID');
            document.getElementById('items').textContent  = Number(data.items).toLocaleString('id-ID') + ' Porsi';
            document.getElementById('orders').textContent = Number(data.orders).toLocaleString('id-ID') + ' Pesanan';

            const growthEl  = document.getElementById('growth');
            const growthVal = Number(data.growth);
            growthEl.textContent = (growthVal > 0 ? '↑ +' : growthVal < 0 ? '↓ ' : '') + growthVal + '%';
            growthEl.style.background = growthVal < 0 ? '#f8e4e1' : (growthVal > 0 ? '#e4efe5' : '#f0f0f0');
            growthEl.style.color      = growthVal < 0 ? '#a5463b' : (growthVal > 0 ? '#3b513e' : '#687067');

            if (!data.chart || data.chart.length === 0) {
                renderedRangeKey = null;
                barsEl.innerHTML = '<div style="width:100%;text-align:center;color:var(--muted);font-size:12px;padding:20px;">Tidak ada data pada rentang ini.</div>';
                syncSelectionUI(activeSelected);
            } else {
                const prevScrollLeft = barsEl.scrollLeft;
                const focusedDate = (document.activeElement && document.activeElement.classList && document.activeElement.classList.contains('chart-col'))
                    ? document.activeElement.dataset.date
                    : null;
                const maxVal = Math.max(...data.chart.map(x => Number(x.v)), 1);
                const lastIdx = data.chart.length - 1;
                barsEl.innerHTML = data.chart.map((item, idx) => {
                    const val        = Number(item.v);
                    const isZero     = val === 0;
                    const isLast     = idx === lastIdx;
                    const isSelected = Boolean(activeSelected && item.k === activeSelected);
                    // Nilai 0 tetap jadi pil kecil (10px) kecuali item terakhir yang kosong/0 seperti pada gambar kiri
                    const height = (isZero && isLast) ? '0px' : (isZero ? '10px' : `max(18px, ${(val / maxVal) * 100}%)`);

                    return `
                        <div class="chart-col ${isLast ? 'is-last' : ''} ${isSelected ? 'selected' : ''}" data-date="${escHtml(item.k)}" data-val="${val}" data-label="${escHtml(item.l)}" tabindex="0" role="button" aria-pressed="${isSelected ? 'true' : 'false'}" aria-label="Rincian ${escHtml(item.l)} (${escHtml(item.k)}): Rp ${val.toLocaleString('id-ID')}">
                            <div class="bar-wrapper">
                                <div class="chart-bar ${isZero ? 'zero' : ''}" style="height:${height};"></div>
                            </div>
                            <div class="chart-label">${escHtml(item.l)}</div>
                        </div>`;
                }).join('');
                renderedRangeKey = rangeKey;
                if (isSameRange) {
                    barsEl.scrollLeft = prevScrollLeft;
                }
                bindChartTooltip();
                syncSelectionUI(activeSelected);
                if (focusedDate) {
                    const targetCol = Array.from(barsEl.querySelectorAll('.chart-col')).find(el => el.dataset.date === focusedDate);
                    if (targetCol) {
                        targetCol.focus({ preventScroll: true });
                    }
                }
            }

            const kat = document.getElementById('kat');
            if (!data.kategori || data.kategori.length === 0) {
                kat.innerHTML = '<div style="font-size:12px;color:var(--muted);padding:10px 0;">Belum ada data.</div>';
            } else {
                kat.innerHTML = data.kategori.map(k => `
                    <div class="row between" style="padding:12px 0; border-bottom:1px solid var(--line); font-size:13px;">
                        <span style="text-transform:capitalize; display:flex; align-items:center; gap:6px;">
                            ${k.k}
                            <small style="color:var(--muted); font-size:10px; background:var(--soft); padding:2px 6px; border-radius:4px;">Rp ${Number(k.h).toLocaleString('id-ID')}/porsi</small>
                        </span>
                        <b>${Number(k.n).toLocaleString('id-ID')} Porsi</b>
                    </div>`).join('');
            }

            const top = document.getElementById('top');
            if (!data.top || data.top.length === 0) {
                top.innerHTML = '<div style="font-size:12px;color:var(--muted);padding:10px 0;">Belum ada data.</div>';
            } else {
                top.innerHTML = data.top.map((t, i) => `
                    <div class="card" style="display:flex; align-items:center; gap:14px; padding:14px; margin-bottom:10px;">
                        <div style="width:24px; height:24px; border-radius:50%; background:var(--soft); color:var(--green-dark); display:grid; place-items:center; font-weight:700; font-size:12px;">${i+1}</div>
                        <img src="../${t.gambar || 'assets/img/produk/NK-01.png'}" alt="${t.nama}" style="width:46px; height:46px; border-radius:10px; object-fit:cover;">
                        <div style="flex:1;">
                            <div style="font-weight:600; font-size:14px; color:var(--br);">${t.nama}</div>
                            <div style="font-size:11px; color:var(--muted); margin-top:2px;">${Number(t.n).toLocaleString('id-ID')} Terjual &middot; Rp ${Number(t.harga).toLocaleString('id-ID')}</div>
                        </div>
                        <div style="font-weight:700; font-size:14px; color:var(--green-dark);">Rp ${Number(t.om).toLocaleString('id-ID')}</div>
                    </div>`).join('');
            }
        } catch (error) {
            if (error && error.name === 'AbortError') return;
            if (reqId !== latestRequestSeq) return;
            console.error('Gagal memuat data:', error);
            renderedRangeKey = null;
            barsEl.innerHTML = '';
            const errBox = document.createElement('div');
            errBox.style.cssText = 'width:100%;text-align:center;color:#a5463b;font-size:12px;padding:20px;';
            errBox.textContent = (error && error.message && !error.message.startsWith('HTTP '))
                ? error.message
                : 'Gagal memuat data.';
            barsEl.appendChild(errBox);
        } finally {
            if (reqId === latestRequestSeq) {
                activeFetchController = null;
                barsEl.classList.remove('is-loading');
            }
        }
    }

    initMonthSelectors();
    updateLabels();
    fetchDashboardData();
});
</script>

<?php
nav('dashboard');
foot();
?>
