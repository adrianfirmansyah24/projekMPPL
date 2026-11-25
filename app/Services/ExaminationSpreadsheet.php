<?php

namespace App\Services;

use Illuminate\Support\Collection;

class ExaminationSpreadsheet
{
    public function rows(Collection $records, string $baseUrl): array
    {
        $rows = [[
            'ID pemeriksaan', 'Tanggal WIB', 'Nama anak', 'Usia bulan', 'Jenis kelamin',
            'Berat kg', 'Tinggi cm', 'Posisi ukur', 'Versi kuesioner', 'Kelompok usia',
            'Pertanyaan dan jawaban lengkap', 'Temuan foto', 'Hasil pertumbuhan', 'Anemia',
            'Saran', 'Arahan rujukan', 'Alasan rujukan', 'Waktu tindak lanjut', 'Link PDF', 'Laporan JSON', 'Identitas impor',
        ]];
        foreach ($records as $record) {
            $report = $record->report ?? [];
            $findings = [];
            foreach ($report['photo_findings'] ?? [] as $area => $items) {
                foreach ($items as $item) {
                    $findings[] = ucfirst($area).' — '.$item['label'].' — '.$item['status'];
                    if (isset($item['description'])) {
                        $findings[] = 'Yang terlihat: '.$item['description'];
                    }
                    if (isset($item['explanation'])) {
                        $findings[] = 'Artinya: '.$item['explanation'];
                    }
                }
            }
            $rows[] = [
                $record->id, $record->created_at->timezone('Asia/Jakarta')->format('d/m/Y H:i'),
                $record->nama_anak, $record->usia_bulan, $record->jenis_kelamin,
                $report['weight'] ?? ($record->report ? '' : $record->berat_badan), $report['height'] ?? ($record->report ? '' : $record->tinggi_badan), $report['position'] ?? '',
                $report['questionnaire_version'] ?? 'Tidak tercatat', $report['age_group'] ?? '',
                collect($report['questions'] ?? [])->map(fn ($item) => $item['text'].' — '.($item['answer'] ?? 'Tidak diisi'))->implode("\n"),
                implode("\n", $findings) ?: 'Belum dinilai',
                ($report['growth']['status'] ?? 'Belum dinilai').' — '.($report['growth']['detail'] ?? ''),
                $report['anemia'] ?? 'Belum dinilai', $report['advice'] ?? '',
                $report['referral']['action'] ?? 'Belum dinilai',
                implode("\n", $report['referral']['reasons'] ?? []),
                $report['referral']['timing'] ?? '',
                rtrim($baseUrl, '/')."/pemeriksaan/{$record->id}/pdf",
                json_encode($report, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE),
                $record->import_fingerprint ?? '',
            ];
        }

        return $rows;
    }
}
