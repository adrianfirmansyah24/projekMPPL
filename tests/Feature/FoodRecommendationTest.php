<?php

namespace Tests\Feature;

use App\Models\ChildScreening;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Tests\TestCase;

class FoodRecommendationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['services.gemini.key' => 'synthetic-test-key']);
        Http::preventStrayRequests();
        $this->seed(RoleSeeder::class);
    }

    public function test_selected_report_and_region_are_used_instead_of_client_claims(): void
    {
        $user = User::factory()->create(['role_id' => 2]);
        $first = $this->screening($user);
        $second = $this->screening($user, [
            'usia_bulan' => 84, 'jenis_kelamin' => 'L',
            'report' => ['growth' => ['status' => 'Belum dinilai'], 'questions' => [], 'anemia' => 'Belum dinilai'],
        ]);
        Http::fake(function ($request) {
            $data = json_decode($request['contents'][0]['parts'][0]['text'], true);

            return Http::response($this->candidate([$this->food($data['provinsi'])]));
        });
        $this->actingAs($user)->postJson('/api/food-recommendations', [
            'pemeriksaan_id' => $first->id, 'usia_bulan' => 120, 'jenis_kelamin' => 'L',
            'provinsi' => 'Jawa Barat', 'kabupaten_kota' => 'Bandung', 'alergi' => 'Telur',
            'kondisi_anak' => 'Sulit menerima tekstur kasar', 'hasil_pemeriksaan' => ['anemia' => 'Palsu'],
        ])->assertOk()->assertJsonPath('result.context.usia_bulan', 24)
            ->assertJsonPath('result.context.pemeriksaan_id', $first->id)
            ->assertJsonPath('result.foods.0.origin', 'Jawa Barat');

        Http::assertSent(function ($request) use ($first) {
            $data = json_decode($request['contents'][0]['parts'][0]['text'], true);

            return $data['pemeriksaan_id'] === $first->id
                && $data['usia_bulan'] === 24 && $data['jenis_kelamin'] === 'P'
                && $data['provinsi'] === 'Jawa Barat' && $data['kabupaten_kota'] === 'Bandung'
                && $data['alergi'] === 'Telur' && $data['kondisi_anak'] === 'Sulit menerima tekstur kasar'
                && $data['hasil_pemeriksaan']['pertumbuhan'] === $first->report['growth']
                && $data['hasil_pemeriksaan']['jawaban_kuesioner'] === $first->report['questions']
                && $data['hasil_pemeriksaan']['temuan_foto'] === $first->report['photo_findings']
                && $data['hasil_pemeriksaan']['anemia'] === $first->report['anemia']
                && $data['hasil_pemeriksaan']['arahan_rujukan'] === $first->report['referral']
                && $data['hasil_pemeriksaan']['berat_kg'] === 12.1
                && ! isset($data['nama_anak']);
        });

        $this->postJson('/api/food-recommendations', [
            'pemeriksaan_id' => $second->id, 'provinsi' => 'Papua',
        ])->assertOk()->assertJsonPath('result.context.usia_bulan', 84)
            ->assertJsonPath('result.context.provinsi', 'Papua');
        Http::assertSent(function ($request) use ($second) {
            $data = json_decode($request['contents'][0]['parts'][0]['text'], true);

            return $data['pemeriksaan_id'] === $second->id && $data['provinsi'] === 'Papua'
                && $data['hasil_pemeriksaan']['pertumbuhan']['status'] === 'Belum dinilai'
                && $data['hasil_pemeriksaan']['jawaban_kuesioner'] === [];
        });
    }

    public function test_other_users_and_unsaved_reports_cannot_be_used(): void
    {
        $owner = User::factory()->create(['role_id' => 2]);
        $other = User::factory()->create(['role_id' => 2]);
        $saved = $this->screening($owner);
        $draft = $this->screening($other, ['submission_id' => Str::uuid(), 'saved_at' => null]);
        $this->actingAs($other);
        foreach ([$saved->id, $draft->id, 99999] as $id) {
            $this->postJson('/api/food-recommendations', [
                'pemeriksaan_id' => $id, 'provinsi' => 'Jawa Barat',
            ])->assertNotFound();
        }
        Http::assertNothingSent();
    }

    public function test_admin_can_use_a_saved_child_report_and_infant_age_cannot_be_overridden(): void
    {
        $owner = User::factory()->create(['role_id' => 2]);
        $admin = User::factory()->create(['role_id' => 1]);
        $record = $this->screening($owner);
        Http::fake(['generativelanguage.googleapis.com/*' => Http::response($this->candidate([$this->food()]))]);
        $this->actingAs($admin)->postJson('/api/food-recommendations', [
            'pemeriksaan_id' => $record->id, 'provinsi' => 'Jawa Barat',
        ])->assertOk();
        $baby = $this->screening($owner, ['usia_bulan' => 5]);
        $this->postJson('/api/food-recommendations', [
            'pemeriksaan_id' => $baby->id, 'usia_bulan' => 24, 'provinsi' => 'Jawa Barat',
        ])->assertUnprocessable();
        Http::assertSentCount(1);
    }

    public function test_manual_profile_keeps_condition_separate_from_allergies_and_accepts_school_age(): void
    {
        $this->actingAs(User::factory()->create(['role_id' => 2]));
        Http::fake(['generativelanguage.googleapis.com/*' => Http::response($this->candidate([$this->food()]))]);
        $payload = [
            'usia_bulan' => 155, 'jenis_kelamin' => 'P', 'provinsi' => 'Jawa Barat',
            'alergi' => 'Telur', 'kondisi_anak' => 'Nafsu makan berkurang',
        ];
        $this->postJson('/api/food-recommendations', $payload)->assertOk()
            ->assertJsonPath('result.context.pemeriksaan_id', null);
        Http::assertSent(fn ($request) => json_decode($request['contents'][0]['parts'][0]['text'], true) === $payload);
        $this->postJson('/api/food-recommendations', [...$payload, 'usia_bulan' => 5])->assertUnprocessable();
        $this->postJson('/api/food-recommendations', [...$payload, 'provinsi' => '  '])->assertUnprocessable();
        Http::assertSentCount(1);
    }

    public function test_wrong_province_or_incomplete_food_is_not_presented_as_a_valid_recommendation(): void
    {
        $this->actingAs(User::factory()->create(['role_id' => 2]));
        $wrong = $this->food('Jawa Timur');
        $incomplete = [...$this->food(), 'ingredients' => []];
        $missingTexture = $this->food();
        unset($missingTexture['texture']);
        Http::fake(['generativelanguage.googleapis.com/*' => Http::sequence()
            ->push($this->candidate([$wrong]))->push($this->candidate([$incomplete]))
            ->push($this->candidate([$missingTexture]))]);
        foreach (range(1, 3) as $attempt) {
            $this->postJson('/api/food-recommendations', ['usia_bulan' => 24, 'provinsi' => 'Jawa Barat'])
                ->assertServiceUnavailable()->assertJsonPath('success', false)->assertJsonMissingPath('result.foods');
        }
    }

    private function screening(User $user, array $overrides = []): ChildScreening
    {
        return ChildScreening::create([
            'user_id' => $user->id, 'nama_anak' => 'Anak sintetis', 'usia_bulan' => 24,
            'jenis_kelamin' => 'P', 'berat_badan' => 12.1, 'tinggi_badan' => 86.4,
            'status_stunting' => 'Pendek', 'status_anemia' => 'Belum dinilai', 'level_urgensi' => 'Belum dinilai',
            'saved_at' => now(),
            'report' => [
                'weight' => 12.1, 'height' => 86.4,
                'growth' => ['status' => 'Pendek', 'detail' => 'Hasil pengukuran sintetis.'],
                'anemia' => 'Belum dinilai. Hemoglobin belum tersedia.',
                'questions' => [['key' => 'makan', 'text' => 'Sulit makan?', 'answer' => 'Ya']],
                'photo_findings' => ['mata' => [['label' => 'Kemerahan', 'status' => 'Tampak pada foto']]],
                'referral' => ['level' => 'routine', 'action' => 'Posyandu'],
            ],
            ...$overrides,
        ]);
    }

    private function food(string $province = 'Jawa Barat'): array
    {
        return [
            'name' => 'Menu sintetis', 'origin' => $province, 'why' => 'Penjelasan berdasarkan kondisi dan wilayah.',
            'ingredients' => ['Tahu'], 'preparation' => 'Kukus matang.', 'texture' => 'Lembut.',
        ];
    }

    private function candidate(array $foods): array
    {
        return ['candidates' => [['finishReason' => 'STOP', 'content' => ['parts' => [
            ['text' => json_encode(['foods' => $foods])],
        ]]]]];
    }
}
