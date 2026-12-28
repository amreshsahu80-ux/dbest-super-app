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

import java.util.LinkedHashMap;
import java.util.Map;

/** Keeps each incoming request audible for its own bounded response window. */
public final class PartnerRequestAlertService extends Service {
    private static final String CHANNEL = "dbest_partner_requests_v1";
    private static final String START = "com.dbest4u.partner.ALERT";
    private static final long DURATION_MS = 30_000L;
    private static final Handler MAIN = new Handler(Looper.getMainLooper());
    private static PartnerRequestAlertService active;
    private final Map<String, Entry> requests = new LinkedHashMap<>();
    private ToneGenerator tone;
    private Vibrator vibrator;
    private PowerManager.WakeLock wake;
    private int foregroundId, sequence;
    private boolean ringing;
    private static final class Entry {
        final String key;
        final int id;
        final Notification notification;
        Runnable timeout;
        Entry(String key, int id, Notification notification) {
            this.key = key; this.id = id; this.notification = notification;
        }
    }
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
        if (id == null || id.isEmpty()) return;
        MAIN.post(() -> {
            PartnerRequestAlertService s = active;
            if (s == null) return;
            for (Entry e : new java.util.ArrayList<>(s.requests.values())) {
                String[] parts = e.key.split(":");
                if (id.equals(e.key) || (parts.length > 1 && id.equals(parts[1])))
                    s.finish(e, true);
            }
        });
    }
    private Notification notification(Intent i, int notificationId) {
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
            .setContentIntent(pi).setOngoing(true).setAutoCancel(false).build();
    }
    @Override public int onStartCommand(Intent i, int flags, int startId) {
        if (i == null || !START.equals(i.getAction())) { if (requests.isEmpty()) stopSelf(); return START_NOT_STICKY; }
        String key = i.getStringExtra("key"), type = i.getStringExtra("type");
        if (key == null || key.isEmpty() || !isRequest(type)) { if (requests.isEmpty()) stopSelf(); return START_NOT_STICKY; }
        if (requests.containsKey(key)) return START_NOT_STICKY;
        int id = 1000 + (key.hashCode() & 0x3fffffff);
        while (hasId(id)) id++;
        try {
            Notification n = notification(i, id);
            Entry prior = null;
            for (Entry entry : requests.values()) if (entry.id == foregroundId) prior = entry;
            startForeground(id, n);
            foregroundId = id;
            if (prior != null) try { getSystemService(NotificationManager.class).notify(prior.id, prior.notification); } catch (RuntimeException ignored) {}
            active = this;
            Entry e = new Entry(key, id, n);
            requests.put(key, e);
            e.timeout = () -> finish(e, false);
            MAIN.postDelayed(e.timeout, DURATION_MS);
            NotificationManager nm = getSystemService(NotificationManager.class);
            boolean allowed = nm.areNotificationsEnabled();
            if (Build.VERSION.SDK_INT >= 26) {
                NotificationChannel ch = nm.getNotificationChannel(CHANNEL);
                allowed &= ch != null && ch.getImportance() != NotificationManager.IMPORTANCE_NONE;
            }
            int filter = nm.getCurrentInterruptionFilter();
            allowed &= filter == NotificationManager.INTERRUPTION_FILTER_ALL ||
                filter == NotificationManager.INTERRUPTION_FILTER_UNKNOWN;
            if (allowed && !ringing) startEffects(type);
            if (ringing) holdWakeLock();
        } catch (RuntimeException ex) {
            try { getSystemService(NotificationManager.class).notify(id, Notification.Builder.recoverBuilder(this, notification(i, id)).setOngoing(false).setAutoCancel(true).build()); }
            catch (RuntimeException ignored) {}
            if (requests.isEmpty()) stopSelf();
        }
        return START_NOT_STICKY;
    }
    private boolean hasId(int id) {
        for (Entry e : requests.values()) if (e.id == id) return true;
        return false;
    }
    private final Runnable ring = new Runnable() {
        @Override public void run() {
            if (!ringing) return;
            try { if (tone != null) tone.startTone(
                sequence++ % 2 == 0 ? ToneGenerator.TONE_PROP_BEEP : ToneGenerator.TONE_PROP_BEEP2, 380); }
            catch (RuntimeException ignored) {}
            MAIN.postDelayed(this, 1200L);
        }
    };
    private void startEffects(String type) {
        AudioManager audio = getSystemService(AudioManager.class);
        int mode = audio.getRingerMode();
        if (mode == AudioManager.RINGER_MODE_NORMAL) {
            try { tone = new ToneGenerator(AudioManager.STREAM_NOTIFICATION, 65); }
            catch (RuntimeException ignored) {}
        }
        if (mode != AudioManager.RINGER_MODE_SILENT) {
            try {
                vibrator = (Vibrator)getSystemService(Context.VIBRATOR_SERVICE);
                long[] pattern = "vaahak_ride_offer".equals(type) ? new long[]{0,350,180,180,600} :
                    "marketplace_vendor_new_order".equals(type) ? new long[]{0,180,120,180,720} :
                    new long[]{0,180,100,180,100,350,450};
                if (vibrator != null && vibrator.hasVibrator()) {
                    if (Build.VERSION.SDK_INT >= 26) vibrator.vibrate(VibrationEffect.createWaveform(pattern, 0));
                    else vibrator.vibrate(pattern, 0);
                }
            } catch (RuntimeException ignored) {}
        }
        ringing = true; sequence = 0; MAIN.post(ring);
    }
    private void holdWakeLock() {
        try {
            if (wake != null && wake.isHeld()) wake.release();
            wake = getSystemService(PowerManager.class).newWakeLock(
                PowerManager.PARTIAL_WAKE_LOCK, "DBest:PartnerRequest");
            wake.acquire(DURATION_MS + 1000L);
        } catch (RuntimeException ignored) {}
    }
    private void finish(Entry e, boolean decided) {
        if (requests.remove(e.key) == null) return;
        MAIN.removeCallbacks(e.timeout);
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (foregroundId == e.id) {
            if (requests.isEmpty()) {
                if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_DETACH);
                else stopForeground(false);
                foregroundId = 0;
            } else {
                Entry next = requests.values().iterator().next();
                startForeground(next.id, next.notification);
                foregroundId = next.id;
            }
        }
        if (decided) nm.cancel(e.id);
        else {
            try {
                Notification normal = Notification.Builder.recoverBuilder(this, e.notification)
                    .setOngoing(false).setAutoCancel(true).build();
                nm.notify(e.id, normal);
            } catch (RuntimeException ignored) {}
        }
        if (requests.isEmpty()) {
            stopEffects();
            if (active == this) active = null;
            stopSelf();
        }
    }
    private void stopEffects() {
        ringing = false; MAIN.removeCallbacks(ring);
        if (tone != null) { try { tone.stopTone(); tone.release(); } catch (RuntimeException ignored) {} tone = null; }
        if (vibrator != null) { try { vibrator.cancel(); } catch (RuntimeException ignored) {} vibrator = null; }
        if (wake != null) { try { if (wake.isHeld()) wake.release(); } catch (RuntimeException ignored) {} wake = null; }
    }
    @Override public void onDestroy() {
        for (Entry e : requests.values()) MAIN.removeCallbacks(e.timeout);
        requests.clear(); stopEffects();
        if (active == this) active = null;
        super.onDestroy();
    }
    @Override public IBinder onBind(Intent intent) { return null; }
}
