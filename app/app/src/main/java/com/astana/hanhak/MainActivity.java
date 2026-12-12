package com.astana.hanhak;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.media.MediaPlayer;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.util.Base64;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import com.k2fsa.sherpa.onnx.GeneratedAudio;
import com.k2fsa.sherpa.onnx.OfflineTts;
import com.k2fsa.sherpa.onnx.OfflineTtsConfig;
import com.k2fsa.sherpa.onnx.OfflineTtsKittenModelConfig;
import com.k2fsa.sherpa.onnx.OfflineTtsKokoroModelConfig;
import com.k2fsa.sherpa.onnx.OfflineTtsMatchaModelConfig;
import com.k2fsa.sherpa.onnx.OfflineTtsModelConfig;
import com.k2fsa.sherpa.onnx.OfflineTtsPocketModelConfig;
import com.k2fsa.sherpa.onnx.OfflineTtsSupertonicModelConfig;
import com.k2fsa.sherpa.onnx.OfflineTtsVitsModelConfig;
import com.k2fsa.sherpa.onnx.OfflineTtsZipVoiceModelConfig;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Iterator;
import java.util.Locale;

public class MainActivity extends Activity {

    private WebView web;
    private TextToSpeech tts;
    private volatile boolean ttsReady = false;
    private volatile int langStatus = TextToSpeech.LANG_NOT_SUPPORTED;
    private volatile int zhLangStatus = TextToSpeech.LANG_NOT_SUPPORTED;
    private volatile boolean zhChecked = false;

    // 离线语音（sherpa-onnx + Piper 模型）
    private OfflineTts offlineTts;
    private volatile int offState = 0;      // 0=未开始 1=加载中 2=就绪 -1=失败
    private volatile String offError = "";
    private volatile int offSampleRate = 16000;
    private MediaPlayer player;

    // 中文离线语音（Piper zh_CN-xiao_ya，int8）
    private OfflineTts offlineTtsZh;
    private volatile int zhOffState = 0;
    private volatile String zhOffError = "";
    private volatile int zhOffSampleRate = 22050;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        web = new WebView(this);
        web.setLayoutParams(new ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        // 仅调试包开启 WebView 远程调试，方便在模拟器里验证
        try {
            if ((getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0) {
                WebView.setWebContentsDebuggingEnabled(true);
            }
        } catch (Throwable ignored) {}

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);

        web.setBackgroundColor(0xFFF6F1E8);
        web.setWebViewClient(new WebViewClient());
        web.setWebChromeClient(new WebChromeClient());
        web.addJavascriptInterface(new Bridge(), "AndroidBridge");
        web.loadUrl("file:///android_asset/index.html");
        setContentView(web);

        tts = new TextToSpeech(this, status -> {
            if (status == TextToSpeech.SUCCESS) {
                ttsReady = true;
                langStatus = tts.setLanguage(new Locale("kk", "KZ"));
                tts.setSpeechRate(0.95f);
            }
        });

        // 后台预热离线模型（首次会解压约 44MB，之后直接复用）
        new Thread(() -> {
            try {
                Thread.sleep(800);
            } catch (InterruptedException ignored) {
                return;
            }
            try {
                ensureOffline();
            } catch (Throwable ignored) {
            }
        }).start();
    }

    @Override
    public void onBackPressed() {
        if (web != null && web.canGoBack()) {
            web.goBack();
            return;
        }
        super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        stopPlayback();
        if (tts != null) {
            try { tts.stop(); tts.shutdown(); } catch (Exception ignored) {}
        }
        if (offlineTts != null) {
            try { offlineTts.release(); } catch (Exception ignored) {}
        }
        if (offlineTtsZh != null) {
            try { offlineTtsZh.release(); } catch (Exception ignored) {}
        }
        super.onDestroy();
    }

    /* ---------------- 离线语音 ---------------- */

