package com.dbest4u.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.media.AudioManager;
import android.media.ToneGenerator;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;

/** One bounded alert for a partner request. The notification remains after the sound stops. */
public final class PartnerRequestAlertService extends Service {
    private static final String CHANNEL = "dbest_partner_requests_v1";
    private static final String START = "com.dbest4u.partner.ALERT";
    private static final long DURATION_MS = 10_000L;
    private static final Handler MAIN = new Handler(Looper.getMainLooper());
    private static PartnerRequestAlertService active;
    private ToneGenerator tone;
    private Vibrator vibrator;
    private PowerManager.WakeLock wake;
    private String eventKey = "";
    private int notificationId, sequence, toneKind;
    private boolean running;
    private final Runnable timeout = () -> finishAlert();
    private final Runnable ring = new Runnable() {
        @Override public void run() {
            if (!running) return;
            try {
                if (tone != null) {
                    int[] notes = toneKind == 0
                        ? new int[]{ToneGenerator.TONE_PROP_BEEP, ToneGenerator.TONE_PROP_BEEP2}
                        : toneKind == 1
                        ? new int[]{ToneGenerator.TONE_PROP_ACK, ToneGenerator.TONE_PROP_BEEP}
                        : new int[]{ToneGenerator.TONE_PROP_BEEP2, ToneGenerator.TONE_PROP_ACK};
                    tone.startTone(notes[sequence++ % notes.length], 380);
                }
            } catch (RuntimeException ignored) {}
            MAIN.postDelayed(this, 1200L);
        }
    };

