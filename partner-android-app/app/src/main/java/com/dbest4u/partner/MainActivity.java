package com.dbest4u.partner;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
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
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;

public final class MainActivity extends ComponentActivity {
    private static final String ORIGIN = "https://dbest4u.com";
    // Keep document-picker request codes separate from location permission (1202)
    // and push-notification permission requests.
    private static final int FILE_REQUEST = 1301;
    private static final int FILE_REQUEST_MAX = 1350;
    private static final int LOCATION_REQUEST = 1202;
    private static final int NAVY = 0xFF10264B;
    private static final int BLUE = 0xFF1760FF;
    private static final int BG = 0xFFF5F7FC;

    private FrameLayout screenHost;
    private FrameLayout notificationSlot;
    private PartnerPushTestController partnerTestPush;
    private View homeScreen;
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
    private boolean resetWorkspaceHistoryOnLoad;
    private String currentRole = "";

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(BG);

        // Android 15/16 edge-to-edge: protect both status/navigation bars and cutouts.
        ViewCompat.setOnApplyWindowInsetsListener(root, (view, windowInsets) -> {
            Insets area = windowInsets.getInsets(
                    WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            view.setPadding(area.left, area.top, area.right, area.bottom);
            return windowInsets;
        });
        screenHost = new FrameLayout(this);
        root.addView(screenHost, new FrameLayout.LayoutParams(-1, -1));
        setContentView(root);

        homeScreen = makeHome();
        browserShell = makeBrowser();
        screenHost.addView(homeScreen, new FrameLayout.LayoutParams(-1, -1));
        screenHost.addView(browserShell, new FrameLayout.LayoutParams(-1, -1));
        showHome();
        // Production-identity canary candidate. Explicit consent and login are
        // required before registration. Sender activation is a separate server release.
        partnerTestPush = new PartnerPushTestController(this, notificationSlot, webView, () -> currentRole);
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
        brand.addView(logo, new LinearLayout.LayoutParams(dp(120), dp(48)));
        brand.addView(new View(this), new LinearLayout.LayoutParams(0, 1, 1));
        notificationSlot = new FrameLayout(this);
        brand.addView(notificationSlot, new LinearLayout.LayoutParams(dp(48), dp(48)));
        spaceWidth(brand, 8);
        Button privacy = button("⋮", NAVY, 0xFFEAF0FA);
        privacy.setTextSize(23);
        privacy.setContentDescription("Account & Privacy");
        privacy.setOnClickListener(v -> showAccountSettings());
        brand.addView(privacy, new LinearLayout.LayoutParams(dp(48), dp(48)));
        page.addView(brand);
        space(page, 12);

        FrameLayout hero = new FrameLayout(this);
        GradientDrawable heroBg = new GradientDrawable(GradientDrawable.Orientation.TL_BR,
                new int[]{0xFF102951, 0xFF1859E6, 0xFF5A47D9});
        heroBg.setCornerRadius(dp(20));
        hero.setBackground(heroBg);
        hero.setClipToOutline(true);
        hero.addView(new HubGlaze(), new FrameLayout.LayoutParams(-1, -1));
        LinearLayout heroText = column();
        heroText.setPadding(dp(17), dp(12), dp(76), dp(12));
        heroText.addView(txt("Partner Hub", 22, Color.WHITE, true));
        space(heroText, 2);
        heroText.addView(txt("Choose your workspace", 12, 0xFFDCE8FF, false));
        hero.addView(heroText, new FrameLayout.LayoutParams(-1, -2, Gravity.CENTER_VERTICAL));
        page.addView(hero);
        space(page, 16);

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
        space(page, 16);
        addPartnerStories(page);
        space(page, 16);
        addPartnerOffers(page);
        return scroll;
    }


