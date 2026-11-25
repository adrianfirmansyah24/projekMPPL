<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\MentalHealthScanController;
use App\Http\Controllers\FoodRecommendationController;
use App\Http\Controllers\EducationController;
use App\Http\Controllers\ChildScreeningController;
use App\Http\Controllers\SpreadsheetController;
use App\Http\Middleware\AdminMiddleware;

// Main landing page (named home)
Route::get('/', function () {
    $provinces = [];
    try {
        if (\Schema::hasTable('province_stunting_data')) {
            $dbData = \App\Models\ProvinceStuntingData::all();
            if ($dbData->count() > 0) {
                foreach ($dbData as $row) {
                    $provinces[$row->province_code] = [
                        'name' => $row->province_name,
                        'wilayah' => $row->wilayah,
                        'stunting' => $row->stunting_prevalence,
                        'status' => $row->status,
                        'faskes' => $row->faskes_access,
                        'urgency' => $row->urgency_priority,
                        'year' => $row->data_year ?? 2024
                    ];
                }
            }
        }
    } catch (\Exception $e) {
        // Fallback
    }

    if (empty($provinces)) {
        // Static fallback
        $provinces = [
            "AC" => [ "name" => "Aceh", "stunting" => "28.6", "status" => "Di atas rata-rata nasional", "faskes" => "Sedang. Rumah sakit dan puskesmas tersedia di seluruh kabupaten/kota, namun wilayah kepulauan dan pegunungan masih mengalami keterbatasan akses layanan rujukan.", "urgency" => "Prevalensi stunting jauh di atas rata-rata nasional (19,8%). Pemerataan layanan kesehatan ibu-anak dan intervensi gizi masih menjadi prioritas utama.", "year" => 2024 ],
            "SU" => [ "name" => "Sumatera Utara", "stunting" => "18.9", "status" => "Di bawah rata-rata nasional", "faskes" => "Baik. Jaringan pelayanan kesehatan dasar dan rujukan tersedia cukup merata, namun beberapa wilayah perbukitan terpencil masih mengalami kendala akses.", "urgency" => "Stunting berada di bawah rata-rata nasional. Fokus pada pemeliharaan program promotif dan preventif serta pendampingan keluarga berisiko stunting.", "year" => 2024 ],
            "SB" => [ "name" => "Sumatera Barat", "stunting" => "25.2", "status" => "Di atas rata-rata nasional", "faskes" => "Baik. Akses pelayanan puskesmas dan rumah sakit daerah terjangkau dengan baik di sebagian besar wilayah, namun distribusi tenaga kesehatan spesialis perlu diperbaiki.", "urgency" => "Angka stunting masih tinggi dan berada di atas rata-rata nasional sehingga intervensi gizi spesifik dan sensitif perlu diperkuat.", "year" => 2024 ],
            "RI" => [ "name" => "Riau", "stunting" => "20.1", "status" => "Di atas rata-rata nasional", "faskes" => "Baik. Wilayah perkotaan memiliki fasilitas kesehatan yang memadai, sedangkan daerah pesisir dan terpencil masih memerlukan peningkatan layanan.", "urgency" => "Prevalensi sedikit di atas rata-rata nasional sehingga intervensi pencegahan stunting tetap perlu diperkuat.", "year" => 2024 ],
            "JA" => [ "name" => "Jambi", "stunting" => "20.1", "status" => "Di atas rata-rata nasional", "faskes" => "Baik. Jaringan puskesmas menjangkau sebagian besar wilayah, namun distribusi dokter spesialis masih belum merata.", "urgency" => "Masih sedikit di atas rata-rata nasional sehingga diperlukan penguatan layanan kesehatan ibu dan anak.", "year" => 2024 ],
            "SS" => [ "name" => "Sumatera Selatan", "stunting" => "18.6", "status" => "Di bawah rata-rata nasional", "faskes" => "Baik. Memiliki fasilitas kesehatan dasar dan rujukan yang cukup memadai di seluruh kabupaten/kota.", "urgency" => "Stunting berada di bawah rata-rata nasional. Diperlukan penguatan pemantauan tumbuh kembang dan program gizi berbasis masyarakat.", "year" => 2024 ],
            "BE" => [ "name" => "Bengkulu", "stunting" => "18.8", "status" => "Di bawah rata-rata nasional", "faskes" => "Baik. Sebagian besar masyarakat telah terjangkau layanan kesehatan dasar, namun tenaga kesehatan spesialis masih terbatas.", "urgency" => "Stunting sudah berada di bawah rata-rata nasional, tetapi program pencegahan perlu dipertahankan.", "year" => 2024 ],
            "LA" => [ "name" => "Lampung", "stunting" => "17.6", "status" => "Di bawah rata-rata nasional", "faskes" => "Baik. Memiliki jaringan puskesmas dan rumah sakit yang cukup merata di seluruh kabupaten/kota.", "urgency" => "Prevalensi berada di bawah rata-rata nasional. Fokus utama adalah mempertahankan capaian melalui edukasi gizi dan layanan kesehatan preventif.", "year" => 2024 ],
            "BB" => [ "name" => "Kepulauan Bangka Belitung", "stunting" => "20.1", "status" => "Di atas rata-rata nasional", "faskes" => "Sedang. Karakteristik wilayah kepulauan menyebabkan akses menuju rumah sakit rujukan membutuhkan waktu lebih lama.", "urgency" => "Masih sedikit di atas rata-rata nasional sehingga pemerataan layanan kesehatan antarpulau perlu ditingkatkan.", "year" => 2024 ],
            "KR" => [ "name" => "Kepulauan Riau", "stunting" => "15.9", "status" => "Di bawah rata-rata nasional", "faskes" => "Sedang. Wilayah kepulauan menyebabkan sebagian masyarakat bergantung pada transportasi laut untuk memperoleh layanan rujukan.", "urgency" => "Prevalensi sudah di bawah rata-rata nasional, namun pemerataan akses layanan kesehatan di pulau-pulau kecil masih menjadi tantangan.", "year" => 2024 ],
            "JK" => [ "name" => "DKI Jakarta", "stunting" => "14.8", "status" => "Di bawah rata-rata nasional", "faskes" => "Sangat Baik. Memiliki fasilitas kesehatan terlengkap, sebaran puskesmas dan rumah sakit sangat rapat dan mudah diakses.", "urgency" => "Merupakan provinsi dengan prevalensi stunting terendah di Indonesia, namun pemantauan kawasan padat penduduk tetap diperlukan.", "year" => 2024 ],
            "JB" => [ "name" => "Jawa Barat", "stunting" => "20.2", "status" => "Di atas rata-rata nasional", "faskes" => "Baik. Infrastruktur kesehatan sangat memadai, namun kepadatan penduduk tinggi menuntut kapasitas layanan yang lebih besar.", "urgency" => "Prevalensi stunting sedikit di atas rata-rata nasional. Karena populasi balita sangat besar, diperlukan intervensi gizi skala luas.", "year" => 2024 ],
            "JT" => [ "name" => "Jawa Tengah", "stunting" => "20.8", "status" => "Di atas rata-rata nasional", "faskes" => "Baik. Rumah sakit rujukan dan puskesmas tersebar luas di seluruh kabupaten/kota dengan jangkauan layanan yang baik.", "urgency" => "Masih di atas rata-rata nasional sehingga diperlukan kolaborasi lintas sektor untuk percepatan penurunan stunting.", "year" => 2024 ],
            "YO" => [ "name" => "D.I. Yogyakarta", "stunting" => "16.4", "status" => "Di bawah rata-rata nasional", "faskes" => "Sangat Baik. Fasilitas kesehatan dasar dan rujukan mudah diakses dengan kualitas pelayanan medis yang tinggi.", "urgency" => "Prevalensi stunting berada di bawah rata-rata nasional. Diperlukan konsistensi program penyuluhan gizi remaja dan calon pengantin.", "year" => 2024 ],
            "JI" => [ "name" => "Jawa Timur", "stunting" => "19.2", "status" => "Di bawah rata-rata nasional", "faskes" => "Baik. Jaringan puskesmas dan rumah sakit daerah sangat luas, rujukan medis berjalan efektif di sebagian besar daerah.", "urgency" => "Sudah berada di bawah rata-rata nasional, namun pengawasan dan edukasi gizi di tingkat desa (posyandu) harus terus diperkuat.", "year" => 2024 ],
            "BT" => [ "name" => "Banten", "stunting" => "20.0", "status" => "Di atas rata-rata nasional", "faskes" => "Baik. Fasilitas kesehatan memadai di wilayah perkotaan, namun akses di wilayah pedesaan/selatan masih perlu ditingkatkan.", "urgency" => "Berada sedikit di atas rata-rata nasional sehingga diperlukan percepatan intervensi gizi terpadu di wilayah prioritas.", "year" => 2024 ],
            "BA" => [ "name" => "Bali", "stunting" => "8.0", "status" => "Di bawah rata-rata nasional", "faskes" => "Sangat Baik. Fasilitas kesehatan primer dan sekunder tersebar merata serta mudah dijangkau oleh masyarakat.", "urgency" => "Prevalensi stunting sangat rendah dan terbaik secara nasional. Fokus pada mempertahankan capaian dan peningkatan kualitas gizi keluarga.", "year" => 2024 ],
            "NB" => [ "name" => "Nusa Tenggara Barat", "stunting" => "32.7", "status" => "Di atas rata-rata nasional", "faskes" => "Sedang. Puskesmas tersedia, namun akses menuju rumah sakit rujukan spesialis di wilayah pelosok dan pulau kecil masih terbatas.", "urgency" => "Prevalensi stunting sangat tinggi jauh di atas rata-rata nasional. Diperlukan akselerasi intervensi gizi spesifik dan penguatan faskes.", "year" => 2024 ],
            "NT" => [ "name" => "Nusa Tenggara Timur", "stunting" => "37.9", "status" => "Di atas rata-rata nasional", "faskes" => "Terbatas. Banyak fasilitas kesehatan kekurangan tenaga dokter spesialis, serta akses geografis di pedalaman dan pulau kecil cukup sulit.", "urgency" => "Provinsi dengan prevalensi stunting tertinggi secara nasional. Membutuhkan intervensi darurat, pemenuhan air bersih, dan pasokan pangan bergizi.", "year" => 2024 ],
            "KB" => [ "name" => "Kalimantan Barat", "stunting" => "26.8", "status" => "Di atas rata-rata nasional", "faskes" => "Sedang. Wilayah perbatasan dan pedalaman masih menghadapi keterbatasan akses menuju rumah sakit rujukan serta distribusi tenaga kesehatan belum merata.", "urgency" => "Prevalensi stunting jauh di atas rata-rata nasional sehingga diperlukan pemerataan layanan kesehatan ibu dan anak serta peningkatan intervensi gizi.", "year" => 2024 ],
            "KS" => [ "name" => "Kalimantan Selatan", "stunting" => "22.9", "status" => "Di atas rata-rata nasional", "faskes" => "Baik. Rumah sakit dan puskesmas tersedia di seluruh kabupaten/kota, namun layanan spesialis masih terpusat di Banjarmasin dan Banjarbaru.", "urgency" => "Masih berada di atas rata-rata nasional sehingga diperlukan penguatan layanan kesehatan primer, edukasi gizi, dan pemantauan tumbuh kembang anak.", "year" => 2024 ],
            "KT" => [ "name" => "Kalimantan Tengah", "stunting" => "22.1", "status" => "Di atas rata-rata nasional", "faskes" => "Sedang. Sebagian wilayah pedalaman dan daerah aliran sungai membutuhkan waktu tempuh lebih lama menuju fasilitas kesehatan rujukan.", "urgency" => "Prevalensi stunting masih berada di atas rata-rata nasional. Hambatan geografis membuat pemerataan layanan kesehatan menjadi tantangan utama.", "year" => 2024 ],
            "KI" => [ "name" => "Kalimantan Timur", "stunting" => "22.2", "status" => "Di atas rata-rata nasional", "faskes" => "Baik. Infrastruktur kesehatan berkembang pesat di kota-kota besar, namun beberapa wilayah pedalaman masih memiliki keterbatasan akses layanan rujukan.", "urgency" => "Angka stunting masih berada di atas rata-rata nasional sehingga intervensi gizi dan pemerataan tenaga kesehatan tetap menjadi prioritas.", "year" => 2024 ],
            "KU" => [ "name" => "Kalimantan Utara", "stunting" => "17.5", "status" => "Di bawah rata-rata nasional", "faskes" => "Sedang. Wilayah perbatasan dan daerah terpencil masih menghadapi keterbatasan akses menuju rumah sakit rujukan akibat kondisi geografis.", "urgency" => "Prevalensi stunting sudah berada di bawah rata-rata nasional, namun peningkatan akses layanan kesehatan di wilayah terpencil tetap diperlukan.", "year" => 2024 ],
            "GO" => [ "name" => "Gorontalo", "stunting" => "23.5", "status" => "Di atas rata-rata nasional", "faskes" => "Sedang. Layanan kesehatan dasar tersedia, namun akses terhadap dokter spesialis anak dan rumah sakit rujukan masih terbatas di beberapa wilayah.", "urgency" => "Prevalensi stunting cukup tinggi sehingga diperlukan peningkatan pelayanan kesehatan ibu dan anak serta edukasi gizi.", "year" => 2024 ],
            "SR" => [ "name" => "Sulawesi Barat", "stunting" => "35.4", "status" => "Di atas rata-rata nasional", "faskes" => "Sedang. Fasilitas kesehatan dasar tersedia, namun distribusi tenaga kesehatan spesialis masih terbatas terutama di wilayah pesisir dan pegunungan.", "urgency" => "Merupakan salah satu provinsi dengan prevalensi stunting tertinggi di Indonesia sehingga membutuhkan percepatan intervensi gizi dan peningkatan akses layanan kesehatan.", "year" => 2024 ],
            "SN" => [ "name" => "Sulawesi Selatan", "stunting" => "23.3", "status" => "Di atas rata-rata nasional", "faskes" => "Baik. Memiliki jaringan rumah sakit dan puskesmas yang cukup lengkap, namun layanan spesialis masih terkonsentrasi di Kota Makassar.", "urgency" => "Prevalensi stunting masih berada di atas rata-rata nasional sehingga diperlukan pemerataan layanan kesehatan dan edukasi gizi.", "year" => 2024 ],
            "ST" => [ "name" => "Sulawesi Tengah", "stunting" => "24.2", "status" => "Di atas rata-rata nasional", "faskes" => "Sedang. Kondisi geografis berupa pegunungan dan wilayah yang luas menyebabkan sebagian masyarakat membutuhkan waktu tempuh lebih lama menuju fasilitas kesehatan.", "urgency" => "Angka stunting masih tinggi sehingga pemerataan akses layanan kesehatan dan intervensi gizi menjadi prioritas.", "year" => 2024 ],
            "SG" => [ "name" => "Sulawesi Tenggara", "stunting" => "26.1", "status" => "Di atas rata-rata nasional", "faskes" => "Sedang. Wilayah kepulauan menyebabkan akses menuju rumah sakit rujukan di beberapa daerah memerlukan waktu tempuh lebih lama.", "urgency" => "Angka stunting masih cukup tinggi sehingga perlu penguatan layanan kesehatan ibu dan anak serta pemerataan akses di wilayah kepulauan.", "year" => 2024 ],
            "SA" => [ "name" => "Sulawesi Utara", "stunting" => "21.1", "status" => "Di atas rata-rata nasional", "faskes" => "Baik. Rumah sakit dan puskesmas relatif merata di wilayah daratan, namun beberapa pulau kecil masih memiliki keterbatasan akses layanan rujukan.", "urgency" => "Prevalensi stunting masih di atas rata-rata nasional sehingga diperlukan penguatan intervensi gizi dan pemerataan layanan kesehatan.", "year" => 2024 ],
            "MA" => [ "name" => "Maluku", "stunting" => "28.3", "status" => "Di atas rata-rata nasional", "faskes" => "Terbatas. Karakteristik wilayah kepulauan menyebabkan distribusi tenaga kesehatan dan layanan rujukan belum merata.", "urgency" => "Prevalensi stunting masih jauh di atas rata-rata nasional sehingga pemerataan layanan kesehatan menjadi prioritas.", "year" => 2024 ],
            "MU" => [ "name" => "Maluku Utara", "stunting" => "23.2", "status" => "Di atas rata-rata nasional", "faskes" => "Sedang. Akses layanan kesehatan cukup baik di wilayah utama, namun pulau-pulau kecil masih menghadapi keterbatasan layanan rujukan.", "urgency" => "Masih berada di atas rata-rata nasional sehingga diperlukan peningkatan intervensi gizi dan pemerataan tenaga kesehatan.", "year" => 2024 ],
            "PB" => [ "name" => "Papua Barat", "stunting" => "26.5", "status" => "Di atas rata-rata nasional", "faskes" => "Terbatas. Sebaran penduduk yang berjauhan menyebabkan akses menuju fasilitas kesehatan membutuhkan waktu lebih lama.", "urgency" => "Prevalensi stunting berada di atas rata-rata nasional sehingga diperlukan peningkatan layanan kesehatan dasar dan edukasi gizi.", "year" => 2024 ],
            "PA" => [ "name" => "Papua", "stunting" => "24.9", "status" => "Di atas rata-rata nasional", "faskes" => "Terbatas. Sebagian wilayah hanya dapat dijangkau melalui jalur udara atau laut sehingga akses menuju rumah sakit rujukan masih menjadi tantangan.", "urgency" => "Prevalensi stunting masih tinggi. Pemerataan layanan kesehatan ibu-anak dan distribusi tenaga kesehatan perlu diperkuat.", "year" => 2024 ]
        ];
    }

    $tab = request()->query('tab');
    $availableTabs = auth()->check() ? ['screening', 'mental_scan', 'history', 'food_ai', 'faskes', 'admin_import'] : ['faskes'];
    $initialTab = in_array($tab, $availableTabs, true) ? $tab : 'home';

    return view('home.index', compact('provinces', 'initialTab'));
})->name('home');

