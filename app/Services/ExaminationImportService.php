<?php

namespace App\Services;

use App\Models\ChildScreening;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;

class ExaminationImportService
{
    public function __construct(private SpreadsheetReader $reader, private ExaminationSpreadsheet $spreadsheet) {}

    public function import(string $file, int $userId): array
    {
        $rows = $this->reader->read($file);
        $headers = array_shift($rows) ?? [];
        $expected = $this->spreadsheet->rows(collect(), '')[0];
        if (array_slice($headers, 0, 19) !== array_slice($expected, 0, 19)) {
            throw ValidationException::withMessages(['file' => 'Gunakan berkas ekspor pemeriksaan NURA dengan kolom asli dan urutan yang sama.']);
        }
        if (count($rows) > 5000 || ! $rows) {
            throw ValidationException::withMessages(['file' => 'Berkas harus berisi 1–5000 pemeriksaan.']);
        }

        $records = [];
        foreach ($rows as $index => $row) {
            if (! array_filter($row, fn ($cell) => trim((string) $cell) !== '')) {
                continue;
            }
            try {
                $row = array_pad($row, 21, '');
                $row = array_map(fn ($value) => preg_match("/^'\s*[=+@-]/u", (string) $value) ? substr($value, 1) : $value, $row);
                $row[3] = (int) $row[3] == $row[3] ? (int) $row[3] : $row[3];
                foreach ([5, 6] as $column) {
                    $row[$column] = str_replace(',', '.', (string) $row[$column]);
                }
                $date = CarbonImmutable::createFromFormat('!d/m/Y H:i', $row[1], 'Asia/Jakarta');
                if (! $date || $date->format('d/m/Y H:i') !== $row[1]) {
                    throw new \RuntimeException('Tanggal tidak sesuai format.');
                }
                $report = trim($row[19]) !== '' && trim($row[19]) !== '[]'
                    ? json_decode($row[19], true, flags: JSON_THROW_ON_ERROR)
                    : $this->legacyReport($row);

                if (! is_array($report) || ! is_array($report['questions'] ?? null) || ! array_is_list($report['questions'])) {
                    throw new \RuntimeException('Daftar jawaban laporan tidak valid.');
                }
                if (isset($report['sources']) && (! is_array($report['sources']) || ! array_is_list($report['sources']))) {
                    throw new \RuntimeException('Daftar sumber laporan tidak valid.');
                }
                if (isset($report['referral']['reasons']) && (! is_array($report['referral']['reasons']) || ! array_is_list($report['referral']['reasons']))) {
                    throw new \RuntimeException('Daftar alasan rujukan tidak valid.');
                }
                foreach ($report['photo_findings'] ?? [] as $items) {
                    if (! is_array($items) || ! array_is_list($items)) {
                        throw new \RuntimeException('Daftar temuan foto tidak valid.');
                    }
                }

                $record = [
                    'nama_anak' => $row[2], 'usia_bulan' => $row[3], 'jenis_kelamin' => $row[4],
                    'berat_badan' => $row[5] === '' ? 0 : $row[5],
                    'tinggi_badan' => $row[6] === '' ? 0 : $row[6],
                    'report' => $report,
                ];
                $validation = Validator::make($record, [
                    'nama_anak' => 'required|string|max:255', 'usia_bulan' => 'required|integer|between:0,1451',
                    'jenis_kelamin' => 'required|in:L,P', 'berat_badan' => 'required|numeric|between:0,300',
                    'tinggi_badan' => 'required|numeric|between:0,250',
                    'report' => 'required|array',
                    'report.mode' => 'required|in:balita,kuesioner',
                    'report.questionnaire_version' => 'required|string|max:100',
                    'report.age_group' => 'required|string|max:200',
                    'report.questionnaire_status' => 'required|string|max:1000',
                    'report.questions' => 'present|array|max:200',
                    'report.questions.*.key' => 'required|string|max:100',
                    'report.questions.*.text' => 'required|string|max:2000',
                    'report.questions.*.answer' => 'nullable|string|max:10000',
                    'report.growth.status' => 'required|string|max:200',
                    'report.growth.detail' => 'present|string|max:2000',
                    'report.advice' => 'present|nullable|string|max:10000',
                    'report.anemia' => 'required|string|max:2000',
                    'report.weight' => 'sometimes|numeric|between:0,300',
                    'report.height' => 'sometimes|numeric|between:0,250',
                    'report.position' => 'sometimes|string|max:100',
                    'report.photo_quality' => 'sometimes|array:kulit,mata,wajah',
                    'report.photo_quality.*' => 'string|in:Jelas,Perlu foto ulang',
                    'report.photo_findings' => 'sometimes|array:kulit,mata,wajah',
                    'report.photo_findings.*' => 'array|max:50',
                    'report.photo_findings.*.*.label' => 'required|string|max:1000',
                    'report.visual_summary' => 'sometimes|array',
                    'report.visual_summary.state' => 'required_with:report.visual_summary|in:attention,incomplete,reassuring',
                    'report.visual_summary.title' => 'required_with:report.visual_summary|string|max:500',
                    'report.visual_summary.detail' => 'required_with:report.visual_summary|string|max:2000',
                    'report.photo_findings.*.*.description' => 'sometimes|string|max:1000',
                    'report.photo_findings.*.*.explanation' => 'sometimes|string|max:2000',
                    'report.photo_findings.*.*.source.title' => 'required_with:report.photo_findings.*.*.source|string|max:1000',
                    'report.photo_findings.*.*.source.url' => 'required_with:report.photo_findings.*.*.source|url:http,https|max:2000',
                    'report.photo_findings.*.*.status' => 'required|string|max:200',
                    'report.referral' => 'sometimes|array',
                    'report.referral.level' => 'required_with:report.referral|in:urgent,today,routine,unassessed',
                    'report.referral.action' => 'required_with:report.referral|string|max:2000',
                    'report.referral.reasons' => 'required_with:report.referral|array|max:100',
                    'report.referral.reasons.*' => 'string|max:2000',
                    'report.referral.timing' => 'required_with:report.referral|string|max:2000',
                    'report.referral.note' => 'required_with:report.referral|string|max:2000',
                    'report.sources' => 'sometimes|array|max:20',
                    'report.sources.*.title' => 'required|string|max:1000',
                    'report.sources.*.url' => 'required|url:http,https|max:2000',
                ]);
                if ($validation->fails()) {
                    throw new \RuntimeException($validation->errors()->first());
                }
                $records[] = [
                    ...$record, 'created_at' => $date->utc(), 'saved_at' => now(),
                    'user_id' => $userId, 'status_stunting' => $report['growth']['status'],
                    'status_anemia' => mb_substr($report['anemia'], 0, 255), 'level_urgensi' => 'Belum dinilai',
                    'catatan' => $report['advice'], 'import_fingerprint' => $this->fingerprint($row),
                ];
            } catch (\Throwable $error) {
                throw ValidationException::withMessages(['file' => 'Baris '.($index + 2).' tidak valid. '.$error->getMessage()]);
            }
        }
        if (! $records) {
            throw ValidationException::withMessages(['file' => 'Tidak ada pemeriksaan pada berkas.']);
        }

        return DB::transaction(function () use ($records) {
            $existing = $this->spreadsheet->rows(ChildScreening::all(), '');
            array_shift($existing);
            $known = array_fill_keys(array_map($this->fingerprint(...), $existing), true);
            $created = 0;
            $skipped = 0;
            foreach ($records as $record) {
                $key = $record['import_fingerprint'];
                if (isset($known[$key])) {
                    $skipped++;

                    continue;
                }
                $saved = ChildScreening::firstOrCreate(['import_fingerprint' => $key], $record);
                $saved->wasRecentlyCreated ? $created++ : $skipped++;
                $known[$key] = true;
            }

            return ['success' => true, 'created' => $created, 'skipped' => $skipped];
        });
    }

