<?php
// GET ?start_date=YYYY-MM-DD&end_date=YYYY-MM-DD[&selected=YYYY-MM-DD] (dalam satu bulan Y-m yang sama)
// GET ?period=today|week|month&selected=YYYY-MM|YYYY-MM-DD  (legacy)
require __DIR__ . '/../../../app/bootstrap.php';
require_owner();

/** Memvalidasi rentang tanggal laporan kustom dan membatasi panjang rentangnya. */
function owner_dashboard_validate_custom_range($startParam, $endParam, ?DateTimeZone $timezone = null): array
{
    if (!is_string($startParam) || !is_string($endParam)
        || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $startParam)
        || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $endParam)) {
        return ['error' => 'Parameter start_date dan end_date wajib berformat YYYY-MM-DD.'];
    }

    $zone      = $timezone ?? new DateTimeZone('Asia/Jakarta');
    $startDate = DateTimeImmutable::createFromFormat('!Y-m-d', $startParam, $zone);
    $endDate   = DateTimeImmutable::createFromFormat('!Y-m-d', $endParam, $zone);

    if (!$startDate || $startDate->format('Y-m-d') !== $startParam
        || !$endDate || $endDate->format('Y-m-d') !== $endParam) {
        return ['error' => 'Tanggal mulai atau tanggal selesai tidak valid.'];
    }

    if ($startDate > $endDate) {
        return ['error' => 'Tanggal mulai tidak boleh melebihi tanggal selesai.'];
    }

    if ($startDate->format('Y-m') !== $endDate->format('Y-m')) {
        return ['error' => 'Rentang tanggal tidak boleh lintas bulan. Pilih tanggal mulai dan selesai dalam bulan yang sama.'];
    }

    return [
        'start' => $startDate,
        'end'   => $endDate,
    ];
}

/** Memastikan tanggal pilihan dashboard memiliki format dan nilai kalender yang benar. */
function owner_dashboard_validate_selected_date(
    $selectedParam,
    DateTimeInterface $startDate,
    DateTimeInterface $endDate,
    ?DateTimeZone $timezone = null
): array {
    if ($selectedParam === null || $selectedParam === '') {
        return ['selected' => null];
    }

    if (!is_string($selectedParam) || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $selectedParam)) {
        return ['error' => 'Parameter selected wajib berformat YYYY-MM-DD.'];
    }

    $zone         = $timezone ?? new DateTimeZone('Asia/Jakarta');
    $selectedDate = DateTimeImmutable::createFromFormat('!Y-m-d', $selectedParam, $zone);

    if (!$selectedDate || $selectedDate->format('Y-m-d') !== $selectedParam) {
        return ['error' => 'Tanggal selected tidak valid.'];
    }

    if ($selectedDate < $startDate || $selectedDate > $endDate) {
        return ['error' => 'Tanggal selected harus berada dalam rentang start_date sampai end_date.'];
    }

    return [
        'selected' => $selectedDate,
    ];
}

$hasCustomStart = array_key_exists('start_date', $_GET);
$hasCustomEnd   = array_key_exists('end_date', $_GET);
$useCustomRange = false;
$selected       = null;
$jakartaZone    = new DateTimeZone('Asia/Jakarta');
$jakartaToday   = new DateTimeImmutable('today', $jakartaZone);

if ($hasCustomStart || $hasCustomEnd) {
    $range = owner_dashboard_validate_custom_range(
        $_GET['start_date'] ?? null,
        $_GET['end_date'] ?? null,
        $jakartaZone
    );
    if (isset($range['error'])) {
        json(['error' => $range['error']], 422);
    }

    $startDate      = $range['start'];
    $endDate        = $range['end'];
    $useCustomRange = true;
    $period         = 'custom';

    if (array_key_exists('selected', $_GET)) {
        $selectedCheck = owner_dashboard_validate_selected_date(
            $_GET['selected'],
            $startDate,
            $endDate,
            $jakartaZone
        );
        if (isset($selectedCheck['error'])) {
            json(['error' => $selectedCheck['error']], 422);
        }
        $selected = $selectedCheck['selected'];
    }

    if ($selected !== null) {
        $previousStartDate = $selected->modify('-1 day');
        $previousEndDate   = $previousStartDate;
    } else {
        $dayCount          = (int) $startDate->diff($endDate)->days + 1;
        $previousEndDate   = $startDate->modify('-1 day');
        $previousStartDate = $previousEndDate->modify('-' . ($dayCount - 1) . ' days');
    }
}

