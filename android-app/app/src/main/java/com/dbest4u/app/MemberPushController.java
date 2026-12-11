package com.dbest4u.app;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.Context;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.webkit.WebView;
import android.widget.Button;
import android.widget.Toast;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.google.firebase.FirebaseApp;
import com.google.firebase.messaging.FirebaseMessaging;
import org.json.JSONObject;
import org.json.JSONTokener;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

final class MemberPushController {
    static final int REQUEST_PERMISSION = 1281;
    private static final String ENDPOINT = "https://ydedmotbacnllkijzmvp.supabase.co/functions/v1/native-fcm-register";
    private static final String PREFS = "dbest_member_push";
    private final Activity activity;
    private final WebView webView;
    private final Button button;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private boolean firebaseReady;
    MemberPushController(Activity activity, WebView webView, Button button) {
        this.activity = activity; this.webView = webView; this.button = button;
        try { if (FirebaseApp.getApps(activity).isEmpty()) FirebaseApp.initializeApp(activity); firebaseReady = !FirebaseApp.getApps(activity).isEmpty(); } catch (Exception ignored) {}
        button.setOnClickListener(v -> tap());
        refresh();
        if (enabled() && firebaseReady) FirebaseMessaging.getInstance().getToken().addOnCompleteListener(task -> {
            if (task.isSuccessful() && task.getResult() != null) {
                activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString("token", task.getResult()).apply();
                webView.postDelayed(this::registerCurrentSession, 1200);
            }
        });
    }
    void setHomeVisible(String url) {
        if (button == null) return;
        Uri uri = Uri.parse(url == null ? "" : url);
        String host = uri.getHost();
        String path = uri.getPath();
        boolean trustedHome = "https".equalsIgnoreCase(uri.getScheme()) && host != null
                && (host.equalsIgnoreCase("dbest4u.com") || host.equalsIgnoreCase("www.dbest4u.com"))
                && (path == null || path.isEmpty() || "/".equals(path) || "/index.html".equals(path));
        button.setVisibility(trustedHome ? android.view.View.VISIBLE : android.view.View.GONE);
    }
    private boolean enabled() { return activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean("enabled", false); }
    private boolean permissionGranted() { return Build.VERSION.SDK_INT < 33 || ContextCompat.checkSelfPermission(activity, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED; }
    private void refresh() { button.setText(enabled() && permissionGranted() ? "🔔" : "🔕"); button.setContentDescription(enabled() && permissionGranted() ? "DBest notifications on" : "DBest notifications off. Tap to manage"); }
    private void tap() {
        if (!firebaseReady) { Toast.makeText(activity, "Notification service is unavailable. Try again later.", Toast.LENGTH_LONG).show(); return; }
        if (enabled()) {
            new AlertDialog.Builder(activity).setTitle("DBest notifications")
                .setMessage("Turn off order, payment, ride and service updates on this phone?")
                .setPositiveButton("Turn off", (d,w) -> unregister()).setNegativeButton("Cancel", null).show();
        } else if (!permissionGranted() && Build.VERSION.SDK_INT >= 33) {
            ActivityCompat.requestPermissions(activity, new String[]{Manifest.permission.POST_NOTIFICATIONS}, REQUEST_PERMISSION);
        } else enable();
    }
    void onPermissionResult(boolean granted) { if (granted) enable(); else Toast.makeText(activity, "Notification permission denied; DBest alerts remain off.", Toast.LENGTH_LONG).show(); refresh(); }
    private void enable() {
        if (!permissionGranted()) { refresh(); return; }
        new AlertDialog.Builder(activity).setTitle("Enable DBest notifications?")
            .setMessage("Receive order, payment, ride and service updates for the DBest member account signed in on this phone.")
            .setPositiveButton("Enable", (d,w) -> {
                FirebaseMessaging.getInstance().setAutoInitEnabled(true);
                FirebaseMessaging.getInstance().getToken().addOnCompleteListener(task -> {
                if (!task.isSuccessful() || task.getResult() == null) { FirebaseMessaging.getInstance().setAutoInitEnabled(false); Toast.makeText(activity, "Could not connect to Firebase. Try again.", Toast.LENGTH_LONG).show(); return; }
                activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putBoolean("enabled", true).putString("token", task.getResult()).apply();
                refresh(); registerCurrentSession();
            }); }).setNegativeButton("Cancel", null).show();
    }
    private void registerCurrentSession() {
        if (!enabled() || !permissionGranted() || webView == null || activity.isFinishing()) return;
        webView.evaluateJavascript("JSON.stringify({url:location.href,token:localStorage.getItem('dbest_member_live_token')||''})", raw -> {
            try {
                Object parsed = new JSONTokener(raw).nextValue();
                JSONObject state = new JSONObject(String.valueOf(parsed));
                String url = state.optString("url", "");
                String token = state.optString("token", "");
                if (!(url.startsWith("https://dbest4u.com/") || "https://dbest4u.com".equals(url) || url.startsWith("https://www.dbest4u.com/")) || token.isEmpty()) return;
                String fcm = activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("token", "");
                if (fcm.isEmpty()) return;
                worker.execute(() -> post("register", token, fcm));
            } catch (Exception ignored) {}
        });
    }
    private void unregister() {
        activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putBoolean("enabled", false).remove("token").apply();
        FirebaseMessaging.getInstance().setAutoInitEnabled(false); refresh();
        if (webView != null) webView.evaluateJavascript("JSON.stringify({url:location.href,token:localStorage.getItem('dbest_member_live_token')||''})", raw -> {
            try { JSONObject state = new JSONObject(String.valueOf(new JSONTokener(raw).nextValue())); String token = state.optString("token", ""); if (!token.isEmpty()) worker.execute(() -> post("unregister", token, "")); } catch (Exception ignored) {}
        });
        FirebaseMessaging.getInstance().deleteToken();
    }
    private void post(String action, String session, String fcm) {
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(ENDPOINT).openConnection(); c.setRequestMethod("POST"); c.setConnectTimeout(8000); c.setReadTimeout(8000); c.setDoOutput(true);
            c.setRequestProperty("content-type", "application/json"); c.setRequestProperty("x-dbest-member-token", session); c.setRequestProperty("cache-control", "no-store");
            JSONObject body = new JSONObject().put("action", action).put("appId", "com.dbest4u.app").put("installationId", installationId());
            if ("register".equals(action)) body.put("consent", true).put("permissionStatus", "granted").put("fcmToken", fcm);
            try (OutputStream out = c.getOutputStream()) { out.write(body.toString().getBytes(StandardCharsets.UTF_8)); }
            boolean ok = c.getResponseCode() >= 200 && c.getResponseCode() < 300;
            if (ok) activity.runOnUiThread(() -> Toast.makeText(activity, "DBest notification settings updated.", Toast.LENGTH_SHORT).show());
            else activity.runOnUiThread(() -> Toast.makeText(activity, "Sign in to DBest again, then retry notification setup.", Toast.LENGTH_LONG).show());
        } catch (Exception ignored) { activity.runOnUiThread(() -> Toast.makeText(activity, "Notification setup could not reach DBest. Try again.", Toast.LENGTH_LONG).show()); }
        finally { if (c != null) c.disconnect(); }
    }
    private String installationId() {
        android.content.SharedPreferences p = activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String id = p.getString("installation_id", ""); if (!id.isEmpty()) return id;
        id = UUID.randomUUID().toString(); p.edit().putString("installation_id", id).apply(); return id;
    }
    void shutdown() { worker.shutdownNow(); }
}
