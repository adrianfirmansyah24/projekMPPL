<?php

namespace App\Services;

class ReferralService
{
    public function assess(array $questions, array $answers): array
    {
        $danger = [];
        $unknown = [];
        foreach ($questions as $question) {
            if (empty($question['danger'])) {
                continue;
            }
            if (($answers[$question['key']] ?? null) === 'ya') {
                $danger[] = $question['text'].' — Ya';
            }
            if (($answers[$question['key']] ?? null) === 'tidak_tahu') {
                $unknown[] = $question['text'].' — Tidak tahu';
            }
        }

        if ($danger) {
            return $this->result('urgent', 'Segera ke IGD rumah sakit atau fasilitas kesehatan yang dapat memberi pertolongan segera', $danger, 'Sekarang. Jangan menunggu hasil AI atau menyelesaikan formulir.');
        }
        $reasons = [];
        foreach (['bab_darah', 'minum_berkurang'] as $key) {
            if (($answers[$key] ?? null) === 'ya') {
                $question = collect($questions)->firstWhere('key', $key);
                $reasons[] = $question['text'].' — Ya';
            }
        }
        if (($answers['bab_cair'] ?? null) === 'ya' && in_array($answers['bab_frekuensi'] ?? null, ['tiga_plus'], true)) {
            $reasons[] = 'BAB cair lebih sering dari biasanya, 3 kali atau lebih dalam 24 jam.';
        }
        if ($unknown) {
            $reasons = array_merge($reasons, $unknown);
        }
        if ($reasons) {
            return $this->result('today', 'Periksa ke Puskesmas atau dokter hari ini', $reasons, 'Hari ini. Petugas akan menentukan kebutuhan pemeriksaan dan rujukan ke rumah sakit.');
        }

        return $this->result(
            'routine',
            'Jadwalkan pemeriksaan di Posyandu atau Puskesmas',
            [$questions ? 'Tanda bahaya yang ditanyakan dijawab Tidak. Keluhan lain dan hasil pertumbuhan tetap perlu ditinjau petugas.' : 'Pertanyaan kesehatan untuk usia ini belum tersedia. Kebutuhan rujukan belum dapat dinilai dari jawaban.'],
            'Ikuti jadwal pemantauan anak. Cari pertolongan lebih cepat jika keluhan memburuk atau muncul tanda bahaya.',
        );
    }

    private function result(string $level, string $action, array $reasons, string $timing): array
    {
        return [
            'version' => 'nura-referral-1',
            'level' => $level,
            'action' => $action,
            'reasons' => $reasons,
            'timing' => $timing,
            'note' => 'Arahan berdasarkan laporan pengasuh dan panduan tanda bahaya. Penentuan rujukan dilakukan tenaga kesehatan.',
        ];
    }
}
