package id.nura.android;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.CookieManager;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;

import androidx.core.content.FileProvider;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URI;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class MainActivity extends Activity {
    private static final int FILE_REQUEST = 10;
    private static final int CAMERA_PERMISSION = 11;
    private static final int WEB_CAMERA_PERMISSION = 12;
    private final ExecutorService network = Executors.newSingleThreadExecutor();
    private SharedPreferences preferences;
    private WebView webView;
    private Uri server;
    private ValueCallback<Uri[]> fileCallback;
    private Uri cameraUri;
    private PermissionRequest cameraRequest;

    @Override
    public void onCreate(Bundle state) {
        super.onCreate(state);
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);
        preferences = getSharedPreferences("nura", MODE_PRIVATE);
        String saved = preferences.getString("server", BuildConfig.DEFAULT_SERVER_URL);
        if (saved == null || saved.isBlank()) {
            showSetup();
        } else {
            server = Uri.parse(saved);
            showApp();
        }
    }

    private LinearLayout screen() {
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Color.WHITE);
        root.setOnApplyWindowInsetsListener((view, insets) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
            } else {
                view.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(), insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            }
            return insets;
        });
        setContentView(root);
        return root;
    }

    private TextView text(String value, int size) {
        TextView view = new TextView(this);
        view.setText(value);
        view.setTextSize(size);
        view.setTextColor(Color.rgb(23, 43, 67));
        view.setPadding(0, dp(10), 0, dp(10));
        return view;
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    private void showSetup() {
        if (webView != null) {
            webView.destroy();
            webView = null;
        }
        LinearLayout root = screen();
        LinearLayout form = new LinearLayout(this);
        form.setOrientation(LinearLayout.VERTICAL);
        form.setPadding(dp(24), dp(20), dp(24), dp(20));
        root.addView(form);
        form.addView(text("NURA", 30));
        form.addView(text("Hubungkan ke server NURA", 21));
        form.addView(text("Masukkan alamat server NURA. Untuk demo, gunakan Wi-Fi yang sama dengan laptop dan jalankan server di laptop.", 16));

        EditText address = new EditText(this);
        address.setSingleLine(true);
        address.setInputType(android.text.InputType.TYPE_CLASS_TEXT | android.text.InputType.TYPE_TEXT_VARIATION_URI);
        address.setHint("http://192.168.1.8:8001");
        address.setContentDescription("Alamat server NURA");
        address.setText(preferences.getString("server", BuildConfig.DEFAULT_SERVER_URL));
        form.addView(address);
        TextView status = text("", 15);
        Button connect = new Button(this);
        connect.setText("Hubungkan");
        form.addView(connect);
        form.addView(status);
        connect.setOnClickListener(view -> {
            String input = address.getText().toString().trim();
            try {
                URI parsed = new URI(input);
                if (!("https".equals(parsed.getScheme()) || "http".equals(parsed.getScheme()))
                        || parsed.getHost() == null || parsed.getUserInfo() != null
                        || parsed.getQuery() != null || parsed.getFragment() != null
                        || !(parsed.getPath().isEmpty() || "/".equals(parsed.getPath()))) {
                    throw new IllegalArgumentException();
                }
                server = Uri.parse(parsed.getScheme() + "://" + parsed.getRawAuthority());
            } catch (Exception error) {
                status.setText("Gunakan alamat server lengkap, misalnya http://192.168.1.8:8001");
                return;
            }
            connect.setEnabled(false);
            status.setText("Memeriksa koneksi…");
            String destination = server.toString();
            network.execute(() -> {
                boolean available = false;
                HttpURLConnection connection = null;
                try {
                    connection = (HttpURLConnection) new URL(destination + "/up").openConnection();
                    connection.setConnectTimeout(6000);
                    connection.setReadTimeout(6000);
                    connection.setInstanceFollowRedirects(false);
                    available = connection.getResponseCode() == 200;
                } catch (Exception ignored) {
                    // The setup screen keeps the address available for another attempt.
                } finally {
                    if (connection != null) connection.disconnect();
                }
                boolean success = available;
                runOnUiThread(() -> {
                    if (isFinishing() || isDestroyed()) return;
                    connect.setEnabled(true);
                    if (success) {
                        preferences.edit().putString("server", destination).apply();
                        showApp();
                    } else {
                        status.setText("Server belum dapat dijangkau. Periksa alamat, Wi-Fi, dan server di laptop.");
                    }
                });
            });
        });
    }

    private void showApp() {
        LinearLayout root = screen();
        LinearLayout toolbar = new LinearLayout(this);
        toolbar.setGravity(Gravity.CENTER_VERTICAL);
        toolbar.setPadding(dp(16), 0, dp(8), 0);
        TextView name = text("NURA", 19);
        toolbar.addView(name, new LinearLayout.LayoutParams(0, dp(48), 1));
        Button settings = new Button(this);
        settings.setText("Server");
        settings.setOnClickListener(view -> new AlertDialog.Builder(this)
                .setTitle("Ganti server NURA?")
                .setMessage("Aplikasi akan membuka pengaturan alamat server.")
                .setNegativeButton("Batal", null)
                .setPositiveButton("Ganti", (dialog, which) -> showSetup()).show());
        toolbar.addView(settings);
        root.addView(toolbar);
        ProgressBar loading = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        loading.setMax(100);
        root.addView(loading, new LinearLayout.LayoutParams(-1, dp(3)));

        webView = new WebView(this);
        root.addView(webView, new LinearLayout.LayoutParams(-1, 0, 1));
        webView.getSettings().setJavaScriptEnabled(true);
        webView.getSettings().setDomStorageEnabled(true);
        webView.getSettings().setAllowFileAccess(false);
        webView.getSettings().setAllowContentAccess(true);
        webView.getSettings().setSupportMultipleWindows(true);
        webView.getSettings().setUserAgentString(webView.getSettings().getUserAgentString() + " NuraAndroid/1.0");
        CookieManager.getInstance().setAcceptCookie(true);
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return request.isForMainFrame() && handleNavigation(request.getUrl());
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (!request.isForMainFrame()) return;
                new AlertDialog.Builder(MainActivity.this)
                        .setTitle("Koneksi ke NURA terputus")
                        .setMessage("Pastikan server tetap berjalan dan HP terhubung ke jaringan yang sesuai.")
                        .setNegativeButton("Atur server", (dialog, which) -> showSetup())
                        .setPositiveButton("Coba lagi", (dialog, which) -> view.reload()).show();
            }
        });
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView view, int progress) {
                loading.setProgress(progress);
                loading.setVisibility(progress == 100 ? View.GONE : View.VISIBLE);
            }

            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams parameters) {
                if (!sameServer(Uri.parse(view.getUrl()))) return false;
                cancelFileSelection();
                fileCallback = callback;
                if (parameters.isCaptureEnabled()) {
                    if (checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
                        requestPermissions(new String[]{Manifest.permission.CAMERA}, CAMERA_PERMISSION);
                    } else {
                        takePhoto();
                    }
                } else {
                    chooseFile();
                }
                return true;
            }

            @Override
            public void onPermissionRequest(PermissionRequest request) {
                runOnUiThread(() -> {
                    if (!sameServer(request.getOrigin())
                            || !java.util.Arrays.asList(request.getResources()).contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE)) {
                        request.deny();
                        return;
                    }
                    cameraRequest = request;
                    if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                        request.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
                        cameraRequest = null;
                    } else {
                        requestPermissions(new String[]{Manifest.permission.CAMERA}, WEB_CAMERA_PERMISSION);
                    }
                });
            }

            @Override
            public void onPermissionRequestCanceled(PermissionRequest request) {
                if (cameraRequest == request) cameraRequest = null;
            }

            @Override
            public boolean onCreateWindow(WebView view, boolean dialog, boolean userGesture, android.os.Message result) {
                if (!userGesture) return false;
                WebView popup = new WebView(MainActivity.this);
                popup.setWebViewClient(new WebViewClient() {
                    @Override
                    public void onPageStarted(WebView child, String address, android.graphics.Bitmap favicon) {
                        Uri uri = Uri.parse(address);
                        if ("about".equals(uri.getScheme())) return;
                        child.stopLoading();
                        if (!handleNavigation(uri)) webView.loadUrl(address);
                        child.post(child::destroy);
                    }
                });
                ((WebView.WebViewTransport) result.obj).setWebView(popup);
                result.sendToTarget();
                return true;
            }
        });
        webView.setDownloadListener((url, agent, disposition, mime, length) -> {
            Uri uri = Uri.parse(url);
            if (sameServer(uri) && mime != null && mime.startsWith("application/pdf")) downloadPdf(uri);
        });
        webView.loadUrl(server + "/login");
    }

    private boolean sameServer(Uri uri) {
        if (uri == null || server == null) return false;
        return java.util.Objects.equals(uri.getScheme(), server.getScheme())
                && java.util.Objects.equals(uri.getHost(), server.getHost())
                && uri.getPort() == server.getPort();
    }

    private boolean handleNavigation(Uri uri) {
        String path = uri.getPath() == null ? "" : uri.getPath();
        if (sameServer(uri)) {
            if (path.matches("/pemeriksaan/\\d+/pdf") || path.matches("/user/mental-scan/\\d+/pdf")) {
                downloadPdf(uri);
                return true;
            }
            return false;
        }
        if (java.util.Arrays.asList("https", "http", "geo", "tel", "mailto").contains(uri.getScheme())) {
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, uri));
            } catch (ActivityNotFoundException error) {
                Toast.makeText(this, "Aplikasi pembuka tautan belum tersedia.", Toast.LENGTH_LONG).show();
            }
        }
        return true;
    }

    private void takePhoto() {
        Intent capture = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
        try {
            File directory = new File(getCacheDir(), "camera");
            if (!directory.exists() && !directory.mkdirs()) throw new IllegalStateException();
            File file = File.createTempFile("nura-", ".jpg", directory);
            cameraUri = FileProvider.getUriForFile(this, getPackageName() + ".files", file);
            capture.putExtra(MediaStore.EXTRA_OUTPUT, cameraUri);
            capture.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            capture.setClipData(ClipData.newRawUri("Foto NURA", cameraUri));
            startActivityForResult(capture, FILE_REQUEST);
        } catch (Exception error) {
            cameraUri = null;
            Toast.makeText(this, "Kamera belum dapat dibuka. Pilih foto dari galeri.", Toast.LENGTH_LONG).show();
            chooseFile();
        }
    }

    private void chooseFile() {
        Intent choose = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        choose.addCategory(Intent.CATEGORY_OPENABLE);
        choose.setType("image/*");
        try {
            startActivityForResult(choose, FILE_REQUEST);
        } catch (ActivityNotFoundException error) {
            cancelFileSelection();
            Toast.makeText(this, "Pemilih foto belum tersedia.", Toast.LENGTH_LONG).show();
        }
    }

    private void cancelFileSelection() {
        if (fileCallback != null) fileCallback.onReceiveValue(null);
        fileCallback = null;
        cameraUri = null;
    }

    @Override
    public void onRequestPermissionsResult(int request, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(request, permissions, results);
        boolean granted = results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED;
        if (request == CAMERA_PERMISSION) {
            if (granted) takePhoto();
            else {
                Toast.makeText(this, "Izin kamera ditolak. Anda dapat memilih foto dari galeri.", Toast.LENGTH_LONG).show();
                chooseFile();
            }
        } else if (request == WEB_CAMERA_PERMISSION && cameraRequest != null) {
            if (granted) cameraRequest.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
            else cameraRequest.deny();
            cameraRequest = null;
        }
    }

    @Override
    public void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request != FILE_REQUEST || fileCallback == null) return;
        Uri selected = result == RESULT_OK ? (cameraUri != null ? cameraUri : data == null ? null : data.getData()) : null;
        ValueCallback<Uri[]> callback = fileCallback;
        fileCallback = null;
        cameraUri = null;
        callback.onReceiveValue(selected == null ? null : new Uri[]{selected});
    }

    private void downloadPdf(Uri uri) {
        Toast.makeText(this, "Menyiapkan laporan PDF…", Toast.LENGTH_SHORT).show();
        String cookies = CookieManager.getInstance().getCookie(uri.toString());
        network.execute(() -> {
            HttpURLConnection connection = null;
            try {
                connection = (HttpURLConnection) new URL(uri.toString()).openConnection();
                connection.setConnectTimeout(10000);
                connection.setReadTimeout(30000);
                connection.setInstanceFollowRedirects(false);
                if (cookies != null) connection.setRequestProperty("Cookie", cookies);
                if (connection.getResponseCode() != 200 || connection.getContentType() == null
                        || !connection.getContentType().startsWith("application/pdf")) {
                    throw new IllegalStateException("Silakan masuk kembali sebelum membuka laporan.");
                }
                File directory = new File(getCacheDir(), "reports");
                if (!directory.exists() && !directory.mkdirs()) throw new IllegalStateException();
                File file = File.createTempFile("NURA-laporan-", ".pdf", directory);
                try (InputStream input = connection.getInputStream(); FileOutputStream output = new FileOutputStream(file)) {
                    byte[] buffer = new byte[8192];
                    int read;
                    while ((read = input.read(buffer)) != -1) output.write(buffer, 0, read);
                }
                Uri document = FileProvider.getUriForFile(this, getPackageName() + ".files", file);
                runOnUiThread(() -> openPdf(document));
            } catch (Exception error) {
                runOnUiThread(() -> Toast.makeText(this, "Laporan belum dapat dibuka. Periksa koneksi dan login, lalu coba lagi.", Toast.LENGTH_LONG).show());
            } finally {
                if (connection != null) connection.disconnect();
            }
        });
    }

    private void openPdf(Uri uri) {
        if (isFinishing() || isDestroyed()) return;
        Intent view = new Intent(Intent.ACTION_VIEW).setDataAndType(uri, "application/pdf")
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        if (view.resolveActivity(getPackageManager()) != null) {
            startActivity(Intent.createChooser(view, "Buka laporan NURA"));
            return;
        }
        Intent share = new Intent(Intent.ACTION_SEND).setType("application/pdf")
                .putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        try {
            startActivity(Intent.createChooser(share, "Simpan atau bagikan laporan NURA"));
        } catch (ActivityNotFoundException error) {
            Toast.makeText(this, "Pasang aplikasi pembaca PDF untuk membuka laporan.", Toast.LENGTH_LONG).show();
        }
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }

    @Override
    public void onDestroy() {
        cancelFileSelection();
        if (cameraRequest != null) cameraRequest.deny();
        if (webView != null) webView.destroy();
        network.shutdownNow();
        super.onDestroy();
    }
}