    private synchronized void ensureOffline() {
        if (offState == 2 && offlineTts != null) return;
        if (offState == 1) return;
        offState = 1;
        try {
            File base = new File(getFilesDir(), "piper");
            File model = new File(base, "kk.onnx");
            File tokens = new File(base, "tokens.txt");
            File dataDir = new File(base, "espeak-ng-data");

            if (!model.exists() || !tokens.exists() || !new File(dataDir, "phontab").exists()) {
                copyAssets("piper", base);
            }

            OfflineTtsVitsModelConfig vits = new OfflineTtsVitsModelConfig(
                    model.getAbsolutePath(), "", tokens.getAbsolutePath(),
                    dataDir.getAbsolutePath(), "", 0.667f, 0.8f, 1.0f);

            OfflineTtsModelConfig mc = new OfflineTtsModelConfig(
                    vits,
                    new OfflineTtsMatchaModelConfig(),
                    new OfflineTtsKokoroModelConfig(),
                    new OfflineTtsZipVoiceModelConfig(),
                    new OfflineTtsKittenModelConfig(),
                    new OfflineTtsPocketModelConfig(),
                    new OfflineTtsSupertonicModelConfig(),
                    2, false, "cpu");

            OfflineTtsConfig cfg = new OfflineTtsConfig(mc, "", "", 1, 0.2f);
            offlineTts = new OfflineTts(null, cfg);
            offSampleRate = offlineTts.sampleRate();
            offState = 2;
        } catch (Throwable t) {
            offError = t.getClass().getSimpleName() + ": " + t.getMessage();
            offState = -1;
        }
    }

    private synchronized void ensureOfflineZh() {
        if (zhOffState == 2 && offlineTtsZh != null) return;
        if (zhOffState == 1) return;
        zhOffState = 1;
        try {
            File base = new File(getFilesDir(), "piper_zh");
            File model = new File(base, "model.onnx");
            File tokens = new File(base, "tokens.txt");
            File lexicon = new File(base, "lexicon.txt");
            File dataDir = new File(getFilesDir(), "piper/espeak-ng-data");

            if (!model.exists() || !tokens.exists() || !lexicon.exists()
                    || !new File(dataDir, "phontab").exists()) {
                if (!new File(dataDir, "phontab").exists()) {
                    copyAssets("piper", new File(getFilesDir(), "piper"));
                }
                copyAssets("piper_zh", base);
            }

            String ruleFsts = new File(base, "phone.fst").getAbsolutePath() + ","
                    + new File(base, "number.fst").getAbsolutePath() + ","
                    + new File(base, "date.fst").getAbsolutePath();

            OfflineTtsVitsModelConfig vits = new OfflineTtsVitsModelConfig(
                    model.getAbsolutePath(), lexicon.getAbsolutePath(), tokens.getAbsolutePath(),
                    dataDir.getAbsolutePath(), "", 0.667f, 0.8f, 1.0f);

            OfflineTtsModelConfig mc = new OfflineTtsModelConfig(
                    vits,
                    new OfflineTtsMatchaModelConfig(),
                    new OfflineTtsKokoroModelConfig(),
                    new OfflineTtsZipVoiceModelConfig(),
                    new OfflineTtsKittenModelConfig(),
                    new OfflineTtsPocketModelConfig(),
                    new OfflineTtsSupertonicModelConfig(),
                    2, false, "cpu");

            OfflineTtsConfig cfg = new OfflineTtsConfig(mc, ruleFsts, "", 1, 0.2f);
            offlineTtsZh = new OfflineTts(null, cfg);
            zhOffSampleRate = offlineTtsZh.sampleRate();
            zhOffState = 2;
        } catch (Throwable t) {
            zhOffError = t.getClass().getSimpleName() + ": " + t.getMessage();
            zhOffState = -1;
        }
    }

    private void copyAssets(String assetPath, File dest) throws Exception {
        String[] items = getAssets().list(assetPath);
        if (items == null || items.length == 0) {
            File parent = dest.getParentFile();
            if (parent != null) parent.mkdirs();
            try (InputStream in = getAssets().open(assetPath);
                 OutputStream out = new FileOutputStream(dest)) {
                byte[] buf = new byte[65536];
                int n;
                while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            }
            return;
        }
        dest.mkdirs();
        for (String name : items) {
            copyAssets(assetPath + "/" + name, new File(dest, name));
        }
    }

    private void stopPlayback() {
        if (player != null) {
            try { player.stop(); } catch (Exception ignored) {}
            try { player.release(); } catch (Exception ignored) {}
            player = null;
        }
    }

    private void playFile(File f) {
        stopPlayback();
        try {
            player = new MediaPlayer();
            player.setDataSource(f.getAbsolutePath());
            player.prepare();
            player.start();
            player.setOnCompletionListener(mp -> stopPlayback());
        } catch (Exception e) {
            toast("播放失败：" + e.getMessage());
        }
    }

    private void toast(final String msg) {
        runOnUiThread(() -> Toast.makeText(MainActivity.this, msg, Toast.LENGTH_SHORT).show());
    }

