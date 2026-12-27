package com.karadeniz.paramnerede;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ContentValues;
import android.content.Intent;
import android.database.Cursor;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
import android.util.AtomicFile;
import android.util.Base64;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import androidx.core.content.FileProvider;

import org.json.JSONArray;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Map;

/** Web arayüzünü APK içinden gösterir; paylaşma, dosya seçme ve kaydetmeyi Android'e bağlar. */
public class MainActivity extends Activity {
    private static final String KOK = "https://appassets.androidplatform.net/";
    private static final int DOSYA_SEC = 1;

    private WebView web;
    private FrameLayout cerceve;
    private ValueCallback<Uri[]> secim;
    private Guncelleyici guncelleyici;
    private volatile String guncelDurum = ""; // sayfa yüklenmeden gelen son durum
    private volatile Uri gelen; // Paylaş ile gelen, henüz okunmamış dosya

    @Override
    protected void onCreate(Bundle durum) {
        super.onCreate(durum);
        dizinTemizle();
        if (durum == null) gelenKaydet(getIntent());

        web = new WebView(this);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setBlockNetworkLoads(true); // sayfa internete çıkamaz; dosyalar APK içinden gelir
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(false);
        web.addJavascriptInterface(new Kopru(), "Android");
        web.setWebViewClient(new Istemci());
        web.setWebChromeClient(new Krom());

        web.setBackgroundColor(0); // yüklenirken beyaz parlamasın

        cerceve = new FrameLayout(this);
        cerceve.setBackgroundResource(R.color.ana);
        cerceve.addView(web);
        if (Build.VERSION.SDK_INT >= 30) {
            cerceve.setOnApplyWindowInsetsListener((v, i) -> {
                Insets b = i.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(b.left, b.top, b.right, b.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        setContentView(cerceve);
        web.loadUrl(KOK + "index.html");

        guncelleyici = new Guncelleyici(this, (asama, mesaj, yuzde) -> {
            guncelDurum = new JSONArray().put(asama.name()).put(mesaj).put(yuzde).toString();
            web.evaluateJavascript("window.guncelleme && window.guncelleme(" + guncelDurum + ")", null);
        });
    }

    @Override
    protected void onResume() {
        super.onResume();
        guncelleyici.bak();
    }

    /** Geri tuşunu önce sayfa kullanır (pencere, ayrıntı ekranı); kullanmazsa uygulamadan çıkılır. */
    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        web.evaluateJavascript("!!(window.geri && window.geri())", s -> {
            if (!"true".equals(s)) super.onBackPressed();
        });
    }

    @Override
    protected void onDestroy() {
        guncelleyici.kapat();
        super.onDestroy();
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        setIntent(i);
        if (gelenKaydet(i)) web.evaluateJavascript("window.gelenAl && window.gelenAl()", null);
    }

    private boolean gelenKaydet(Intent i) {
        if (i == null || !Intent.ACTION_SEND.equals(i.getAction())) return false;
        if ((i.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return false;
        Uri u = i.getParcelableExtra(Intent.EXTRA_STREAM);
        // Yalnız content://: başka uygulama file:// ile kendi özel dosyalarımızı açtıramasın.
        if (u == null || !"content".equals(u.getScheme()) || (getPackageName() + ".dosya").equals(u.getAuthority())) return false;
        gelen = u;
        return true;
    }

    private File paylasDizini() {
        File d = new File(getCacheDir(), "paylas");
        d.mkdirs();
        return d;
    }

    private void dizinTemizle() {
        File[] eski = paylasDizini().listFiles();
        if (eski != null) for (File f : eski) f.delete();
    }

    private String dosyaAdi(Uri u) {
        try (Cursor c = getContentResolver().query(u, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (c != null && c.moveToFirst() && c.getString(0) != null) return c.getString(0);
        } catch (RuntimeException ignored) { }
        return "dosya";
    }

    private class Istemci extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest istek) {
            Uri u = istek.getUrl();
            if (!u.toString().startsWith(KOK)) return null;
            String yol = u.getPath().substring(1);
            try {
                if (yol.equals("gelen")) return gelenYanit();
                return yanit(tur(yol), getAssets().open("www/" + yol), Map.of());
            } catch (IOException | RuntimeException h) {
                return new WebResourceResponse("text/plain", "utf-8", 404, "Yok", Map.of(), new ByteArrayInputStream(new byte[0]));
            }
        }

        private WebResourceResponse gelenYanit() throws IOException {
            Uri u = gelen;
            gelen = null;
            if (u == null) throw new IOException("yok");
            String tip = getContentResolver().getType(u);
            InputStream veri = getContentResolver().openInputStream(u);
            if (veri == null) throw new IOException("açılamadı");
            return yanit(tip == null ? "application/octet-stream" : tip, veri, Map.of("X-Ad", Uri.encode(dosyaAdi(u))));
        }

        private WebResourceResponse yanit(String tip, InputStream veri, Map<String, String> baslik) {
            return new WebResourceResponse(tip, tip.startsWith("text/") ? "utf-8" : null, 200, "OK", baslik, veri);
        }

        private String tur(String yol) {
            if (yol.endsWith(".html")) return "text/html";
            if (yol.endsWith(".js") || yol.endsWith(".mjs")) return "text/javascript";
            if (yol.endsWith(".css")) return "text/css";
            if (yol.endsWith(".json")) return "application/json";
            if (yol.endsWith(".png")) return "image/png";
            return "application/octet-stream";
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest istek) {
            if (istek.getUrl().toString().startsWith(KOK)) return false;
            if ("https".equals(istek.getUrl().getScheme())) {
                try { startActivity(new Intent(Intent.ACTION_VIEW, istek.getUrl())); } catch (ActivityNotFoundException ignored) { }
            }
            return true;
        }
    }

    private class Krom extends WebChromeClient {
        @Override
        public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> geri, FileChooserParams p) {
            if (secim != null) secim.onReceiveValue(null);
            secim = geri;
            Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
            // Yedek dosyasının (.pnyedek) MIME türü belirsizdir; orada süzme yapılmaz.
            if (Arrays.asList(p.getAcceptTypes()).contains("application/pdf"))
                i.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"application/pdf", "image/*"});
            try {
                startActivityForResult(i, DOSYA_SEC);
            } catch (ActivityNotFoundException h) {
                secim = null;
                return false;
            }
            return true;
        }
    }

    @Override
    protected void onActivityResult(int istek, int sonuc, Intent veri) {
        super.onActivityResult(istek, sonuc, veri);
        if (istek != DOSYA_SEC || secim == null) return;
        secim.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(sonuc, veri));
        secim = null;
    }

