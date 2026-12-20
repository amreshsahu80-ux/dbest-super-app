package com.dbest4u.app;

import android.Manifest;
import android.graphics.Color;
import android.os.Build;
import android.view.WindowManager;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.speech.RecognizerIntent;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.widget.FrameLayout;
import android.webkit.GeolocationPermissions;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.PermissionRequest;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.activity.ComponentActivity;
import androidx.activity.OnBackPressedCallback;
import androidx.annotation.NonNull;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import org.json.JSONObject;
import java.util.ArrayList;
import java.util.Locale;
import java.util.UUID;

public class MainActivity extends ComponentActivity {
    private static final String HOME = "com.dbest4u.partner".equals(BuildConfig.APPLICATION_ID)
        ? "https://dbest4u.com/partner" : "https://dbest4u.com/";
    // Bump with each release that must discard a previously saved WebView page or stale Genie scripts.
    private static final int WEBVIEW_CACHE_SCHEMA = 13;
    private static final int LOCATION_REQUEST = 1001;
    private static final int FILE_REQUEST = 1002;
    private static final int AUDIO_REQUEST = 1003;
    private static final int VOICE_PERMISSION_REQUEST = 1004;
    private static final int VOICE_RESULT_REQUEST = 1005;
    private WebView webView;
    private NativePushController nativePush;
    private ValueCallback<Uri[]> fileCallback;
    private GeolocationPermissions.Callback geoCallback;
    private String geoOrigin;
    private PermissionRequest audioPermissionRequest;
    private String pendingVoiceLocale = "en-IN";
    private TextToSpeech textToSpeech;
    private boolean textToSpeechReady = false;
    private String pendingSpeechText;
    private String pendingSpeechLocale = "en-IN";

