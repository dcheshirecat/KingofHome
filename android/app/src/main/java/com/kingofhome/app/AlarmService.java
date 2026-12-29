package com.kingofhome.app;

import android.app.Notification;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;
import java.io.File;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Plays an alarm's sound. Ring mode loops sound + vibration on the alarm volume until
 * Snooze/Dismiss (or 10 minutes pass); notify mode plays the sound once on the
 * notification volume, then stops while leaving the notification in place.
 */
public class AlarmService extends Service {
    static final String ACTION_START = "com.kingofhome.app.ALARM_SERVICE_START";
    private static final long RING_LIMIT_MS = 10 * 60_000L;

    private MediaPlayer player;
    private Vibrator vibrator;
    private PowerManager.WakeLock wakeLock;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private JSONObject current;

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null || !ACTION_START.equals(intent.getAction())) {
            stopSelf();
            return START_NOT_STICKY;
        }
        JSONObject a;
        try {
            a = new JSONObject(intent.getStringExtra(AlarmScheduler.EXTRA_ALARM));
        } catch (JSONException | NullPointerException e) {
            stopSelf();
            return START_NOT_STICKY;
        }
        stopPlayback();
        current = a;
        boolean ring = "ring".equals(a.optString("mode"));
        Notification n = AlarmNotifier.build(this, a);
        int id = AlarmNotifier.notifId(a);
        if (Build.VERSION.SDK_INT >= 29) startForeground(id, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        else startForeground(id, n);

        PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
        if (pm != null) {
            wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "KingOfHome:alarm");
            wakeLock.acquire(ring ? RING_LIMIT_MS + 5_000 : 60_000);
        }
        play(a, ring);
        if (a.optBoolean("vibrate", true)) vibrate(ring);
        if (ring) {
            handler.postDelayed(this::timeOut, RING_LIMIT_MS);
            // Show the full-screen alarm page right away when the app is allowed to.
            if (AlarmScheduler.canFullScreen(this)) {
                try {
                    AlarmNotifier.fullScreen(this, a).send();
                } catch (Exception ignored) {
                }
            }
        }
        return START_NOT_STICKY;
    }

    static Uri soundUri(Context c, String sound, boolean alarm) {
        if (sound == null || sound.isEmpty() || "default".equals(sound)) {
            Uri u = RingtoneManager.getDefaultUri(alarm ? RingtoneManager.TYPE_ALARM : RingtoneManager.TYPE_NOTIFICATION);
            return u != null ? u : RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE);
        }
        if (sound.startsWith("/")) return Uri.fromFile(new File(sound)); // your own MP3, copied into the app
        int res = c.getResources().getIdentifier("koh_" + sound, "raw", c.getPackageName());
        if (res != 0) return Uri.parse("android.resource://" + c.getPackageName() + "/" + res);
        return RingtoneManager.getDefaultUri(alarm ? RingtoneManager.TYPE_ALARM : RingtoneManager.TYPE_NOTIFICATION);
    }

    static MediaPlayer createPlayer(Context c, String sound, boolean alarm, boolean loop) {
        MediaPlayer mp = new MediaPlayer();
        try {
            mp.setAudioAttributes(new AudioAttributes.Builder()
                .setUsage(alarm ? AudioAttributes.USAGE_ALARM : AudioAttributes.USAGE_NOTIFICATION)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build());
            mp.setDataSource(c, soundUri(c, sound, alarm));
            mp.setLooping(loop);
            mp.prepare();
            return mp;
        } catch (Exception e) {
            mp.release();
            if (!"default".equals(sound)) return createPlayer(c, "default", alarm, loop); // fall back if the file is gone
            return null;
        }
    }

    private void play(JSONObject a, boolean ring) {
        String sound = a.optString("sound", "default");
        if ("silent".equals(sound)) return;
        player = createPlayer(this, sound, ring, ring);
        if (player == null) return;
        if (!ring) player.setOnCompletionListener(mp -> finishQuietly());
        player.start();
    }

    private void vibrate(boolean ring) {
        vibrator = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
        if (vibrator == null || !vibrator.hasVibrator()) return;
        long[] pattern = ring ? new long[] { 0, 800, 700 } : new long[] { 0, 250, 150, 250 };
        if (Build.VERSION.SDK_INT >= 26) vibrator.vibrate(VibrationEffect.createWaveform(pattern, ring ? 0 : -1));
        else vibrator.vibrate(pattern, ring ? 0 : -1);
    }

    /** Notify mode: sound finished — keep the notification, stop the service. */
    private void finishQuietly() {
        stopPlayback();
        if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_DETACH);
        else stopForeground(false);
        stopSelf();
    }

    /** Ring mode rang for 10 minutes with no answer: go quiet but leave the notification. */
    private void timeOut() {
        stopPlayback();
        if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_DETACH);
        else stopForeground(false);
        AlarmActivity.closeIfShowing();
        stopSelf();
    }

    private void stopPlayback() {
        handler.removeCallbacksAndMessages(null);
        if (player != null) {
            try {
                player.stop();
            } catch (IllegalStateException ignored) {
            }
            player.release();
            player = null;
        }
        if (vibrator != null) vibrator.cancel();
        if (wakeLock != null && wakeLock.isHeld()) wakeLock.release();
        wakeLock = null;
    }

    @Override
    public void onDestroy() {
        stopPlayback();
        current = null;
        super.onDestroy();
    }
}