    static boolean isRequest(String type) {
        return "marketplace_vendor_new_order".equals(type)
            || "vaahak_ride_offer".equals(type)
            || "service_partner_job_assigned".equals(type);
    }
    static boolean partnerApp(Context context) {
        return "com.dbest4u.partner".equals(context.getPackageName());
    }
    static void start(Context context, String key, String type, String title, String body, String url) {
        Intent i = new Intent(context, PartnerRequestAlertService.class).setAction(START)
            .putExtra("key", key).putExtra("type", type).putExtra("title", title)
            .putExtra("body", body).putExtra("url", url);
        if (Build.VERSION.SDK_INT >= 26) context.startForegroundService(i);
        else context.startService(i);
    }
    static void stopFor(String id) {
        MAIN.post(() -> {
            PartnerRequestAlertService s = active;
            if (s == null || id == null || id.isEmpty()) return;
            String[] parts = s.eventKey.split(":");
            if (id.equals(s.eventKey) || (parts.length > 1 && id.equals(parts[1]))) s.finishAlert();
        });
    }
    private Notification notification(Intent i) {
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (Build.VERSION.SDK_INT >= 26 && nm.getNotificationChannel(CHANNEL) == null) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Partner requests",
                NotificationManager.IMPORTANCE_HIGH);
            // The bounded service supplies the sound and vibration.
            ch.setSound(null, null);
            ch.enableVibration(false);
            nm.createNotificationChannel(ch);
        }
        String url = i.getStringExtra("url");
        Uri uri = Uri.parse(url == null ? "https://dbest4u.com/partner" : url);
        if (!"https".equalsIgnoreCase(uri.getScheme()) ||
            !("dbest4u.com".equalsIgnoreCase(uri.getHost()) || "www.dbest4u.com".equalsIgnoreCase(uri.getHost())))
            uri = Uri.parse("https://dbest4u.com/partner");
        Intent open = new Intent(this, MainActivity.class).setAction(Intent.ACTION_VIEW).setData(uri)
            .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pi = PendingIntent.getActivity(this, notificationId, open,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26
            ? new Notification.Builder(this, CHANNEL) : new Notification.Builder(this);
        return b.setSmallIcon(android.R.drawable.ic_dialog_info)
            .setContentTitle(i.getStringExtra("title")).setContentText(i.getStringExtra("body"))
            .setStyle(new Notification.BigTextStyle().bigText(i.getStringExtra("body")))
            .setContentIntent(pi).setAutoCancel(true).build();
    }
    @Override public int onStartCommand(Intent i, int flags, int startId) {
        if (i == null || !START.equals(i.getAction())) { stopSelf(); return START_NOT_STICKY; }
        stopEffects();
        eventKey = String.valueOf(i.getStringExtra("key"));
        String type = i.getStringExtra("type");
        notificationId = 1000 + (eventKey.hashCode() & 0x3fffffff);
        try {
            Notification n = notification(i);
            startForeground(notificationId, n);
            active = this;
            NotificationManager nm = getSystemService(NotificationManager.class);
            boolean allowed = nm.areNotificationsEnabled();
            if (Build.VERSION.SDK_INT >= 26) {
                NotificationChannel ch = nm.getNotificationChannel(CHANNEL);
                allowed &= ch != null && ch.getImportance() != NotificationManager.IMPORTANCE_NONE;
            }
            int filter = nm.getCurrentInterruptionFilter();
            allowed &= filter == NotificationManager.INTERRUPTION_FILTER_ALL ||
                filter == NotificationManager.INTERRUPTION_FILTER_UNKNOWN;
            AudioManager audio = getSystemService(AudioManager.class);
            if (allowed) {
                toneKind = "marketplace_vendor_new_order".equals(type) ? 0 :
                    "vaahak_ride_offer".equals(type) ? 1 : 2;
                if (audio.getRingerMode() == AudioManager.RINGER_MODE_NORMAL) {
                    try { tone = new ToneGenerator(AudioManager.STREAM_NOTIFICATION, 65); }
                    catch (RuntimeException ignored) {}
                }
                if (audio.getRingerMode() != AudioManager.RINGER_MODE_SILENT) {
                    try {
                        vibrator = (Vibrator)getSystemService(Context.VIBRATOR_SERVICE);
                        long[] pattern = toneKind == 0 ? new long[]{0,180,120,180,720} :
                            toneKind == 1 ? new long[]{0,350,180,180,600} :
                            new long[]{0,180,100,180,100,350,450};
                        if (vibrator != null && vibrator.hasVibrator()) {
                            if (Build.VERSION.SDK_INT >= 26)
                                vibrator.vibrate(VibrationEffect.createWaveform(pattern, 0));
                            else vibrator.vibrate(pattern, 0);
                        }
                    } catch (RuntimeException ignored) {}
                }
                try {
                    wake = getSystemService(PowerManager.class).newWakeLock(
                        PowerManager.PARTIAL_WAKE_LOCK, "DBest:PartnerRequest");
                    wake.acquire(DURATION_MS + 1000L);
                } catch (RuntimeException ignored) {}
                running = true; sequence = 0;
                MAIN.post(ring);
                MAIN.postDelayed(timeout, DURATION_MS);
            } else finishAlert();
        } catch (RuntimeException e) {
            stopEffects();
            try { getSystemService(NotificationManager.class).notify(notificationId, notification(i)); }
            catch (RuntimeException ignored) {}
            stopSelf();
        }
        return START_NOT_STICKY;
    }
    private void stopEffects() {
        running = false;
        MAIN.removeCallbacks(ring); MAIN.removeCallbacks(timeout);
        if (tone != null) { try { tone.stopTone(); tone.release(); } catch (RuntimeException ignored) {} tone = null; }
        if (vibrator != null) { try { vibrator.cancel(); } catch (RuntimeException ignored) {} vibrator = null; }
        if (wake != null) { try { if (wake.isHeld()) wake.release(); } catch (RuntimeException ignored) {} wake = null; }
    }
    private void finishAlert() {
        stopEffects();
        if (active == this) active = null;
        if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_DETACH);
        else stopForeground(false);
        stopSelf();
    }
    @Override public void onDestroy() {
        stopEffects();
        if (active == this) active = null;
        super.onDestroy();
    }
    @Override public IBinder onBind(Intent intent) { return null; }
}
