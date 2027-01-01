package com.dbest4u.app;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.pm.PackageManager;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.Gravity;
import android.view.View;
import android.webkit.WebView;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.Space;
import android.graphics.drawable.GradientDrawable;
import android.widget.Toast;

import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;

import com.google.firebase.FirebaseApp;
import com.google.firebase.messaging.FirebaseMessaging;

/**
 * TEST-ONLY native Firebase device delivery smoke test.
 * Never claim production notifications are ON: authenticated server-side
 * registration, sender credentials and delivery QA remain release gates.
 */
public final class NativePushController {
    public static final int PERMISSION_REQUEST = 1088;
    private static final String PREFS = "dbest_native_push";
    private boolean partnerConsentPermission;
    private boolean partnerInitializing;
    private long lastPartnerConnect;
    private final Activity activity;
    private final WebView webView;
    private final Button button;
    private final Button whatsappProxy;
    private final LinearLayout dock;
    private final boolean firebaseReady;
    private final NativeAccountBinding accountBinding;
    private final Handler sessionHandler = new Handler(Looper.getMainLooper());
    private boolean sessionMonitorRunning = false;
    private boolean autoRevocationRunning = false;
    private long lastMemberConnect;
    private long lastRevocationAttemptMs = -1L;
    private static final long MIN_REVOCATION_RETRY_MS = 15000L;
    private static final long WHATSAPP_SYNC_INTERVAL_MS = 5000L;
    private long lastWhatsAppSyncMs = -1L;
    private final Runnable sessionMonitor = new Runnable() {
        @Override public void run() {
            if (!sessionMonitorRunning) return;
            boolean bound = accountBinding != null && accountBinding.hasAccountBinding();
            // A WebView navigation can temporarily hide the login token.
            // Reconcile valid partner sessions without switching alerts off.
            if ("com.dbest4u.partner".equals(activity.getPackageName())) syncPartnerAccount();
            else {
                if (bound) accountBinding.checkAccountContinuity(() -> revokeForSessionChange());
                if (isEnabled() && permissionGranted() && !autoRevocationRunning) {
                    long t = SystemClock.elapsedRealtime();
                    if (lastMemberConnect == 0 || t - lastMemberConnect >= 15000L) {
                        lastMemberConnect = t;
                        accountBinding.connectAuthorized();
                    }
                }
            }
            if (activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean("enable_requested", false)
                    && permissionGranted() && !isEnabled() && !autoRevocationRunning
                    && (!"com.dbest4u.partner".equals(activity.getPackageName()) ||
                        activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean("partner_consent", false))) requestOrEnable();
            long now = SystemClock.elapsedRealtime();
            if (isTrustedHome() &&
                (lastWhatsAppSyncMs < 0L ||
                 now - lastWhatsAppSyncMs >= WHATSAPP_SYNC_INTERVAL_MS)) {
                lastWhatsAppSyncMs = now;
                refreshWhatsAppProxy();
            }
            // Unbound users need no 1.5s account security monitoring.
            sessionHandler.postDelayed(this, bound ? 1500L : WHATSAPP_SYNC_INTERVAL_MS);
        }
    };

    public NativePushController(Activity activity, FrameLayout root, WebView webView) {
        this.activity = activity;
        this.webView = webView;
        firebaseReady = initializeFirebase();
        accountBinding = new NativeAccountBinding(activity, webView);
        // A dedicated QA control dock reserves space BELOW the WebView.
        // This avoids covering service tiles, footer links or the D-U-N-S seal.
        dock = new LinearLayout(activity);
        dock.setOrientation(LinearLayout.HORIZONTAL);
        dock.setGravity(Gravity.CENTER_VERTICAL);
        dock.setPadding(dp(12), 0, dp(12), 0);
        GradientDrawable dockBg = new GradientDrawable();
        dockBg.setColor(0xFFF6F8FC);
        dockBg.setStroke(dp(1), 0xFFE0E7F1);
        dock.setBackground(dockBg);
        FrameLayout.LayoutParams dockLp = new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, dp(64), Gravity.BOTTOM);
        root.addView(dock, dockLp);
        dock.setVisibility(View.GONE);

        button = new Button(activity);
        button.setAllCaps(false);
        button.setTextSize(21);
        button.setMinWidth(dp(48));
        button.setMinimumWidth(dp(48));
        button.setPadding(0, 0, 0, 0);
        button.setTextColor(Color.WHITE);
        button.setBackgroundTintList(ColorStateList.valueOf(0xFF526079));
        dock.addView(button, new LinearLayout.LayoutParams(dp(48), dp(48)));
        button.setOnClickListener(v -> onTap());

