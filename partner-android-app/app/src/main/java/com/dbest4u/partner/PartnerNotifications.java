package com.dbest4u.partner;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;

final class PartnerNotifications {
    static final String CHANNEL = "dbest_partner_requests_v2";
    private static final long[] VIBRATION = {0, 240, 120, 240, 120, 400};

    private PartnerNotifications() {}

    static Notification.Builder builder(Context context) {
        Uri sound = Uri.parse("android.resource://" + context.getPackageName() + "/raw/dbest_partner_chime");
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationManager manager = context.getSystemService(NotificationManager.class);
            NotificationChannel channel = new NotificationChannel(
                CHANNEL, "DBest Partner requests", NotificationManager.IMPORTANCE_HIGH);
            AudioAttributes audio = new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_NOTIFICATION_EVENT)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build();
            channel.setSound(sound, audio);
            channel.enableVibration(true);
            channel.setVibrationPattern(VIBRATION);
            if (manager != null) manager.createNotificationChannel(channel);
            return new Notification.Builder(context, CHANNEL);
        }
        return new Notification.Builder(context).setSound(sound).setVibrate(VIBRATION);
    }
}