// ============================================
// AUTH ROUTES (UNIFIED SYSTEM)
// ============================================

Route::middleware('guest')->group(function () {
    // Unified Login Route
    Route::get('/login', [AuthController::class, 'showLoginUser'])->name('login');
    Route::post('/login', [AuthController::class, 'loginUser']);

    // Legacy Redirect Aliases to avoid breaking existing references
    Route::get('/login/user', function () { return redirect()->route('login'); })->name('login.user');
    Route::get('/login/admin', function () { return redirect()->route('login'); })->name('login.admin');
    Route::get('/register', function () { return redirect()->route('login'); })->name('register');

    // Forgot / Reset Password
    Route::get('/forgot-password', [AuthController::class, 'showForgotPassword'])->name('forgot.password');
    Route::post('/forgot-password', [AuthController::class, 'sendResetCode']);
    Route::get('/reset/verify', [AuthController::class, 'showResetVerify'])->name('reset.verify.show');
    Route::post('/reset/verify', [AuthController::class, 'verifyResetCode'])->name('reset.verify');
    Route::get('/reset/password', [AuthController::class, 'showResetPassword'])->name('reset.password.show');
    Route::post('/reset/password', [AuthController::class, 'resetPassword'])->name('reset.password');

    // Google OAuth
    Route::get('/auth/google', [AuthController::class, 'redirectToGoogle'])->name('auth.google');
    Route::get('/auth/google/callback', [AuthController::class, 'handleGoogleCallback'])->name('auth.google.callback');
});

