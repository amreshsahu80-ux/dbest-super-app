package com.dbest4u.partner;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Environment;
import android.os.Bundle;
import android.provider.MediaStore;
import android.speech.RecognizerIntent;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.webkit.JavascriptInterface;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.MotionEvent;
import android.webkit.GeolocationPermissions;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import androidx.activity.ComponentActivity;
import androidx.activity.OnBackPressedCallback;
import androidx.annotation.NonNull;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import org.json.JSONObject;
import java.io.File;
import java.util.ArrayList;
import java.util.Locale;
import java.util.UUID;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;

public final class MainActivity extends ComponentActivity {
    private static final String ORIGIN = "https://dbest4u.com";
    // Keep document-picker request codes separate from location permission (1202)
    // and push-notification permission requests.
    private static final int FILE_REQUEST = 1301;
    private static final int FILE_REQUEST_MAX = 1350;
    private static final int LOCATION_REQUEST = 1202;
    private static final int VOICE_PERMISSION_REQUEST = 1203;
    private static final int VOICE_RESULT_REQUEST = 1204;
    private static final int NAVY = 0xFF10264B;
    private static final int BLUE = 0xFF1760FF;
    private static final int BG = 0xFFF5F7FC;

    private FrameLayout screenHost;
    private PartnerPushTestController partnerTestPush;
    private View homeScreen;
    private LinearLayout homeActions;
    private LinearLayout browserShell;
    private WebView webView;
    private TextView browserTitle;
    private ProgressBar browserLoading;
    private ValueCallback<Uri[]> fileCallback;
    private int nextFileRequestCode = FILE_REQUEST;
    private int activeFileRequestCode = -1;
    private GeolocationPermissions.Callback locationCallback;
    private String locationOrigin;
    // Keep the Android permission request reserved until its result arrives,
    // even if the originating workspace is closed in the meantime.
    private boolean locationPermissionRequestInFlight;
    private boolean showingBrowser;
    private boolean genieAutoOpenPending;
    private boolean resetWorkspaceHistoryOnLoad;
    private String currentRole = "";
    private Uri pendingCameraUri;
    private File pendingCameraFile;
    private String pendingVoiceLocale = "en-IN";
    private TextToSpeech textToSpeech;
    private boolean textToSpeechReady;
    private String pendingSpeechText;
    private String pendingSpeechLocale = "en-IN";
    private float swipeDownX, swipeDownY;
    private long swipeDownAt, lastSwipeBackAt;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(BG);

