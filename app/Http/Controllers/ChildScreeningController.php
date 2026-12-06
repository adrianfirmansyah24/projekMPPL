<?php

namespace App\Http\Controllers;

use App\Models\ChildScreening;
use App\Services\ReferralService;
use App\Services\ScreeningAnalysisService;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use RuntimeException;

class ChildScreeningController extends Controller
{
    private function accessible(Request $request): Builder
    {
        return ChildScreening::query()->when(
            ! $request->user()->isAdmin(),
            fn (Builder $query) => $query->where('user_id', $request->user()->id),
        );
    }

    public function listScreenings(Request $request)
    {
        return response()->json($this->accessible($request)
            ->where(fn (Builder $query) => $query->whereNotNull('saved_at')->orWhereNull('submission_id'))
            ->latest('id')->get());
    }

    public function show(Request $request, int $id)
    {
        return response()->json($this->accessible($request)->findOrFail($id));
    }

    public function store(Request $request, ScreeningAnalysisService $analysis, ReferralService $referrals)
    {
        $data = $request->validate([
            'submission_id' => 'required|uuid',
            'nama_anak' => 'required|string|max:100',
            'usia_bulan' => 'required|integer|between:0,155',
            'jenis_kelamin' => 'required|in:L,P',
            'berat_badan' => 'required_if:mode,balita|nullable|numeric|between:0.1,100',
            'tinggi_badan' => 'required_if:mode,balita|nullable|numeric|between:20,160',
            'posisi' => 'required_if:mode,balita|nullable|in:telentang,berdiri',
            'mode' => 'required|in:balita,kuesioner',
            'answers' => 'present|array',
            'photos' => 'prohibited_unless:mode,balita|array:kulit,mata,wajah',
            'photos.*' => 'string|max:1400000',

        ]);

        $age = (int) $data['usia_bulan'];
        if ($data['mode'] === 'balita' && $age > 60) {
            throw ValidationException::withMessages(['usia_bulan' => 'Skrining pertumbuhan tersedia untuk usia 0–60 bulan.']);
        }

        $catalog = json_decode(file_get_contents(resource_path('data/questionnaire.json')), true, flags: JSON_THROW_ON_ERROR);
        $group = collect($catalog['groups'])->first(fn ($group) => $age >= $group['min'] && $age <= $group['max']);
        if ($data['mode'] === 'kuesioner' && ! $group) {
            throw ValidationException::withMessages(['usia_bulan' => 'Kuesioner tersedia untuk usia 1–12 tahun.']);
        }

        $questions = [];
        $rules = ['answers' => $group ? 'array:'.implode(',', array_column($group['questions'], 'key')) : 'array|size:0'];

        foreach ($group['questions'] ?? [] as $question) {
            $options = $question['options'] ?? $catalog['options'];
            $rules['answers.'.$question['key']] = $question['optional'] ? 'nullable|string|max:2000' : 'required|in:'.implode(',', array_keys($options));
        }
        $request->validate($rules);

        foreach ($group['questions'] ?? [] as $question) {
            $answer = $data['answers'][$question['key']] ?? null;
            $options = $question['options'] ?? $catalog['options'];
            $questions[] = [
                'key' => $question['key'],
                'text' => $question['text'],
                'answer' => $question['optional'] ? $answer : $options[$answer],
            ];
        }

        $report = [
            'mode' => $data['mode'],
            'questionnaire_version' => $catalog['version'],
            'sources' => $catalog['sources'],
            'age_group' => $group['label'] ?? 'Bayi (0–11 bulan)',
            'questions' => $questions,
            'questionnaire_status' => $group
                ? 'Jawaban dicatat untuk skrining awal. Kuesioner ini belum memiliki penilaian klinis.'
                : 'Belum dinilai. Pertanyaan untuk usia di bawah satu tahun belum tersedia.',
            'anemia' => 'Belum dinilai. Hasil pemeriksaan hemoglobin belum tersedia.',
        ];

        if ($data['mode'] === 'balita') {
            $report['weight'] = (float) $data['berat_badan'];
            $report['height'] = (float) $data['tinggi_badan'];
            $report['position'] = $data['posisi'];
            $report['growth'] = $this->growth($age, $data['jenis_kelamin'], $report['height'], $data['posisi']);
        } else {
            $report['growth'] = ['status' => 'Belum dinilai', 'detail' => 'Pengukuran tidak dilakukan pada sesi kuesioner.'];
        }

        $report['referral'] = $referrals->assess($group['questions'] ?? [], $data['answers']);

        $photos = [];
        foreach ($data['photos'] ?? [] as $area => $photo) {
            $bytes = base64_decode($photo, true);
            $image = $bytes === false ? false : @getimagesizefromstring($bytes);
            if (! $image || ! in_array($image['mime'], ['image/jpeg', 'image/png', 'image/webp'], true)) {
                throw ValidationException::withMessages(["photos.$area" => 'Gunakan foto JPEG, PNG, atau WebP yang valid.']);
            }
            $photos[$area] = ['mimeType' => $image['mime'], 'data' => $photo];
        }
        ksort($photos);

        $identity = ['nama_anak' => $data['nama_anak'], 'usia_bulan' => $age, 'jenis_kelamin' => $data['jenis_kelamin']];
        $hash = hash('sha256', json_encode($photos ? [$identity, $report, $photos] : [$identity, $report], JSON_THROW_ON_ERROR));
        $keys = ['user_id' => $request->user()->id, 'submission_id' => $data['submission_id']];
        $record = ChildScreening::where($keys)->first();

        if (! $record) {
            try {
                $report += $analysis->analyze([
                    'usia_bulan' => $age,
                    'jenis_kelamin' => $data['jenis_kelamin'],
                    ...$report,
                ], $photos);
            } catch (RuntimeException $exception) {
                return response()->json(['success' => false, 'status' => 'failed', 'message' => $exception->getMessage(), 'referral' => $report['referral']], 503);
            }

            $record = ChildScreening::firstOrCreate($keys, [
                ...$identity,
                'submission_hash' => $hash,
                'berat_badan' => $report['weight'] ?? 0,
                'tinggi_badan' => $report['height'] ?? 0,
                'status_stunting' => $report['growth']['status'],
                'status_anemia' => 'Belum dinilai',
                'level_urgensi' => 'Belum dinilai',
                'catatan' => $report['advice'],
                'report' => $report,
            ]);
        }

        abort_if($record->submission_hash !== $hash, 409, 'ID pengiriman sudah digunakan untuk data berbeda.');

        return response()->json(['success' => true, 'record' => $record]);
    }

