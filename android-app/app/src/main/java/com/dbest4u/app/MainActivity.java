package com.dbest4u.app;

import android.Manifest;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.MotionEvent;
import android.speech.RecognizerIntent;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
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
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import android.widget.Button;
import android.widget.FrameLayout;
import org.json.JSONObject;
import java.util.ArrayList;
import java.util.Locale;
import java.util.UUID;

public class MainActivity extends ComponentActivity {
    private static final String HOME = "https://dbest4u.com/";
    private static final int WEBVIEW_CACHE_SCHEMA = 14;
    private static final int LOCATION_REQUEST = 1001;
    private static final int FILE_REQUEST = 1002;
    private static final int AUDIO_REQUEST = 1003;
    private static final int VOICE_PERMISSION_REQUEST = 1004;
    private static final int VOICE_RESULT_REQUEST = 1005;
    private WebView webView;
    private ValueCallback<Uri[]> fileCallback;
    private GeolocationPermissions.Callback geoCallback;
    private String geoOrigin;
    private PermissionRequest audioPermissionRequest;
    private String pendingVoiceLocale = "en-IN";
    private TextToSpeech textToSpeech;
    private boolean textToSpeechReady = false;
    private String pendingSpeechText;
    private String pendingSpeechLocale = "en-IN";
    private MemberPushController memberPush;
    private float swipeDownX, swipeDownY;
    private long swipeDownAt, lastSwipeBackAt;

    @Override protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        webView = new WebView(this);
        FrameLayout root = new FrameLayout(this);
        ViewCompat.setOnApplyWindowInsetsListener(root, (view, windowInsets) -> {
            Insets safeArea = windowInsets.getInsets(
                    WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            view.setPadding(safeArea.left, safeArea.top, safeArea.right, safeArea.bottom);
            return WindowInsetsCompat.CONSUMED;
        });
        root.addView(webView, new FrameLayout.LayoutParams(-1, -1));
        webView.setOnTouchListener((view, event) -> {
            float density = getResources().getDisplayMetrics().density;
            if (event.getActionMasked() == MotionEvent.ACTION_DOWN) {
                swipeDownX = event.getX() / density;
                swipeDownY = event.getY() / density;
                swipeDownAt = android.os.SystemClock.uptimeMillis();
            } else if (event.getActionMasked() == MotionEvent.ACTION_UP) {
                float dx = event.getX() / density - swipeDownX;
                float dy = event.getY() / density - swipeDownY;
                long elapsed = android.os.SystemClock.uptimeMillis() - swipeDownAt;
                float threshold = Math.max(48f, webView.getWidth() / density * 0.14f);
                float widthDp = webView.getWidth() / density;
                boolean swipeLeft = dx <= -threshold;
                boolean AndroidLeftEdgeBack = swipeDownX <= 28f && dx >= threshold;
                boolean AndroidRightEdgeBack = swipeDownX >= widthDp - 28f && dx <= -threshold;
                if ((swipeLeft || AndroidLeftEdgeBack || AndroidRightEdgeBack)
                        && Math.abs(dy) < Math.max(80f, webView.getHeight() / density * 0.12f)
                        && elapsed < 1800 && android.os.SystemClock.uptimeMillis() - lastSwipeBackAt > 650) {
                    lastSwipeBackAt = android.os.SystemClock.uptimeMillis();
                    dispatchSwipeBack(swipeDownX, swipeDownY, event.getX() / density, event.getY() / density);
                }
            }
            return false;
        });
        Button notifications = new Button(this);
        notifications.setText("🔔");
        notifications.setTextSize(18);
        notifications.setTextColor(Color.WHITE);
        notifications.setAllCaps(false);
        notifications.setContentDescription("DBest notification settings");
        FrameLayout.LayoutParams notifyLayout = new FrameLayout.LayoutParams(dp(52), dp(52), Gravity.BOTTOM | Gravity.START);
        notifyLayout.setMargins(dp(16), dp(12), dp(12), dp(92));
        root.addView(notifications, notifyLayout);
        notifications.setVisibility(View.GONE);
        setContentView(root);
        ViewCompat.requestApplyInsets(root);
        memberPush = new MemberPushController(this, webView, notifications);
        webView.addJavascriptInterface(new NativeNotificationBridge(), "DBestNativePush");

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
            @Override public android.webkit.WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri requested = request.getUrl();
                if (isDbest(requested) && "/dbest-ai-saathi-live.js".equals(requested.getPath())) {
                    try {
                        return new android.webkit.WebResourceResponse("application/javascript", "UTF-8",
                                getAssets().open("dbest-ai-saathi-live.js"));
                    } catch (java.io.IOException ignored) { }
                }
                return super.shouldInterceptRequest(view, request);
            }
            @Override public void onPageFinished(WebView view, String url) {
                if (memberPush != null) memberPush.setHomeVisible(url);
                Uri page = Uri.parse(url == null ? "" : url);
                if (isDbest(page)) installLeftSwipeBack(view);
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
        // Always start a normal app launch at the customer home page. Restoring a
        // saved WebView can reopen a previous member dashboard or inner section
        // over the home screen after Android recreates the activity.
        if (refreshWebView) webView.clearCache(true);
        Uri incoming = getIntent() != null ? getIntent().getData() : null;
        webView.loadUrl(incoming != null && isDbest(incoming) ? incoming.toString() : HOME);
        if (refreshWebView) webState.edit().putInt("cache_schema", WEBVIEW_CACHE_SCHEMA).apply();

        getOnBackPressedDispatcherCompat();
    }

