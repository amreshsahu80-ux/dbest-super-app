package com.dbest4u.partner;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;

final class DbestAlertChannel {
    static final String ID = "dbest_partner_updates_v2";
    private static final long[] PATTERN = {0, 180, 100, 180, 100, 320};
    private DbestAlertChannel() {}
    private static Uri tone(Context context) {
        return Uri.parse("android.resource://" + context.getPackageName() + "/" + R.raw.dbest_notification);
    }
    static String ensure(Context context) {
        if (Build.VERSION.SDK_INT < 26) return ID;
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        NotificationChannel existing = manager.getNotificationChannel(ID);
        if (existing != null) return ID;
        NotificationChannel previous = manager.getNotificationChannel("dbest_partner_updates");
        if (previous != null && previous.getImportance() == NotificationManager.IMPORTANCE_NONE)
            return previous.getId();
        NotificationChannel channel = new NotificationChannel(ID, "DBest Updates · Sound & vibration",
            NotificationManager.IMPORTANCE_HIGH);
        AudioAttributes audio = new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_NOTIFICATION)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build();
        channel.setSound(previous == null ? tone(context) : previous.getSound(), audio);
        channel.enableVibration(true);
        channel.setVibrationPattern(PATTERN);
        manager.createNotificationChannel(channel);
        return ID;
    }
    @SuppressWarnings("deprecation")
    static Notification.Builder builder(Context context) {
        String channel = ensure(context);
        if (Build.VERSION.SDK_INT >= 26) return new Notification.Builder(context, channel);
        return new Notification.Builder(context).setSound(tone(context)).setVibrate(PATTERN);
    }
}
