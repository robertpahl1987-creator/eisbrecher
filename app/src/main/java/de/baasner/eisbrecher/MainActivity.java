package de.baasner.eisbrecher;

import android.app.Activity;
import android.app.AlarmManager;
import android.app.AlertDialog;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.pm.PackageManager;
import android.app.ProgressDialog;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.speech.tts.TextToSpeech;
import java.util.Locale;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebViewClient;

import androidx.webkit.WebViewAssetLoader;
import android.widget.Toast;

import androidx.core.content.FileProvider;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

public class MainActivity extends Activity {
    private static final String RELEASES =
            "https://api.github.com/repos/robertpahl1987-creator/eisbrecher/releases/latest";
    private static final int REQ_INSTALL = 42;

    private WebView web;
    private TextToSpeech tts;
    private boolean ttsOk = false;
    private String pendingUrl;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#1b2a12"));
        web.setLayerType(View.LAYER_TYPE_HARDWARE, null);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);   // Spielstand (localStorage)
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        // Spiel über eine https-Adresse laden, damit 3D-Module (Three.js) funktionieren
        // Grafik-Datenpaket liegt nach dem einmaligen Download im App-Speicher (files/pak)
        File pakDir = new File(getFilesDir(), "pak"); pakDir.mkdirs();
        File pak4Dir = new File(getFilesDir(), "pak4k"); pak4Dir.mkdirs();
        final WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/pak/", new WebViewAssetLoader.InternalStoragePathHandler(this, pakDir))
                .addPathHandler("/assets/pak4k/", new WebViewAssetLoader.InternalStoragePathHandler(this, pak4Dir))
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this)).build();
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return loader.shouldInterceptRequest(request.getUrl());
            }
        });
        web.addJavascriptInterface(new Bridge(), "Android");
        setContentView(web);
        web.loadUrl("https://appassets.androidplatform.net/assets/index.html");
        checkUpdate(false);
        // Erlaubnis für Benachrichtigungen (Android 13+) einmal beim Start erfragen
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED)
            requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 7);
        // Sprachausgabe für Kapitän Jansen
        tts = new TextToSpeech(this, status -> {
            if (status == TextToSpeech.SUCCESS) { tts.setLanguage(Locale.GERMAN); tts.setPitch(0.85f); tts.setSpeechRate(1.05f); ttsOk = true; }
        });
    }

    @Override
    protected void onDestroy() { if (tts != null) tts.shutdown(); super.onDestroy(); }

    /** Schnittstelle zwischen Spiel und App */
    public class Bridge {
        @JavascriptInterface public String version() { return versionName(); }
        @JavascriptInterface public String isTest() { return BuildConfig.IS_TEST ? "true" : "false"; }
        @JavascriptInterface public void speak(String text) { if (ttsOk) tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "kapitaen"); }
        @JavascriptInterface public void notify(int id, int delaySec, String title, String text) { runOnUiThread(() -> schedule(id, delaySec, title, text)); }
        @JavascriptInterface public void cancelAll() { runOnUiThread(MainActivity.this::cancelAllNotifications); }
        @JavascriptInterface public void checkUpdate() { runOnUiThread(() -> MainActivity.this.checkUpdate(true)); }
        @JavascriptInterface public String pakVersion() { return pakVer("pak"); }
        @JavascriptInterface public String pakVersionOf(String name) { return pakVer(name); }
        @JavascriptInterface public void pakDownload(String url, String ver) { MainActivity.this.pakDownload(url, ver, "pak"); }
        @JavascriptInterface public void pakDownloadTo(String url, String ver, String name) { if ("pak".equals(name) || "pak4k".equals(name)) MainActivity.this.pakDownload(url, ver, name); }
        @JavascriptInterface public void pakDelete(String name) { if ("pak4k".equals(name)) { rmrf(new File(getFilesDir(), name)); new File(getFilesDir(), name).mkdirs(); } }
        @JavascriptInterface public String freeMB() { return String.valueOf(getFilesDir().getUsableSpace() / 1048576L); }
    }

    // ---------- Grafik-Datenpaket (einmaliger Download, danach offline) ----------
    private volatile boolean pakBusy = false;
    private String pakVer(String name) {
        try { File f = new File(new File(getFilesDir(), name), ".ver"); if (!f.exists()) return ""; return read(new java.io.FileInputStream(f)).trim(); }
        catch (Exception e) { return ""; }
    }
    private long lastJs = 0;
    private void js(final String code, boolean force) {
        long now = System.currentTimeMillis(); if (!force && now - lastJs < 200) return; lastJs = now;
        runOnUiThread(() -> web.evaluateJavascript(code, null));
    }
    private static void rmrf(File f) { if (f.isDirectory()) { File[] l = f.listFiles(); if (l != null) for (File c : l) rmrf(c); } f.delete(); }
    private void pakDownload(final String url, final String ver, final String name) {
        if (pakBusy) return; pakBusy = true;
        new Thread(() -> {
            File zip = new File(getCacheDir(), name + "-" + ver + ".zip");
            try {
                // alte, halbe Downloads anderer Versionen aufräumen
                File[] old = getCacheDir().listFiles(); if (old != null) for (File o : old) if (o.getName().startsWith(name + "-") && !o.equals(zip)) o.delete();
                long have = zip.exists() ? zip.length() : 0, total = -1;
                HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
                c.setInstanceFollowRedirects(true); c.setConnectTimeout(20000); c.setReadTimeout(60000);
                if (have > 0) c.setRequestProperty("Range", "bytes=" + have + "-");
                int code = c.getResponseCode();
                if (code == 416) { have = zip.length(); total = have; }
                else {
                    if (code != 200 && code != 206) throw new IOException("HTTP " + code);
                    boolean append = code == 206; if (!append) have = 0;
                    long len = c.getContentLengthLong(); total = len > 0 ? len + have : -1;
                    InputStream in = c.getInputStream(); OutputStream out = new FileOutputStream(zip, append);
                    byte[] buf = new byte[65536]; int n; long done = have;
                    while ((n = in.read(buf)) > 0) { out.write(buf, 0, n); done += n; if (total > 0) js("window.onPak&&onPak(" + (done * 0.9 / total) + ",'laden'," + done + "," + total + ")", false); }
                    out.close(); in.close();
                }
                // entpacken
                File neu = new File(getFilesDir(), name + "_neu"); rmrf(neu); neu.mkdirs();
                String base = neu.getCanonicalPath() + File.separator;
                java.util.zip.ZipFile zf = new java.util.zip.ZipFile(zip); int cnt = zf.size(), k = 0;
                java.util.Enumeration<? extends java.util.zip.ZipEntry> en = zf.entries();
                while (en.hasMoreElements()) {
                    java.util.zip.ZipEntry e = en.nextElement(); File t = new File(neu, e.getName());
                    if (!t.getCanonicalPath().startsWith(base)) continue; // Schutz vor falschen Pfaden
                    if (e.isDirectory()) { t.mkdirs(); continue; }
                    t.getParentFile().mkdirs(); InputStream in = zf.getInputStream(e); OutputStream out = new FileOutputStream(t);
                    byte[] buf = new byte[65536]; int n; while ((n = in.read(buf)) > 0) out.write(buf, 0, n); out.close(); in.close();
                    k++; js("window.onPak&&onPak(" + (0.9 + 0.1 * k / cnt) + ",'entpacken',0,0)", false);
                }
                zf.close();
                File pak = new File(getFilesDir(), name); rmrf(pak);
                if (!neu.renameTo(pak)) throw new IOException("Umbenennen fehlgeschlagen");
                FileOutputStream vo = new FileOutputStream(new File(pak, ".ver")); vo.write(ver.getBytes("UTF-8")); vo.close();
                zip.delete();
                js("window.onPak&&onPak(1,'fertig',0,0)", true);
            } catch (Exception e) {
                js("window.onPak&&onPak(-1,'fehler',0,0)", true);
            } finally { pakBusy = false; }
        }).start();
    }

    // ---------- Benachrichtigungen ----------
    private PendingIntent notifyIntent(int id, String title, String text) {
        Intent i = new Intent(this, NotifyReceiver.class);
        i.putExtra("id", id); i.putExtra("title", title); i.putExtra("text", text);
        return PendingIntent.getBroadcast(this, id, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    private void schedule(int id, int delaySec, String title, String text) {
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 7);
            return;
        }
        NotifyReceiver.ensureChannel(this);
        AlarmManager am = (AlarmManager) getSystemService(ALARM_SERVICE);
        am.set(AlarmManager.RTC_WAKEUP, System.currentTimeMillis() + delaySec * 1000L, notifyIntent(id, title, text));
    }

    private void cancelAllNotifications() {
        AlarmManager am = (AlarmManager) getSystemService(ALARM_SERVICE);
        for (int id = 1; id <= 9; id++) am.cancel(notifyIntent(id, "", ""));
        ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).cancelAll();
    }

    private int versionCode() {
        try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionCode; }
        catch (Exception e) { return 0; }
    }

    private String versionName() {
        try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; }
        catch (Exception e) { return "?"; }
    }

    private void toast(String t) { Toast.makeText(this, t, Toast.LENGTH_LONG).show(); }

    private static String read(InputStream in) throws IOException {
        BufferedReader r = new BufferedReader(new InputStreamReader(in, "UTF-8"));
        StringBuilder sb = new StringBuilder();
        String line;
        while ((line = r.readLine()) != null) sb.append(line);
        r.close();
        return sb.toString();
    }

    /** Fragt bei GitHub nach der neuesten Version (Test-App und Spiel holen jeweils ihre eigene APK) */
    private void checkUpdate(final boolean manual) {
        new Thread(() -> {
            try {
                HttpURLConnection c = (HttpURLConnection) new URL(RELEASES).openConnection();
                c.setRequestProperty("Accept", "application/vnd.github+json");
                c.setConnectTimeout(8000);
                c.setReadTimeout(8000);
                if (c.getResponseCode() != 200) throw new IOException("HTTP " + c.getResponseCode());
                JSONObject j = new JSONObject(read(c.getInputStream()));
                final String tag = j.getString("tag_name");
                String[] parts = tag.replace("v", "").split("\\.");
                final int code = 100 + Integer.parseInt(parts[parts.length - 1]);
                JSONArray assets = j.getJSONArray("assets");
                String url = null;
                for (int i = 0; i < assets.length(); i++) {
                    JSONObject a = assets.getJSONObject(i);
                    if (a.getString("name").equals(BuildConfig.APK_NAME)) url = a.getString("browser_download_url");
                }
                final String apk = url;
                runOnUiThread(() -> {
                    if (apk != null && code > versionCode()) askUpdate(tag, apk);
                    else if (manual) toast("Du hast die neueste Version (" + versionName() + ")");
                });
            } catch (Exception e) {
                if (manual) runOnUiThread(() -> toast("Update-Prüfung fehlgeschlagen. Bist du online?"));
            }
        }).start();
    }

    private void askUpdate(String tag, String url) {
        new AlertDialog.Builder(this)
                .setTitle("Neue Version " + tag)
                .setMessage("Es gibt ein Update für den Waldbaron. Jetzt installieren? Dein Spielstand bleibt erhalten.")
                .setPositiveButton("Installieren", (d, w) -> startDownload(url))
                .setNegativeButton("Später", null)
                .show();
    }

    private void startDownload(String url) {
        if (Build.VERSION.SDK_INT >= 26 && !getPackageManager().canRequestPackageInstalls()) {
            pendingUrl = url;
            toast("Bitte erlaube einmalig das Installieren von Updates.");
            startActivityForResult(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:" + getPackageName())), REQ_INSTALL);
            return;
        }
        download(url);
    }

    @SuppressWarnings("deprecation")
    private void download(final String url) {
        final ProgressDialog pd = new ProgressDialog(this);
        pd.setTitle("Update wird geladen");
        pd.setProgressStyle(ProgressDialog.STYLE_HORIZONTAL);
        pd.setMax(100);
        pd.setCancelable(false);
        pd.show();
        new Thread(() -> {
            try {
                File f = new File(getCacheDir(), "update.apk");
                HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
                c.setInstanceFollowRedirects(true);
                c.setConnectTimeout(15000);
                c.setReadTimeout(30000);
                final int total = c.getContentLength();
                InputStream in = c.getInputStream();
                OutputStream out = new FileOutputStream(f);
                byte[] buf = new byte[16384];
                int n; long done = 0;
                while ((n = in.read(buf)) > 0) {
                    out.write(buf, 0, n);
                    done += n;
                    if (total > 0) { final int p = (int) (done * 100 / total); runOnUiThread(() -> pd.setProgress(p)); }
                }
                out.close();
                in.close();
                runOnUiThread(() -> { pd.dismiss(); install(f); });
            } catch (Exception e) {
                runOnUiThread(() -> { pd.dismiss(); toast("Download fehlgeschlagen"); });
            }
        }).start();
    }

    private void install(File f) {
        Uri uri = FileProvider.getUriForFile(this, getPackageName() + ".files", f);
        Intent i = new Intent(Intent.ACTION_VIEW);
        i.setDataAndType(uri, "application/vnd.android.package-archive");
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        startActivity(i);
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req == REQ_INSTALL && pendingUrl != null && Build.VERSION.SDK_INT >= 26
                && getPackageManager().canRequestPackageInstalls()) {
            String u = pendingUrl;
            pendingUrl = null;
            download(u);
        }
    }

    @Override protected void onPause() { web.evaluateJavascript("window.saveNow && window.saveNow()", null); web.onPause(); super.onPause(); }
    @Override protected void onStop() { web.evaluateJavascript("window.saveNow && window.saveNow()", null); super.onStop(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); }

    @Override
    public void onBackPressed() {
        // Zurück-Taste schließt zuerst ein offenes Menü im Spiel
        web.evaluateJavascript("window.closeTopSheet && window.closeTopSheet()", v -> {
            if (!"true".equals(v)) MainActivity.super.onBackPressed();
        });
    }
}