// Verification (requires email to be in session, accessible for unverified logged-out users in the process)
Route::get('/verify', [AuthController::class, 'showVerify'])->name('verify.show');
Route::post('/verify', [AuthController::class, 'verify'])->name('verify');
Route::post('/verify/resend', [AuthController::class, 'resendCode'])->name('verify.resend');

// React SPA Unified API Auth Routes
Route::post('/api/auth/login', [AuthController::class, 'apiLogin']);
Route::post('/api/auth/register', [AuthController::class, 'apiRegister']);
Route::post('/api/auth/verify', [AuthController::class, 'apiVerify']);
Route::post('/api/auth/resend', [AuthController::class, 'apiResendCode']);
Route::post('/api/auth/logout', [AuthController::class, 'apiLogout']);

// ============================================
// PROTECTED DASHBOARDS & API ROUTES
// ============================================

// Historical reports remain available to their owners and administrators.
Route::middleware('auth')->group(function () {
    Route::get('/user/mental-scan', fn () => redirect('/?tab=mental_scan'))->name('user.mental-scan');
    Route::get('/user/mental-scan/{id}/pdf', [MentalHealthScanController::class, 'downloadPdf'])->name('user.mental-scan.pdf');
    Route::get('/api/mental-scan-list', [MentalHealthScanController::class, 'listScans']);
    Route::get('/api/mental-scan/{id}', [MentalHealthScanController::class, 'show'])->name('api.mental-scan.show');
});
Route::post('/api/food-recommendations', [FoodRecommendationController::class, 'getRecommendations'])->middleware('auth');

