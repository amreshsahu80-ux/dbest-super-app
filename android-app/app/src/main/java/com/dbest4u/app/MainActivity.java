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
import android.content.ClipData;
import android.provider.MediaStore;
import androidx.core.content.FileProvider;
import java.io.File;
import java.io.IOException;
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
import android.webkit.WebResourceError;
import android.webkit.WebResourceResponse;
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
    private static final int WEBVIEW_CACHE_SCHEMA = 15;
    private static final int LOCATION_REQUEST = 1001;
    private static final int FILE_REQUEST = 1002;
    private static final int AUDIO_REQUEST = 1003;
    private static final int FILE_CAMERA_PERMISSION_REQUEST = 1006;
    private static final int BULK_CAMERA_PERMISSION_REQUEST = 1007, BULK_CAMERA_RESULT = 1008;
    private String bulkCameraId;
    private File bulkCameraFile;
    private static final int VOICE_PERMISSION_REQUEST = 1004;
    private static final int VOICE_RESULT_REQUEST = 1005;
    private WebView webView;
    private FrameLayout rootLayout, webFailurePanel;
    private String webLoadTarget = "";
    private int webRetryCount, webNavigationGeneration;
    private boolean webLoadFailed;
    private static final int NAVY = 0xFF10264B, BLUE = 0xFF1760FF, BG = 0xFFF5F7FC;
    private View partnerHome;
    private LinearLayout partnerHeader;
    private boolean partnerHomeVisible, partnerBootstrap, clearPartnerHistory, consentChecked, consentDialogOpen;
    private NativePushController nativePush;
    private ValueCallback<Uri[]> fileCallback;
    private GeolocationPermissions.Callback geoCallback;
    private String geoOrigin;
    private PermissionRequest audioPermissionRequest;
    private String[] pendingMediaResources;
    private ArrayList<String> pendingMediaPermissions;
    private Uri cameraOutput;
    private WebChromeClient.FileChooserParams pendingFileParams;
    private String pendingVoiceLocale = "en-IN";
    private TextToSpeech textToSpeech;
    private boolean textToSpeechReady = false;
    private String pendingSpeechText;
    private String pendingSpeechLocale = "en-IN";

    @Override protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (savedInstanceState != null) {
            bulkCameraId = savedInstanceState.getString("bulkCameraId");
            String path = savedInstanceState.getString("bulkCameraPath");
            if (path != null) {
                File candidate = new File(path);
                if (new File(getCacheDir(), "camera").equals(candidate.getParentFile())) bulkCameraFile = candidate;
            }
        }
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
        rootLayout = root;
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
            @Override public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) {
                super.onPageStarted(view, url, favicon);
                if (url != null && isSecureDbest(Uri.parse(url))) {
                    ++webNavigationGeneration;
                    if (!url.equals(webLoadTarget)) {
                        webLoadTarget = url;
                        webRetryCount = 0;
                        webLoadFailed = false;
                        hideWebFailurePanel();
                    }
                }
            }
            @Override public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                super.onReceivedError(view, request, error);
                if (request.isForMainFrame() && isSecureDbest(request.getUrl())) {
                    int code = error.getErrorCode();
                    boolean transientError = code == ERROR_TIMEOUT || code == ERROR_CONNECT ||
                            code == ERROR_HOST_LOOKUP || code == ERROR_IO || code == ERROR_UNKNOWN;
                    handleWebLoadFailure(request, transientError);
                }
            }
            @Override public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse response) {
                super.onReceivedHttpError(view, request, response);
                int status = response.getStatusCode();
                if (request.isForMainFrame() && isSecureDbest(request.getUrl()) &&
                        (status == 502 || status == 503 || status == 504)) {
                    handleWebLoadFailure(request, true);
                }
            }
            @Override public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                if (webLoadFailed) return;
                if (url != null && isSecureDbest(Uri.parse(url))) {
                    ++webNavigationGeneration;
                    webRetryCount = 0;
                    hideWebFailurePanel();
                }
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
                if (!isSecureDbest(Uri.parse(origin))) {
                    callback.invoke(origin, false, false);
                    return;
                }
                if (hasLocationPermission()) {
                    callback.invoke(origin, true, false);
                    return;
                }
                if (geoCallback != null) geoCallback.invoke(geoOrigin, false, false);
                geoOrigin = origin; geoCallback = callback;
                {
                    ActivityCompat.requestPermissions(MainActivity.this,
                        new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, LOCATION_REQUEST);
                }
            }

            @Override public void onPermissionRequest(PermissionRequest request) {
                runOnUiThread(() -> handleWebMediaPermission(request));
            }

            @Override public void onPermissionRequestCanceled(PermissionRequest request) {
                if (audioPermissionRequest == request) {
                    audioPermissionRequest = null;
                    pendingMediaResources = null;
                    pendingMediaPermissions = null;
                }
            }

            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                pendingFileParams = params;
                cameraOutput = null;
                if (!isSecureDbest(Uri.parse(String.valueOf(view.getUrl())))) {
                    finishFileSelection(null);
                    return true;
                }
                if (!acceptsImages(params)) { openFilePicker(); return true; }
                if (params.isCaptureEnabled()) { requestFileCamera(); return true; }
                new AlertDialog.Builder(MainActivity.this)
                    .setTitle("Upload photo")
                    .setItems(new String[]{"Take photo", "Choose file"}, (dialog, which) -> {
                        if (which == 0) requestFileCamera(); else openFilePicker();
                    })
                    .setOnCancelListener(dialog -> finishFileSelection(null)).show();
                return true;
            }
        });

        if (PartnerRequestAlertService.partnerApp(this)) {
            webView.addJavascriptInterface(new PartnerAlertBridge(), "DbestNativePartnerAlert");
        }
        webView.addJavascriptInterface(new SaathiNativeBridge(), "DBestNativeSaathi");
        webView.addJavascriptInterface(new BulkCameraBridge(), "DBestNativeCamera");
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
            if (incoming != null && "https".equalsIgnoreCase(incoming.getScheme()) && isDbest(incoming) && !isPartnerLanding(incoming)) {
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


    private void hideWebFailurePanel() {
        if (webFailurePanel != null && rootLayout != null) {
            rootLayout.removeView(webFailurePanel);
            webFailurePanel = null;
        }
    }

    private void resetWebFailure() {
        ++webNavigationGeneration;
        webLoadFailed = false;
        webRetryCount = 0;
        webLoadTarget = "";
        hideWebFailurePanel();
    }

    private void retryWebPage(String target) {
        if (isFinishing() || isDestroyed() || webView == null ||
                !isSecureDbest(Uri.parse(target))) return;
        webLoadFailed = false;
        ++webNavigationGeneration;
        webView.stopLoading();
        webView.loadUrl(target);
    }

    private void handleWebLoadFailure(WebResourceRequest request, boolean transientError) {
        if (rootLayout == null || isFinishing() || isDestroyed() || (isPartner() && partnerHomeVisible)) return;
        String target = request.getUrl().toString();
        boolean safeRetry = "GET".equalsIgnoreCase(request.getMethod());
        if (!target.equals(webLoadTarget)) {
            webLoadTarget = target;
            webRetryCount = 0;
        }
        webLoadFailed = true;
        int generation = ++webNavigationGeneration;
        hideWebFailurePanel();
        FrameLayout panel = new FrameLayout(this);
        panel.setBackgroundColor(BG);
        panel.setClickable(true);
        LinearLayout card = column();
        card.setPadding(dp(22), dp(24), dp(22), dp(24));
        card.setBackground(bordered(Color.WHITE, 0xFFDCE5F3, 22));
        card.addView(txt("DBest", 22, NAVY, true));
        space(card, 10);
        card.addView(txt("Unable to load this page", 19, NAVY, true));
        space(card, 8);
        card.addView(txt("Check your internet connection and try again. Your saved login is kept.", 14, 0xFF52647C, false));
        space(card, 18);
        if (safeRetry) {
            Button retry = button("Retry", Color.WHITE, BLUE);
            retry.setOnClickListener(v -> { webRetryCount = 0; retryWebPage(target); });
            card.addView(retry, new LinearLayout.LayoutParams(-1, dp(48)));
            space(card, 10);
        }
        Button back = button(isPartner() ? "Back to Partner Home" : "Back to Home", NAVY, 0xFFE7EDF8);
        back.setOnClickListener(v -> {
            resetWebFailure();
            if (isPartner()) showPartnerHome();
            else webView.loadUrl(HOME);
        });
        card.addView(back, new LinearLayout.LayoutParams(-1, dp(44)));
        FrameLayout.LayoutParams cardParams = new FrameLayout.LayoutParams(-1, -2, Gravity.CENTER);
        cardParams.setMargins(dp(20), dp(12), dp(20), dp(12));
        panel.addView(card, cardParams);
        FrameLayout.LayoutParams panelParams = new FrameLayout.LayoutParams(-1, -1);
        if (isPartner() && partnerHeader != null && partnerHeader.getVisibility() == View.VISIBLE)
            panelParams.topMargin = dp(48);
        webFailurePanel = panel;
        rootLayout.addView(panel, panelParams);
        if (safeRetry && transientError && webRetryCount < 2) {
            long delay = webRetryCount++ == 0 ? 2000L : 5000L;
            webView.postDelayed(() -> {
                if (webLoadFailed && generation == webNavigationGeneration && target.equals(webLoadTarget)
                        && webFailurePanel == panel) retryWebPage(target);
            }, delay);
        }
    }

    private boolean isPartner() { return PartnerRequestAlertService.partnerApp(this); }

    private boolean isPartnerLanding(Uri uri) {
        String path = uri.getPath();
        if (path == null || path.isEmpty() || "/".equals(path)) return true;
        boolean landing = "/partner".equalsIgnoreCase(path) || "/partner/".equalsIgnoreCase(path)
                || "/partner-onboarding".equalsIgnoreCase(path)
                || "/partner-onboarding.html".equalsIgnoreCase(path);
        // Join links carrying a role must still open their selected registration flow.
        return landing && (uri.getQueryParameter("type") == null || uri.getQueryParameter("native_home") != null);
    }

    private LinearLayout makePartnerHeader() {
        LinearLayout bar = row();
        bar.setPadding(dp(6), 0, dp(12), 0);
        bar.setBackgroundColor(0xFFF5F7FC);
        Button back = button("‹", NAVY, 0xFFE7EDF8);
        back.setTextSize(24);
        back.setContentDescription("Back");
        back.setOnClickListener(v -> {
            if (webView.canGoBack()) webView.goBack();
            else showPartnerHome();
        });
        bar.addView(back, new LinearLayout.LayoutParams(dp(48), dp(48)));
        spaceWidth(bar, 4);
        Button home = button("Home", NAVY, 0xFFE7EDF8);
        home.setTextSize(12);
        home.setContentDescription("Return to Partner Home");
        home.setOnClickListener(v -> showPartnerHome());
        bar.addView(home, new LinearLayout.LayoutParams(dp(64), dp(48)));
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
        resetWebFailure();
        partnerBootstrap = false;
        partnerHomeVisible = false;
        clearPartnerHistory = true;
        partnerHome.setVisibility(View.GONE);
        offersHandler.removeCallbacks(advanceOffers);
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
        resetWebFailure();
        partnerHomeVisible = true;
        partnerHome.setVisibility(View.VISIBLE);
        partnerHeader.setVisibility(View.GONE);
        webView.setVisibility(View.GONE);
        if (partnerHome instanceof ScrollView) {
            ScrollView scroll = (ScrollView) partnerHome;
            scroll.post(() -> scroll.scrollTo(0, 0));
        }
        scheduleOffers();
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

    // Keep the native toggle and the Partner web settings in agreement.
    void saveNativePartnerPushChoice(boolean allow) {
        JSONObject p = partnerConsent();
        if (p == null) {
            p = new JSONObject();
            try { p.put("wa", false); } catch (Exception ignored) {}
        }
        try {
            p.put("push", allow);
            savePartnerConsent(p.toString());
            if (webView != null) {
                Uri page = Uri.parse(String.valueOf(webView.getUrl()));
                if ("https".equalsIgnoreCase(page.getScheme()) && isDbest(page))
                    webView.evaluateJavascript("localStorage.setItem('dbest_partner_consent_v1',"
                        + JSONObject.quote(p.toString()) + ")", null);
            }
        } catch (Exception ignored) {}
    }

    private void injectPartnerConsent(WebView view) {
        JSONObject p = partnerConsent();
        if (p == null || view == null) return;
        Uri page = Uri.parse(String.valueOf(view.getUrl()));
        if (!"https".equalsIgnoreCase(page.getScheme()) || !isDbest(page)) return;
        if (nativePush != null) nativePush.resumePartnerConsent(p.optBoolean("push"));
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

    private boolean trustedCameraPage() {
        return webView != null && isSecureDbest(Uri.parse(String.valueOf(webView.getUrl())));
    }

    private final class BulkCameraBridge {
        @JavascriptInterface public void takePhoto(String id) {
            runOnUiThread(() -> {
                if (!trustedCameraPage() || id == null || !id.matches("[A-Za-z0-9_-]{1,80}")) return;
                if (bulkCameraId != null) { sendBulkCameraResult(id, "", true, "camera_busy"); return; }
                bulkCameraId = id;
                if (ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.CAMERA)
                    != PackageManager.PERMISSION_GRANTED) {
                    ActivityCompat.requestPermissions(MainActivity.this,
                        new String[]{Manifest.permission.CAMERA}, BULK_CAMERA_PERMISSION_REQUEST);
                } else launchBulkCamera();
            });
        }
        @JavascriptInterface public void openSettings() {
            runOnUiThread(() -> {
                if (!trustedCameraPage()) return;
                try {
                    startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                        Uri.parse("package:" + getPackageName())));
                } catch (ActivityNotFoundException ignored) { }
            });
        }
    }

    private void sendBulkCameraResult(String id, String chunk, boolean done, String error) {
        if (!trustedCameraPage() || id == null) return;
        String script = "window.DBEST_BULK_NATIVE_CAMERA_RESULT&&window.DBEST_BULK_NATIVE_CAMERA_RESULT("
            + JSONObject.quote(id) + "," + JSONObject.quote(chunk) + "," + done + ","
            + JSONObject.quote(error) + ");";
        webView.evaluateJavascript(script, null);
    }

    private void finishBulkCameraError(String error) {
        String id = bulkCameraId;
        bulkCameraId = null;
        if (bulkCameraFile != null) { bulkCameraFile.delete(); bulkCameraFile = null; }
        sendBulkCameraResult(id, "", true, error);
    }

    private void launchBulkCamera() {
        if (bulkCameraId == null || !trustedCameraPage()) { finishBulkCameraError("cancelled"); return; }
        try {
            File dir = new File(getCacheDir(), "camera");
            if (!dir.exists() && !dir.mkdirs()) throw new IOException("camera_cache_unavailable");
            bulkCameraFile = File.createTempFile("dbest_bulk_", ".jpg", dir);
            Uri output = FileProvider.getUriForFile(this, getPackageName() + ".fileprovider", bulkCameraFile);
            Intent capture = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
            capture.putExtra(MediaStore.EXTRA_OUTPUT, output);
            capture.setClipData(ClipData.newRawUri("DBest order photo", output));
            capture.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            startActivityForResult(capture, BULK_CAMERA_RESULT);
        } catch (IOException | ActivityNotFoundException | SecurityException | IllegalArgumentException e) {
            finishBulkCameraError("camera_unavailable");
        }
    }

    private void completeBulkCamera() {
        final String id = bulkCameraId;
        final File file = bulkCameraFile;
        bulkCameraId = null;
        bulkCameraFile = null;
        if (id == null || file == null || !file.isFile() || file.length() == 0) {
            if (file != null) file.delete();
            sendBulkCameraResult(id, "", true, "capture_failed");
            return;
        }
        new Thread(() -> {
            String encoded = null;
            try {
                android.graphics.BitmapFactory.Options bounds = new android.graphics.BitmapFactory.Options();
                bounds.inJustDecodeBounds = true;
                android.graphics.BitmapFactory.decodeFile(file.getAbsolutePath(), bounds);
                if (bounds.outWidth <= 0 || bounds.outHeight <= 0) throw new IOException("invalid_image");
                int sample = 1;
                while (Math.max(bounds.outWidth, bounds.outHeight) / sample > 2560) sample *= 2;
                android.graphics.BitmapFactory.Options options = new android.graphics.BitmapFactory.Options();
                options.inSampleSize = sample;
                android.graphics.Bitmap image = android.graphics.BitmapFactory.decodeFile(file.getAbsolutePath(), options);
                if (image == null) throw new IOException("invalid_image");
                int orientation = android.media.ExifInterface.ORIENTATION_NORMAL;
                try {
                    android.media.ExifInterface exif = new android.media.ExifInterface(file.getAbsolutePath());
                    orientation = exif.getAttributeInt(android.media.ExifInterface.TAG_ORIENTATION,
                        android.media.ExifInterface.ORIENTATION_NORMAL);
                } catch (IOException ignored) { }
                android.graphics.Matrix matrix = new android.graphics.Matrix();
                if (orientation == android.media.ExifInterface.ORIENTATION_ROTATE_90) matrix.postRotate(90);
                else if (orientation == android.media.ExifInterface.ORIENTATION_ROTATE_180) matrix.postRotate(180);
                else if (orientation == android.media.ExifInterface.ORIENTATION_ROTATE_270) matrix.postRotate(270);
                if (!matrix.isIdentity()) {
                    android.graphics.Bitmap rotated = android.graphics.Bitmap.createBitmap(
                        image, 0, 0, image.getWidth(), image.getHeight(), matrix, true);
                    if (rotated != image) image.recycle();
                    image = rotated;
                }
                java.io.ByteArrayOutputStream bytes = new java.io.ByteArrayOutputStream();
                if (!image.compress(android.graphics.Bitmap.CompressFormat.JPEG, 88, bytes))
                    throw new IOException("encode_failed");
                image.recycle();
                if (bytes.size() > 8388608) throw new IOException("image_too_large");
                encoded = android.util.Base64.encodeToString(bytes.toByteArray(), android.util.Base64.NO_WRAP);
            } catch (Exception | OutOfMemoryError ignored) {
                encoded = null;
            } finally { file.delete(); }
            final String result = encoded;
            runOnUiThread(() -> {
                if (result == null) { sendBulkCameraResult(id, "", true, "capture_failed"); return; }
                for (int offset = 0; offset < result.length(); offset += 48000) {
                    int end = Math.min(result.length(), offset + 48000);
                    sendBulkCameraResult(id, result.substring(offset, end), end == result.length(), "");
                }
            });
        }).start();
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
        public String getPushStatus() {
            return nativePush == null ? "{}" : nativePush.partnerAlertStatus();
        }
        @android.webkit.JavascriptInterface
        public void prepareLogout() {
            runOnUiThread(() -> {
                Uri page = Uri.parse(webView == null ? "" : String.valueOf(webView.getUrl()));
                if (!"https".equalsIgnoreCase(page.getScheme()) || !isDbest(page) || nativePush == null) return;
                nativePush.preparePartnerLogout(() -> {
                    if (webView != null) webView.evaluateJavascript(
                        "window.dispatchEvent(new Event('dbest-partner-logout-ready'))", null);
                });
            });
        }
        @android.webkit.JavascriptInterface
        public void showNotificationOptions() {
            runOnUiThread(() -> {
                Uri page = Uri.parse(webView == null ? "" : String.valueOf(webView.getUrl()));
                if ("https".equalsIgnoreCase(page.getScheme()) && isDbest(page) && nativePush != null)
                    nativePush.showSettings();
            });
        }
        @android.webkit.JavascriptInterface
        public void openNotificationSettings() {
            runOnUiThread(() -> {
                Uri page = Uri.parse(webView == null ? "" : String.valueOf(webView.getUrl()));
                if (!"https".equalsIgnoreCase(page.getScheme()) || !isDbest(page)) return;
                try {
                    Intent i = new Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS);
                    i.putExtra(android.provider.Settings.EXTRA_APP_PACKAGE, getPackageName());
                    startActivity(i);
                } catch (Exception ignored) {}
            });
        }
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
        public void reconnectAlerts() {
            runOnUiThread(() -> {
                Uri page = Uri.parse(webView == null ? "" : String.valueOf(webView.getUrl()));
                if ("https".equalsIgnoreCase(page.getScheme()) && isDbest(page) && nativePush != null)
                    nativePush.reconnectPartnerAlerts();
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
            if (isPartner() && isPartnerLanding(uri)) showPartnerHome();
            else if (isPartner()) openPortal("Partner workspace", uri.toString());
            else webView.loadUrl(uri.toString());
        }
    }

    private boolean handleUrl(Uri uri) {
        if (uri == null) return false;
        if (isPartner() && "https".equalsIgnoreCase(uri.getScheme()) && isDbest(uri)
                && isPartnerLanding(uri)) {
            showPartnerHome();
            return true;
        }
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

    private boolean isSecureDbest(Uri uri) {
        return uri != null && "https".equalsIgnoreCase(uri.getScheme()) &&
            uri.getPort() == -1 && isDbest(uri);
    }

    private boolean hasLocationPermission() {
        return ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED ||
            ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    private boolean acceptsImages(WebChromeClient.FileChooserParams params) {
        String[] types = params.getAcceptTypes();
        if (types == null || types.length == 0) return true;
        boolean any = false;
        for (String group : types) for (String raw : String.valueOf(group).split(",")) {
            String type = raw.trim().toLowerCase(Locale.ROOT);
            if (type.isEmpty()) continue;
            any = true;
            if (type.equals("*/*") || type.startsWith("image/") ||
                type.equals(".jpg") || type.equals(".jpeg") || type.equals(".png") ||
                type.equals(".webp") || type.equals(".heic")) return true;
        }
        return !any;
    }

    private void finishFileSelection(Uri[] result) {
        ValueCallback<Uri[]> callback = fileCallback;
        fileCallback = null;
        pendingFileParams = null;
        cameraOutput = null;
        if (callback != null) callback.onReceiveValue(result);
    }

    private void openFilePicker() {
        if (fileCallback == null || pendingFileParams == null) return;
        cameraOutput = null;
        try {
            startActivityForResult(pendingFileParams.createIntent(), FILE_REQUEST);
        } catch (ActivityNotFoundException | SecurityException e) {
            Toast.makeText(this, "No file picker is available.", Toast.LENGTH_LONG).show();
            finishFileSelection(null);
        }
    }

    private void requestFileCamera() {
        if (fileCallback == null) return;
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
            ActivityCompat.requestPermissions(this, new String[]{Manifest.permission.CAMERA}, FILE_CAMERA_PERMISSION_REQUEST);
        } else launchFileCamera();
    }

    private void launchFileCamera() {
        if (fileCallback == null) return;
        try {
            File dir = new File(getCacheDir(), "camera");
            if (!dir.exists() && !dir.mkdirs()) throw new IOException("camera_cache_unavailable");
            File[] old = dir.listFiles();
            if (old != null) for (File file : old)
                if (System.currentTimeMillis() - file.lastModified() > 86400000L) file.delete();
            File image = File.createTempFile("dbest_photo_", ".jpg", dir);
            cameraOutput = FileProvider.getUriForFile(this, getPackageName() + ".fileprovider", image);
            Intent capture = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
            capture.putExtra(MediaStore.EXTRA_OUTPUT, cameraOutput);
            capture.setClipData(ClipData.newRawUri("DBest photo", cameraOutput));
            capture.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            startActivityForResult(capture, FILE_REQUEST);
        } catch (IOException | ActivityNotFoundException | SecurityException | IllegalArgumentException e) {
            cameraOutput = null;
            Toast.makeText(this, "Camera unavailable. Choose a file instead.", Toast.LENGTH_LONG).show();
            openFilePicker();
        }
    }

    private void handleWebMediaPermission(PermissionRequest request) {
        if (!isSecureDbest(Uri.parse(request.getOrigin().toString()))) { request.deny(); return; }
        ArrayList<String> resources = new ArrayList<>(), permissions = new ArrayList<>();
        for (String resource : request.getResources()) {
            String permission;
            if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(resource)) permission = Manifest.permission.RECORD_AUDIO;
            else if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(resource)) permission = Manifest.permission.CAMERA;
            else { request.deny(); return; }
            resources.add(resource);
            if (ContextCompat.checkSelfPermission(this, permission) != PackageManager.PERMISSION_GRANTED)
                permissions.add(permission);
        }
        if (resources.isEmpty()) { request.deny(); return; }
        if (permissions.isEmpty()) { request.grant(resources.toArray(new String[0])); return; }
        if (audioPermissionRequest != null) audioPermissionRequest.deny();
        audioPermissionRequest = request;
        pendingMediaResources = resources.toArray(new String[0]);
        pendingMediaPermissions = permissions;
        ActivityCompat.requestPermissions(this, permissions.toArray(new String[0]), AUDIO_REQUEST);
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
            boolean granted = hasLocationPermission();
            geoCallback.invoke(geoOrigin, granted, false);
            geoCallback = null; geoOrigin = null;
        } else if (requestCode == BULK_CAMERA_PERMISSION_REQUEST) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED)
                launchBulkCamera();
            else finishBulkCameraError("permission_denied");
        } else if (requestCode == FILE_CAMERA_PERMISSION_REQUEST) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED)
                launchFileCamera();
            else {
                Toast.makeText(this, "Camera permission denied. Choose a file instead.", Toast.LENGTH_LONG).show();
                openFilePicker();
            }
        } else if (requestCode == AUDIO_REQUEST && audioPermissionRequest != null) {
            PermissionRequest pending = audioPermissionRequest;
            String[] resources = pendingMediaResources;
            ArrayList<String> permissionsNeeded = pendingMediaPermissions;
            audioPermissionRequest = null;
            pendingMediaResources = null;
            pendingMediaPermissions = null;
            boolean granted = permissionsNeeded != null && resources != null &&
                isSecureDbest(Uri.parse(pending.getOrigin().toString()));
            if (granted) for (String permission : permissionsNeeded)
                if (ContextCompat.checkSelfPermission(this, permission) != PackageManager.PERMISSION_GRANTED) granted = false;
            if (granted) pending.grant(resources); else pending.deny();
        } else if (requestCode == VOICE_PERMISSION_REQUEST) {
            if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) launchVoiceInput();
            else deliverVoiceError("microphone_denied");
        }
    }

    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == BULK_CAMERA_RESULT) {
            if (resultCode == RESULT_OK) completeBulkCamera();
            else finishBulkCameraError("cancelled");
        } else if (requestCode == FILE_REQUEST && fileCallback != null) {
            Uri[] result;
            if (cameraOutput != null) {
                result = resultCode == RESULT_OK ? new Uri[]{cameraOutput} : null;
            } else result = WebChromeClient.FileChooserParams.parseResult(resultCode, data);
            finishFileSelection(result);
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
        if (bulkCameraId != null) outState.putString("bulkCameraId", bulkCameraId);
        if (bulkCameraFile != null) outState.putString("bulkCameraPath", bulkCameraFile.getAbsolutePath());
        webView.saveState(outState);
        super.onSaveInstanceState(outState);
    }

    @Override protected void onResume() {
        super.onResume();
        homeResumed = true;
        if (isPartner()) scheduleOffers();
        if (nativePush != null) nativePush.startSessionMonitor();
    }
    @Override protected void onPause() {
        homeResumed = false;
        offersHandler.removeCallbacks(advanceOffers);
        if (nativePush != null) nativePush.stopSessionMonitor();
        super.onPause();
    }
    @Override protected void onDestroy() {
        ++webNavigationGeneration;
        hideWebFailurePanel();
        offersHandler.removeCallbacks(advanceOffers);
        if (nativePush != null) nativePush.shutdown();
        if (audioPermissionRequest != null) { audioPermissionRequest.deny(); audioPermissionRequest = null; }
        if (fileCallback != null) finishFileSelection(null);
        if (textToSpeech != null) { textToSpeech.stop(); textToSpeech.shutdown(); textToSpeech = null; }
        if (webView != null) webView.destroy();
        super.onDestroy();
    }

    private View makeHome() {
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        FrameLayout holder = new FrameLayout(this);
        scroll.addView(holder);
        LinearLayout page = column();
        page.setPadding(dp(16), dp(8), dp(16), dp(24));
        int width = Math.min(680, getResources().getConfiguration().screenWidthDp);
        holder.addView(page, new FrameLayout.LayoutParams(width >= 680 ? dp(680) : -1, -2,
                Gravity.TOP | Gravity.CENTER_HORIZONTAL));

        LinearLayout brand = row();
        ImageView logo = new ImageView(this);
        logo.setImageResource(R.drawable.dbest_brand);
        logo.setScaleType(ImageView.ScaleType.FIT_CENTER);
        logo.setContentDescription("DBest Partner");
        logo.setAdjustViewBounds(true);
        logo.setMaxWidth(dp(120));
        brand.addView(logo, new LinearLayout.LayoutParams(0, dp(48), 1));
        Button notifications = button("Alerts", NAVY, 0xFFEAF0FA);
        notifications.setTextSize(12);
        notifications.setContentDescription("Notification settings");
        notifications.setOnClickListener(v -> { if (nativePush != null) nativePush.showSettings(); });
        brand.addView(notifications, new LinearLayout.LayoutParams(dp(100), dp(48)));
        if (nativePush != null) nativePush.bindPartnerHomeAlertButton(notifications);
        spaceWidth(brand, 8);
        Button privacy = button("⋮", NAVY, 0xFFEAF0FA);
        privacy.setTextSize(23);
        privacy.setContentDescription("Account & Privacy");
        privacy.setOnClickListener(v -> showAccountSettings());
        brand.addView(privacy, new LinearLayout.LayoutParams(dp(48), dp(48)));
        page.addView(brand);
        space(page, 8);

        FrameLayout hero = new FrameLayout(this);
        GradientDrawable heroBg = new GradientDrawable(GradientDrawable.Orientation.TL_BR,
                new int[]{0xFF102951, 0xFF1859E6, 0xFF5A47D9});
        heroBg.setCornerRadius(dp(20));
        hero.setBackground(heroBg);
        hero.setClipToOutline(true);
        hero.addView(new HubGlaze(), new FrameLayout.LayoutParams(-1, -1));
        LinearLayout heroText = column();
        heroText.setPadding(dp(17), dp(8), dp(76), dp(8));
        heroText.addView(txt("Partner Hub", 22, Color.WHITE, true));
        space(heroText, 2);
        heroText.addView(txt("Choose your workspace", 12, 0xFFDCE8FF, false));
        hero.addView(heroText, new FrameLayout.LayoutParams(-1, -2, Gravity.CENTER_VERTICAL));
        page.addView(hero);
        space(page, 12);

        boolean compact = width < 340;
        if (compact) {
            page.addView(roleTile("Vendor", "Grocery | Restaurant | Pharmacy | More", 0xFF087F70, R.drawable.hub_store,
                    "/Vendor", "/partner?type=Vendor", true));
            space(page, 10);
            page.addView(roleTile("Vaahak", "Cab | Bike | Auto-Erickshaw", 0xFF275ADB, R.drawable.hub_ride,
                    "/vaahak", "/partner?type=Vaahak", true));
            space(page, 10);
        } else {
            LinearLayout tiles = row();
            tiles.setGravity(Gravity.TOP);
            tiles.addView(roleTile("Vendor", "Grocery | Restaurant | Pharmacy | More", 0xFF087F70, R.drawable.hub_store,
                    "/Vendor", "/partner?type=Vendor", false), new LinearLayout.LayoutParams(0, -2, 1));
            spaceWidth(tiles, 10);
            tiles.addView(roleTile("Vaahak", "Cab | Bike | Auto-Erickshaw", 0xFF275ADB, R.drawable.hub_ride,
                    "/vaahak", "/partner?type=Vaahak", false), new LinearLayout.LayoutParams(0, -2, 1));
            page.addView(tiles, new LinearLayout.LayoutParams(-1, -2));
            space(page, 10);
        }
        page.addView(roleTile("Service Partner", "Electrician | Plumber | Carpenter", 0xFF8745B8, R.drawable.hub_service,
                "/ServicePartnerDashboard", "/partner?type=Service%20Partner", true));
        space(page, 12);
        addPartnerStories(page);
        space(page, 12);
        addPartnerOffers(page);
        space(page, 12);
        // Keep WhatsApp preferences in the scrollable layout, never over role cards.
        Button whatsapp = button("WhatsApp preferences", Color.WHITE, 0xFF128C7E);
        whatsapp.setTextSize(13);
        whatsapp.setContentDescription("Manage WhatsApp notification preferences");
        whatsapp.setOnClickListener(v -> showPartnerConsent(true));
        page.addView(whatsapp, new LinearLayout.LayoutParams(-1, dp(48)));
        return scroll;
    }


    private final android.os.Handler offersHandler = new android.os.Handler(android.os.Looper.getMainLooper());
    private boolean homeResumed;
    private int offerIndex;
    private FrameLayout offerBanner;
    private TextView offerDots;
    private final int[] spotlightImages = { R.drawable.spot_vendor, R.drawable.spot_vaahak, R.drawable.spot_service };
    private final String[] spotlightNames = { "Vendor", "Vaahak", "Service Partner" };
    private final String[] spotlightDetails = {
        "A local retailer can join as a Vendor, manage a catalogue and receive orders through the workspace.",
        "A driver can join as a Vaahak and use the workspace to manage eligible rides and deliveries.",
        "A technician can join as a Service Partner and manage service requests through the workspace."
    };
    private final String[] offerTitles = { "Grow with DBest", "Join as a Vaahak", "Offer local services" };
    private final String[] offerSubtitles = { "Explore partner opportunities", "Rides and deliveries", "Join the service network" };
    private final String[] offerRoutes = { "/partner?type=Vendor", "/partner?type=Vaahak", "/partner?type=Service%20Partner" };
    private final Runnable advanceOffers = new Runnable() {
        @Override public void run() {
            if (!homeResumed || !partnerHomeVisible) return;
            moveOffer(1);
            offersHandler.postDelayed(this, 7000);
        }
    };

    private void addPartnerStories(LinearLayout page) {
        page.addView(txt("Partner Success Stories", 18, NAVY, true));
        space(page, 3);
        page.addView(txt("Illustrative partner journeys", 12, 0xFF50617A, false));
        space(page, 8);
        LinearLayout cards = row();
        for (int i = 0; i < spotlightImages.length; i++) {
            final int position = i;
            LinearLayout card = new LinearLayout(this);
            card.setOrientation(LinearLayout.VERTICAL);
            card.setBackground(rounded(0xFFEAF0FA, 14));
            card.setClipToOutline(true);
            ImageView photo = new ImageView(this);
            photo.setImageResource(spotlightImages[i]);
            photo.setScaleType(ImageView.ScaleType.CENTER_CROP);
            photo.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
            card.addView(photo, new LinearLayout.LayoutParams(-1, dp(76)));
            TextView label = txt(spotlightNames[i], 12, NAVY, true);
            label.setGravity(Gravity.CENTER);
            label.setPadding(dp(2), dp(5), dp(2), dp(5));
            label.setMinHeight(dp(36));
            card.addView(label, new LinearLayout.LayoutParams(-1, -2));
            card.setContentDescription("Illustrative story: " + spotlightNames[i]);
            card.setOnClickListener(v -> new android.app.AlertDialog.Builder(this)
                    .setTitle(spotlightNames[position])
                    .setMessage("Illustrative journey\n\n" + spotlightDetails[position])
                    .setPositiveButton("Close", null).show());
            if (i > 0) spaceWidth(cards, 6);
            cards.addView(card, new LinearLayout.LayoutParams(0, -2, 1f));
        }
        page.addView(cards, new LinearLayout.LayoutParams(-1, -2));
    }

    private void addPartnerOffers(LinearLayout page) {
        page.addView(txt("Partner Offers & Updates", 18, NAVY, true));
        space(page, 8);
        offerBanner = new FrameLayout(this);
        offerBanner.setClipToOutline(true);
        offerBanner.setBackground(rounded(BLUE, 16));
        page.addView(offerBanner, new LinearLayout.LayoutParams(-1, dp(88)));
        offerBanner.setOnTouchListener(new View.OnTouchListener() {
            float startX;
            @Override public boolean onTouch(View v, android.view.MotionEvent e) {
                if (e.getActionMasked() == android.view.MotionEvent.ACTION_DOWN) {
                    startX = e.getX();
                    offersHandler.removeCallbacks(advanceOffers);
                    return true;
                }
                if (e.getActionMasked() == android.view.MotionEvent.ACTION_UP) {
                    float delta = e.getX() - startX;
                    if (Math.abs(delta) > dp(35)) moveOffer(delta < 0 ? 1 : -1);
                    else v.performClick();
                    scheduleOffers();
                    return true;
                }
                if (e.getActionMasked() == android.view.MotionEvent.ACTION_CANCEL) scheduleOffers();
                return true;
            }
        });
        offerBanner.setOnClickListener(v -> openPortal(new String[]{"Vendor · Join", "Vaahak · Join", "Service Partner · Join"}[offerIndex], offerRoutes[offerIndex]));
        LinearLayout controls = row();
        controls.setGravity(Gravity.CENTER);
        Button prev = button("‹", NAVY, 0xFFEAF0FA);
        prev.setContentDescription("Previous partner update");
        prev.setOnClickListener(v -> { moveOffer(-1); scheduleOffers(); });
        controls.addView(prev, new LinearLayout.LayoutParams(dp(48), dp(48)));
        offerDots = txt("", 14, BLUE, true);
        offerDots.setGravity(Gravity.CENTER);
        controls.addView(offerDots, new LinearLayout.LayoutParams(dp(72), dp(48)));
        Button next = button("›", NAVY, 0xFFEAF0FA);
        next.setContentDescription("Next partner update");
        next.setOnClickListener(v -> { moveOffer(1); scheduleOffers(); });
        controls.addView(next, new LinearLayout.LayoutParams(dp(48), dp(48)));
        page.addView(controls);
        renderOffer();
    }

    private void renderOffer() {
        if (offerBanner == null) return;
        offerBanner.removeAllViews();
        GradientDrawable bg = new GradientDrawable(GradientDrawable.Orientation.TL_BR,
                new int[]{0xFF102951, 0xFF1859E6, 0xFF5A47D9});
        bg.setCornerRadius(dp(16));
        offerBanner.setBackground(bg);
        ImageView photo = new ImageView(this);
        photo.setImageResource(spotlightImages[offerIndex]);
        photo.setScaleType(ImageView.ScaleType.CENTER_CROP);
        photo.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
        int imageWidth = getResources().getConfiguration().screenWidthDp < 360 ? 86 : 112;
        offerBanner.addView(photo, new FrameLayout.LayoutParams(dp(imageWidth), -1, Gravity.END));
        View fade = new View(this);
        fade.setBackground(new GradientDrawable(GradientDrawable.Orientation.LEFT_RIGHT,
                new int[]{0xFF1748C2, 0x001748C2}));
        FrameLayout.LayoutParams fadeLp = new FrameLayout.LayoutParams(dp(26), -1, Gravity.END);
        fadeLp.rightMargin = dp(imageWidth - 26);
        offerBanner.addView(fade, fadeLp);
        LinearLayout words = column();
        words.setGravity(Gravity.CENTER_VERTICAL);
        words.setPadding(dp(12), 0, dp(2), 0);
        words.addView(txt(offerTitles[offerIndex], 17, Color.WHITE, true));
        space(words, 3);
        words.addView(txt(offerSubtitles[offerIndex], 12, 0xFFDCE8FF, false));
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(-1, -1);
        lp.rightMargin = dp(imageWidth + 8);
        offerBanner.addView(words, lp);
        offerBanner.setContentDescription(offerTitles[offerIndex] + ". " + offerSubtitles[offerIndex] + ". Open workspace");
        if (offerDots != null) {
            offerDots.setText((offerIndex == 0 ? "●" : "○") + " " +
                    (offerIndex == 1 ? "●" : "○") + " " + (offerIndex == 2 ? "●" : "○"));
            offerDots.setContentDescription("Update " + (offerIndex + 1) + " of " + offerTitles.length);
        }
    }

    private void moveOffer(int direction) {
        offerIndex = (offerIndex + direction + offerTitles.length) % offerTitles.length;
        renderOffer();
    }

    private void scheduleOffers() {
        offersHandler.removeCallbacks(advanceOffers);
        android.view.accessibility.AccessibilityManager accessibility =
                (android.view.accessibility.AccessibilityManager) getSystemService(ACCESSIBILITY_SERVICE);
        if (homeResumed && !!partnerHomeVisible && (accessibility == null || !accessibility.isTouchExplorationEnabled()))
            offersHandler.postDelayed(advanceOffers, 7000);
    }

    // Subtle decorative rings stay behind the text and do not receive accessibility focus.
    private final class HubGlaze extends View {
        private final android.graphics.Paint paint = new android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG);
        HubGlaze() {
            super(MainActivity.this);
            setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
        }
        @Override protected void onMeasure(int widthSpec, int heightSpec) {
            setMeasuredDimension(MeasureSpec.getMode(widthSpec) == MeasureSpec.EXACTLY
                    ? MeasureSpec.getSize(widthSpec) : 0,
                    MeasureSpec.getMode(heightSpec) == MeasureSpec.EXACTLY
                    ? MeasureSpec.getSize(heightSpec) : 0);
        }
        @Override protected void onDraw(android.graphics.Canvas c) {
            super.onDraw(c);
            float x = getWidth() - dp(20), y = getHeight() * .5f;
            paint.setStyle(android.graphics.Paint.Style.STROKE);
            paint.setStrokeWidth(dp(1));
            for (int r : new int[]{22, 34, 46, 58}) {
                paint.setColor(0x44FFFFFF);
                c.drawCircle(x, y, dp(r), paint);
            }
            paint.setStyle(android.graphics.Paint.Style.FILL);
            paint.setColor(0x99C7F0FF);
            c.drawCircle(x - dp(30), y - dp(20), dp(3), paint);
        }
    }

    private View roleTile(String title, String subtitle, int accent, int art,
                          String loginPath, String joinPath, boolean wide) {
        LinearLayout card = column();
        GradientDrawable bg = new GradientDrawable(GradientDrawable.Orientation.TL_BR,
                new int[]{Color.WHITE, tint(accent)});
        bg.setCornerRadius(dp(20));
        bg.setStroke(dp(1), tint(accent));
        card.setBackground(bg);
        card.setElevation(dp(2));
        card.setPadding(dp(10), dp(10), dp(10), dp(10));
        card.setOnClickListener(v -> openPortal(title, loginPath));
        card.setContentDescription("Open " + title + " workspace");
        ImageView artView = new ImageView(this);
        artView.setImageResource(art);
        artView.setScaleType(ImageView.ScaleType.FIT_CENTER);
        artView.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
        LinearLayout details = column();
        if (wide) {
            LinearLayout content = row();
            int artWidth = getResources().getConfiguration().screenWidthDp < 360 ? 76 : 112;
            content.addView(artView, new LinearLayout.LayoutParams(dp(artWidth), dp(76)));
            spaceWidth(content, 10);
            content.addView(details, new LinearLayout.LayoutParams(0, -2, 1));
            card.addView(content);
        } else {
            artView.setAdjustViewBounds(true);
            card.addView(artView, new LinearLayout.LayoutParams(-1, dp(90)));
            space(card, 4);
            card.addView(details);
        }
        details.addView(txt(title, 17, NAVY, true));
        space(details, 2);
        TextView categories = txt(subtitle, 12, 0xFF50617A, false);
        // Keep the two compact tiles aligned while allowing larger accessibility fonts to wrap.
        if (!wide) categories.setMinLines(2);
        details.addView(categories);
        if (wide) space(details, 8);
        else space(card, 8);
        LinearLayout actions = row();
        Button open = button("Open", Color.WHITE, accent);
        open.setContentDescription("Open " + title + " workspace");
        open.setOnClickListener(v -> openPortal(title, loginPath));
        actions.addView(open, new LinearLayout.LayoutParams(0, dp(48), 1));
        spaceWidth(actions, 6);
        Button join = button("Join", accent, tint(accent));
        join.setContentDescription("Join as " + title);
        join.setOnClickListener(v -> openPortal(title + " · Join", joinPath));
        actions.addView(join, new LinearLayout.LayoutParams(0, dp(48), 0.75f));
        if (wide) details.addView(actions);
        else card.addView(actions);
        return card;
    }

    private void showAccountSettings() {
        new android.app.AlertDialog.Builder(this)
            .setTitle("Account & Privacy")
            .setItems(new String[]{"Notification settings", "Request account deletion", "Deletion instructions", "WhatsApp preferences"},
                (dialog, which) -> {
                    if (which == 0 && nativePush != null) nativePush.showSettings();
                    else if (which == 1) showAccountDeletion();
                    else if (which == 2) openExternal(Uri.parse("https://dbest4u.com/data-deletion"));
                    else if (which == 3) showPartnerConsent(true);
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