if (!$useCustomRange) {
    $period  = $_GET['period'] ?? 'today';
    $endDate = DateTime::createFromImmutable($jakartaToday);

    if ($period === 'week') {
        $startDate         = (clone $endDate)->modify('-6 day');
        $previousStartDate = (clone $endDate)->modify('-13 day');
        $previousEndDate   = (clone $endDate)->modify('-7 day');
    } elseif ($period === 'month') {
        $startDate         = (clone $endDate)->modify('first day of this month');
        $previousStartDate = (clone $startDate)->modify('-1 month');
        $previousEndDate   = (clone $startDate)->modify('-1 day');
    } else {
        $startDate         = clone $endDate;
        $previousStartDate = (clone $endDate)->modify('-1 day');
        $previousEndDate   = clone $previousStartDate;
        $period = 'today';
    }

    // Legacy: selected
    if ($period === 'week' && isset($_GET['selected']) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $_GET['selected'])) {
        $candidate = DateTime::createFromFormat('!Y-m-d', $_GET['selected'], $jakartaZone);
        if ($candidate && $candidate->format('Y-m-d') === $_GET['selected']
            && $candidate >= $startDate && $candidate <= $endDate) {
            $selected = $candidate;
            $endDate = clone $candidate;
            $startDate = clone $candidate;
            $previousStartDate = (clone $candidate)->modify('-1 day');
            $previousEndDate   = clone $previousStartDate;
        }
    } elseif ($period === 'month' && isset($_GET['selected']) && preg_match('/^\d{4}-\d{2}$/', $_GET['selected'])) {
        [$year, $month] = array_map('intval', explode('-', $_GET['selected']));
        if ($month >= 1 && $month <= 12) {
            $selected = new DateTime(sprintf('%04d-%02d-01', $year, $month), $jakartaZone);
            $startDate = clone $selected;
            $endDate   = (clone $selected)->modify('last day of this month');
            $previousStartDate = (clone $selected)->modify('-1 month');
            $previousEndDate   = (clone $previousStartDate)->modify('last day of this month');
        }
    }
}

// Gunakan batas hari WIB pada nilai timestamp agar indeks created_at dapat dipakai.
$summaryDateFilter = "s.created_at >= (CAST(? AS date)::timestamp AT TIME ZONE 'Asia/Jakarta')
     AND s.created_at < ((CAST(? AS date) + 1)::timestamp AT TIME ZONE 'Asia/Jakarta')";

// SELECT menghitung omzet dan jumlah pesanan pada rentang tanggal.
// QUERY: Membaca/memeriksa data pesanan (SELECT).
$summarize = fn($fromDate, $toDate) => q(
    "SELECT COALESCE(SUM(total), 0) om, COUNT(*) n
     FROM pesanan s
     WHERE s.status IN ('selesai', 'diterima') AND $summaryDateFilter",
    [$fromDate->format('Y-m-d'), $toDate->format('Y-m-d')]
)->fetch();

$summaryStartDate = ($useCustomRange && $selected !== null) ? $selected : $startDate;
$summaryEndDate   = ($useCustomRange && $selected !== null) ? $selected : $endDate;
$dateRange        = [$startDate->format('Y-m-d'), $endDate->format('Y-m-d')];
$summaryRange     = [$summaryStartDate->format('Y-m-d'), $summaryEndDate->format('Y-m-d')];

$currentSummary  = $summarize($summaryStartDate, $summaryEndDate);
$previousSummary = $summarize($previousStartDate, $previousEndDate);

// JOIN header dan detail pesanan, lalu SUM menghitung jumlah porsi pada periode.
// QUERY: Membaca/memeriksa data detail_pesanan, pesanan (SELECT).
$items = (int) q(
    "SELECT COALESCE(SUM(d.qty), 0)
     FROM detail_pesanan d
     JOIN pesanan s ON s.id = d.pesanan_id
     WHERE s.status IN ('selesai', 'diterima') AND $summaryDateFilter",
    $summaryRange
)->fetchColumn();