    public function save(Request $request, int $id)
    {
        $record = $this->accessible($request)->findOrFail($id);
        ChildScreening::whereKey($id)->whereNull('saved_at')->update(['saved_at' => now()]);

        return response()->json($record->refresh());
    }

    public function destroy(Request $request, int $id)
    {
        $this->accessible($request)->findOrFail($id)->delete();

        return response()->json(['success' => true, 'id' => $id]);
    }

    public function downloadPdf(Request $request, int $id)
    {
        $record = $this->accessible($request)->findOrFail($id);
        abort_if($record->submission_id && ! $record->saved_at, 404);

        $pdf = Pdf::loadView('user.screening-report', compact('record'));

        return $request->boolean('view')
            ? $pdf->stream("NURA-pemeriksaan-{$id}.pdf")
            : $pdf->download("NURA-pemeriksaan-{$id}.pdf");
    }

    private function growth(int $age, string $sex, float $height, string $position): array
    {
        // WHO Child Growth Standards, monthly length/height-for-age tables for boys and girls.
        $boundToReference = $height + match (true) {
            $age < 24 && $position === 'berdiri' => 0.7,
            $age >= 24 && $position === 'telentang' => -0.7,
            default => 0,
        };
        $lines = file(resource_path('data/who-length-height-for-age.csv'), FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
        foreach (array_slice($lines, 1) as $line) {
            [$rowSex, $month, $median, $sd] = str_getcsv($line, escape: '');
            if ($rowSex !== $sex || (int) $month !== $age) {
                continue;
            }

            $z = ($boundToReference - (float) $median) / (float) $sd;
            if ($z < -6 || $z > 6) {
                return ['status' => 'Belum dinilai', 'detail' => 'Pengukuran berada jauh di luar rujukan. Periksa kembali usia, posisi, dan hasil ukur.'];
            }

            $status = match (true) {
                $z < -3 => 'Sangat pendek',
                $z < -2 => 'Pendek',
                $z > 3 => 'Tinggi',
                default => 'Dalam rentang rujukan',
            };

            return [
                'status' => $status,
                'detail' => sprintf('PB/TB menurut usia. Nilai z %.2f SD berdasarkan WHO Child Growth Standards, dengan ukuran acuan %.1f cm. Hasil ini merupakan skrining awal.', $z, $boundToReference),
            ];
        }

        return ['status' => 'Belum dinilai', 'detail' => 'Data rujukan untuk usia dan jenis kelamin ini tidak tersedia.'];
    }
}
