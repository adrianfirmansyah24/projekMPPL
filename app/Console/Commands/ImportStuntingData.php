<?php

namespace App\Console\Commands;

use App\Models\ProvinceStuntingData;
use Illuminate\Console\Command;
use ZipArchive;

class ImportStuntingData extends Command
{
    protected $signature = 'stunting:import {file? : Path ke file XLSX/CSV} {--year=2024}';

    protected $description = 'Import data stunting dari stunting_indonesia_final.xlsx (dengan pulau/wilayah)';

    private static array $provinceCodes = [
        'aceh' => 'AC', 'sumatera utara' => 'SU', 'sumatera barat' => 'SB', 'riau' => 'RI',
        'jambi' => 'JA', 'sumatera selatan' => 'SS', 'bengkulu' => 'BE', 'lampung' => 'LA',
        'kepulauan bangka belitung' => 'BB', 'bangka belitung' => 'BB', 'kepulauan riau' => 'KR',
        'kep. riau' => 'KR', 'dki jakarta' => 'JK', 'dki' => 'JK', 'jakarta' => 'JK',
        'jawa barat' => 'JB', 'jawa tengah' => 'JT', 'd.i. yogyakarta' => 'YO', 'di yogyakarta' => 'YO',
        'yogyakarta' => 'YO', 'jawa timur' => 'JI', 'banten' => 'BT', 'bali' => 'BA',
        'nusa tenggara barat' => 'NB', 'ntb' => 'NB', 'nusa tenggara timur' => 'NT', 'ntt' => 'NT',
        'kalimantan barat' => 'KB', 'kalimantan tengah' => 'KT', 'kalimantan selatan' => 'KS',
        'kalimantan timur' => 'KI', 'kalimantan utara' => 'KU', 'sulawesi utara' => 'SA',
        'gorontalo' => 'GO', 'sulawesi tengah' => 'ST', 'sulawesi barat' => 'SR', 'sulawesi selatan' => 'SN',
        'sulawesi tenggara' => 'SG', 'maluku' => 'MA', 'maluku utara' => 'MU', 'papua barat' => 'PB',
        'papua barat daya' => 'PBD', 'papua pegunungan' => 'PG', 'papua selatan' => 'PS',
        'papua tengah' => 'PT', 'papua' => 'PA'
    ];

    public function handle(): int
    {
        $file = $this->argument('file') ?? base_path('stunting_indonesia_final.xlsx');
        $year = (int) $this->option('year');

        [$count, $skipped] = self::importFrom($file, $year);

        $this->info("Import selesai: {$count} provinsi diperbarui (tahun {$year}).");
        if (!empty($skipped)) {
            $this->warn('Dilewati (kode tidak dikenal): ' . implode(', ', $skipped));
        }
        return $count > 0 ? self::SUCCESS : self::FAILURE;
    }