    private class Bridge {

        @JavascriptInterface
        public String ttsStatus() {
            JSONObject o = new JSONObject();
            try {
                boolean avail = langStatus == TextToSpeech.LANG_AVAILABLE
                        || langStatus == TextToSpeech.LANG_COUNTRY_AVAILABLE
                        || langStatus == TextToSpeech.LANG_COUNTRY_VAR_AVAILABLE;
                o.put("ready", ttsReady);
                o.put("available", avail);
                o.put("code", langStatus);
            } catch (Exception ignored) {}
            return o.toString();
        }

        @JavascriptInterface
        public void speak(String text, float rate) {
            if (tts == null || !ttsReady || text == null) return;
            try {
                tts.setSpeechRate(rate <= 0 ? 0.95f : rate);
                tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "hanhak");
            } catch (Exception ignored) {}
        }

        @JavascriptInterface
        public String zhStatus() {
            JSONObject o = new JSONObject();
            try {
                if (!zhChecked && ttsReady) {
                    zhLangStatus = tts.setLanguage(Locale.SIMPLIFIED_CHINESE);
                    zhChecked = true;
                }
                boolean avail = zhLangStatus == TextToSpeech.LANG_AVAILABLE
                        || zhLangStatus == TextToSpeech.LANG_COUNTRY_AVAILABLE
                        || zhLangStatus == TextToSpeech.LANG_COUNTRY_VAR_AVAILABLE;
                o.put("ready", ttsReady);
                o.put("available", avail);
                o.put("code", zhLangStatus);
            } catch (Exception ignored) {}
            return o.toString();
        }

