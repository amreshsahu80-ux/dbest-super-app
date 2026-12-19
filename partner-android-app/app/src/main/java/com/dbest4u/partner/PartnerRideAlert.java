package com.dbest4u.partner;

import android.app.Notification;
import android.app.NotificationManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Build;
import java.util.Map;

final class PartnerRideAlert {
    private static final String PREFS = "dbest_partner_alert_state";
    private static final long RETENTION_MS = 24L * 60 * 60 * 1000;
    private PartnerRideAlert() {}
    static String jobId(String key) {
        if (key == null) return null;
        String[] parts = key.split(":");
        if (parts.length < 2 || !(parts[0].equals("vaahak_ride_offer")
            || parts[0].equals("marketplace_vendor_new_order")
            || parts[0].equals("service_partner_job_assigned")
            || parts[0].equals("vendor-order") || parts[0].equals("service-offer"))) return null;
        return valid(parts[1]) ? parts[1] : null;
    }
    static boolean valid(String id) { return id != null && id.matches("[A-Za-z0-9_-]{1,100}"); }
    static int notificationId(String id) { return ("dbest_ride:" + id).hashCode() & 0x7fffffff; }
    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }
    private static void prune(SharedPreferences p, long now) {
        SharedPreferences.Editor e = p.edit();
        for (Map.Entry<String, ?> entry : p.getAll().entrySet()) {
            if (entry.getValue() instanceof Long && now - (Long) entry.getValue() > RETENTION_MS)
                e.remove(entry.getKey());
        }
        e.apply();
    }
    private static boolean resolved(SharedPreferences p, String id, long now) {
        long at = p.getLong("done:" + id, 0);
        return at > 0 && now - at < RETENTION_MS;
    }
    private static void remember(SharedPreferences p, String id, int notificationId, long now) {
        p.edit().putLong("active:" + id + ":" + notificationId, now).apply();
    }
    @SuppressWarnings("deprecation")
    static synchronized void post(Context context, String id, Notification.Builder builder, long remainingMs) {
        if (!valid(id) || remainingMs <= 0) return;
        SharedPreferences p = prefs(context);
        long now = System.currentTimeMillis();
        prune(p, now);
        if (resolved(p, id, now)) return;
        if (Build.VERSION.SDK_INT >= 26) builder.setTimeoutAfter(remainingMs);
        Notification alert = builder.setOnlyAlertOnce(true).build();
        alert.flags |= Notification.FLAG_INSISTENT;
        int nid = notificationId(id);
        remember(p, id, nid, now);
        context.getSystemService(NotificationManager.class).notify(nid, alert);
    }
    static synchronized void postUpdate(Context context, String id, int nid, Notification.Builder builder) {
        SharedPreferences p = prefs(context);
        long now = System.currentTimeMillis();
        prune(p, now);
        if (valid(id)) {
            if (resolved(p, id, now)) return;
            remember(p, id, nid, now);
        }
        context.getSystemService(NotificationManager.class).notify(nid, builder.build());
    }
    static synchronized void dismiss(Context context, String id) {
        if (!valid(id)) return;
        SharedPreferences p = prefs(context);
        long now = System.currentTimeMillis();
        prune(p, now);
        SharedPreferences.Editor e = p.edit().putLong("done:" + id, now);
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        manager.cancel(notificationId(id));
        String prefix = "active:" + id + ":";
        for (String key : p.getAll().keySet()) {
            if (!key.startsWith(prefix)) continue;
            try { manager.cancel(Integer.parseInt(key.substring(prefix.length()))); }
            catch (NumberFormatException ignored) {}
            e.remove(key);
        }
        e.apply();
    }
}