    /**
     * Baca XLSX/CSV lalu upsert ke tabel. Dipakai oleh command & seeder.
     *
     * @return array{0: int, 1: array<int, string>} [jumlah sukses, nama dilewati]
     */
    public static function importFrom(string $file, int $year = 2024): array
    {
        if (!file_exists($file)) {
            return [0, []];
        }

        $rows = self::parseXlsx($file);
        if (empty($rows)) {
            return [0, []];
        }

        // Cari baris header: kolom 'Provinsi' persis + ada kolom prevalensi/stunting
        $headerRowIndex = null;
        foreach ($rows as $rowIndex => $row) {
            $hasProvince = false;
            $hasDataCol = false;
            foreach ($row as $cellVal) {
                $val = strtolower(trim($cellVal));
                if ($val === 'provinsi' || $val === 'nama provinsi') {
                    $hasProvince = true;
                }
                if (str_contains($val, 'prevalensi') || str_contains($val, 'stunting')) {
                    $hasDataCol = true;
                }
            }
            if ($hasProvince && $hasDataCol) {
                $headerRowIndex = $rowIndex;
                break;
            }
        }
        if ($headerRowIndex === null) {
            return [0, []];
        }

        $headerRow = $rows[$headerRowIndex];
        $colMap = [
            'wilayah' => null, 'province_name' => 1, 'stunting_prevalence' => 3,
            'status' => 4, 'faskes_access' => 5, 'urgency_priority' => 6,
        ];
        foreach ($headerRow as $colIndex => $cellVal) {
            $val = strtolower(trim($cellVal));
            if (in_array($val, ['wilayah', 'pulau', 'region'])) {
                $colMap['wilayah'] = $colIndex;
            } elseif ($val === 'provinsi' || $val === 'nama provinsi') {
                $colMap['province_name'] = $colIndex;
            } elseif (str_contains($val, 'stunting') || str_contains($val, 'prevalensi')) {
                $colMap['stunting_prevalence'] = $colIndex;
            } elseif (str_contains($val, 'status')) {
                $colMap['status'] = $colIndex;
            } elseif (str_contains($val, 'fasilitas') || str_contains($val, 'faskes')) {
                $colMap['faskes_access'] = $colIndex;
            } elseif (str_contains($val, 'urgensi') || str_contains($val, 'prioritas')) {
                $colMap['urgency_priority'] = $colIndex;
            }
        }

        $success = 0;
        $skipped = [];
        for ($i = $headerRowIndex + 1; $i < count($rows); $i++) {
            $row = $rows[$i];
            $provName = trim($row[$colMap['province_name']] ?? '');
            if ($provName === '' || $provName === 'Provinsi') {
                continue;
            }

            $stunting = trim($row[$colMap['stunting_prevalence']] ?? '');
            if (is_numeric(str_replace('%', '', $stunting))) {
                $stunting = str_replace('%', '', $stunting);
            }
            $stunting = $stunting === '' ? null : $stunting;

            $status = trim($row[$colMap['status']] ?? '');
            if ($status === '' && $stunting !== null && is_numeric($stunting)) {
                $status = (float) $stunting > 19.8 ? 'Di atas rata-rata nasional' : 'Di bawah rata-rata nasional';
            }

            $faskes = trim($row[$colMap['faskes_access']] ?? '') ?: 'Sedang.';
            $urgency = trim($row[$colMap['urgency_priority']] ?? '') ?: 'Prioritas penanganan.';
            $wilayah = trim($row[$colMap['wilayah'] ?? -1] ?? '') ?: null;

            $nameLower = strtolower($provName);
            $code = null;
            $matches = [];
            foreach (self::$provinceCodes as $key => $val) {
                if (str_contains($nameLower, $key)) {
                    $matches[strlen($key)] = $val;
                }
            }
            if (!empty($matches)) {
                krsort($matches);
                $code = reset($matches);
            }

            if ($code === null) {
                $skipped[] = $provName;
                continue;
            }

            ProvinceStuntingData::updateOrCreate(
                ['province_code' => $code],
                [
                    'province_name' => $provName,
                    'wilayah' => $wilayah,
                    'stunting_prevalence' => $stunting,
                    'status' => $status ?: 'Di atas rata-rata nasional',
                    'faskes_access' => $faskes,
                    'urgency_priority' => $urgency,
                    'data_year' => $year,
                ]
            );
            $success++;
        }

        return [$success, $skipped];
    }

    public static function parseXlsx(string $file): array
    {
        $zip = new ZipArchive();
        $rows = [];
        if ($zip->open($file) !== true) {
            return $rows;
        }

        $sharedStrings = [];
        $xmlStr = $zip->getFromName('xl/sharedStrings.xml');
        if ($xmlStr !== false) {
            $xml = simplexml_load_string($xmlStr);
            foreach ($xml->si as $si) {
                $sharedStrings[] = (string) ($si->t ?? $si->r->t ?? '');
            }
        }

        $sheetStr = $zip->getFromName('xl/worksheets/sheet1.xml');
        if ($sheetStr !== false) {
            $xml = simplexml_load_string($sheetStr);
            foreach ($xml->sheetData->row as $row) {
                $rowData = [];
                foreach ($row->c as $c) {
                    $ref = (string) ($c['r'] ?? '');
                    preg_match('/^[A-Z]+/i', $ref, $matches);
                    $colLetter = $matches[0] ?? '';
                    if ($colLetter === '') {
                        continue;
                    }
                    $colIndex = 0;
                    $len = strlen($colLetter);
                    for ($k = 0; $k < $len; $k++) {
                        $colIndex = $colIndex * 26 + (ord(strtoupper($colLetter[$k])) - 64);
                    }
                    $colIndex--;

                    $val = trim((string) ($c->v ?? ''));
                    if ((string) ($c['t'] ?? '') === 's') {
                        $val = $sharedStrings[(int) $val] ?? $val;
                    }
                    $rowData[$colIndex] = $val;
                }
                if (!empty($rowData)) {
                    $maxIndex = max(array_keys($rowData));
                    for ($idx = 0; $idx <= $maxIndex; $idx++) {
                        $rowData[$idx] ??= '';
                    }
                    ksort($rowData);
                    $rows[] = array_values($rowData);
                }
            }
        }
        $zip->close();
        return $rows;
    }
}