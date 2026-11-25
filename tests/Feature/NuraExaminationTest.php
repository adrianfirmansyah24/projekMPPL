<?php

namespace Tests\Feature;

use App\Models\ChildScreening;
use App\Models\User;
use App\Services\ExaminationSpreadsheet;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class NuraExaminationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        config(['services.gemini.key' => 'synthetic-test-key']);
        Http::preventStrayRequests();
        $this->seed(RoleSeeder::class);
    }

    public function test_admin_can_log_in_save_reopen_and_download_the_same_report(): void
    {
        $admin = User::factory()->create(['role_id' => 1, 'username' => 'synthetic-admin']);
        $this->get('/login')->assertOk()->assertSee('Masuk ke NURA')->assertDontSee('talentgroup.id')->assertSee('action="'.route('login').'"', false);
        $this->post('/login', ['login' => $admin->username, 'password' => 'password'])
            ->assertRedirect(route('admin.dashboard'));
        $this->assertAuthenticatedAs($admin);
        $this->get('/admin/dashboard')->assertOk()->assertSee('Mulai skrining balita');
        $this->get('/?tab=screening')->assertOk()->assertSee('window.INITIAL_TAB = "screening"', false);
        $this->getJson('/api/tracker')->assertExactJson([]);

        Http::fake(['generativelanguage.googleapis.com/*' => $this->geminiResponse()]);
        $payload = $this->payload(24);
        $payload['answers']['catatan_orang_tua'] = str_repeat("Pengamatan café — pola tidur berubah.\n", 42).'Akhir catatan.';
        $submission = $this->postJson('/api/tracker', $payload)->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('record.report.growth.status', 'Dalam rentang rujukan')
            ->assertJsonPath('record.report.anemia', 'Belum dinilai. Hasil pemeriksaan hemoglobin belum tersedia.')
            ->assertJsonPath('record.report.questions.11.answer', 'Kadang-kadang')
            ->json('record');
        $id = $submission['id'];

        $this->getJson('/api/tracker')->assertExactJson([]);
        $this->get("/pemeriksaan/{$id}/pdf")->assertNotFound();
        $this->postJson('/api/tracker', $payload)->assertOk()->assertJsonPath('record.id', $id);
        $this->postJson('/api/tracker', [...$payload, 'nama_anak' => 'Berbeda'])->assertConflict();
        Http::assertSentCount(1);

        $saved = $this->putJson("/api/tracker/{$id}/save")->assertOk()->json('saved_at');
        $this->assertNotNull($saved);
        $this->putJson("/api/tracker/{$id}/save")->assertOk()->assertJsonPath('saved_at', $saved);
        $this->assertDatabaseCount('child_screenings', 1);
        $this->getJson('/api/tracker')->assertJsonPath('0.id', $id);
        $this->get('/?tab=history&pemeriksaan='.$id)->assertOk()->assertSee('window.INITIAL_TAB = "history"', false);
        $this->getJson("/api/tracker/{$id}")->assertOk()->assertJsonPath('report', $submission['report']);

        $pdf = $this->get("/pemeriksaan/{$id}/pdf")
            ->assertOk()->assertHeader('Content-Type', 'application/pdf')
            ->assertDownload("NURA-pemeriksaan-{$id}.pdf");
        $this->assertStringStartsWith('%PDF-', $pdf->getContent());

        $other = User::factory()->create(['role_id' => 2]);
        $this->actingAs($other)->getJson("/api/tracker/{$id}")->assertNotFound();
        $this->get("/pemeriksaan/{$id}/pdf")->assertNotFound();
    }

    public static function ages(): array
    {
        return [
            'birth' => [0, 'Bayi (0–11 bulan)', 0],
            '11 months' => [11, 'Bayi (0–11 bulan)', 0],
            'one year' => [12, 'Balita (1–3 tahun)', 18],
            'end toddler' => [47, 'Balita (1–3 tahun)', 18],
            'four years' => [48, 'Prasekolah (4–6 tahun)', 18],
            'end preschool' => [83, 'Prasekolah (4–6 tahun)', 18],
            'seven years' => [84, 'Anak sekolah (7–12 tahun)', 18],
            'end school' => [155, 'Anak sekolah (7–12 tahun)', 18],
        ];
    }

    #[DataProvider('ages')]
    public function test_questionnaire_groups_and_required_answers(int $age, string $label, int $count): void
    {
        $this->actingAs(User::factory()->create());
        Http::fake(['generativelanguage.googleapis.com/*' => $this->geminiResponse()]);
        $payload = $this->payload($age);

        if ($count > 0) {
            $this->postJson('/api/tracker', [...$payload, 'answers' => []])->assertUnprocessable()->assertJsonValidationErrors('answers.'.array_key_first($payload['answers']));
        } else {
            $this->postJson('/api/tracker', [...$payload, 'answers' => ['depression' => 'sering']])->assertUnprocessable();
        }

        $response = $this->postJson('/api/tracker', $payload)->assertOk()
            ->assertJsonPath('record.report.age_group', $label)
            ->assertJsonPath('record.report.questionnaire_version', 'nura-3')
            ->assertJsonCount($count, 'record.report.questions');
        if ($age === 0) {
            $response->assertJsonPath('record.report.growth.status', 'Dalam rentang rujukan')
                ->assertJsonPath('record.report.growth.detail', 'PB/TB menurut usia. Nilai z 0.03 SD berdasarkan WHO Child Growth Standards, dengan ukuran acuan 49.2 cm. Hasil ini merupakan skrining awal.');
        }
        Http::assertSentCount(1);
    }

    public function test_standalone_questionnaire_rejects_ages_outside_one_to_twelve(): void
    {
        $this->actingAs(User::factory()->create());
        foreach ([0, 11, 156, 1440] as $age) {
            $this->postJson('/api/tracker', [...$this->payload($age), 'mode' => 'kuesioner'])
                ->assertUnprocessable()->assertJsonValidationErrors('usia_bulan');
        }
    }

    public function test_visual_findings_are_saved_and_unusable_photos_cannot_yield_findings(): void
    {
        $this->actingAs(User::factory()->create());
        $result = ['saran' => 'Catat pola tidur.', 'pemeriksaan_foto' => [
            'kulit' => ['kualitas' => 'Perlu foto ulang', 'temuan' => array_fill_keys(['kemerahan', 'bercak', 'luka'], 'Tampak pada foto')],
            'mata' => ['kualitas' => 'Jelas', 'temuan' => [
                'konjungtiva_pucat' => 'Tidak dapat dinilai', 'kemerahan' => 'Tampak pada foto',
                'bengkak' => 'Tidak tampak pada foto', 'cairan' => 'Tidak tampak pada foto',
            ], 'deskripsi' => ['kemerahan' => 'Bagian putih mata tampak kemerahan pada foto.']],
            'wajah' => ['kualitas' => 'Jelas', 'temuan' => array_fill_keys(['bengkak', 'kemerahan', 'bercak'], 'Tidak tampak pada foto')],
        ]];
        Http::fake(['generativelanguage.googleapis.com/*' => Http::response(self::candidate(json_encode($result)))]);
        $image = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=';
        $payload = $this->payload(24);
        $this->postJson('/api/tracker', [...$payload, 'photos' => ['mata' => 'bm90IGFuIGltYWdl']])
            ->assertUnprocessable()->assertJsonValidationErrors('photos.mata');
        $this->postJson('/api/tracker', [...$payload, 'photos' => array_fill_keys(['kulit', 'mata', 'wajah'], $image)])
            ->assertOk()->assertJsonPath('record.report.photo_quality.kulit', 'Perlu foto ulang')
            ->assertJsonPath('record.report.photo_findings.kulit.0.status', 'Tidak dapat dinilai')
            ->assertJsonPath('record.report.photo_findings.mata.1.status', 'Tampak pada foto')
            ->assertJsonPath('record.report.photo_findings.mata.2.status', 'Tidak tampak pada foto')
            ->assertJsonPath('record.report.visual_summary.state', 'attention')
            ->assertJsonPath('record.report.photo_findings.mata.1.description', 'Bagian putih mata tampak kemerahan pada foto.')
            ->assertJsonPath('record.report.photo_findings.mata.1.source.title', 'NHS — Red eye')
            ->assertJsonMissingPath('record.report.photo_findings.kulit.0.description')
            ->assertDontSee($image);
        Http::assertSent(fn ($request) => count(array_filter($request['contents'][0]['parts'], fn ($part) => isset($part['inlineData']))) === 3);
        $this->assertStringNotContainsString($image, json_encode(ChildScreening::firstOrFail()->getAttributes()));
    }

    public static function visualStatuses(): array
    {
        return [
            'all inspected signs absent' => ['Jelas', 'Tidak tampak pada foto', 'reassuring'],
            'uncertain finding' => ['Jelas', 'Tidak dapat dinilai', 'incomplete'],
            'blur cannot produce reassuring findings' => ['Perlu foto ulang', 'Tidak tampak pada foto', 'incomplete'],
            'blur cannot produce positive findings' => ['Perlu foto ulang', 'Tampak pada foto', 'incomplete'],
        ];
    }

    #[DataProvider('visualStatuses')]
    public function test_visual_summary_distinguishes_absent_from_unassessed(string $quality, string $status, string $summary): void
    {
        $this->actingAs(User::factory()->create());
        $result = ['saran' => 'Lanjutkan pemantauan.', 'pemeriksaan_foto' => ['kulit' => [
            'kualitas' => $quality,
            'temuan' => array_fill_keys(['kemerahan', 'bercak', 'luka'], $status),
        ]]];
        Http::fake(['generativelanguage.googleapis.com/*' => Http::response(self::candidate(json_encode($result)))]);
        $image = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=';
        $this->postJson('/api/tracker', [...$this->payload(24), 'photos' => ['kulit' => $image]])
            ->assertOk()->assertJsonPath('record.report.visual_summary.state', $summary)
            ->assertJsonMissingPath('record.report.photo_findings.kulit.0.description')
            ->assertDontSee('sudah sehat');
    }

    public function test_positive_photo_requires_description_and_preserves_source_after_import(): void
    {
        $this->actingAs(User::factory()->create(['role_id' => 1]));
        $image = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=';
        $result = ['saran' => 'Tunjukkan temuan mata ke petugas.', 'pemeriksaan_foto' => ['mata' => [
            'kualitas' => 'Jelas',
            'temuan' => ['kemerahan' => 'Tampak pada foto', 'konjungtiva_pucat' => 'Tidak dapat dinilai', 'bengkak' => 'Tidak tampak pada foto', 'cairan' => 'Tidak tampak pada foto'],
        ]]];
        $complete = $result;
        $complete['pemeriksaan_foto']['mata']['deskripsi']['kemerahan'] = 'Bagian putih mata tampak kemerahan.';
        Http::fake(['generativelanguage.googleapis.com/*' => Http::sequence()
            ->push(self::candidate(json_encode($result)))->push(self::candidate(json_encode($complete)))]);
        $payload = [...$this->payload(24), 'photos' => ['mata' => $image]];
        $this->postJson('/api/tracker', $payload)->assertServiceUnavailable()->assertJsonPath('success', false);
        $this->assertDatabaseEmpty('child_screenings');
        $id = $this->postJson('/api/tracker', $payload)->assertOk()->json('record.id');
        $this->putJson("/api/tracker/{$id}/save");
        $source = ChildScreening::findOrFail($id)->report;
        $rows = app(ExaminationSpreadsheet::class)->rows(ChildScreening::all(), 'http://old.test');
        $this->deleteJson("/api/tracker/{$id}");
        $this->postJson('/admin/pemeriksaan/import', ['file' => $this->csvFile($rows)])->assertOk()->assertJsonPath('created', 1);
        $restored = ChildScreening::firstOrFail();
        $this->assertSame($source, $restored->report);
        $this->get("/pemeriksaan/{$restored->id}/pdf")->assertOk()->assertHeader('Content-Type', 'application/pdf');
    }

    public function test_local_food_request_uses_area_and_handles_invalid_provider_output(): void
    {
        $this->actingAs(User::factory()->create());
        $food = [
            'name' => 'Pepes tahu', 'origin' => 'Jawa Barat', 'why' => 'Tahu dapat disiapkan dengan tekstur lembut.',
            'ingredients' => ['Tahu'], 'preparation' => 'Kukus hingga matang.', 'texture' => 'Lembut sesuai usia.',
        ];
        Http::fake(['generativelanguage.googleapis.com/*' => Http::sequence()
            ->push(self::candidate(json_encode(['foods' => [$food]])))
            ->push(self::candidate('{"foods":[]}'))]);
        $payload = ['usia_bulan' => 24, 'provinsi' => 'Jawa Barat', 'kabupaten_kota' => 'Bandung', 'alergi' => 'Telur'];
        $this->postJson('/api/food-recommendations', [...$payload, 'usia_bulan' => 5])->assertUnprocessable();
        $this->postJson('/api/food-recommendations', $payload)->assertOk()->assertJsonPath('result.foods.0', $food);
        $this->postJson('/api/food-recommendations', $payload)->assertServiceUnavailable()->assertJsonPath('success', false);
        Http::assertSent(fn ($request) => json_decode($request['contents'][0]['parts'][0]['text'], true) === $payload);
    }

    public static function failures(): array
    {
        return [
            'invalid key' => [403, []],
            'quota' => [429, []],
            'empty candidate' => [200, ['candidates' => []]],
            'invalid JSON' => [200, self::candidate('{')],
            'empty advice' => [200, self::candidate('{"saran":"  "}')],
            'timeout' => [0, []],
        ];
    }

    #[DataProvider('failures')]
    public function test_provider_failure_keeps_the_request_retryable(int $status, array $body): void
    {
        $this->actingAs(User::factory()->create());
        Http::fake(['generativelanguage.googleapis.com/*' => $status ? Http::response($body, $status) : Http::failedConnection()]);
        $payload = $this->payload(24);
        $this->postJson('/api/tracker', $payload)->assertServiceUnavailable()
            ->assertJsonPath('success', false)->assertJsonPath('status', 'failed')
            ->assertJsonMissingPath('record');
        $this->assertDatabaseEmpty('child_screenings');
    }

    public function test_failed_request_can_be_retried_with_the_same_answers_and_id(): void
    {
        $this->actingAs(User::factory()->create());
        Http::fake(['generativelanguage.googleapis.com/*' => Http::sequence()
            ->pushStatus(429)->push(self::candidate('{"saran":"Catat pola tidur untuk dibahas di Posyandu."}'))]);
        $payload = $this->payload(24);
        $this->postJson('/api/tracker', $payload)->assertServiceUnavailable();
        $this->postJson('/api/tracker', $payload)->assertOk()
            ->assertJsonPath('record.report.questions.11.answer', 'Kadang-kadang');

        Http::assertSent(fn ($request) => $request->hasHeader('x-goog-api-key', 'synthetic-test-key')
            && ! str_contains($request->url(), 'synthetic-test-key')
            && ! str_contains($request->body(), $payload['nama_anak'])
            && $request['generationConfig']['responseMimeType'] === 'application/json');
        $this->assertSame(1, ChildScreening::count());
    }

    public function test_urgent_referral_survives_ai_failure_and_is_saved_in_pdf(): void
    {
        $this->actingAs(User::factory()->create(['role_id' => 1]));
        Http::fake(['generativelanguage.googleapis.com/*' => Http::sequence()->pushStatus(429)->push(self::candidate('{"saran":"Segera cari pertolongan sekarang."}'))]);
        $payload = $this->payload(24);
        $payload['answers']['tidak_bisa_minum'] = 'ya';
        $this->postJson('/api/tracker', $payload)->assertServiceUnavailable()
            ->assertJsonPath('referral.level', 'urgent');
        $id = $this->postJson('/api/tracker', $payload)->assertOk()
            ->assertJsonPath('record.report.referral.level', 'urgent')->json('record.id');
        $this->putJson("/api/tracker/{$id}/save")->assertOk();
        $this->get("/pemeriksaan/{$id}/pdf")->assertOk()->assertHeader('Content-Type', 'application/pdf');
        $csv = $this->get('/admin/pemeriksaan/export')->assertOk()->streamedContent();
        $this->assertStringContainsString("/pemeriksaan/{$id}/pdf", $csv);
        $this->assertStringContainsString('tidak bisa minum', $csv);
        $this->assertStringContainsString('Segera ke IGD', $csv);
    }

    public function test_admin_spreadsheet_updates_after_save_import_and_delete(): void
    {
        $this->actingAs(User::factory()->create(['role_id' => 1]));
        Http::fake(['generativelanguage.googleapis.com/*' => $this->geminiResponse()]);
        $this->getJson('/admin/pemeriksaan')->assertOk()->assertJsonPath('total', 0)->assertJsonCount(1, 'rows');
        $ids = [];
        foreach ([24, 84] as $age) {
            $id = $this->postJson('/api/tracker', $this->payload($age))->assertOk()->json('record.id');
            $this->getJson('/admin/pemeriksaan')->assertJsonPath('total', count($ids));
            $this->putJson("/api/tracker/{$id}/save")->assertOk();
            $ids[] = $id;
        }
        $rows = app(ExaminationSpreadsheet::class)->rows(ChildScreening::orderBy('id')->get(), 'http://localhost');
        $this->getJson('/admin/pemeriksaan')->assertOk()->assertJsonPath('rows', $rows)
            ->assertJsonPath('total', 2)->assertJsonPath('google_sheets_sync_enabled', false);
        $csv = $this->get('/admin/pemeriksaan/export')->assertOk()->streamedContent();
        $this->deleteJson("/api/tracker/{$ids[0]}")->assertOk();
        $this->getJson('/admin/pemeriksaan')->assertJsonPath('total', 1)->assertJsonPath('rows.1.0', $ids[1]);
        $this->postJson('/admin/pemeriksaan/import', [
            'file' => UploadedFile::fake()->createWithContent('NURA.csv', $csv),
        ])->assertOk()->assertJsonPath('created', 1)->assertJsonPath('skipped', 1);
        $this->getJson('/admin/pemeriksaan')->assertJsonPath('total', 2)->assertJsonCount(3, 'rows');
    }

    public function test_spreadsheet_is_only_accessible_to_administrators(): void
    {
        $this->getJson('/admin/pemeriksaan')->assertUnauthorized();
        $this->actingAs(User::factory()->create(['role_id' => 2]))
            ->getJson('/admin/pemeriksaan')->assertForbidden();
    }

    public function test_child_export_import_preserves_answers_and_pdf_and_skips_duplicates(): void
    {
        $this->actingAs(User::factory()->create(['role_id' => 1]));
        Http::fake(['generativelanguage.googleapis.com/*' => $this->geminiResponse()]);
        $id = $this->postJson('/api/tracker', $this->payload(24))->assertOk()->json('record.id');
        $this->putJson("/api/tracker/{$id}/save")->assertOk();
        $report = ChildScreening::findOrFail($id)->report;
        $csv = $this->get('/admin/pemeriksaan/export')->assertOk()->streamedContent();
        $upload = fn () => UploadedFile::fake()->createWithContent('NURA.csv', $csv);
        $this->postJson('/admin/pemeriksaan/import', ['file' => $upload()])
            ->assertOk()->assertJsonPath('created', 0)->assertJsonPath('skipped', 1);

        $this->deleteJson("/api/tracker/{$id}")->assertOk();
        $this->getJson("/api/tracker/{$id}")->assertNotFound();
        $this->get("/pemeriksaan/{$id}/pdf")->assertNotFound();
        $this->postJson('/admin/pemeriksaan/import', ['file' => $upload()])
            ->assertOk()->assertJsonPath('created', 1)->assertJsonPath('skipped', 0);
        $restored = ChildScreening::firstOrFail();
        $this->assertNotSame($id, $restored->id);
        $this->assertSame($report, $restored->report);
        $this->getJson("/api/tracker/{$restored->id}")->assertOk()->assertJsonPath('report.questions', $report['questions']);
        $this->get("/pemeriksaan/{$restored->id}/pdf?view=1")->assertOk()
            ->assertHeader('Content-Type', 'application/pdf');
        $this->postJson('/admin/pemeriksaan/import', ['file' => $upload()])->assertOk()->assertJsonPath('skipped', 1);
        $newCsv = $this->get('/admin/pemeriksaan/export')->streamedContent();
        $this->postJson('/admin/pemeriksaan/import', ['file' => UploadedFile::fake()->createWithContent('again.csv', $newCsv)])
            ->assertOk()->assertJsonPath('created', 0)->assertJsonPath('skipped', 1);
        $this->assertDatabaseCount('child_screenings', 1);
        Http::assertSentCount(1);
    }

    public function test_import_rejects_invalid_rows_atomically_and_accepts_old_exports(): void
    {
        $this->actingAs(User::factory()->create(['role_id' => 1]));
        Http::fake(['generativelanguage.googleapis.com/*' => $this->geminiResponse()]);
        $id = $this->postJson('/api/tracker', $this->payload(24))->assertOk()->json('record.id');
        $this->putJson("/api/tracker/{$id}/save");
        $records = ChildScreening::all();
        $rows = app(ExaminationSpreadsheet::class)->rows($records, 'http://old-device.test');
        $this->deleteJson("/api/tracker/{$id}")->assertOk();
        $invalid = $rows;
        $invalid[] = $rows[1];
        $invalid[2][2] = '';
        $this->postJson('/admin/pemeriksaan/import', ['file' => $this->csvFile($invalid)])
            ->assertUnprocessable()->assertJsonValidationErrors('file');
        $this->assertDatabaseEmpty('child_screenings');
        $malformed = $rows;
        $malformed[1][19] = '{';
        $this->postJson('/admin/pemeriksaan/import', ['file' => $this->csvFile($malformed)])->assertUnprocessable();
        $old = array_map(fn ($row) => array_slice($row, 0, 19), $rows);
        $this->postJson('/admin/pemeriksaan/import', ['file' => $this->csvFile($old)])
            ->assertOk()->assertJsonPath('created', 1);
        $restored = ChildScreening::firstOrFail();
        $this->assertCount(18, $restored->report['questions']);
        $this->get("/pemeriksaan/{$restored->id}/pdf")->assertOk();
        $this->postJson('/admin/pemeriksaan/import', ['file' => $this->csvFile($old)])->assertOk()->assertJsonPath('skipped', 1);
        $this->postJson('/admin/pemeriksaan/import', ['file' => UploadedFile::fake()->createWithContent('province.csv', "Provinsi,Prevalensi Stunting\nJawa Barat,20.5")])
            ->assertUnprocessable();

        $this->actingAs(User::factory()->create(['role_id' => 2]));
        $this->postJson('/admin/pemeriksaan/import', ['file' => $this->csvFile($rows)])->assertForbidden();
        $this->deleteJson("/api/tracker/{$restored->id}")->assertNotFound();
        $this->get('/admin/pemeriksaan/export')->assertForbidden();
        $this->assertDatabaseCount('child_screenings', 1);
    }

    public function test_converted_xlsx_import_keeps_the_full_stored_report(): void
    {
        $this->actingAs(User::factory()->create(['role_id' => 1]));
        Http::fake(['generativelanguage.googleapis.com/*' => $this->geminiResponse()]);
        $id = $this->postJson('/api/tracker', $this->payload(24))->assertOk()->json('record.id');
        $this->putJson("/api/tracker/{$id}/save");
        $source = ChildScreening::findOrFail($id)->report;
        $rows = app(ExaminationSpreadsheet::class)->rows(ChildScreening::all(), 'http://old.test');
        $this->deleteJson("/api/tracker/{$id}");
        $path = tempnam(sys_get_temp_dir(), 'nura-xlsx-');
        $zip = new \ZipArchive;
        $zip->open($path, \ZipArchive::OVERWRITE);
        $zip->addFromString('[Content_Types].xml', '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>');
        $xml = '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>';
        foreach ($rows as $index => $row) {
            $xml .= '<row r="'.($index + 1).'">';
            foreach ($row as $column => $value) {
                $xml .= '<c r="'.chr(65 + $column).($index + 1).'" t="inlineStr"><is><t xml:space="preserve">'.htmlspecialchars((string) $value, ENT_XML1, 'UTF-8').'</t></is></c>';
            }
            $xml .= '</row>';
        }
        $zip->addFromString('xl/worksheets/sheet1.xml', $xml.'</sheetData></worksheet>');
        $zip->close();
        try {
            $file = new UploadedFile($path, 'NURA.xlsx', test: true);
            $this->postJson('/admin/pemeriksaan/import', ['file' => $file])->assertOk()->assertJsonPath('created', 1);
            $this->assertSame($source, ChildScreening::firstOrFail()->report);
        } finally {
            unlink($path);
        }
    }

    private function csvFile(array $rows): UploadedFile
    {
        $stream = fopen('php://temp', 'w+');
        fwrite($stream, "\xEF\xBB\xBF");
        foreach ($rows as $row) {
            fputcsv($stream, $row, escape: '');
        }
        rewind($stream);
        $csv = stream_get_contents($stream);
        fclose($stream);

        return UploadedFile::fake()->createWithContent('NURA.csv', $csv);
    }

    private function payload(int $age): array
    {
        $catalog = json_decode(file_get_contents(resource_path('data/questionnaire.json')), true);
        $group = collect($catalog['groups'])->first(fn (array $group) => $group['min'] <= $age && $age <= $group['max']);
        $answers = [];
        foreach ($group['questions'] ?? [] as $question) {
            if (! $question['optional']) {
                $answers[$question['key']] = isset($question['options']) ? (isset($question['options']['tidak']) ? 'tidak' : array_key_first($question['options'])) : 'kadang';
            }
        }

        return [
            'submission_id' => Str::uuid()->toString(),
            'nama_anak' => 'Subjek Sintetis Café',
            'usia_bulan' => $age,
            'jenis_kelamin' => 'P',
            'mode' => $age <= 60 ? 'balita' : 'kuesioner',
            'berat_badan' => $age === 0 ? 3.3 : 12.1,
            'tinggi_badan' => $age === 0 ? 48.5 : 86.4,
            'posisi' => $age === 24 ? 'telentang' : 'berdiri',
            'answers' => $answers,
        ];
    }

    private function geminiResponse()
    {
        return Http::response(self::candidate('{"saran":"Catat pola tidur untuk dibahas di Posyandu."}'));
    }

    private static function candidate(string $text): array
    {
        return ['candidates' => [['finishReason' => 'STOP', 'content' => ['parts' => [['text' => $text]]]]]];
    }
}