    private final android.os.Handler offersHandler = new android.os.Handler(android.os.Looper.getMainLooper());
    private boolean homeResumed;
    private int offerIndex;
    private FrameLayout offerBanner;
    private TextView offerDots;
    private final int[] spotlightImages = { R.drawable.spot_vendor, R.drawable.spot_vaahak, R.drawable.spot_service };
    private final String[] spotlightNames = { "Local retailer", "Vaahak partner", "Service professional" };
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
            if (!homeResumed || showingBrowser) return;
            moveOffer(1);
            offersHandler.postDelayed(this, 7000);
        }
    };

    private void addPartnerStories(LinearLayout page) {
        TextView heading = txt("Partner Success Stories", 18, NAVY, true);
        page.addView(heading);
        space(page, 3);
        page.addView(txt("Illustrative partner journeys", 12, 0xFF50617A, false));
        space(page, 8);
        android.widget.HorizontalScrollView scroller = new android.widget.HorizontalScrollView(this);
        scroller.setHorizontalScrollBarEnabled(false);
        LinearLayout cards = row();
        int cardWidth = Math.max(140, Math.min(220, (getResources().getConfiguration().screenWidthDp - 42) / 2));
        for (int i = 0; i < spotlightImages.length; i++) {
            final int position = i;
            FrameLayout card = new FrameLayout(this);
            card.setBackground(rounded(0xFFE5ECF7, 14));
            card.setClipToOutline(true);
            ImageView photo = new ImageView(this);
            photo.setImageResource(spotlightImages[i]);
            photo.setScaleType(ImageView.ScaleType.CENTER_CROP);
            photo.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
            card.addView(photo, new FrameLayout.LayoutParams(-1, -1));
            TextView label = txt(spotlightNames[i], 12, Color.WHITE, true);
            label.setPadding(dp(8), dp(5), dp(8), dp(5));
            label.setBackground(rounded(0xCC10264B, 10));
            FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(-2, -2, Gravity.BOTTOM | Gravity.START);
            lp.setMargins(dp(6), 0, dp(6), dp(6));
            card.addView(label, lp);
            card.setContentDescription("Illustrative story: " + spotlightNames[i]);
            card.setOnClickListener(v -> new android.app.AlertDialog.Builder(this)
                    .setTitle(spotlightNames[position])
                    .setMessage("Illustrative journey\n\n" + spotlightDetails[position])
                    .setPositiveButton("Close", null).show());
            if (i > 0) spaceWidth(cards, 8);
            cards.addView(card, new LinearLayout.LayoutParams(dp(cardWidth), dp(94)));
        }
        scroller.addView(cards);
        page.addView(scroller, new LinearLayout.LayoutParams(-1, -2));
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
        if (homeResumed && !showingBrowser && (accessibility == null || !accessibility.isTouchExplorationEnabled()))
            offersHandler.postDelayed(advanceOffers, 7000);
    }

    @Override protected void onResume() {
        super.onResume();
        homeResumed = true;
        scheduleOffers();
    }

    @Override protected void onPause() {
        homeResumed = false;
        offersHandler.removeCallbacks(advanceOffers);
        super.onPause();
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
        spaceWidth(bar, 4);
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
        if (androidx.webkit.WebViewFeature.isFeatureSupported(
                androidx.webkit.WebViewFeature.WEB_MESSAGE_LISTENER)) {
            java.util.Set<String> origins = new java.util.HashSet<>(java.util.Arrays.asList(
                "https://dbest4u.com", "https://www.dbest4u.com"));
            androidx.webkit.WebViewCompat.addWebMessageListener(webView, "DBestPartnerAlerts", origins,
                (view, message, sourceOrigin, isMainFrame, replyProxy) -> {
                    if (isMainFrame && "https".equals(sourceOrigin.getScheme())
                        && ("dbest4u.com".equals(sourceOrigin.getHost())
                            || "www.dbest4u.com".equals(sourceOrigin.getHost()))) {
                        PartnerRideAlert.dismiss(this, message.getData());
                    }
                });
        }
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
                if (resetWorkspaceHistoryOnLoad && showingBrowser) {
                    v.clearHistory();
                    resetWorkspaceHistoryOnLoad = false;
                }
                if (browserLoading != null) browserLoading.setVisibility(View.GONE);
                // A Join flow may redirect to the signed-in workspace. Reflect the
                // actual destination instead of retaining a stale "Join" title.
                Uri loaded = Uri.parse(url);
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
                    startActivityForResult(params.createIntent(), requestCode);
                    return true;
                } catch (ActivityNotFoundException e) {
                    cancelPendingFileChooser();
                    return true;
                }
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

    // Keep account removal discoverable, but only in a deliberate menu,
    // matching DBest Main's Account & Privacy interaction.
    private void showAccountSettings() {
        new android.app.AlertDialog.Builder(this)
            .setTitle("Account & Privacy")
            .setItems(new String[]{"WhatsApp notification preferences", "Request account deletion", "Deletion instructions"},
                (dialog, which) -> {
                    if (which == 0) openWhatsAppPreferences();
                    else if (which == 1) showAccountDeletion();
                    else if (which == 2) openExternal(Uri.parse("https://dbest4u.com/data-deletion"));
                })
            .setNegativeButton("Close", null).show();
    }

    private void openWhatsAppPreferences() {
        Uri current = Uri.parse(String.valueOf(webView.getUrl()));
        if (!showingBrowser || !"https".equalsIgnoreCase(current.getScheme()) || !isDbest(current)) {
            Toast.makeText(this, "Sign in to a partner workspace first.", Toast.LENGTH_LONG).show();
            return;
        }
        webView.evaluateJavascript(
            "(function(){if(window.DBEST_WHATSAPP&&window.DBEST_WHATSAPP.openSettings){"
            + "window.DBEST_WHATSAPP.openSettings();return true}return false})()",
            result -> { if (!"true".equals(result)) Toast.makeText(this,
                "WhatsApp preferences are loading. Please retry in the signed-in workspace.", Toast.LENGTH_LONG).show(); });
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
        webView.loadUrl(ORIGIN + route);
    }

    private void showHome() {
        cancelPendingFileChooser();
        cancelPendingLocationPrompt();
        showingBrowser = false;
        scheduleOffers();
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
            pending.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode, data));
        }
    }

    @Override protected void onDestroy() {
        if (partnerTestPush != null) partnerTestPush.shutdown();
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