        // Android 15/16 edge-to-edge: protect both status/navigation bars and cutouts.
        ViewCompat.setOnApplyWindowInsetsListener(root, (view, windowInsets) -> {
            Insets area = windowInsets.getInsets(
                    WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            view.setPadding(area.left, area.top, area.right, area.bottom);
            return WindowInsetsCompat.CONSUMED;
        });
        screenHost = new FrameLayout(this);
        root.addView(screenHost, new FrameLayout.LayoutParams(-1, -1));
        setContentView(root);
        ViewCompat.requestApplyInsets(root);

        homeScreen = makeHome();
        browserShell = makeBrowser();
        screenHost.addView(homeScreen, new FrameLayout.LayoutParams(-1, -1));
        screenHost.addView(browserShell, new FrameLayout.LayoutParams(-1, -1));
        showHome();
        // Production-identity canary candidate. Explicit consent and login are
        // required before registration. Sender activation is a separate server release.
        partnerTestPush = new PartnerPushTestController(this, screenHost, webView, () -> currentRole);
        partnerTestPush.attachToHome(homeActions);
        openTrustedPushTarget(getIntent());

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override public void handleOnBackPressed() {
                if (!showingBrowser) {
                    finish();
                } else if (!resetWorkspaceHistoryOnLoad && webView.canGoBack()) {
                    webView.goBack();
                } else {
                    showHome();
                }
            }
        });
    }

    private View makeHome() {
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        scroll.setClipToPadding(false);
        LinearLayout page = column();
        page.setPadding(dp(18), dp(12), dp(18), dp(24));
        scroll.addView(page);

        // Genuine DBest logo, bundled locally so the first screen never waits for network images.
        LinearLayout brand = row();
        ImageView logo = new ImageView(this);
        logo.setImageResource(R.drawable.dbest_brand);
        logo.setAdjustViewBounds(true);
        logo.setScaleType(ImageView.ScaleType.FIT_CENTER);
        brand.addView(logo, new LinearLayout.LayoutParams(dp(118), dp(48)));
        View empty = new View(this);
        brand.addView(empty, new LinearLayout.LayoutParams(0, 1, 1));
        TextView partner = txt("PARTNER NETWORK", 11, BLUE, true);
        partner.setGravity(Gravity.RIGHT | Gravity.CENTER_VERTICAL);
        brand.addView(partner);
        spaceWidth(brand, dp(8));
        Button privacyMenu = button("⋮", NAVY, 0xFFF0F4FB);
        privacyMenu.setContentDescription("Account & Privacy");
        privacyMenu.setTextSize(23);
        privacyMenu.setOnClickListener(v -> showAccountSettings());
        brand.addView(privacyMenu, new LinearLayout.LayoutParams(dp(48), dp(48)));
        brand.setPadding(dp(10), dp(6), dp(8), dp(6));
        brand.setBackground(bordered(Color.WHITE, 0xFFE6EBF3, 17));
        page.addView(brand);
        space(page, 12);

        LinearLayout hero = column();
        hero.setPadding(dp(18), dp(16), dp(18), dp(16));
        GradientDrawable heroShape = new GradientDrawable(
                GradientDrawable.Orientation.TL_BR,
                new int[]{0xFF102F68, 0xFF1760FF, 0xFF6D52EF});
        heroShape.setCornerRadius(dp(22));
        hero.setBackground(heroShape);
        hero.addView(txt("DBEST PARTNER", 10, 0xFFE6EDFF, true));
        space(hero, 5);
        hero.addView(txt("Your business, in one place", 21, Color.WHITE, true));
        space(hero, 4);
        TextView caption = txt("Orders, rides and service requests—all in one partner app.", 12, 0xFFF0F3FF, false);
        caption.setLineSpacing(dp(2), 1);
        hero.addView(caption);
        page.addView(hero);
        space(page, 16);

        page.addView(txt("Choose your workspace", 19, NAVY, true));
        space(page, 3);
        page.addView(txt("Open the workspace for your partner role.", 12, 0xFF627189, false));
        space(page, 10);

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
        space(page, 14);

        homeActions = row();
        homeActions.setGravity(Gravity.CENTER);
        homeActions.setPadding(dp(12), dp(8), dp(12), dp(8));
        homeActions.setBackground(bordered(Color.WHITE, 0xFFE1E8F2, 18));
        LinearLayout genie = row();
        genie.setGravity(Gravity.CENTER);
        genie.setPadding(dp(12), dp(5), dp(12), dp(5));
        genie.setBackground(rounded(BLUE, 24));
        genie.setContentDescription("Open Genie for a partner workspace — Hukum mere Aaka");
        genie.setFocusable(true);
        genie.setClickable(true);
        TextView genieStar = txt("✦", 18, Color.WHITE, true);
        genie.addView(genieStar, new LinearLayout.LayoutParams(-2, -2));
        spaceWidth(genie, dp(8));
        LinearLayout genieCopy = column();
        genieCopy.setGravity(Gravity.CENTER_VERTICAL);
        genieCopy.addView(txt("Genie", 16, Color.WHITE, true));
        genieCopy.addView(txt("Hukum mere Aaka", 10, 0xFFDDE8FF, false));
        genie.addView(genieCopy, new LinearLayout.LayoutParams(-2, -2));
        genie.setOnClickListener(v -> new android.app.AlertDialog.Builder(this)
                .setTitle("Choose a Genie workspace")
                .setItems(new String[]{"Vendor", "Vaahak", "Service Partner"}, (dialog, which) -> {
                    if (which == 0) openPortal("Vendor", "/Vendor?openGenie=1");
                    else if (which == 1) openPortal("Vaahak", "/vaahak?openGenie=1");
                    else openPortal("Service Partner", "/ServicePartnerDashboard?openGenie=1");
                })
                .setNegativeButton("Cancel", null)
                .show());
        homeActions.addView(genie, new LinearLayout.LayoutParams(0, dp(56), 1));
        spaceWidth(homeActions, dp(10));
        page.addView(homeActions);
        space(page, 14);

        LinearLayout footer = column();
        footer.setPadding(dp(14), dp(10), dp(14), dp(10));
        footer.setBackground(rounded(0xFFEAF0FA, 15));
        footer.addView(txt("Your existing DBest partner login remains unchanged.", 12, 0xFF536780, false));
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
        card.setPadding(dp(10), dp(10), dp(10), dp(10));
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
        card.addView(photoFrame, new LinearLayout.LayoutParams(-1, dp(82)));

        space(card, 8);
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
        ready.setMaxWidth(dp(100));
        ready.setEllipsize(android.text.TextUtils.TruncateAt.END);
        ready.setGravity(Gravity.RIGHT | Gravity.CENTER_VERTICAL);
        titleRow.addView(ready, new LinearLayout.LayoutParams(-2, -2));
        card.addView(titleRow);
        space(card, 4);
        TextView desc = txt(summary, 12, 0xFF657187, false);
        desc.setPadding(dp(4), 0, dp(4), 0);
        card.addView(desc);
        space(card, 8);

        LinearLayout actions = row();
        Button workspace = button("Open workspace", Color.WHITE, color);
        workspace.setContentDescription("Open " + title + " workspace");
        workspace.setOnClickListener(v -> openPortal(title, loginPath));
        actions.addView(workspace, new LinearLayout.LayoutParams(0, dp(48), 1.5f));
        spaceWidth(actions, 8);
        Button join = button("Join", color, tint(color));
        join.setContentDescription("Join as " + title);
        join.setOnClickListener(v -> openPortal(title + " · Join", joinPath));
        actions.addView(join, new LinearLayout.LayoutParams(0, dp(48), 0.72f));
        card.addView(actions);
        // Make the image/title area actionable without changing the separate Join action.
        // Child buttons retain their own click handlers and routes.
        card.setClickable(true);
        card.setFocusable(true);
        card.setContentDescription(title + " partner card. Open workspace");
        card.setOnClickListener(v -> openPortal(title, loginPath));
        return card;
    }

    private LinearLayout makeBrowser() {
        LinearLayout shell = column();
        shell.setBackgroundColor(Color.WHITE);
        LinearLayout bar = row();
        bar.setPadding(dp(4), dp(3), dp(4), dp(3));
        bar.setBackgroundColor(Color.WHITE);
        Button back = button("‹", NAVY, 0xFFF0F4FB);
        back.setTextSize(24);
        back.setContentDescription("Back");
        back.setOnClickListener(v -> {
            if (!resetWorkspaceHistoryOnLoad && webView.canGoBack()) webView.goBack();
            else showHome();
        });
        bar.addView(back, new LinearLayout.LayoutParams(dp(48), dp(48)));
        browserTitle = txt("DBest Partner", 13, NAVY, true);
        browserTitle.setGravity(Gravity.CENTER_VERTICAL);
        browserTitle.setSingleLine(true);
        browserTitle.setEllipsize(android.text.TextUtils.TruncateAt.END);
        browserTitle.setPadding(dp(4), 0, dp(4), 0);
        bar.addView(browserTitle, new LinearLayout.LayoutParams(0, dp(48), 1));
        // Explicit action inside the selected Vendor, Vaahak or Service
        // Partner workspace. No user token is uploaded without consent.
        Button linkAccount = button("Link", Color.WHITE, BLUE);
        linkAccount.setTextSize(11);
        linkAccount.setContentDescription("Link signed-in partner account to notifications");
        linkAccount.setOnClickListener(v -> {
            if (partnerTestPush != null) partnerTestPush.connectAccount();
        });
        bar.addView(linkAccount, new LinearLayout.LayoutParams(dp(52), dp(48)));
        spaceWidth(bar, dp(4));
        Button home = button("⌂", BLUE, 0xFFEAF0FF);
        home.setTextSize(23);
        home.setContentDescription("Partner home");
        home.setOnClickListener(v -> showHome());
        bar.addView(home, new LinearLayout.LayoutParams(dp(48), dp(48)));
        // All Partner roles use the same privacy menu; never show
        // account-deletion copy inside the public-facing workspace header.
        Button privacy = button("⋮", NAVY, 0xFFF0F4FB);
        privacy.setTextSize(23);
        privacy.setContentDescription("Account & Privacy");
        privacy.setOnClickListener(v -> showAccountSettings());
        bar.addView(privacy, new LinearLayout.LayoutParams(dp(48), dp(48)));
        shell.addView(bar);

        webView = new WebView(this);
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
                if (dx < -Math.max(56f, webView.getWidth() / density * 0.16f)
                        && Math.abs(dy) < Math.max(80f, webView.getHeight() / density * 0.12f)
                        && elapsed < 1500 && android.os.SystemClock.uptimeMillis() - lastSwipeBackAt > 650) {
                    lastSwipeBackAt = android.os.SystemClock.uptimeMillis();
                    dispatchSwipeBack(swipeDownX, swipeDownY, event.getX() / density, event.getY() / density);
                }
            }
            return false;
        });
        webView.setBackgroundColor(Color.WHITE);
        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setGeolocationEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setMediaPlaybackRequiresUserGesture(false);
        if (android.os.Build.VERSION.SDK_INT >= 26) s.setSafeBrowsingEnabled(true);

        webView.setWebViewClient(new WebViewClient() {
            @Override public android.webkit.WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest request) {
                Uri requested = request.getUrl();
                if (isDbest(requested) && "/dbest-ai-saathi-live.js".equals(requested.getPath())) {
                    try {
                        return new android.webkit.WebResourceResponse("application/javascript", "UTF-8",
                                getAssets().open("dbest-ai-saathi-live.js"));
                    } catch (java.io.IOException ignored) { }
                }
                return super.shouldInterceptRequest(v, request);
            }
            @Override public void onPageStarted(WebView v, String url, android.graphics.Bitmap favicon) {
                // Show progress for in-portal navigation and redirects, not only the first workspace open.
                // Never expose a loading overlay on the native home screen.
                // A late start event from an abandoned role must not revive the loading bar.
                if (showingBrowser && url != null && url.equals(v.getUrl())
                        && browserLoading != null) browserLoading.setVisibility(View.VISIBLE);
            }
            @Override public void onPageFinished(WebView v, String url) {
                // WebView may finish an older navigation after a different role has opened.
                // Only the currently displayed main-frame URL may clear history, change
                // the header, or dismiss the new workspace's progress indicator.
                if (!showingBrowser || url == null || !url.equals(v.getUrl())) return;
                if (isDbest(Uri.parse(url))) installLeftSwipeBack(v);
                if (resetWorkspaceHistoryOnLoad && showingBrowser) {
                    v.clearHistory();
                    resetWorkspaceHistoryOnLoad = false;
                }
                if (browserLoading != null) browserLoading.setVisibility(View.GONE);
                // A Join flow may redirect to the signed-in workspace. Reflect the
                // actual destination instead of retaining a stale "Join" title.
                Uri loaded = Uri.parse(url);
                if (genieAutoOpenPending && isSelectedPartnerWorkspace(loaded)) {
                    // Explicitly run the bundled assistant after the selected Partner
                    // workspace finishes loading; wrappers/auth redirects may not run it.
                    genieAutoOpenPending = false;
                    injectAndOpenPartnerGenie(v);
                }
                if (isDbest(loaded) && browserTitle != null && currentRole != null) {
                    String path = loaded.getPath() == null ? "" : loaded.getPath().toLowerCase(java.util.Locale.ROOT);
                    String role = currentRole.replace(" · Join", "");
                    boolean workspace = ("Vaahak".equals(role) && path.equals("/vaahak"))
                            || ("Vendor".equals(role) && path.equals("/vendor"))
                            || ("Service Partner".equals(role) && path.equals("/servicepartnerdashboard"));
                    if (workspace) browserTitle.setText(role + " · Workspace");
                }
                if (showingBrowser && partnerTestPush != null && isDbest(Uri.parse(url))) {
                    final String completedUrl = url;
                    final String completedRole = currentRole;
                    v.postDelayed(() -> {
                        // A delayed callback from a previous role must not update push
                        // state after Home navigation or a subsequent workspace switch.
                        if (showingBrowser && partnerTestPush != null
                                && java.util.Objects.equals(completedRole, currentRole)
                                && completedUrl.equals(v.getUrl())) {
                            partnerTestPush.onPortalPageLoaded();
                        }
                    }, 500);
                }
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
                // Only top-level navigation may launch external apps. Embedded payment,
                // authentication and support frames must never trigger ACTION_VIEW.
                if (!req.isForMainFrame()) return false;
                return route(req.getUrl());
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, String url) {
                return route(Uri.parse(url));
            }
            @Override public void onReceivedError(WebView v, WebResourceRequest req,
                                                   android.webkit.WebResourceError error) {
                // Ignore a late main-frame failure from a previous workspace or redirect.
                // It must not hide the current role's progress or show a false error.
                if (req.isForMainFrame() && showingBrowser
                        && req.getUrl() != null && req.getUrl().toString().equals(v.getUrl())) {
                    if (browserLoading != null) browserLoading.setVisibility(View.GONE);
                    Toast.makeText(MainActivity.this,
                            "Unable to load partner portal. Check your connection.", Toast.LENGTH_SHORT).show();
                }
            }
        });
        webView.setWebChromeClient(new WebChromeClient() {
            @Override public void onGeolocationPermissionsShowPrompt(
                    String origin, GeolocationPermissions.Callback callback) {
                if (!showingBrowser || origin == null || !isDbest(Uri.parse(origin))
                        || locationPermissionRequestInFlight) {
                    callback.invoke(origin, false, false);
                    return;
                }
                if (ContextCompat.checkSelfPermission(MainActivity.this,
                        Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED) {
                    callback.invoke(origin, true, false);
                } else {
                    locationOrigin = origin;
                    locationCallback = callback;
                    locationPermissionRequestInFlight = true;
                    ActivityCompat.requestPermissions(MainActivity.this,
                            new String[]{Manifest.permission.ACCESS_FINE_LOCATION,
                                    Manifest.permission.ACCESS_COARSE_LOCATION}, LOCATION_REQUEST);
                }
            }
            @Override public boolean onShowFileChooser(WebView v,
                    ValueCallback<Uri[]> callback, FileChooserParams params) {
                // A delayed chooser request must not launch over Home or another
                // role. Only the visible trusted workspace may request files.
                String activeUrl = v.getUrl();
                if (!showingBrowser || activeUrl == null || !isDbest(Uri.parse(activeUrl))) {
                    callback.onReceiveValue(null);
                    return true;
                }
                cancelPendingFileChooser();
                fileCallback = callback;
                // Give each picker launch a distinct request code. An old picker result
                // must not be delivered to a new role's pending chooser callback.
                int requestCode = nextFileRequestCode;
                nextFileRequestCode = nextFileRequestCode >= FILE_REQUEST_MAX
                        ? FILE_REQUEST : nextFileRequestCode + 1;
                activeFileRequestCode = requestCode;
                try {
                    Intent picker = params.createIntent();
                    String[] types = params.getAcceptTypes();
                    boolean wantsImage = params.isCaptureEnabled();
                    boolean hasAcceptType = false;
                    if (types != null) for (String type : types) {
                        if (type == null || type.trim().isEmpty()) continue;
                        hasAcceptType = true;
                        if (type.toLowerCase(Locale.ROOT).contains("image")) wantsImage = true;
                    }
                    if (!hasAcceptType) wantsImage = true;
                    if (wantsImage) {
                        File pictureDir = getExternalFilesDir(Environment.DIRECTORY_PICTURES);
                        if (pictureDir == null) { pictureDir = new File(getCacheDir(), "Pictures"); pictureDir.mkdirs(); }
                        File photo = File.createTempFile("dbest_partner_", ".jpg", pictureDir);
                        pendingCameraFile = photo;
                        pendingCameraUri = FileProvider.getUriForFile(MainActivity.this, getPackageName() + ".fileprovider", photo);
                        Intent camera = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, pendingCameraUri)
                                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
                        camera.setClipData(ClipData.newUri(getContentResolver(), "DBest Partner photo", pendingCameraUri));
                        if (camera.resolveActivity(getPackageManager()) != null) {
                            Intent chooser = Intent.createChooser(picker, "Choose image or take photo");
                            chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[]{camera});
                            chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
                            startActivityForResult(chooser, requestCode);
                        } else startActivityForResult(picker, requestCode);
                    } else startActivityForResult(picker, requestCode);
                    return true;
                } catch (Exception e) {
                    pendingCameraUri = null;
                    if (pendingCameraFile != null) pendingCameraFile.delete();
                    pendingCameraFile = null;
                    cancelPendingFileChooser();
                    return true;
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
                });
                if (pendingSpeechText != null) { String text = pendingSpeechText, lang = pendingSpeechLocale; pendingSpeechText = null; speakNative(text, lang); }
            }
        });
        webView.setDownloadListener((url, agent, disposition, mime, length) -> {
            if (!showingBrowser || url == null) return;
            Uri u = Uri.parse(url);
            if (isHttp(u)) openExternal(u);
            else Toast.makeText(this, "Download link is not supported.", Toast.LENGTH_SHORT).show();
        });
        browserLoading = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        browserLoading.setIndeterminate(true);
        browserLoading.setContentDescription("Loading partner workspace");
        browserLoading.setVisibility(View.GONE);
        shell.addView(browserLoading, new LinearLayout.LayoutParams(-1, dp(3)));
        shell.addView(webView, new LinearLayout.LayoutParams(-1, 0, 1));
        return shell;
    }

    private final class SaathiNativeBridge {
        @JavascriptInterface public void startVoice(String language) {
            runOnUiThread(() -> {
                if (webView.getUrl() == null || !isDbest(Uri.parse(webView.getUrl()))) { deliverVoiceError("untrusted_origin"); return; }
                pendingVoiceLocale = safeLocale(language);
                if (ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED)
                    ActivityCompat.requestPermissions(MainActivity.this, new String[]{Manifest.permission.RECORD_AUDIO}, VOICE_PERMISSION_REQUEST);
                else launchVoiceInput();
            });
        }
        @JavascriptInterface public void speak(String text, String language) {
            runOnUiThread(() -> { if (webView.getUrl() != null && isDbest(Uri.parse(webView.getUrl()))) speakNative(text, safeLocale(language)); });
        }
    }
    private String safeLocale(String value) {
        if (value == null) return "en-IN";
        switch (value.toLowerCase(Locale.ROOT)) {
            case "hi-in": case "or-in": case "bn-in": case "ta-in": case "te-in": case "en-in": return value;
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
    private void deliverVoiceError(String error) { runOnUiThread(() -> { if (webView != null) webView.evaluateJavascript("window.DBEST_SAATHI_NATIVE_ERROR(" + JSONObject.quote(error) + ")", null); }); }
    private void saathiSpeechStatus(String status) { runOnUiThread(() -> { if (webView != null) webView.evaluateJavascript("window.DBEST_SAATHI_NATIVE_SPEECH_STATUS(" + JSONObject.quote(status) + ")", null); }); }
    private void speakNative(String text, String language) {
        if (text == null || text.trim().isEmpty()) return;
        if (textToSpeech == null || !textToSpeechReady) { pendingSpeechText = text; pendingSpeechLocale = language; return; }
        int languageStatus = textToSpeech.setLanguage(Locale.forLanguageTag(language));
        if (languageStatus == TextToSpeech.LANG_MISSING_DATA || languageStatus == TextToSpeech.LANG_NOT_SUPPORTED) {
            languageStatus = textToSpeech.setLanguage(Locale.getDefault());
            if (languageStatus == TextToSpeech.LANG_MISSING_DATA || languageStatus == TextToSpeech.LANG_NOT_SUPPORTED) {
                saathiSpeechStatus("failed"); return;
            }
        }
        textToSpeech.speak(text, TextToSpeech.QUEUE_FLUSH, null, "dbest-partner-saathi-" + UUID.randomUUID());
    }

    private boolean route(Uri url) {
        // A hidden workspace can still emit a delayed navigation after Home.
        // Never launch an external application or navigate the hidden portal from it.
        if (!showingBrowser || url == null) return true;
        String scheme = url.getScheme();
        if ("about".equalsIgnoreCase(scheme)) return false;
        if (isDbest(url)) return false;
        if (isHttp(url) || "tel".equalsIgnoreCase(scheme)
                || "mailto".equalsIgnoreCase(scheme) || "geo".equalsIgnoreCase(scheme)
                || "market".equalsIgnoreCase(scheme)) openExternal(url);
        return true; // Block file://, javascript:, data:, intent: and other untrusted schemes.
    }

    private boolean isHttp(Uri u) {
        return u != null && ("https".equalsIgnoreCase(u.getScheme())
                || "http".equalsIgnoreCase(u.getScheme()));
    }

    private boolean isDbest(Uri u) {
        if (u == null || !"https".equalsIgnoreCase(u.getScheme()) || (u.getPort() != -1 && u.getPort() != 443)) return false;
        String host = u.getHost();
        return host != null && (host.equalsIgnoreCase("dbest4u.com")
                || host.equalsIgnoreCase("www.dbest4u.com"));
    }

    /** Leftward page swipe returns within the current workspace without stealing form, map or carousel gestures. */
    private void installLeftSwipeBack(WebView view) {
        String script = "window.__DBEST_LEFT_SWIPE_BACK_NATIVE=true;";
        view.evaluateJavascript(script, null);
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

    // Keep account removal discoverable, but only in a deliberate menu,
    // matching DBest Main's Account & Privacy interaction.
    private void showAccountSettings() {
        new android.app.AlertDialog.Builder(this)
            .setTitle("Account & Privacy")
            .setItems(new String[]{"Request account deletion", "Deletion instructions"},
                (dialog, which) -> {
                    if (which == 0) showAccountDeletion();
                    else if (which == 1) openExternal(Uri.parse("https://dbest4u.com/data-deletion"));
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

    private void openExternal(Uri uri) {
        try {
            Intent i = new Intent(Intent.ACTION_VIEW, uri);
            i.addCategory(Intent.CATEGORY_BROWSABLE);
            startActivity(i);
        } catch (ActivityNotFoundException e) {
            Toast.makeText(this, "No compatible app found.", Toast.LENGTH_SHORT).show();
        }
    }

    private void openPortal(String name, String route) {
        if (!route.startsWith("/") || route.startsWith("//")) return;
        // Keep the notification account role canonical even when the UI opens Join.
        // A display suffix must never become a push subscription role.
        String canonicalRole = name.endsWith(" · Join")
                ? name.substring(0, name.length() - " · Join".length()) : name;
        // Cancel any chooser from the previous role before the WebView changes context.
        // A late document-picker result must never be delivered to another workspace.
        cancelPendingFileChooser();
        cancelPendingLocationPrompt();
        if (partnerTestPush != null) partnerTestPush.onWorkspaceSelected(canonicalRole);
        currentRole = canonicalRole;
        browserTitle.setText(name);
        showingBrowser = true;
        homeScreen.setVisibility(View.GONE);
        browserShell.setVisibility(View.VISIBLE);
        if (partnerTestPush != null) partnerTestPush.setHomeVisible(false);
        if (browserLoading != null) browserLoading.setVisibility(View.VISIBLE);
        // A different role must not inherit the previous workspace back stack.
        // Clear old entries once the new main frame finishes loading.
        resetWorkspaceHistoryOnLoad = true;
        genieAutoOpenPending = route.contains("openGenie=1");
        webView.loadUrl(ORIGIN + route);
    }

    private boolean isSelectedPartnerWorkspace(Uri uri) {
        if (uri == null || !isDbest(uri)) return false;
        String path = uri.getPath() == null ? "" : uri.getPath().toLowerCase(java.util.Locale.ROOT);
        if ("Vendor".equals(currentRole)) return path.equals("/vendor") || path.equals("/vendor.html") || path.equals("/vendor-alert-wrapper.html");
        if ("Vaahak".equals(currentRole)) return path.equals("/vaahak") || path.equals("/vaahak-standalone-v2.html");
        if ("Service Partner".equals(currentRole)) return path.equals("/servicepartnerdashboard") || path.equals("/service-partner-alert-wrapper.html");
        return false;
    }

    private void injectAndOpenPartnerGenie(WebView target) {
        String source = readPartnerGenieScript();
        if (source.isEmpty()) {
            Toast.makeText(this, "Genie could not load. Please reopen the workspace.", Toast.LENGTH_LONG).show();
            return;
        }
        String script = "window.__DBEST_FORCE_PARTNER_SAATHI=true;" + source
                + ";if(window.DBEST_AI_SAATHI&&window.DBEST_AI_SAATHI.open){window.DBEST_AI_SAATHI.open();}";
        target.evaluateJavascript(script, null);
    }

    private String readPartnerGenieScript() {
        try (java.io.InputStream input = getAssets().open("dbest-ai-saathi-live.js");
             java.io.ByteArrayOutputStream output = new java.io.ByteArrayOutputStream()) {
            byte[] buffer = new byte[8192];
            int count;
            while ((count = input.read(buffer)) != -1) output.write(buffer, 0, count);
            return new String(output.toByteArray(), java.nio.charset.StandardCharsets.UTF_8);
        } catch (java.io.IOException error) {
            return "";
        }
    }

    private void showHome() {
        cancelPendingFileChooser();
        cancelPendingLocationPrompt();
        showingBrowser = false;
        // A pending WebView callback from a previous workspace must not leave
        // stale progress or clear the next workspace's navigation history.
        resetWorkspaceHistoryOnLoad = false;
        if (browserLoading != null) browserLoading.setVisibility(View.GONE);
        homeScreen.setVisibility(View.VISIBLE);
        // Returning from a workspace must show the role choices, not a stale
        // footer position left behind by an earlier visit to the landing page.
        if (homeScreen instanceof ScrollView) {
            ScrollView landingScroll = (ScrollView) homeScreen;
            // Reset after the visible screen is laid out; an immediate scrollTo
            // can be overridden by focus restoration when returning from WebView.
            landingScroll.post(() -> {
                if (!showingBrowser && homeScreen == landingScroll) {
                    landingScroll.scrollTo(0, 0);
                }
            });
        }
        browserShell.setVisibility(View.GONE);
        if (partnerTestPush != null) partnerTestPush.setHomeVisible(true);
    }

    // The receiver passes only a fixed Partner role, never an arbitrary URL.
    // Revalidate explicit local consent and bound account before opening a
    // workspace. Existing WebView authentication still applies.
    private void openTrustedPushTarget(Intent intent) {
        if (intent == null) return;
        final String role = intent.getStringExtra("dbest.notification.role");
        if (role == null) return;
        boolean enabled = getSharedPreferences("dbest_partner_native_push", MODE_PRIVATE)
            .getBoolean("enabled", false);
        android.content.SharedPreferences account =
            getSharedPreferences("dbest_partner_fcm_account", MODE_PRIVATE);
        if (!enabled || !account.getBoolean("bound", false)
                || !role.equals(account.getString("bound_role", ""))) return;
        if ("Vendor".equals(role)) openPortal("Vendor", "/Vendor");
        else if ("Vaahak".equals(role)) openPortal("Vaahak", "/vaahak");
        else if ("Service Partner".equals(role))
            openPortal("Service Partner", "/ServicePartnerDashboard");
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        openTrustedPushTarget(intent);
    }

    @Override public void onRequestPermissionsResult(
            int code, @NonNull String[] perms, @NonNull int[] results) {
        super.onRequestPermissionsResult(code, perms, results);
        if (code == PartnerPushTestController.PERMISSION_REQUEST && partnerTestPush != null) {
            boolean granted=results.length>0 && results[0]==PackageManager.PERMISSION_GRANTED;
            partnerTestPush.onPermissionResult(granted);
            return;
        }
        if (code == VOICE_PERMISSION_REQUEST) {
            if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) launchVoiceInput();
            else deliverVoiceError("microphone_denied");
            return;
        }
        if (code == LOCATION_REQUEST) {
            locationPermissionRequestInFlight = false;
            GeolocationPermissions.Callback pending = locationCallback;
            String origin = locationOrigin;
            locationCallback = null;
            locationOrigin = null;
            if (pending != null && showingBrowser) {
                boolean ok = false;
                for (int r : results) if (r == PackageManager.PERMISSION_GRANTED) ok = true;
                pending.invoke(origin, ok, false);
            }
        }
    }

    // A location prompt belongs to the workspace that requested it. A late
    // Android permission result must not grant location to a different role.
    private void cancelPendingLocationPrompt() {
        if (locationCallback != null) {
            GeolocationPermissions.Callback pending = locationCallback;
            String origin = locationOrigin;
            locationCallback = null;
            locationOrigin = null;
            pending.invoke(origin, false, false);
        }
    }

    private void cancelPendingFileChooser() {
        activeFileRequestCode = -1;
        pendingCameraUri = null;
        if (pendingCameraFile != null) pendingCameraFile.delete();
        pendingCameraFile = null;
        if (fileCallback != null) {
            ValueCallback<Uri[]> pending = fileCallback;
            fileCallback = null;
            pending.onReceiveValue(null);
        }
    }

    @Override protected void onActivityResult(int code, int resultCode, Intent data) {
        super.onActivityResult(code, resultCode, data);
        if (code == activeFileRequestCode && fileCallback != null) {
            ValueCallback<Uri[]> pending = fileCallback;
            fileCallback = null;
            activeFileRequestCode = -1;
            Uri[] selected = WebChromeClient.FileChooserParams.parseResult(resultCode, data);
            boolean cameraResult = resultCode == RESULT_OK && (selected == null || selected.length == 0) && pendingCameraUri != null;
            if (cameraResult)
                selected = new Uri[]{pendingCameraUri};
            if (!cameraResult && pendingCameraFile != null) pendingCameraFile.delete();
            pendingCameraFile = null;
            pendingCameraUri = null;
            pending.onReceiveValue(selected);
        } else if (code == VOICE_RESULT_REQUEST) {
            if (resultCode == RESULT_OK && data != null) {
                ArrayList<String> matches = data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
                String transcript = matches != null && !matches.isEmpty() ? matches.get(0) : "";
                webView.evaluateJavascript("window.DBEST_SAATHI_NATIVE_VOICE(" + JSONObject.quote(transcript) + ")", null);
            } else deliverVoiceError(resultCode == RESULT_CANCELED ? "cancelled" : "recognition_failed");
        }
    }

    @Override protected void onDestroy() {
        if (partnerTestPush != null) partnerTestPush.shutdown();
        if (textToSpeech != null) { textToSpeech.stop(); textToSpeech.shutdown(); textToSpeech = null; }
        cancelPendingLocationPrompt();
        cancelPendingFileChooser();
        if (webView != null) webView.destroy();
        super.onDestroy();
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