// NURA Chatbot API
Route::post('/api/chat', function (\Illuminate\Http\Request $request) {
    $conversation = $request->input('conversation', []);
    $service = app(\App\Services\GeminiService::class);

    $systemPrompt = "Anda adalah NURA Assistant AI, asisten resmi untuk aplikasi NURA (GiziKu) Kesehatan Anak dan Pencegahan Stunting Indonesia.\n\n"
        . "TENTANG APLIKASI NURA (GIZIKU):\n"
        . "NURA adalah platform berbasis web untuk pencegahan stunting dan pemantauan kesehatan anak di Indonesia.\n"
        . "Fitur utama aplikasi NURA:\n"
        . "1. Skrining Kesehatan Balita dan Kalkulator Stunting: Menghitung usia anak (bulan), menghitung panjang atau tinggi menurut usia dengan rujukan WHO, serta pemantauan tumbuh kembang.\n"
        . "2. Kuesioner perilaku berbasis usia dengan saran tindak lanjut.\n"
        . "3. Peta Interaktif Stunting Indonesia: Visualisasi prevalensi stunting 38 provinsi di Indonesia dengan informasi fasilitas kesehatan dan status urgensi daerah.\n"
        . "4. Rekomendasi Pangan Lokal AI: Rekomendasi resep MPASI dan bahan pangan lokal sesuai provinsi tempat tinggal dan alergi atau pantangan anak.\n"
        . "5. Pencarian Fasilitas Kesehatan Terdekat: Menemukan lokasi puskesmas, rumah sakit rujukan, dan posyandu terdekat via Google Maps.\n"
        . "6. Edukasi dan Artikel Kesehatan Anak: Pusat literasi seputar stunting, gizi ibu dan anak, ASI eksklusif, imunisasi, dan pola asuh.\n"
        . "7. Chatbot NURA: Layanan tanya jawab seputar fitur aplikasi NURA dan kesehatan anak.\n\n"
        . "ATURAN WAJIB DAN STRICT:\n"
        . "1. DILARANG MENGGUNAKAN MARKDOWN: Jangan gunakan simbol bintang (* atau **), pagar (#), underscore (_), backtick (`), atau simbol format markdown lainnya. Gunakan teks biasa (plain text), huruf kapital seperlunya, atau penomoran angka biasa (1., 2., 3.).\n"
        . "2. TOPIK YANG DIIZINKAN: Anda HANYA boleh menjawab pertanyaan seputar aplikasi NURA, cara penggunaan fitur NURA, serta kesehatan dan gizi anak Indonesia (stunting, MPASI, ASI eksklusif, imunisasi, tumbuh kembang, dan kesehatan ibu/anak).\n"
        . "3. FILTER KETAT DI LUAR KONTEKS: Jika pengguna bertanya hal di luar aplikasi NURA atau kesehatan/gizi anak (seperti coding, politik, gosip, film, game, matematika umum, bisnis, dll.), Anda WAJIB MENOLAKNYA dengan sopan dalam 1-2 kalimat teks biasa tanpa memberikan jawaban atau penjelasan pada topik luar tersebut sama sekali. Contoh penolakan: 'Maaf, saya adalah asisten khusus aplikasi NURA dan kesehatan anak. Saya hanya dapat menjawab pertanyaan seputar aplikasi NURA, stunting, gizi, dan tumbuh kembang anak.'";

    // Convert conversation format: [{role: 'user'/'model', parts: [{text}]}] → [{role, text}]
    $messages = collect($conversation)->map(function ($msg) {
        $text = $msg['parts'][0]['text'] ?? ($msg['text'] ?? '');
        return ['role' => $msg['role'], 'text' => $text];
    })->filter(fn($m) => !empty($m['text']))->values()->toArray();

    if (empty($messages)) {
        return response()->json(['output' => 'Halo! Saya NURA Assistant. Ada yang bisa saya bantu mengenai aplikasi NURA atau kesehatan anak?']);
    }

    try {
        $output = $service->chat($messages, $systemPrompt, 0.2);
        if ($output) {
            // Strip any leftover markdown formatting characters (*, #, _, `, ~)
            $output = preg_replace('/[*#_`~]/', '', $output);
        }
        return response()->json(['output' => $output ?? 'Maaf, saya tidak dapat menjawab saat ini. Silakan coba lagi.']);
    } catch (\Exception $e) {
        return response()->json(['output' => 'Layanan AI sedang tidak tersedia. Silakan coba lagi.', 'success' => false], 503);
    }
});