    private void dispatchSwipeBack(float sx, float sy, float ex, float ey) {
        String script = "(function(){function hit(x,y){return document.elementFromPoint(x,y)}"
            + "var a=hit(" + sx + "," + sy + "),b=hit(" + ex + "," + ey + ");"
            + "var blocked='input,textarea,select,[contenteditable=true],canvas,iframe,video,[data-no-swipe],.gm-style,.google-map,.carousel,.swiper';"
            + "if((a&&a.closest(blocked))||(b&&b.closest(blocked)))return;"
            + "var back=document.querySelector('.sectionTop .sectionBack,.sectionBack,[data-native-back]');"
            + "if(back&&back.getBoundingClientRect().width){back.click();return;}"
            + "if(window.DBEST_GLOBAL_BACK_NAV&&window.DBEST_GLOBAL_BACK_NAV.back){window.DBEST_GLOBAL_BACK_NAV.back();return;}"
            + "if(history.length>1)history.back();})();";
        if (webView != null) webView.evaluateJavascript(script, null);
    }

    private final class NativeNotificationBridge {
        @JavascriptInterface public void openSettings() {
            runOnUiThread(() -> { if (memberPush != null) memberPush.openSettings(); });
        }
        @JavascriptInterface public String label() {
            return memberPush != null && memberPush.isEnabled() ? "🔔 Notifications on" : "🔕 Notifications off";
        }
    }

    /** Leftward page swipe returns to WebView history, while preserving form, map and carousel gestures. */
    private void installLeftSwipeBack(WebView view) {
        String script = "window.__DBEST_LEFT_SWIPE_BACK_NATIVE=true;";
        view.evaluateJavascript(script, null);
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
                if (webView.getUrl() == null || !isDbest(Uri.parse(webView.getUrl()))) { deliverVoiceError("untrusted_origin"); return; }
                pendingVoiceLocale = safeLocale(language);
                if (ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                    ActivityCompat.requestPermissions(MainActivity.this, new String[]{Manifest.permission.RECORD_AUDIO}, VOICE_PERMISSION_REQUEST);
                } else {
                    launchVoiceInput();
                }
            });
        }

        @JavascriptInterface public void navigate(String targetUrl) {
            runOnUiThread(() -> {
                if (webView == null || webView.getUrl() == null || targetUrl == null) return;
                Uri current = Uri.parse(webView.getUrl());
                Uri target = Uri.parse(targetUrl);
                String scheme = target.getScheme() == null ? "" : target.getScheme();
                String currentHost = current.getHost();
                String targetHost = target.getHost();
                if (!"https".equalsIgnoreCase(scheme) || !isDbest(current) || !isDbest(target)
                        || currentHost == null || targetHost == null || !currentHost.equalsIgnoreCase(targetHost)) return;
                webView.loadUrl(target.toString());
            });
        }

        @JavascriptInterface public void speak(String text, String language) {
            runOnUiThread(() -> {
                if (webView.getUrl() != null && isDbest(Uri.parse(webView.getUrl()))) speakNative(text, safeLocale(language));
            });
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
        intent.putExtra(RecognizerIntent.EXTRA_PROMPT, "Speak to Genie");
        intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
        try { startActivityForResult(intent, VOICE_RESULT_REQUEST); }
        catch (ActivityNotFoundException e) { deliverVoiceError("no_recognizer"); }
    }

    private void deliverVoiceError(String error) {
        if (webView != null) webView.evaluateJavascript("window.DBEST_SAATHI_NATIVE_ERROR(" + JSONObject.quote(error) + ")", null);
    }

    private void saathiSpeechStatus(String status) {
        runOnUiThread(() -> { if (webView != null) webView.evaluateJavascript("window.DBEST_SAATHI_NATIVE_SPEECH_STATUS(" + JSONObject.quote(status) + ")", null); });
    }

    private void speakNative(String text, String language) {
        if (text == null || text.trim().isEmpty()) return;
        if (textToSpeech == null || !textToSpeechReady) {
            pendingSpeechText = text;
            pendingSpeechLocale = language;
            return;
        }
        int languageStatus = textToSpeech.setLanguage(Locale.forLanguageTag(language));
        if (languageStatus == TextToSpeech.LANG_MISSING_DATA || languageStatus == TextToSpeech.LANG_NOT_SUPPORTED) {
            languageStatus = textToSpeech.setLanguage(Locale.getDefault());
            if (languageStatus == TextToSpeech.LANG_MISSING_DATA || languageStatus == TextToSpeech.LANG_NOT_SUPPORTED) {
                saathiSpeechStatus("failed"); return;
            }
        }
        String utteranceId = "dbest-saathi-" + UUID.randomUUID();
        textToSpeech.speak(text, TextToSpeech.QUEUE_FLUSH, null, utteranceId);
    }

    private boolean handleUrl(Uri uri) {
        if (uri == null) return false;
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
        if (requestCode == MemberPushController.REQUEST_PERMISSION && memberPush != null) {
            memberPush.onPermissionResult(results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED);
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

    @Override protected void onDestroy() {
        if (memberPush != null) memberPush.shutdown();
        if (audioPermissionRequest != null) { audioPermissionRequest.deny(); audioPermissionRequest = null; }
        if (textToSpeech != null) { textToSpeech.stop(); textToSpeech.shutdown(); textToSpeech = null; }
        if (webView != null) webView.destroy();
        super.onDestroy();
    }

    private int dp(int n) { return Math.round(n * getResources().getDisplayMetrics().density); }
}