    /** JavaScript tarafından çağrılır; true = başarılı. */
    private class Kopru {
        private final AtomicFile veri = new AtomicFile(new File(getFilesDir(), "veri.json"));

        /** Kayıt yoksa "", okunamazsa JSON olmayan "!" döner. */
        @JavascriptInterface
        public synchronized String veriOku() {
            try {
                return new String(veri.readFully(), StandardCharsets.UTF_8);
            } catch (java.io.FileNotFoundException h) {
                return "";
            } catch (IOException h) {
                return "!";
            }
        }

        /** Google yedeğinin son alındığı an (ms); hiç alınmadıysa "". */
        @JavascriptInterface
        public String googleYedek() {
            try {
                return new String(new AtomicFile(new File(getFilesDir(), YedekAjani.DOSYA)).readFully(), StandardCharsets.US_ASCII);
            } catch (IOException h) {
                return "";
            }
        }

        @JavascriptInterface
        public synchronized boolean veriYaz(String json) {
            FileOutputStream o = null;
            try {
                o = veri.startWrite();
                o.write(json.getBytes(StandardCharsets.UTF_8));
                veri.finishWrite(o);
                return true;
            } catch (IOException h) {
                if (o != null) veri.failWrite(o);
                return false;
            }
        }

        @JavascriptInterface
        public boolean dosyaPaylas(String ad, String tip, String b64) {
            try {
                File f = new File(paylasDizini(), new File(ad).getName());
                try (OutputStream o = new FileOutputStream(f)) { o.write(Base64.decode(b64, Base64.DEFAULT)); }
                Uri u = FileProvider.getUriForFile(MainActivity.this, getPackageName() + ".dosya", f);
                Intent i = new Intent(Intent.ACTION_SEND).setType(tip).putExtra(Intent.EXTRA_STREAM, u)
                        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                i.setClipData(ClipData.newRawUri(ad, u));
                runOnUiThread(() -> startActivity(Intent.createChooser(i, null)));
                return true;
            } catch (IOException | RuntimeException h) {
                return false;
            }
        }

        @JavascriptInterface
        public boolean dosyaIndir(String ad, String tip, String b64) {
            ContentValues d = new ContentValues();
            d.put(MediaStore.MediaColumns.DISPLAY_NAME, ad);
            d.put(MediaStore.MediaColumns.MIME_TYPE, tip);
            d.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
            try {
                Uri u = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, d);
                if (u == null) return false;
                try (OutputStream o = getContentResolver().openOutputStream(u)) { o.write(Base64.decode(b64, Base64.DEFAULT)); }
                return true;
            } catch (IOException | RuntimeException h) {
                return false;
            }
        }

        @JavascriptInterface
        public String guncelDurum() {
            return guncelDurum;
        }

        /** Hazırsa kurar, değilse yeni sürüme bakar. */
        @JavascriptInterface
        public void guncelle() {
            runOnUiThread(() -> guncelleyici.dokun());
        }

        /** Durum ve gezinme çubuğu arka planını sayfanın temasına uydurur. */
        @JavascriptInterface
        public void temaRengi(boolean koyu) {
            runOnUiThread(() -> {
                cerceve.setBackgroundColor(koyu ? 0xFF101A18 : 0xFFEEF2F0);
                int acik = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                getWindow().getDecorView().setSystemUiVisibility(koyu ? 0 : acik);
            });
        }

        @JavascriptInterface
        public void metinPaylas(String metin) {
            Intent i = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, metin);
            runOnUiThread(() -> startActivity(Intent.createChooser(i, null)));
        }
    }
}
