package com.dbest4u.partner;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;

final class DbestAlertChannel {
    static final String ID = "dbest_partner_updates_v3";
    static final String RIDE_ID = "dbest_partner_ride_offers_v1";
    private static final long[] PATTERN = {0, 180, 100, 180, 100, 320};
    private DbestAlertChannel() {}
    private static Uri tone(Context context) {
        return Uri.parse("android.resource://" + context.getPackageName() + "/raw/dbest_notification");
    }
    static String ensure(Context context) { return ensure(context, false); }
    static String ensure(Context context, boolean ride) {
        String id = ride ? RIDE_ID : ID;
        if (Build.VERSION.SDK_INT < 26) return id;
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        if (manager.getNotificationChannel(id) != null) return id;
        NotificationChannel previous = manager.getNotificationChannel("dbest_partner_updates_v2");
        if (previous == null) previous = manager.getNotificationChannel("dbest_partner_updates");
        // Keep an existing blocked or explicitly quiet channel respected.
        if (previous != null && (previous.getImportance() < NotificationManager.IMPORTANCE_DEFAULT
            || !previous.shouldVibrate()
            || (Build.VERSION.SDK_INT >= 30 && previous.hasUserSetSound()))) {
            return previous.getId();
        }
        NotificationChannel channel = new NotificationChannel(id,
            ride ? "DBest Ride Requests" : "DBest Partner Updates",
            NotificationManager.IMPORTANCE_HIGH);
        AudioAttributes audio = new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_NOTIFICATION)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build();
        channel.setSound(tone(context), audio);
        channel.enableVibration(true);
        channel.setVibrationPattern(PATTERN);
        manager.createNotificationChannel(channel);
        return id;
    }
    @SuppressWarnings("deprecation")
    static Notification.Builder builder(Context context, boolean ride) {
        String channel = ensure(context, ride);
        if (Build.VERSION.SDK_INT >= 26) return new Notification.Builder(context, channel);
        return new Notification.Builder(context).setSound(tone(context)).setVibrate(PATTERN);
    }
    static Notification.Builder builder(Context context) { return builder(context, false); }
}
