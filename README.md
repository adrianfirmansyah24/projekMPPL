<p align="center"><a href="https://laravel.com" target="_blank"><img src="https://raw.githubusercontent.com/laravel/art/master/logo-lockup/5%20SVG/2%20CMYK/1%20Full%20Color/laravel-logolockup-cmyk-red.svg" width="400" alt="Laravel Logo"></a></p>

<p align="center">
<a href="https://github.com/laravel/framework/actions"><img src="https://github.com/laravel/framework/workflows/tests/badge.svg" alt="Build Status"></a>
<a href="https://packagist.org/packages/laravel/framework"><img src="https://img.shields.io/packagist/dt/laravel/framework" alt="Total Downloads"></a>
<a href="https://packagist.org/packages/laravel/framework"><img src="https://img.shields.io/packagist/v/laravel/framework" alt="Latest Stable Version"></a>
<a href="https://packagist.org/packages/laravel/framework"><img src="https://img.shields.io/packagist/l/laravel/framework" alt="License"></a>
</p>

## About Laravel

Laravel is a web application framework with expressive, elegant syntax. We believe development must be an enjoyable and creative experience to be truly fulfilling. Laravel takes the pain out of development by easing common tasks used in many web projects, such as:

- [Simple, fast routing engine](https://laravel.com/docs/routing).
- [Powerful dependency injection container](https://laravel.com/docs/container).
- Multiple back-ends for [session](https://laravel.com/docs/session) and [cache](https://laravel.com/docs/cache) storage.
- Expressive, intuitive [database ORM](https://laravel.com/docs/eloquent).
- Database agnostic [schema migrations](https://laravel.com/docs/migrations).
- [Robust background job processing](https://laravel.com/docs/queues).
- [Real-time event broadcasting](https://laravel.com/docs/broadcasting).

Laravel is accessible, powerful, and provides tools required for large, robust applications.

## Learning Laravel

Laravel has the most extensive and thorough [documentation](https://laravel.com/docs) and video tutorial library of all modern web application frameworks, making it a breeze to get started with the framework.

In addition, [Laracasts](https://laracasts.com) contains thousands of video tutorials on a range of topics including Laravel, modern PHP, unit testing, and JavaScript. Boost your skills by digging into our comprehensive video library.

You can also watch bite-sized lessons with real-world projects on [Laravel Learn](https://laravel.com/learn), where you will be guided through building a Laravel application from scratch while learning PHP fundamentals.

## Agentic Development

Laravel's predictable structure and conventions make it ideal for AI coding agents like Claude Code, Cursor, and GitHub Copilot. Install [Laravel Boost](https://laravel.com/docs/ai) to supercharge your AI workflow:

```bash
composer require laravel/boost --dev

php artisan boost:install
```

Boost provides your agent 15+ tools and skills that help agents build Laravel applications while following best practices.

## Contributing

Thank you for considering contributing to the Laravel framework! The contribution guide can be found in the [Laravel documentation](https://laravel.com/docs/contributions).

## Code of Conduct

In order to ensure that the Laravel community is welcoming to all, please review and abide by the [Code of Conduct](https://laravel.com/docs/contributions#code-of-conduct).

## Security Vulnerabilities

If you discover a security vulnerability within Laravel, please send an e-mail to Taylor Otwell via [taylor@laravel.com](mailto:taylor@laravel.com). All security vulnerabilities will be promptly addressed.

## License

The Laravel framework is open-sourced software licensed under the [MIT license](https://opensource.org/licenses/MIT).

## Demo NURA dengan akun admin lokal

Gunakan PHP 8.4.1–8.5 sesuai batas dependensi terkunci, Composer, serta Node yang memenuhi persyaratan Vite 8. Jalankan dari root repository. Jika `.env` sudah ada, pertahankan konfigurasi dan gunakan database SQLite terpisah untuk demo.

```sh
composer install
npm ci
npm run build
test -f .env || cp .env.example .env
php artisan key:generate
```

Jalankan `key:generate` hanya jika `APP_KEY` kosong. Isi `GEMINI_API_KEY` di `.env` dengan key Gemini Developer API dari [Google AI Studio](https://aistudio.google.com/apikey). Nilai default `GEMINI_MODEL=gemini-3.1-flash-lite` mendukung keluaran JSON terstruktur. Konfigurasi ini hanya dibaca Laravel. Demo tidak memerlukan key Groq, DeepSeek, atau kredensial Google OAuth.

Contoh menjalankan demo dengan database baru yang terisolasi:

```sh
export DB_CONNECTION=sqlite
export DB_DATABASE="$(mktemp -t nura-demo)"
export DB_URL=
php artisan migrate
php artisan db:seed --class=RoleSeeder
php artisan db:seed --class=AdminSeeder
php artisan serve
```

Buka `/login` dan masuk dengan username/password admin yang sudah tersedia di konfigurasi demo. Pilih **Mulai skrining balita**, isi pengukuran dan pertanyaan wajib, lihat hasil, lalu pilih **Simpan ke riwayat**. Buka pemeriksaan dari **Riwayat pemeriksaan** untuk mengunduh PDF. Gunakan **Buka kuesioner perilaku anak** untuk usia di luar rentang pengukuran balita. Tes otomatis memakai SQLite dalam memori dan HTTP fake melalui `php artisan test`.

Kuesioner versi `nura-2` mencakup usia 1–3, 4–6, dan 7–12 tahun. Bayi 0–11 bulan dapat menjalani pengukuran dengan status kuesioner **Belum dinilai**. Penilaian perilaku dan anemia tidak disimpulkan dari foto. Hasil antropometri menggunakan z-score PB/TB menurut usia dalam bulan penuh, median dan SD berdasarkan jenis kelamin, serta penyesuaian 0,7 cm jika posisi ukur berbeda dari tabel usia. Berat dicatat untuk laporan. [Tabel WHO Child Growth Standards](https://www.who.int/tools/child-growth-standards/standards/length-height-for-age) · [Panduan posisi pengukuran WHO](https://cdn.who.int/media/docs/default-source/child-growth/child-growth-standards/anthro-survey-analyser-quickguide.pdf)

Skrining balita menerima foto kulit, mata, dan wajah melalui kamera atau unggahan. Gemini memeriksa kualitas foto dan menilai tanda visual per bagian. Riwayat dan PDF menyimpan hasil pengamatan. Rekomendasi pangan memanfaatkan provinsi dan kabupaten/kota bila diisi. Faskes membuka pencarian di Google Maps berdasarkan jenis fasilitas dan wilayah pilihan.


Kuesioner `nura-3` menambahkan 11 pertanyaan makan, BAB, minum, demam, dan tanda bahaya untuk kelompok usia yang tersedia. Pertanyaan merupakan adaptasi pencatatan pengasuh, dengan sumber tersimpan pada katalog dan laporan. Arahan rujukan ditentukan oleh aturan transparan sebelum pemanggilan AI. Jawaban tanda bahaya langsung memunculkan arahan pertolongan segera, dan tetap dikembalikan saat provider gagal.

Menu **Spreadsheet Data Anak** (`/?tab=admin_import`) menampilkan seluruh pemeriksaan tersimpan langsung dari database dan memuat ulang setiap 15 detik atau saat jendela aktif kembali. Tersedia tombol unduh CSV terbaru dan tautan ke [Google Sheets tujuan terbaru](https://docs.google.com/spreadsheets/d/1-dz7qGnbHQHj5GQcmY7ghy_KpTy7cKhzxZXCovzayNQ/edit). Endpoint import dan ekspor pemeriksaan tersedia untuk admin. Import menerima CSV ekspor pemeriksaan NURA atau konversi XLSX-nya secara atomik, mempertahankan laporan tersimpan dan melewati pemeriksaan duplikat. Kolom Laporan JSON pada ekspor terbaru mempertahankan versi pertanyaan dan rincian laporan. CSV pemeriksaan memuat seluruh jawaban, temuan visual, saran, dan link PDF yang memerlukan login. Tautan berbagi Google Sheets tidak menyediakan koneksi sinkronisasi dari Laravel. Belum ada pengiriman otomatis ke Google Sheets; impor CSV terbaru ke sheet untuk memperbarui salinan online. Status ini ditampilkan pada halaman agar salinan online tidak dianggap selalu mengikuti database.

Riwayat pemeriksaan menampilkan jawaban lengkap dan tombol Buka PDF, Unduh PDF, serta Hapus pemeriksaan dengan konfirmasi. Formulir memisahkan Data anak, Pengukuran anak, Foto pemeriksaan, dan Kuesioner dalam bagian berlabel.

Temuan foto positif menyimpan deskripsi pengamatan Gemini dan penjelasan dengan rujukan WHO/NHS/Moorfields dari `resources/data/visual-guidance.json`. Ringkasan membedakan tanda yang tidak tampak dari foto yang belum dapat dinilai. Deskripsi dan sumber ikut tersimpan dalam riwayat, PDF, serta ekspor pemeriksaan.

Ide makanan menggunakan pemeriksaan terbaru untuk setiap nama anak pada riwayat. Backend membaca usia, ukuran, hasil pertumbuhan, status anemia yang tercatat, jawaban kuesioner, temuan foto, dan arahan rujukan dari pemeriksaan yang dipilih; akses pemeriksaan mengikuti hak pengguna. Catatan kondisi saat ini terpisah dari alergi atau pantangan. Profil yang ditambahkan manual menggunakan data yang diisi tanpa menganggap adanya diagnosis. Usia yang didukung 6–155 bulan.

Provinsi pilihan menjadi wilayah utama rekomendasi; mengganti provinsi mengosongkan kabupaten/kota sebelumnya. Hasil memuat bahan, cara mengolah, tekstur, dan alasan berdasarkan kondisi serta wilayah. Respons untuk provinsi berbeda ditolak, dan permintaan lama dibatalkan saat profil atau masukan berubah. Uji backend dengan `php artisan test` dan pemilihan profil dengan `node --test tests/Frontend/foodProfiles.test.js`.