        @JavascriptInterface
        public void speakZh(String text, float rate) {
            if (tts == null || !ttsReady || text == null) return;
            try {
                zhLangStatus = tts.setLanguage(Locale.SIMPLIFIED_CHINESE);
                zhChecked = true;
                tts.setSpeechRate(rate <= 0 ? 1.0f : rate);
                tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "hanhak-zh");
            } catch (Exception ignored) {}
        }

        @JavascriptInterface
        public String zhOfflineStatus() {
            JSONObject o = new JSONObject();
            try {
                o.put("state", zhOffState);
                o.put("error", zhOffError);
                o.put("sampleRate", zhOffSampleRate);
            } catch (Exception ignored) {}
            return o.toString();
        }

        @JavascriptInterface
        public void zhOfflineSpeak(final String text, final float speed) {
            if (text == null || text.trim().isEmpty()) return;
            new Thread(() -> {
                try {
                    if (zhOffState == -1) zhOffState = 0;   // 允许重试
                    ensureOfflineZh();
                    if (zhOffState != 2 || offlineTtsZh == null) {
                        toast("中文离线语音加载失败：" + zhOffError);
                        return;
                    }
                    long t0 = System.currentTimeMillis();
                    GeneratedAudio audio = offlineTtsZh.generate(text, 0, speed <= 0 ? 1.0f : speed);
                    File wav = new File(getCacheDir(), "tts_zh.wav");
                    if (!audio.save(wav.getAbsolutePath())) {
                        toast("中文合成失败：写文件出错");
                        return;
                    }
                    long ms = System.currentTimeMillis() - t0;
                    if (ms > 1500) toast("合成用了 " + (ms / 1000.0) + " 秒");
                    runOnUiThread(() -> playFile(wav));
                } catch (Throwable t) {
                    toast("中文合成失败：" + t.getMessage());
                }
            }).start();
        }

        @JavascriptInterface
        public void stopSpeak() {            if (tts != null) {
                try { tts.stop(); } catch (Exception ignored) {}
            }
            stopPlayback();
        }

        @JavascriptInterface
        public String offlineStatus() {
            JSONObject o = new JSONObject();
            try {
                o.put("state", offState);
                o.put("error", offError);
                o.put("sampleRate", offSampleRate);
            } catch (Exception ignored) {}
            return o.toString();
        }

        @JavascriptInterface
        public void offlineSpeak(final String text, final float speed) {
            if (text == null || text.trim().isEmpty()) return;
            new Thread(() -> {
                try {
                    if (offState == -1) offState = 0;   // 允许重试
                    ensureOffline();
                    if (offState != 2 || offlineTts == null) {
                        toast("离线语音加载失败：" + offError);
                        return;
                    }
                    long t0 = System.currentTimeMillis();
                    GeneratedAudio audio = offlineTts.generate(text, 0, speed <= 0 ? 1.0f : speed);
                    File wav = new File(getCacheDir(), "tts_offline.wav");
                    if (!audio.save(wav.getAbsolutePath())) {
                        toast("离线合成失败：写文件出错");
                        return;
                    }
                    long ms = System.currentTimeMillis() - t0;
                    if (ms > 1500) toast("合成用了 " + (ms / 1000.0) + " 秒");
                    runOnUiThread(() -> playFile(wav));
                } catch (Throwable t) {
                    toast("离线合成失败：" + t.getMessage());
                }
            }).start();
        }

        @JavascriptInterface
        public void offlineStop() {
            stopPlayback();
        }

        @JavascriptInterface
        public String httpPost(String url, String headersJson, String body) {
            return request(url, headersJson, body, false);
        }

        /** 异步版：后台线程发请求，完成后回调 JS，避免等接口时界面卡死 */
        @JavascriptInterface
        public void httpPostAsync(final String url, final String headersJson, final String body, final String cbId) {
            new Thread(() -> {
                final String raw = request(url, headersJson, body, false);
                final String js = "window.__httpDone&&window.__httpDone("
                        + JSONObject.quote(cbId) + "," + JSONObject.quote(raw) + ")";
                runOnUiThread(() -> {
                    if (web != null) web.evaluateJavascript(js, null);
                });
            }, "hanhak-http").start();
        }

        @JavascriptInterface
        public String httpPostBinary(String url, String headersJson, String body) {
            return request(url, headersJson, body, true);
        }

        @JavascriptInterface
        public void toastMsg(String msg) {
            toast(msg);
        }

        @JavascriptInterface
        public void toast(String msg) {
            MainActivity.this.toast(msg);
        }

        @JavascriptInterface
        public void copy(String text) {
            try {
                ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                cm.setPrimaryClip(ClipData.newPlainText("hanhak", text));
                toast("已复制");
            } catch (Exception e) {
                toast("复制失败");
            }
        }

        @JavascriptInterface
        public void share(String text) {
            try {
                Intent i = new Intent(Intent.ACTION_SEND);
                i.setType("text/plain");
                i.putExtra(Intent.EXTRA_TEXT, text);
                startActivity(Intent.createChooser(i, "分享"));
            } catch (Exception e) {
                toast("无法分享");
            }
        }

        @JavascriptInterface
        public void openTtsSettings() {
            try {
                startActivity(new Intent("com.android.settings.TTS_SETTINGS"));
            } catch (Exception e) {
                toast("打不开系统语音设置");
            }
        }
    }

    private String request(String urlStr, String headersJson, String body, boolean binary) {
        JSONObject out = new JSONObject();
        HttpURLConnection conn = null;
        try {
            URL u = new URL(urlStr);
            conn = (HttpURLConnection) u.openConnection();
            conn.setRequestMethod("POST");
            conn.setConnectTimeout(12000);
            conn.setReadTimeout(60000);
            conn.setDoOutput(true);
            conn.setRequestProperty("User-Agent", "HanHak/1.0 (Android)");

            JSONObject h = new JSONObject(headersJson == null ? "{}" : headersJson);
            Iterator<String> it = h.keys();
            while (it.hasNext()) {
                String k = it.next();
                conn.setRequestProperty(k, h.optString(k));
            }

            byte[] payload = body == null ? new byte[0] : body.getBytes(StandardCharsets.UTF_8);
            conn.setFixedLengthStreamingMode(payload.length);
            try (OutputStream os = conn.getOutputStream()) {
                os.write(payload);
                os.flush();
            }

            int code = conn.getResponseCode();
            InputStream is = code >= 400 ? conn.getErrorStream() : conn.getInputStream();
            byte[] data = readAll(is);

            out.put("status", code);
            if (binary) {
                out.put("base64", Base64.encodeToString(data, Base64.NO_WRAP));
            } else {
                out.put("body", new String(data, StandardCharsets.UTF_8));
            }
        } catch (Exception e) {
            try {
                out.put("error", e.getClass().getSimpleName() + ": " + e.getMessage());
            } catch (Exception ignored) {}
        } finally {
            if (conn != null) conn.disconnect();
        }
        return out.toString();
    }

    private byte[] readAll(InputStream is) throws Exception {
        if (is == null) return new byte[0];
        ByteArrayOutputStream bos = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int n;
        while ((n = is.read(buf)) > 0) bos.write(buf, 0, n);
        is.close();
        return bos.toByteArray();
    }
}
