package com.dbest4u.partner;

import android.app.Notification;
import android.app.NotificationManager;
import android.content.Context;
import android.os.Build;

final class PartnerRideAlert {
    private PartnerRideAlert() {}
    static String jobId(String key) {
        if (key == null || !key.startsWith("vaahak_ride_offer:")) return null;
        String[] parts = key.split(":");
        return parts.length >= 3 && valid(parts[1]) ? parts[1] : null;
    }
    static boolean valid(String id) { return id != null && id.matches("[A-Za-z0-9_-]{1,100}"); }
    static int notificationId(String id) { return ("dbest_ride:" + id).hashCode() & 0x7fffffff; }
    @SuppressWarnings("deprecation")
    static void post(Context context, String id, Notification.Builder builder, long remainingMs) {
        if (!valid(id) || remainingMs <= 0) return;
        if (Build.VERSION.SDK_INT >= 26) builder.setTimeoutAfter(remainingMs);
        Notification alert = builder.setOnlyAlertOnce(true).build();
        alert.flags |= Notification.FLAG_INSISTENT;
        context.getSystemService(NotificationManager.class).notify(notificationId(id), alert);
    }
    static void dismiss(Context context, String id) {
        if (valid(id)) context.getSystemService(NotificationManager.class).cancel(notificationId(id));
    }
}