        // Native Android-only proxy activates the EXISTING website's
        // WhatsApp opt-in/opt-out button. No new backend operation or token.
        Space gap = new Space(activity);
        dock.addView(gap, new LinearLayout.LayoutParams(0, dp(1), 1.0f));
        whatsappProxy = new Button(activity);
        whatsappProxy.setText("WA");
        whatsappProxy.setAllCaps(false);
        whatsappProxy.setTextSize(13);
        whatsappProxy.setTextColor(Color.WHITE);
        whatsappProxy.setPadding(0, 0, 0, 0);
        whatsappProxy.setBackgroundTintList(ColorStateList.valueOf(0xFF128C7E));
        whatsappProxy.setContentDescription("DBest WhatsApp notification preferences");
        dock.addView(whatsappProxy, new LinearLayout.LayoutParams(dp(48), dp(48)));
        whatsappProxy.setVisibility(View.INVISIBLE);
        whatsappProxy.setOnClickListener(v -> {
            if (!isTrustedHome()) return;
            webView.evaluateJavascript(
                "(function(){var w=document.getElementById('dbestWhatsAppEnable');"
                + "if(w)w.click();})()", null);
            // The existing website preference dialog updates asynchronously.
            webView.postDelayed(() -> {
                if (isTrustedHome()) refreshWhatsAppProxy();
            }, 1600L);
        });
        updateButton();
    }

    private boolean isEnabled() {
        return activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                .getBoolean("enabled", false);
    }

    private boolean permissionGranted() {
        return (Build.VERSION.SDK_INT < 33 ||
                ContextCompat.checkSelfPermission(activity, Manifest.permission.POST_NOTIFICATIONS)
                        == PackageManager.PERMISSION_GRANTED)
                && androidx.core.app.NotificationManagerCompat.from(activity).areNotificationsEnabled();
    }

    private Button partnerHomeAlertButton;

    public void bindPartnerHomeAlertButton(Button control) {
        partnerHomeAlertButton = control;
        updateButton();
    }

    private void updateButton() {
        boolean enabled=isEnabled() && permissionGranted();
        if (partnerHomeAlertButton != null) {
            partnerHomeAlertButton.setText(enabled ? "Alerts ON" : "Alerts OFF");
            partnerHomeAlertButton.setContentDescription(enabled
                ? "Notifications on. Open notification options."
                : "Notifications off. Open notification options.");
        }
        button.setText(enabled ? "🔔" : "🔕");
        button.setContentDescription(enabled
                ? "DBest notifications on. Open notification options."
                : "DBest notifications off. Open notification options.");
        if (Build.VERSION.SDK_INT >= 26) button.setTooltipText(enabled ? "Notifications ON" : "Notifications OFF");
        button.setBackgroundTintList(ColorStateList.valueOf(enabled ? 0xFF18784B : 0xFF465B78));
    }

    private void onTap() {
        if (!firebaseReady) {
            Toast.makeText(activity, "Notifications are unavailable in this build.", Toast.LENGTH_LONG).show();
            return;
        }
        boolean on = isEnabled() && permissionGranted();
        boolean connected = on && accountBinding.hasAccountBinding() &&
            !activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean("needs_reregister", false);
        String message = connected ? "Notifications are enabled on this phone."
            : on ? "Connect notifications to your signed-in DBest account."
            : "Turn on notifications for orders, rides and account updates.";
        String notice = accountBinding.registrationNotice();
        if (on && !connected && !notice.isEmpty()) message += "\n\n" + notice;
        message += "\n\nDBest " + BuildConfig.VERSION_NAME + " (" + BuildConfig.VERSION_CODE + ")";
        AlertDialog.Builder dialog = new AlertDialog.Builder(activity)
            .setTitle("Notifications").setMessage(message)
            .setNegativeButton("Close", null);
        if (connected) dialog.setPositiveButton("Turn off", (d,w) -> {
            if ("com.dbest4u.partner".equals(activity.getPackageName())) {
                if (activity instanceof MainActivity) ((MainActivity) activity).saveNativePartnerPushChoice(false);
                partnerConsent(false);
            }
            else disable();
        });
        else dialog.setPositiveButton(on ? "Connect" : "Turn on", (d,w) -> {
            if ("com.dbest4u.partner".equals(activity.getPackageName())) {
                if (activity instanceof MainActivity) ((MainActivity) activity).saveNativePartnerPushChoice(true);
                partnerConsent(true);
            }
            else requestOrEnable();
        });
        dialog.show();
    }

    private void openSystemSettings() {
        try {
            android.content.Intent intent = new android.content.Intent(
                android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS);
            intent.putExtra(android.provider.Settings.EXTRA_APP_PACKAGE, activity.getPackageName());
            activity.startActivity(intent);
        } catch (Exception ignored) {
            Toast.makeText(activity, "Enable notifications in Android app settings.", Toast.LENGTH_LONG).show();
        }
    }

    private void requestOrEnable() {
        if (!firebaseReady) {
            Toast.makeText(activity, "Notifications are unavailable in this build.", Toast.LENGTH_LONG).show();
            return;
        }
        if (autoRevocationRunning) return;
        android.content.SharedPreferences prefs = activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        prefs.edit().putBoolean("enable_requested", true).apply();
        if (accountBinding.hasAccountBinding() && !isEnabled()) {
            // A previous account may have signed out before unregister completed.
            // Delete the old FCM token before creating a new device registration.
            autoRevocationRunning = true;
            FirebaseMessaging.getInstance().setAutoInitEnabled(false);
            accountBinding.revokeAndThen(() -> FirebaseMessaging.getInstance().deleteToken()
                .addOnCompleteListener(task -> {
                    autoRevocationRunning = false;
                    if (!task.isSuccessful()) {
                        prefs.edit().putBoolean("enable_requested", false).apply();
                        Toast.makeText(activity, "Could not reconnect. Check your connection and try again.", Toast.LENGTH_LONG).show();
                        return;
                    }
                    accountBinding.forgetDeletedToken();
                    requestOrEnable();
                }));
            return;
        }
        if (!permissionGranted()) {
            if (Build.VERSION.SDK_INT >= 33 &&
                ContextCompat.checkSelfPermission(activity, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED &&
                (!prefs.getBoolean("permission_asked", false) ||
                 ActivityCompat.shouldShowRequestPermissionRationale(activity, Manifest.permission.POST_NOTIFICATIONS))) {
                prefs.edit().putBoolean("permission_asked", true).apply();
                ActivityCompat.requestPermissions(activity,
                    new String[]{Manifest.permission.POST_NOTIFICATIONS}, PERMISSION_REQUEST);
            } else openSystemSettings();
            return;
        }
        enable();
    }

    public void partnerConsent(boolean allow) {
        if (!"com.dbest4u.partner".equals(activity.getPackageName())) return;
        activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .putBoolean("partner_consent", allow).apply();
        if (!allow) {
            activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putBoolean("enable_requested", false).apply();
            if (isEnabled() || accountBinding.hasAccountBinding()) disable();
            return;
        }
        partnerConsentPermission = !permissionGranted();
        requestOrEnable();
    }

    public void reconnectPartnerAlerts() {
        if (!"com.dbest4u.partner".equals(activity.getPackageName())) return;
        activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .putBoolean("needs_reregister", true).apply();
        lastPartnerConnect = 0L;
        partnerConsent(true);
    }

    public String partnerAlertStatus() {
        org.json.JSONObject status = new org.json.JSONObject();
        try {
            status.put("permission", permissionGranted());
            status.put("firebase", firebaseReady);
            status.put("enabled", isEnabled());
            status.put("bound", accountBinding.hasAccountBinding() &&
                !activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                    .getBoolean("needs_reregister", false));
            status.put("consent", activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                .getBoolean("partner_consent", false));
        } catch (Exception ignored) {}
        return status.toString();
    }

    // Resume a previously granted choice without showing an Android permission prompt.
    public void resumePartnerConsent(boolean allow) {
        if (!"com.dbest4u.partner".equals(activity.getPackageName())) return;
        if (!allow) return;
        activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .putBoolean("partner_consent", true).apply();
        if (permissionGranted() && !isEnabled() && !autoRevocationRunning) requestOrEnable();
    }

    public void preparePartnerLogout(Runnable done) {
        lastPartnerConnect = SystemClock.elapsedRealtime();
        accountBinding.prepareLogout(() -> {
            if (!accountBinding.hasAccountBinding()) { done.run(); return; }
            FirebaseMessaging.getInstance().setAutoInitEnabled(false);
            FirebaseMessaging.getInstance().deleteToken().addOnCompleteListener(task -> {
                if (task.isSuccessful()) accountBinding.forgetDeletedToken();
                done.run();
            });
        });
    }

    public void syncPartnerAccount() {
        if (!"com.dbest4u.partner".equals(activity.getPackageName()) ||
            !activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean("partner_consent", false)
            || !permissionGranted() || !firebaseReady) return;
        if (!isEnabled()) { if (!autoRevocationRunning) requestOrEnable(); return; }
        long now = SystemClock.elapsedRealtime();
        if (lastPartnerConnect != 0 && now - lastPartnerConnect < 15000L) return;
        lastPartnerConnect = now;
        accountBinding.connectAuthorized();
    }

    public void onPermissionResult(boolean granted) {
        if (partnerConsentPermission) {
            partnerConsentPermission = false;
            if (granted) enable();
            else {
                activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
                    .putBoolean("enable_requested", false).apply();
                activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
                    .putBoolean("partner_consent", false).apply();
                webView.evaluateJavascript("window.DBEST_PARTNER_CONSENT?.permissionDenied()", null);
            }
            return;
        }
        if (granted) enable();
        else {
            activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putBoolean("enable_requested", false).apply();
            Toast.makeText(activity, "Notifications are off. You can enable them in settings.", Toast.LENGTH_LONG).show();
            updateButton();
        }
    }

    private void enable() {
        if (partnerInitializing) return;
        if (!permissionGranted() || !firebaseReady) { updateButton(); return; }
        // Do not turn the local switch ON until Firebase confirms a device token.
        FirebaseMessaging.getInstance().setAutoInitEnabled(true);
        partnerInitializing = true;
        FirebaseMessaging.getInstance().getToken().addOnCompleteListener(task -> {
            partnerInitializing = false;
            if ("com.dbest4u.partner".equals(activity.getPackageName()) &&
                !activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean("partner_consent", false)) {
                updateButton(); return;
            }
            if (task.isSuccessful() && task.getResult()!=null && !task.getResult().isEmpty()) {
                activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                        .edit().putBoolean("enabled", true).apply();
                updateButton();
                if ("com.dbest4u.partner".equals(activity.getPackageName()) &&
                    activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean("partner_consent", false)) {
                    syncPartnerAccount();
                    return;
                }
                // The signed-in account is connected automatically by the session monitor.
                lastMemberConnect = 0L;
                accountBinding.connectAuthorized();
                Toast.makeText(activity, "Notifications enabled on this phone.", Toast.LENGTH_SHORT).show();
            } else {
                FirebaseMessaging.getInstance().setAutoInitEnabled(false);
                activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putBoolean("enable_requested", false).apply();
                Toast.makeText(activity, "Could not connect notifications. Check your connection and try again.", Toast.LENGTH_LONG).show();
                updateButton();
            }
        });
    }

    private void showToken() {
        FirebaseMessaging.getInstance().getToken().addOnCompleteListener(task -> {
            if (task.isSuccessful() && task.getResult()!=null) copyToken(task.getResult());
            else Toast.makeText(activity, "Token unavailable. Test notifications are not ready.", Toast.LENGTH_LONG).show();
        });
    }

    private void copyToken(String token) {
        ClipboardManager cb=(ClipboardManager) activity.getSystemService(Context.CLIPBOARD_SERVICE);
        cb.setPrimaryClip(ClipData.newPlainText("DBest FCM test token",token));
        Toast.makeText(activity, "Test token copied. Paste only into Firebase Console.", Toast.LENGTH_LONG).show();
    }

    private void disable() {
        if (autoRevocationRunning) return;
        autoRevocationRunning = true;
        activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                .edit().putBoolean("enabled", false).putBoolean("enable_requested", false).apply();
        updateButton();
        FirebaseMessaging.getInstance().setAutoInitEnabled(false);
        accountBinding.revokeAndThen(() -> FirebaseMessaging.getInstance()
            .deleteToken().addOnCompleteListener(task -> {
                if (task.isSuccessful()) accountBinding.forgetDeletedToken();
                autoRevocationRunning = false;
                String message = !task.isSuccessful()
                    ? "Notifications are off on this phone. Please retry to finish disconnecting."
                    : "Notifications are off.";
                Toast.makeText(activity, message, Toast.LENGTH_LONG).show();
            }));
    }

    private boolean isTrustedHome() {
        try {
            android.net.Uri uri = android.net.Uri.parse(String.valueOf(webView.getUrl()));
            return "https".equalsIgnoreCase(uri.getScheme())
                    && ("dbest4u.com".equalsIgnoreCase(uri.getHost())
                        || "www.dbest4u.com".equalsIgnoreCase(uri.getHost()))
                    && (uri.getPath() == null || "/".equals(uri.getPath()));
        } catch (Exception ignored) { return false; }
    }

    private void refreshWhatsAppProxy() {
        if (!isTrustedHome()) return;
        webView.evaluateJavascript(
            "(function(){var b=document.getElementById('dbestWhatsAppEnable');"
            + "return b ? (String(b.textContent||'').includes('ON')?'on':'off') : 'none';})()",
            raw -> {
                if (!isTrustedHome()) return;
                boolean exists = "\"on\"".equals(raw) || "\"off\"".equals(raw);
                whatsappProxy.setVisibility(exists ? View.VISIBLE : View.INVISIBLE);
                if (exists) {
                    boolean waOn = "\"on\"".equals(raw);
                    whatsappProxy.setContentDescription(waOn
                        ? "DBest WhatsApp alerts ON. Open preferences."
                        : "DBest WhatsApp alerts OFF. Open preferences.");
                    whatsappProxy.setBackgroundTintList(ColorStateList.valueOf(
                        waOn ? 0xFF128C7E : 0xFF25D366));
                }
            });
    }

    // Settings are opened from the website's Notifications inbox.
    public void showSettings() { onTap(); }
    public void refreshVisibility() {
        if ("com.dbest4u.partner".equals(activity.getPackageName())) {
            android.net.Uri u = android.net.Uri.parse(String.valueOf(webView.getUrl()));
            String path = String.valueOf(u.getPath()).toLowerCase(java.util.Locale.ROOT);
            boolean portal = "https".equalsIgnoreCase(u.getScheme())
                && ("dbest4u.com".equalsIgnoreCase(u.getHost()) || "www.dbest4u.com".equalsIgnoreCase(u.getHost()))
                && (path.contains("vendor") || path.contains("vaahak") ||
                    path.contains("servicepartner") || path.contains("service-partner"));
            dock.setVisibility(View.GONE);
            FrameLayout.LayoutParams lp = (FrameLayout.LayoutParams) webView.getLayoutParams();
            lp.bottomMargin = 0;
            webView.setLayoutParams(lp);
            whatsappProxy.setVisibility(View.INVISIBLE);
            updateButton();
            return;
        }
        dock.setVisibility(View.GONE);
        FrameLayout.LayoutParams lp = (FrameLayout.LayoutParams) webView.getLayoutParams();
        if (lp.bottomMargin != 0) { lp.bottomMargin = 0; webView.setLayoutParams(lp); }
        updateButton();
    }

    // The website's logout() changes localStorage without a WebView
    // page-load event. Monitor the signed-in member state only while the
    // QA app is in the foreground and an account-bound device exists.
    public void startSessionMonitor() {
        if (sessionMonitorRunning) return;
        sessionMonitorRunning = true;
        sessionHandler.postDelayed(sessionMonitor, 250L);
    }

    public void stopSessionMonitor() {
        sessionMonitorRunning = false;
        sessionHandler.removeCallbacks(sessionMonitor);
    }

    private void revokeForSessionChange() {
        if (!accountBinding.hasAccountBinding() || autoRevocationRunning) return;
        long now = SystemClock.elapsedRealtime();
        if (lastRevocationAttemptMs >= 0L
                && now - lastRevocationAttemptMs < MIN_REVOCATION_RETRY_MS) return;
        lastRevocationAttemptMs = now;
        autoRevocationRunning = true;
        activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                .edit().putBoolean("enabled", false).putBoolean("enable_requested", false).apply();
        updateButton();
        FirebaseMessaging.getInstance().setAutoInitEnabled(false);
        accountBinding.revokeAndThen(() -> {
            FirebaseMessaging.getInstance().deleteToken().addOnCompleteListener(task -> {
                if (task.isSuccessful()) accountBinding.forgetDeletedToken();
                autoRevocationRunning = false;
                String message = !task.isSuccessful()
                        ? "Account changed: alerts OFF. Firebase token deletion needs retry."
                        : accountBinding.hasAccountBinding()
                            ? "Account changed: alerts OFF; server revocation pending."
                            : "Account changed. Turn notifications on again if needed.";
                // Background reconciliation must not repeatedly interrupt the user.
                if (!task.isSuccessful()) Toast.makeText(activity, message, Toast.LENGTH_LONG).show();
            });
        });
    }

    public void shutdown() {
        stopSessionMonitor();
        accountBinding.shutdown();
    }

    private boolean initializeFirebase() {
        try {
            if (FirebaseApp.getApps(activity).isEmpty()) FirebaseApp.initializeApp(activity);
            return !FirebaseApp.getApps(activity).isEmpty();
        } catch(Exception ignored) { return false; }
    }

    private int dp(int v) {
        return Math.round(v*activity.getResources().getDisplayMetrics().density);
    }
}