// Chart:
// - custom  : per hari, label DD/MM
// - month   : per bulan dalam tahun berjalan
// - today/week: 7 hari terakhir
if ($period === 'month') {
    // QUERY: Membaca/memeriksa data generate_series, pesanan (SELECT).
    $chart = q(
        "SELECT to_char(m, 'Mon') l, to_char(m, 'YYYY-MM') k, COALESCE(SUM(s.total), 0) v
         FROM generate_series(CAST(? AS timestamp), CAST(? AS timestamp), INTERVAL '1 month') m
         LEFT JOIN pesanan s
           ON s.created_at >= (m AT TIME ZONE 'Asia/Jakarta')
           AND s.created_at < ((m + INTERVAL '1 month') AT TIME ZONE 'Asia/Jakarta')
           AND s.status IN ('selesai', 'diterima')
         GROUP BY m
         ORDER BY m",
        [$jakartaToday->format('Y-01-01'), $jakartaToday->format('Y-12-01')]
    )->fetchAll();
} else {
    $chartRange = $useCustomRange ? $dateRange : [
        $jakartaToday->modify('-6 days')->format('Y-m-d'),
        $jakartaToday->format('Y-m-d'),
    ];
    // QUERY: Membaca/memeriksa data generate_series, pesanan (SELECT).
    $chart = q(
        "SELECT to_char(d, ?) l, to_char(d, 'YYYY-MM-DD') k, COALESCE(SUM(s.total), 0) v
         FROM generate_series(CAST(? AS timestamp), CAST(? AS timestamp), INTERVAL '1 day') d
         LEFT JOIN pesanan s
           ON s.created_at >= (d AT TIME ZONE 'Asia/Jakarta')
           AND s.created_at < ((d + INTERVAL '1 day') AT TIME ZONE 'Asia/Jakarta')
           AND s.status IN ('selesai', 'diterima')
         GROUP BY d
         ORDER BY d",
        [$useCustomRange ? 'DD/MM' : 'Dy', ...$chartRange]
    )->fetchAll();
}

// JOIN detail, pesanan, dan produk; GROUP BY kategori.
// QUERY: Membaca/memeriksa data detail_pesanan, pesanan, produk (SELECT).
$categories = q(
    "SELECT pr.kategori k, MAX(pr.harga) h, SUM(d.qty) n
     FROM detail_pesanan d
     JOIN pesanan s ON s.id = d.pesanan_id
     JOIN produk pr ON pr.id = d.produk_id
     WHERE s.status IN ('selesai', 'diterima') AND $summaryDateFilter
     GROUP BY pr.kategori",
    $summaryRange
)->fetchAll();

// JOIN detail, pesanan, dan produk; top 5 produk terlaris.
// QUERY: Membaca/memeriksa data detail_pesanan, pesanan, produk (SELECT).
$top = q(
    "SELECT pr.nama, pr.gambar, pr.harga, SUM(d.qty) n, SUM(d.qty * d.harga) om
     FROM detail_pesanan d
     JOIN pesanan s ON s.id = d.pesanan_id
     JOIN produk pr ON pr.id = d.produk_id
     WHERE s.status IN ('selesai', 'diterima') AND $summaryDateFilter
     GROUP BY pr.id
     ORDER BY n DESC
     LIMIT 5",
    $summaryRange
)->fetchAll();

$growth = ($previousSummary['om'] > 0)
    ? round(($currentSummary['om'] - $previousSummary['om']) / $previousSummary['om'] * 100, 1)
    : 0;

json([
    'nama'     => ucfirst(me()['username']),
    'period'   => $period,
    'start'    => $startDate->format('Y-m-d'),
    'end'      => $endDate->format('Y-m-d'),
    'selected' => $selected ? ($period === 'month' ? $selected->format('Y-m') : $selected->format('Y-m-d')) : null,
    'omzet'    => (int) $currentSummary['om'],
    'growth'   => $growth,
    'tiket'    => $currentSummary['n'] ? round($currentSummary['om'] / $currentSummary['n']) : 0,
    'orders'   => (int) $currentSummary['n'],
    'items'    => $items,
    'chart'    => $chart,
    'kategori' => $categories,
    'top'      => $top,
]);