    @Override protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // Android 15+ enforces edge-to-edge for modern targets. Fit the content
        // to the actual system bars, display cutout and keyboard on every device.
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarColor(Color.TRANSPARENT);
        if (Build.VERSION.SDK_INT >= 29) getWindow().setNavigationBarContrastEnforced(false);
        getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
        WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        bars.setAppearanceLightStatusBars(true);
        bars.setAppearanceLightNavigationBars(true);
        webView = new WebView(this);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.WHITE);
        ViewCompat.setOnApplyWindowInsetsListener(root, (view, insets) -> {
            Insets safe = insets.getInsets(WindowInsetsCompat.Type.systemBars() |
                WindowInsetsCompat.Type.displayCutout());
            Insets ime = insets.getInsets(WindowInsetsCompat.Type.ime());
            view.setPadding(safe.left, safe.top, safe.right, Math.max(safe.bottom, ime.bottom));
            return WindowInsetsCompat.CONSUMED;
        });
        root.addView(webView, new FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        setContentView(root);
        ViewCompat.requestApplyInsets(root);
        DbestAlertChannel.ensure(this);
        nativePush = new NativePushController(this, root, webView);
        nativePush.refreshVisibility();

        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setGeolocationEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setMediaPlaybackRequiresUserGesture(false);

        webView.setWebViewClient(new WebViewClient() {
            @Override public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                if (url != null && "https".equalsIgnoreCase(Uri.parse(url).getScheme()) && isDbest(Uri.parse(url))) {
                    DbestNativeNotificationEntry.install(view);
                    view.postDelayed(() -> DbestNativeNotificationEntry.install(view), 1400);
                    view.postDelayed(() -> DbestNativeNotificationEntry.install(view), 3500);
                    if (nativePush != null) nativePush.refreshVisibility();
                }
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return handleUrl(request.getUrl());
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return handleUrl(Uri.parse(url));
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
                geoOrigin = origin; geoCallback = callback;
                if (ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED) {
                    callback.invoke(origin, true, false);
                } else {
                    ActivityCompat.requestPermissions(MainActivity.this,
                        new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, LOCATION_REQUEST);
                }
            }

            @Override public void onPermissionRequest(PermissionRequest request) {
                runOnUiThread(() -> {
                    if (!isDbest(Uri.parse(request.getOrigin().toString()))) {
                        request.deny();
                        return;
                    }
                    boolean asksForAudio = false;
                    for (String resource : request.getResources()) {
                        if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(resource)) asksForAudio = true;
                    }
                    if (!asksForAudio || request.getResources().length != 1) {
                        request.deny();
                        return;
                    }
                    if (ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                        request.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
                    } else {
                        if (audioPermissionRequest != null) audioPermissionRequest.deny();
                        audioPermissionRequest = request;
                        ActivityCompat.requestPermissions(MainActivity.this,
                            new String[]{Manifest.permission.RECORD_AUDIO}, AUDIO_REQUEST);
                    }
                });
            }

            @Override public void onPermissionRequestCanceled(PermissionRequest request) {
                if (audioPermissionRequest == request) audioPermissionRequest = null;
            }

            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                try {
                    Intent intent = params.createIntent();
                    startActivityForResult(intent, FILE_REQUEST);
                    return true;
                } catch (ActivityNotFoundException e) {
                    fileCallback = null;
                    return false;
                }
            }
        });

        if (PartnerRequestAlertService.partnerApp(this)) {
            webView.addJavascriptInterface(new PartnerAlertBridge(), "DbestNativePartnerAlert");
        }
        webView.addJavascriptInterface(new SaathiNativeBridge(), "DBestNativeSaathi");
        textToSpeech = new TextToSpeech(this, status -> {
            textToSpeechReady = status == TextToSpeech.SUCCESS;
            if (textToSpeechReady) {
                textToSpeech.setLanguage(Locale.forLanguageTag("en-IN"));
                textToSpeech.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                    @Override public void onStart(String id) { saathiSpeechStatus("started"); }
                    @Override public void onDone(String id) { saathiSpeechStatus("finished"); }
                    @Override public void onError(String id) { saathiSpeechStatus("failed"); }
                    @Override public void onError(String id, int errorCode) { saathiSpeechStatus("failed"); }
                });
                if (pendingSpeechText != null) {
                    String text = pendingSpeechText;
                    String language = pendingSpeechLocale;
                    pendingSpeechText = null;
                    speakNative(text, language);
                }
            } else {
                saathiSpeechStatus("failed");
            }
        });

        webView.setDownloadListener((url, userAgent, contentDisposition, mimeType, contentLength) -> openExternal(Uri.parse(url)));

        SharedPreferences webState = getSharedPreferences("dbest_webview_state", MODE_PRIVATE);
        boolean refreshWebView = webState.getInt("cache_schema", -1) != WEBVIEW_CACHE_SCHEMA;
        if (savedInstanceState != null && !refreshWebView) webView.restoreState(savedInstanceState);
        else {
            if (refreshWebView) webView.clearCache(true);
            Uri incoming = getIntent() != null ? getIntent().getData() : null;
            webView.loadUrl(incoming != null && isDbest(incoming) ? incoming.toString() : HOME);
        }
        if (refreshWebView) webState.edit().putInt("cache_schema", WEBVIEW_CACHE_SCHEMA).apply();

        getOnBackPressedDispatcherCompat();
    }

    private void getOnBackPressedDispatcherCompat() {
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override public void handleOnBackPressed() {
                if (webView.canGoBack()) webView.goBack(); else finish();
            }
        });
    }

    private final class SaathiNativeBridge {
        @JavascriptInterface public void startVoice(String language) {
            runOnUiThread(() -> {
                pendingVoiceLocale = safeLocale(language);
                if (ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                    ActivityCompat.requestPermissions(MainActivity.this, new String[]{Manifest.permission.RECORD_AUDIO}, VOICE_PERMISSION_REQUEST);
                } else {
                    launchVoiceInput();
                }
            });
        }

        @JavascriptInterface public void speak(String text, String language) {
            runOnUiThread(() -> speakNative(text, safeLocale(language)));
        }
    }

    private String safeLocale(String value) {
        if (value == null) return "en-IN";
        switch (value.toLowerCase(Locale.ROOT)) {
            case "hi-in": case "or-in": case "bn-in": case "ta-in": case "te-in": case "en-in":
                return value;
            default: return "en-IN";
        }
    }

    private void launchVoiceInput() {
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, pendingVoiceLocale);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, pendingVoiceLocale);
        intent.putExtra(RecognizerIntent.EXTRA_PROMPT, "Speak to Saathi");
        intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
        try { startActivityForResult(intent, VOICE_RESULT_REQUEST); }
        catch (ActivityNotFoundException e) { deliverVoiceError("no_recognizer"); }
    }

    private void deliverVoiceError(String error) {
        if (webView != null) webView.evaluateJavascript("window.DBEST_SAATHI_NATIVE_ERROR(" + JSONObject.quote(error) + ")", null);
    }

    private void saathiSpeechStatus(String status) {
        if (webView != null) webView.evaluateJavascript("window.DBEST_SAATHI_NATIVE_SPEECH_STATUS(" + JSONObject.quote(status) + ")", null);
    }

    private void speakNative(String text, String language) {
        if (text == null || text.trim().isEmpty()) return;
        if (textToSpeech == null || !textToSpeechReady) {
            pendingSpeechText = text;
            pendingSpeechLocale = language;
            return;
        }
        textToSpeech.setLanguage(Locale.forLanguageTag(language));
        String utteranceId = "dbest-saathi-" + UUID.randomUUID();
        textToSpeech.speak(text, TextToSpeech.QUEUE_FLUSH, null, utteranceId);
    }

    private final class PartnerAlertBridge {
        @android.webkit.JavascriptInterface
        public void setPushConsent(boolean allow) {
            runOnUiThread(() -> {
                Uri page = Uri.parse(webView == null ? "" : String.valueOf(webView.getUrl()));
                if ("https".equalsIgnoreCase(page.getScheme()) && isDbest(page) && nativePush != null)
                    nativePush.partnerConsent(allow);
            });
        }
        @android.webkit.JavascriptInterface
        public void syncAccount() {
            runOnUiThread(() -> {
                Uri page = Uri.parse(webView == null ? "" : String.valueOf(webView.getUrl()));
                if ("https".equalsIgnoreCase(page.getScheme()) && isDbest(page) && nativePush != null)
                    nativePush.syncPartnerAccount();
            });
        }
        @android.webkit.JavascriptInterface
        public void stop(String id) {
            runOnUiThread(() -> {
                Uri page = Uri.parse(webView == null ? "" : String.valueOf(webView.getUrl()));
                if ("https".equalsIgnoreCase(page.getScheme()) && isDbest(page))
                    PartnerRequestAlertService.stopFor(id);
            });
        }
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        Uri uri = intent.getData();
        if (webView != null && uri != null && "https".equalsIgnoreCase(uri.getScheme()) && isDbest(uri))
            webView.loadUrl(uri.toString());
    }

    private boolean handleUrl(Uri uri) {
        if (uri == null) return false;
        if ("dbest-native-notifications".equals(uri.getScheme())) {
            Uri current = Uri.parse(webView == null ? "" : String.valueOf(webView.getUrl()));
            if (nativePush != null && "https".equalsIgnoreCase(current.getScheme()) && isDbest(current))
                nativePush.showSettings();
            return true;
        }
        String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase();
        if (("http".equals(scheme) || "https".equals(scheme)) && isDbest(uri)) return false;
        openExternal(uri);
        return true;
    }

    private boolean isDbest(Uri uri) {
        String h = uri.getHost();
        return h != null && (h.equalsIgnoreCase("dbest4u.com") || h.equalsIgnoreCase("www.dbest4u.com"));
    }

    private void openExternal(Uri uri) {
        try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); }
        catch (ActivityNotFoundException ignored) { }
    }

    @Override public void onRequestPermissionsResult(int requestCode, @NonNull String[] permissions, @NonNull int[] results) {
        super.onRequestPermissionsResult(requestCode, permissions, results);
        if (requestCode == NativePushController.PERMISSION_REQUEST && nativePush != null) {
            nativePush.onPermissionResult(results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED);
        } else if (requestCode == LOCATION_REQUEST && geoCallback != null) {
            boolean granted = results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED;
            geoCallback.invoke(geoOrigin, granted, false);
            geoCallback = null; geoOrigin = null;
        } else if (requestCode == AUDIO_REQUEST && audioPermissionRequest != null) {
            boolean granted = results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED
                && ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
            PermissionRequest pending = audioPermissionRequest;
            audioPermissionRequest = null;
            if (granted && isDbest(Uri.parse(pending.getOrigin().toString()))) {
                pending.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
            } else {
                pending.deny();
            }
        } else if (requestCode == VOICE_PERMISSION_REQUEST) {
            if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) launchVoiceInput();
            else deliverVoiceError("microphone_denied");
        }
    }

    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == FILE_REQUEST && fileCallback != null) {
            Uri[] result = WebChromeClient.FileChooserParams.parseResult(resultCode, data);
            fileCallback.onReceiveValue(result);
            fileCallback = null;
        } else if (requestCode == VOICE_RESULT_REQUEST) {
            if (resultCode == RESULT_OK && data != null) {
                ArrayList<String> matches = data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
                String transcript = matches != null && !matches.isEmpty() ? matches.get(0) : "";
                webView.evaluateJavascript("window.DBEST_SAATHI_NATIVE_VOICE(" + JSONObject.quote(transcript) + ")", null);
            } else {
                deliverVoiceError(resultCode == RESULT_CANCELED ? "cancelled" : "recognition_failed");
            }
        }
    }

    @Override protected void onSaveInstanceState(@NonNull Bundle outState) {
        webView.saveState(outState);
        super.onSaveInstanceState(outState);
    }

    @Override protected void onResume() {
        super.onResume();
        if (nativePush != null) nativePush.startSessionMonitor();
    }
    @Override protected void onPause() {
        if (nativePush != null) nativePush.stopSessionMonitor();
        super.onPause();
    }
    @Override protected void onDestroy() {
        if (nativePush != null) nativePush.shutdown();
        if (audioPermissionRequest != null) { audioPermissionRequest.deny(); audioPermissionRequest = null; }
        if (textToSpeech != null) { textToSpeech.stop(); textToSpeech.shutdown(); textToSpeech = null; }
        if (webView != null) webView.destroy();
        super.onDestroy();
    }
}
