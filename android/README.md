# NURA Android

APK demo untuk Android 8.0 atau lebih baru. Aplikasi memuat backend Laravel NURA, menyimpan sesi login di WebView, membuka kamera Android atau galeri, dan membuka PDF dengan sesi yang sama.

## Memakai APK

1. Pasang APK yang diberikan.
2. Jalankan backend NURA pada laptop dengan `php artisan serve --host=0.0.0.0 --port=8001`.
3. Hubungkan HP dan laptop ke Wi-Fi yang sama.
4. Isi alamat server pada aplikasi, misalnya `http://192.168.1.8:8001`, lalu pilih **Hubungkan**.
5. Masuk dengan akun lokal yang tersedia.

Gunakan alamat IP Wi-Fi laptop. `127.0.0.1` pada HP menunjuk ke HP itu sendiri. Tombol **Server** membuka kembali pengaturan koneksi. Untuk server yang tersedia di internet, masukkan alamat HTTPS server NURA.

Buka kamera meminta izin kamera Android. Jika izin ditolak, tersedia pilihan foto dari galeri. PDF dikirim ke aplikasi pembaca PDF atau menu berbagi Android. Kunci Gemini tetap berada pada backend Laravel.

## Build

Gunakan JDK 17, Android SDK platform 35, build-tools 35.0.0, dan Gradle Wrapper 8.13 yang disertakan.

```sh
./gradlew :app:assembleDebug
```

Berkas APK berada di `app/build/outputs/apk/debug/app-debug.apk`. Alamat awal dapat diberikan saat build dengan `-PnuraServerUrl=http://192.168.1.8:8001`. Alamat tersebut dapat diubah lagi dari aplikasi. Debug keystore berada di `.local/` dan dikecualikan dari Git.

Server perlu tetap tersedia selama aplikasi dipakai. Pengujian emulator memanfaatkan `adb reverse tcp:8001 tcp:8001` dengan alamat `http://127.0.0.1:8001`.