// Education & Quiz API Routes
Route::get('/api/education', [EducationController::class, 'listArticles']);
Route::post('/api/education', [EducationController::class, 'store']);
Route::put('/api/education/{id}', [EducationController::class, 'update']);
Route::delete('/api/education/{id}', [EducationController::class, 'destroy']);

Route::middleware('auth')->group(function () {
    Route::get('/api/tracker', [ChildScreeningController::class, 'listScreenings']);
    Route::post('/api/tracker', [ChildScreeningController::class, 'store']);
    Route::delete('/api/tracker/{id}', [ChildScreeningController::class, 'destroy'])->whereNumber('id');
    Route::get('/api/tracker/{id}', [ChildScreeningController::class, 'show'])->whereNumber('id');
    Route::put('/api/tracker/{id}/save', [ChildScreeningController::class, 'save'])->whereNumber('id');
    Route::get('/pemeriksaan/{id}/pdf', [ChildScreeningController::class, 'downloadPdf'])->whereNumber('id');

    Route::post('/logout', [AuthController::class, 'logout'])->name('logout');

    // User dashboard redirecting to React SPA home
    Route::get('/user/dashboard', function () {
        return redirect()->route('home');
    })->name('user.dashboard');
});


Route::middleware(['auth', AdminMiddleware::class])->group(function () {
    // Admin dashboard
    Route::get('/admin/dashboard', function () {
        return view('admin.dashboard');
    })->name('admin.dashboard');

    Route::get('/admin/pemeriksaan', [SpreadsheetController::class, 'index']);
    Route::get('/admin/pemeriksaan/export', [SpreadsheetController::class, 'export']);
    Route::post('/admin/pemeriksaan/import', [SpreadsheetController::class, 'import'])->name('admin.pemeriksaan.import');
});