    private function fingerprint(array $row): string
    {
        if (isset($row[20]) && preg_match('/^[a-f0-9]{64}$/', $row[20])) {
            return $row[20];
        }
        $identity = array_slice($row, 0, 18);
        foreach ([0, 3, 5, 6] as $column) {
            if (isset($identity[$column]) && is_numeric(str_replace(',', '.', (string) $identity[$column]))) {
                $identity[$column] = (string) (float) str_replace(',', '.', (string) $identity[$column]);
            }
        }
        foreach ($identity as $index => $value) {
            $identity[$index] = trim(str_replace("\r\n", "\n", (string) $value));
        }

        return hash('sha256', json_encode($identity, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE));
    }

    private function legacyReport(array $row): array
    {
        $questions = [];
        foreach (explode("\n", $row[10]) as $line) {
            $position = strrpos($line, ' — ');
            if ($position === false) {
                if ($questions) {
                    $questions[array_key_last($questions)]['answer'] .= "\n".$line;
                }

                continue;
            }
            $questions[] = ['key' => 'import-'.count($questions), 'text' => substr($line, 0, $position), 'answer' => substr($line, $position + strlen(' — '))];
        }
        $findings = [];
        foreach (explode("\n", $row[11]) as $line) {
            $parts = explode(' — ', $line);
            if (count($parts) === 3 && in_array(strtolower($parts[0]), ['mata', 'kulit', 'wajah'], true)) {
                $findings[strtolower($parts[0])][] = ['label' => $parts[1], 'status' => $parts[2]];
            }
        }
        $growth = explode(' — ', $row[12], 2);
        $report = [
            'mode' => $row[6] !== '' ? 'balita' : 'kuesioner',
            'questionnaire_version' => $row[8] ?: 'Tidak tercatat', 'age_group' => $row[9] ?: 'Tidak tercatat',
            'questionnaire_status' => 'Diimpor dari ekspor NURA sebelumnya. Jawaban disalin sesuai berkas sumber.',
            'questions' => $questions, 'growth' => ['status' => $growth[0] ?: 'Belum dinilai', 'detail' => $growth[1] ?? ''],
            'anemia' => $row[13] ?: 'Belum dinilai', 'advice' => $row[14],
            'photo_findings' => $findings,
        ];
        if ($row[15] !== '' && $row[15] !== 'Belum dinilai') {
            $report['referral'] = [
                'level' => 'unassessed', 'action' => $row[15],
                'reasons' => array_values(array_filter(explode("\n", $row[16]))),
                'timing' => $row[17] ?: 'Waktu tidak tercatat.',
                'note' => 'Arahan disalin dari berkas lama. Kategori urgensi asli tidak tercatat.',
            ];
        }
        if ($row[6] !== '') {
            $report += ['height' => (float) $row[6], 'weight' => (float) $row[5], 'position' => $row[7] ?: 'Tidak tercatat'];
        }

        return $report;
    }
}
