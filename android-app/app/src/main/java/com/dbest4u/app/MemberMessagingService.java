package com.dbest4u.app;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import androidx.core.content.ContextCompat;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

public final class MemberMessagingService extends FirebaseMessagingService {
    private static final String CHANNEL = "dbest_member_updates";
    @Override public void onNewToken(String token) {
        super.onNewToken(token);
        getSharedPreferences("dbest_member_push", MODE_PRIVATE).edit().putBoolean("needs_reregister", true).apply();
    }
    @Override public void onMessageReceived(RemoteMessage message) {
        if (!getSharedPreferences("dbest_member_push", MODE_PRIVATE).getBoolean("enabled", false)) return;
        if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return;
        String event = message.getData().get("eventType");
        if (!"marketplace_customer_status".equals(event) && !"marketplace_payment_confirmed".equals(event)
                && !"vaahak_ride_status".equals(event) && !"service_customer_job_status".equals(event)) return;
        String key = message.getData().get("eventKey");
        if (key == null || !key.startsWith(event + ":") || key.length() > 400) return;
        String title = message.getData().get("title");
        String body = message.getData().get("body");
        if (title == null || title.isEmpty()) title = "DBest update";
        if (body == null || body.isEmpty()) body = "You have a new update.";
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (Build.VERSION.SDK_INT >= 26) manager.createNotificationChannel(new NotificationChannel(CHANNEL, "DBest Updates", NotificationManager.IMPORTANCE_DEFAULT));
        Intent open = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pending = PendingIntent.getActivity(this, key.hashCode() & 0x7fffffff, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder n = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, CHANNEL) : new Notification.Builder(this);
        n.setSmallIcon(android.R.drawable.ic_dialog_info).setContentTitle(title).setContentText(body)
            .setStyle(new Notification.BigTextStyle().bigText(body)).setContentIntent(pending).setAutoCancel(true);
        manager.notify(key.hashCode() & 0x7fffffff, n.build());
    }
}
