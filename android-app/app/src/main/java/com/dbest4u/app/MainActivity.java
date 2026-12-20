package com.dbest4u.app;

import android.Manifest;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.app.AlertDialog;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;
import org.json.JSONTokener;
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
    private static final int WEBVIEW_CACHE_SCHEMA = 14;
    private static final int LOCATION_REQUEST = 1001;
    private static final int FILE_REQUEST = 1002;
    private static final int AUDIO_REQUEST = 1003;
    private static final int VOICE_PERMISSION_REQUEST = 1004;
    private static final int VOICE_RESULT_REQUEST = 1005;
    private WebView webView;
    private static final int NAVY = 0xFF10264B, BLUE = 0xFF1760FF, BG = 0xFFF5F7FC;
    private View partnerHome;
    private LinearLayout partnerHeader;
    private boolean partnerHomeVisible, partnerBootstrap, clearPartnerHistory, consentChecked, consentDialogOpen;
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
        if (isPartner()) {
            partnerHome = makeHome();
            root.addView(partnerHome, new FrameLayout.LayoutParams(-1, -1));
            partnerHeader = makePartnerHeader();
            root.addView(partnerHeader, new FrameLayout.LayoutParams(-1, dp(48), Gravity.TOP));
            partnerHeader.setVisibility(View.GONE);
        }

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
                if (isPartner() && url != null && "https".equalsIgnoreCase(Uri.parse(url).getScheme()) && isDbest(Uri.parse(url))) {
                    if (clearPartnerHistory && !partnerHomeVisible) {
                        view.clearHistory();
                        clearPartnerHistory = false;
                    }
                    restorePartnerConsent(view);
                }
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

        if (isPartner()) {
            Uri incoming = getIntent() != null ? getIntent().getData() : null;
            if (incoming != null && "https".equalsIgnoreCase(incoming.getScheme()) && isDbest(incoming)) {
                consentChecked = true;
                openPortal("Partner workspace", incoming.toString());
            } else {
                showPartnerHome();
                partnerBootstrap = true;
                webView.loadUrl("https://dbest4u.com/partner?native_home=1");
                webView.postDelayed(() -> {
                    if (partnerBootstrap) {
                        partnerBootstrap = false;
                        consentChecked = true;
                        maybeAskPartnerConsent();
                    }
                }, 8000);
            }
        } else {
            SharedPreferences webState = getSharedPreferences("dbest_webview_state", MODE_PRIVATE);
            boolean refreshWebView = webState.getInt("cache_schema", -1) != WEBVIEW_CACHE_SCHEMA;
            if (savedInstanceState != null && !refreshWebView) webView.restoreState(savedInstanceState);
            else {
                if (refreshWebView) webView.clearCache(true);
                Uri incoming = getIntent() != null ? getIntent().getData() : null;
                webView.loadUrl(incoming != null && isDbest(incoming) ? incoming.toString() : HOME);
            }
            if (refreshWebView) webState.edit().putInt("cache_schema", WEBVIEW_CACHE_SCHEMA).apply();
        }

        getOnBackPressedDispatcherCompat();
    }


    private boolean isPartner() { return PartnerRequestAlertService.partnerApp(this); }

    private LinearLayout makePartnerHeader() {
        LinearLayout bar = row();
        bar.setPadding(dp(6), 0, dp(12), 0);
        bar.setBackgroundColor(0xFFF5F7FC);
        Button back = button("‹", NAVY, 0xFFE7EDF8);
        back.setTextSize(24);
        back.setContentDescription("Return to Partner Home");
        back.setOnClickListener(v -> showPartnerHome());
        bar.addView(back, new LinearLayout.LayoutParams(dp(48), dp(44)));
        spaceWidth(bar, 10);
        TextView title = txt("DBest Partner workspace", 16, NAVY, true);
        title.setSingleLine(true);
        title.setEllipsize(android.text.TextUtils.TruncateAt.END);
        bar.addView(title, new LinearLayout.LayoutParams(0, -2, 1));
        bar.setTag(title);
        return bar;
    }

    private void openPortal(String name, String route) {
        Uri target = Uri.parse(route.startsWith("/") && !route.startsWith("//")
                ? "https://dbest4u.com" + route : route);
        if (!"https".equalsIgnoreCase(target.getScheme()) || !isDbest(target)) return;
        partnerBootstrap = false;
        partnerHomeVisible = false;
        clearPartnerHistory = true;
        partnerHome.setVisibility(View.GONE);
        partnerHeader.setVisibility(View.VISIBLE);
        ((TextView) partnerHeader.getTag()).setText(name);
        webView.setVisibility(View.VISIBLE);
        FrameLayout.LayoutParams lp = (FrameLayout.LayoutParams) webView.getLayoutParams();
        lp.topMargin = dp(48);
        webView.setLayoutParams(lp);
        webView.loadUrl(target.toString());
    }

    private void showPartnerHome() {
        if (!isPartner() || partnerHome == null) return;
        partnerHomeVisible = true;
        partnerHome.setVisibility(View.VISIBLE);
        partnerHeader.setVisibility(View.GONE);
        webView.setVisibility(View.GONE);
        if (partnerHome instanceof ScrollView) {
            ScrollView scroll = (ScrollView) partnerHome;
            scroll.post(() -> scroll.scrollTo(0, 0));
        }
        maybeAskPartnerConsent();
    }

    private JSONObject partnerConsent() {
        String raw = getSharedPreferences("dbest_partner_home", MODE_PRIVATE).getString("consent", "");
        if (raw.isEmpty()) return null;
        try { return new JSONObject(raw); } catch (Exception ignored) { return null; }
    }

    private void savePartnerConsent(String raw) {
        if (raw == null || raw.length() > 1024) return;
        try {
            JSONObject in = new JSONObject(raw);
            if (!in.has("push") || !in.has("wa")) return;
            JSONObject out = new JSONObject();
            out.put("push", in.optBoolean("push"));
            out.put("wa", in.optBoolean("wa"));
            out.put("marketing", in.optBoolean("marketing"));
            out.put("version", 2);
            String phone = in.optString("phone", "");
            if (phone.matches("[0-9]{10,15}")) out.put("phone", phone);
            getSharedPreferences("dbest_partner_home", MODE_PRIVATE).edit()
                .putString("consent", out.toString()).apply();
        } catch (Exception ignored) {}
    }

    private void injectPartnerConsent(WebView view) {
        JSONObject p = partnerConsent();
        if (p == null || view == null) return;
        Uri page = Uri.parse(String.valueOf(view.getUrl()));
        if (!"https".equalsIgnoreCase(page.getScheme()) || !isDbest(page)) return;
        view.evaluateJavascript("localStorage.setItem('dbest_partner_consent_v1',"
                + JSONObject.quote(p.toString()) + ")", null);
    }

    private void restorePartnerConsent(WebView view) {
        if (partnerConsent() != null) {
            consentChecked = true;
            partnerBootstrap = false;
            injectPartnerConsent(view);
            return;
        }
        view.evaluateJavascript("localStorage.getItem('dbest_partner_consent_v1')", raw -> {
            try {
                Object value = new JSONTokener(raw == null ? "null" : raw).nextValue();
                if (value instanceof String) savePartnerConsent((String) value);
            } catch (Exception ignored) {}
            consentChecked = true;
            partnerBootstrap = false;
            injectPartnerConsent(view);
            maybeAskPartnerConsent();
        });
    }

    private void maybeAskPartnerConsent() {
        if (partnerHomeVisible && consentChecked && partnerConsent() == null && !consentDialogOpen
                && !isFinishing()) showPartnerConsent(false);
    }

    private void showPartnerConsent(boolean settings) {
        if (consentDialogOpen) return;
        JSONObject existing = partnerConsent();
        LinearLayout content = column();
        content.setPadding(dp(24), dp(8), dp(24), 0);
        content.addView(txt("Get notified about orders, rides and service requests.", 15, NAVY, false));
        space(content, 10);
        CheckBox push = new CheckBox(this);
        push.setText("Push notifications");
        push.setChecked(existing == null || existing.optBoolean("push"));
        if (settings) content.addView(push);
        CheckBox wa = new CheckBox(this);
        wa.setText("Also send WhatsApp updates");
        wa.setChecked(existing != null && existing.optBoolean("wa"));
        content.addView(wa);
        CheckBox marketing = new CheckBox(this);
        marketing.setText("WhatsApp offers and marketing");
        marketing.setChecked(existing != null && existing.optBoolean("marketing"));
        if (settings) content.addView(marketing);
        space(content, 8);
        content.addView(txt("WhatsApp uses your registered mobile number. You can change this anytime.", 12, 0xFF536780, false));
        AlertDialog dialog = new AlertDialog.Builder(this)
            .setTitle(settings ? "Notification settings" : "Partner alerts")
            .setView(content)
            .setPositiveButton(settings ? "Save settings" : "Enable alerts", (d, which) -> {
                try {
                    JSONObject p = new JSONObject();
                    p.put("push", settings ? push.isChecked() : true);
                    p.put("wa", wa.isChecked());
                    p.put("marketing", settings && marketing.isChecked());
                    p.put("version", 2);
                    if (existing != null && existing.has("phone")) p.put("phone", existing.optString("phone"));
                    savePartnerConsent(p.toString());
                    injectPartnerConsent(webView);
                    if (nativePush != null) nativePush.partnerConsent(p.optBoolean("push"));
                } catch (Exception ignored) {}
            })
            .setNegativeButton(settings ? "Cancel" : "Not now", (d, which) -> {
                if (!settings && partnerConsent() == null) {
                    savePartnerConsent("{\"push\":false,\"wa\":false,\"marketing\":false}");
                    injectPartnerConsent(webView);
                }
            }).create();
        consentDialogOpen = true;
        dialog.setOnDismissListener(d -> {
            consentDialogOpen = false;
            if (!settings && partnerConsent() == null) {
                savePartnerConsent("{\"push\":false,\"wa\":false,\"marketing\":false}");
                injectPartnerConsent(webView);
            }
        });
        dialog.show();
    }

    private void getOnBackPressedDispatcherCompat() {
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override public void handleOnBackPressed() {
                if (isPartner() && partnerHomeVisible) { finish(); return; }
                if (webView.canGoBack()) webView.goBack();
                else if (isPartner()) showPartnerHome();
                else finish();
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
        @JavascriptInterface public void savePreferences(String raw) {
            runOnUiThread(() -> {
                Uri page = Uri.parse(webView == null ? "" : String.valueOf(webView.getUrl()));
                if (isPartner() && "https".equalsIgnoreCase(page.getScheme()) && isDbest(page))
                    savePartnerConsent(raw);
            });
        }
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
        if (webView != null && uri != null && "https".equalsIgnoreCase(uri.getScheme()) && isDbest(uri)) {
            if (isPartner()) openPortal("Partner workspace", uri.toString());
            else webView.loadUrl(uri.toString());
        }
    }

    private boolean handleUrl(Uri uri) {
        if (uri == null) return false;
        if (isPartner() && "https".equalsIgnoreCase(uri.getScheme()) && isDbest(uri)
                && "/partner".equalsIgnoreCase(uri.getPath()) && uri.getQuery() == null) {
            showPartnerHome();
            return true;
        }
        if ("dbest-native-notifications".equals(uri.getScheme())) {
            Uri current = Uri.parse(webView == null ? "" : String.valueOf(webView.getUrl()));
            if (isPartner()) showPartnerConsent(true);
            else if (nativePush != null && "https".equalsIgnoreCase(current.getScheme()) && isDbest(current))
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
            boolean granted = results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED;
            nativePush.onPermissionResult(granted);
            if (isPartner() && !granted) {
                JSONObject p = partnerConsent();
                if (p != null) {
                    try { p.put("push", false); savePartnerConsent(p.toString()); injectPartnerConsent(webView); }
                    catch (Exception ignored) {}
                }
            }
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

    private View makeHome() {
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        scroll.setClipToPadding(false);
        LinearLayout page = column();
        // Reserve space for the 48dp notification control and its 12dp bottom margin.
        // Scrolling to the bottom must never put legal/footer text under the overlay.
        page.setPadding(dp(16), dp(8), dp(16), dp(84));
        scroll.addView(page);

        // Genuine DBest logo, bundled locally so the first screen never waits for network images.
        LinearLayout brand = row();
        ImageView logo = new ImageView(this);
        logo.setImageResource(R.drawable.dbest_brand);
        logo.setAdjustViewBounds(true);
        logo.setScaleType(ImageView.ScaleType.FIT_CENTER);
        brand.addView(logo, new LinearLayout.LayoutParams(dp(130), dp(52)));
        View empty = new View(this);
        brand.addView(empty, new LinearLayout.LayoutParams(0, 1, 1));
        TextView partner = txt("PARTNER\nNETWORK", 11, BLUE, true);
        partner.setGravity(Gravity.RIGHT | Gravity.CENTER_VERTICAL);
        // Keep the privacy action reachable on narrow screens and at large font sizes.
        // The hero already identifies the Partner Network when this redundant label is hidden.
        if (getResources().getConfiguration().screenWidthDp >= 360
                && getResources().getConfiguration().fontScale <= 1.15f) {
            brand.addView(partner);
            spaceWidth(brand, 8);
        }
        Button privacyMenu = button("⋮", NAVY, 0xFFF0F4FB);
        privacyMenu.setContentDescription("Account & Privacy");
        privacyMenu.setTextSize(23);
        privacyMenu.setOnClickListener(v -> showAccountSettings());
        brand.addView(privacyMenu, new LinearLayout.LayoutParams(dp(48), dp(48)));
        page.addView(brand);
        space(page, 8);

        LinearLayout hero = column();
        hero.setPadding(dp(16), dp(9), dp(16), dp(10));
        GradientDrawable heroShape = new GradientDrawable(
                GradientDrawable.Orientation.TL_BR,
                new int[]{0xFF102F68, 0xFF1760FF, 0xFF6D52EF});
        heroShape.setCornerRadius(dp(18));
        hero.setBackground(heroShape);
        hero.addView(txt("ONE PARTNER NETWORK", 10, 0xFFE6EDFF, true));
        space(hero, 5);
        hero.addView(txt("Your work. Your growth.", 22, Color.WHITE, true));
        space(hero, 4);
        TextView caption = txt("Orders, trips and service jobs—one dedicated DBest app.", 12, 0xFFF0F3FF, false);
        caption.setLineSpacing(dp(2), 1);
        hero.addView(caption);
        page.addView(hero);
        space(page, 10);

        page.addView(txt("Choose your workspace", 20, NAVY, true));
        space(page, 4);
        page.addView(txt("Real opportunities. Secure access to your existing partner account.", 12, 0xFF627189, false));
        space(page, 6);

        page.addView(roleCard(
                "Vendor", "RETAIL · FOOD · PHARMACY",
                "Manage store, orders, catalog and earnings",
                0xFF0B987F, R.drawable.partner_vendor,
                "/Vendor", "/partner?type=Vendor"));
        space(page, 8);
        page.addView(roleCard(
                "Vaahak", "CAB · DELIVERY · TRANSPORT",
                "Manage rides, deliveries and trip earnings",
                0xFF3465F5, R.drawable.partner_vaahak,
                "/vaahak", "/partner?type=Vaahak"));
        space(page, 8);
        page.addView(roleCard(
                "Service Partner", "REPAIRS · HOME SERVICES",
                "Receive service requests and manage jobs",
                0xFFB84888, R.drawable.partner_service,
                "/ServicePartnerDashboard", "/partner?type=Service%20Partner"));
        space(page, 12);

        LinearLayout footer = column();
        footer.setPadding(dp(14), dp(12), dp(14), dp(12));
        footer.setBackground(rounded(0xFFEAF0FA, 15));
        footer.addView(txt("Existing DBest partner?", 13, NAVY, true));
        space(footer, 4);
        footer.addView(txt("Tap Open workspace for your category. Your login and approvals stay with the existing DBest portal.", 12, 0xFF536780, false));
        page.addView(footer);
        // Account deletion stays accessible via the Account & Privacy menu,
        // not as a prominent button on the Partner home screen.
        space(page, 18);
        TextView legal = txt("DBest Partner • Secure partner access", 11, 0xFF8B98AB, false);
        legal.setGravity(Gravity.CENTER);
        page.addView(legal);
        return scroll;
    }

    // Full-width real photos sourced from the existing DBest Partner Network artwork.
    private View roleCard(String title, String category, String summary, int color,
                          int photoResource, String loginPath, String joinPath) {
        LinearLayout card = column();
        card.setPadding(dp(8), dp(8), dp(8), dp(8));
        card.setBackground(bordered(Color.WHITE, 0xFFE3E8F0, 20));
        card.setElevation(dp(2));

        FrameLayout photoFrame = new FrameLayout(this);
        photoFrame.setBackground(rounded(0xFFEAF0F8, 15));
        photoFrame.setClipToOutline(true);
        ImageView image = new ImageView(this);
        image.setScaleType(ImageView.ScaleType.CENTER_CROP);
        image.setImageResource(photoResource);
        image.setContentDescription(title + " partner services photograph");
        photoFrame.addView(image, new FrameLayout.LayoutParams(-1, -1));
        TextView overlay = txt("  " + category + "  ", 10, Color.WHITE, true);
        overlay.setPadding(dp(7), dp(4), dp(7), dp(4));
        overlay.setSingleLine(true);
        overlay.setEllipsize(android.text.TextUtils.TruncateAt.END);
        overlay.setBackground(rounded(0xD3101F3A, 9));
        FrameLayout.LayoutParams overlayParams = new FrameLayout.LayoutParams(-1, -2, Gravity.TOP | Gravity.LEFT);
        overlayParams.leftMargin = dp(9);
        overlayParams.rightMargin = dp(9);
        overlayParams.topMargin = dp(9);
        photoFrame.addView(overlay, overlayParams);
        card.addView(photoFrame, new LinearLayout.LayoutParams(-1, dp(60)));

        space(card, 5);
        LinearLayout titleRow = row();
        titleRow.setPadding(dp(4), 0, dp(4), 0);
        TextView roleTitle = txt(title, 18, NAVY, true);
        // Allow the role name to wrap on narrow screens or large accessibility fonts.
        roleTitle.setMaxLines(2);
        roleTitle.setEllipsize(android.text.TextUtils.TruncateAt.END);
        titleRow.addView(roleTitle, new LinearLayout.LayoutParams(0, -2, 1));
        spaceWidth(titleRow, 6);
        TextView ready = txt("• DBest Partner", 10, color, true);
        ready.setSingleLine(true);
        // The decorative badge must not squeeze the actual role name off screen.
        // On compact displays or with enlarged fonts, prioritize the role name.
        if (getResources().getConfiguration().screenWidthDp < 360
                || getResources().getConfiguration().fontScale > 1.15f) {
            ready.setVisibility(View.GONE);
        }
        ready.setMaxWidth(dp(100));
        ready.setEllipsize(android.text.TextUtils.TruncateAt.END);
        ready.setGravity(Gravity.RIGHT | Gravity.CENTER_VERTICAL);
        titleRow.addView(ready, new LinearLayout.LayoutParams(-2, -2));
        card.addView(titleRow);
        space(card, 4);
        TextView desc = txt(summary, 12, 0xFF657187, false);
        desc.setPadding(dp(4), 0, dp(4), 0);
        card.addView(desc);
        space(card, 5);

        LinearLayout actions = row();
        Button workspace = button("Open workspace", Color.WHITE, color);
        workspace.setContentDescription("Open " + title + " workspace");
        workspace.setOnClickListener(v -> openPortal(title, loginPath));
        Button join = button("Join", color, tint(color));
        join.setContentDescription("Join as " + title);
        join.setOnClickListener(v -> openPortal(title + " · Join", joinPath));
        // Keep both actions readable at accessibility font sizes without
        // shrinking text or changing the existing workspace/onboarding routes.
        if (getResources().getConfiguration().fontScale > 1.15f) {
            actions.setOrientation(LinearLayout.VERTICAL);
            workspace.setMinHeight(dp(48));
            join.setMinHeight(dp(48));
            actions.addView(workspace, new LinearLayout.LayoutParams(-1, -2));
            space(actions, 4);
            actions.addView(join, new LinearLayout.LayoutParams(-1, -2));
        } else {
            actions.addView(workspace, new LinearLayout.LayoutParams(0, dp(48), 1.5f));
            spaceWidth(actions, 8);
            actions.addView(join, new LinearLayout.LayoutParams(0, dp(48), 0.72f));
        }
        card.addView(actions);
        // Make the image/title area actionable without changing the separate Join action.
        // Child buttons retain their own click handlers and routes.
        card.setClickable(true);
        card.setFocusable(true);
        card.setContentDescription(title + " partner card. Open workspace");
        card.setOnClickListener(v -> openPortal(title, loginPath));
        return card;
    }

    private void showAccountSettings() {
        new android.app.AlertDialog.Builder(this)
            .setTitle("Account & Privacy")
            .setItems(new String[]{"Notification settings", "Request account deletion", "Deletion instructions"},
                (dialog, which) -> {
                    if (which == 0) showPartnerConsent(true);
                    else if (which == 1) showAccountDeletion();
                    else if (which == 2) openExternal(Uri.parse("https://dbest4u.com/data-deletion"));
                })
            .setNegativeButton("Close", null).show();
    }

    // Request-only: never mutate account or delete partner data in the app.
    private void showAccountDeletion() {
        new android.app.AlertDialog.Builder(this)
            .setTitle("Delete DBest Partner account")
            .setMessage("Vendors, Vaahaks and Service Partners can request deletion of their DBest Partner account and associated personal data. We may verify account ownership before processing. Some records may be retained where legally required. Never send passwords, PINs or OTPs.")
            .setPositiveButton("Email deletion request", (dialog, which) -> {
                Uri email = Uri.parse("mailto:director@thebestservices.org.in?subject="
                        + Uri.encode("DBest Partner Account Deletion Request"));
                try {
                    startActivity(new Intent(Intent.ACTION_SENDTO, email));
                } catch (ActivityNotFoundException e) {
                    Toast.makeText(this, "No email app found. Use the deletion instructions link.", Toast.LENGTH_LONG).show();
                    openExternal(Uri.parse("https://dbest4u.com/data-deletion"));
                }
            })
            .setNeutralButton("Deletion instructions", (dialog, which) ->
                openExternal(Uri.parse("https://dbest4u.com/data-deletion")))
            .setNegativeButton("Cancel", null)
            .show();
    }

    private int dp(int value) { return (int) (value * getResources().getDisplayMetrics().density + .5f); }
    private LinearLayout row() {
        LinearLayout l = new LinearLayout(this);
        l.setGravity(Gravity.CENTER_VERTICAL);
        l.setOrientation(LinearLayout.HORIZONTAL);
        return l;
    }
    private LinearLayout column() {
        LinearLayout l = new LinearLayout(this);
        l.setOrientation(LinearLayout.VERTICAL);
        return l;
    }
    private TextView txt(String s, int size, int color, boolean bold) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(size);
        t.setTextColor(color);
        t.setTypeface(Typeface.DEFAULT, bold ? Typeface.BOLD : Typeface.NORMAL);
        return t;
    }
    private Button button(String title, int textColor, int bg) {
        Button b = new Button(this);
        b.setText(title);
        b.setAllCaps(false);
        b.setTextSize(13);
        b.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        b.setTextColor(textColor);
        // Preserve visible touch and keyboard-focus feedback with the custom rounded shape.
        int feedback = Color.alpha(textColor) == 0 ? 0x22000000
                : (textColor == Color.WHITE ? 0x44FFFFFF : 0x22000000);
        b.setBackground(new android.graphics.drawable.RippleDrawable(
                android.content.res.ColorStateList.valueOf(feedback),
                rounded(bg, 14), rounded(Color.WHITE, 14)));
        b.setMinimumHeight(0);
        b.setMinHeight(0);
        b.setPadding(dp(6), 0, dp(6), 0);
        return b;
    }
    private GradientDrawable rounded(int color, int radius) {
        GradientDrawable d = new GradientDrawable();
        d.setColor(color);
        d.setCornerRadius(dp(radius));
        return d;
    }
    private GradientDrawable bordered(int bg, int stroke, int radius) {
        GradientDrawable d = rounded(bg, radius);
        d.setStroke(dp(1), stroke);
        return d;
    }
    private int tint(int color) {
        int r = Color.red(color), g = Color.green(color), b = Color.blue(color);
        return Color.rgb((r + 255 * 6) / 7, (g + 255 * 6) / 7, (b + 255 * 6) / 7);
    }
    private void space(LinearLayout l, int height) {
        l.addView(new View(this), new LinearLayout.LayoutParams(1, dp(height)));
    }
    private void spaceWidth(LinearLayout l, int width) {
        l.addView(new View(this), new LinearLayout.LayoutParams(dp(width), 1));
    }

}
