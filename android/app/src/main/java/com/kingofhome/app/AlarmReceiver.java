package com.kingofhome.app;

import android.app.NotificationManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;
import androidx.core.content.ContextCompat;
import org.json.JSONException;
import org.json.JSONObject;

/** Fires alarms and handles the Snooze / Dismiss buttons. */
public class AlarmReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent intent) {
        String action = intent.getAction();
        JSONObject a;
        try {
            a = new JSONObject(intent.getStringExtra(AlarmScheduler.EXTRA_ALARM));
        } catch (JSONException | NullPointerException e) {
            return;
        }
        if (AlarmScheduler.ACTION_FIRE.equals(action)) fire(c, a);
        else if (AlarmScheduler.ACTION_SNOOZE.equals(action)) {
            stop(c, a);
            AlarmScheduler.snooze(c, a, a.optInt("snooze", 10));
        } else if (AlarmScheduler.ACTION_DISMISS.equals(action)) stop(c, a);
    }

    static void fire(Context c, JSONObject a) {
        AlarmScheduler.fired(c, a);
        String mode = a.optString("mode", "notify");
        String sound = a.optString("sound", "default");
        boolean needsSound = "ring".equals(mode) || ("notify".equals(mode) && !"silent".equals(sound));
        if (needsSound) {
            // Sound (and ring-mode vibration) are played by a short-lived foreground service.
            Intent svc = new Intent(c, AlarmService.class).setAction(AlarmService.ACTION_START).putExtra(AlarmScheduler.EXTRA_ALARM, a.toString());
            ContextCompat.startForegroundService(c, svc);
            return;
        }
        // Quiet cover (or a silent reminder): just the notification, with at most one buzz.
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.notify(AlarmNotifier.notifId(a), AlarmNotifier.build(c, a));
        if (a.optBoolean("vibrate", true)) buzz(c, new long[] { 0, 250, 150, 250 });
    }

    static void stop(Context c, JSONObject a) {
        c.stopService(new Intent(c, AlarmService.class));
        AlarmNotifier.cancel(c, a);
        AlarmActivity.closeIfShowing();
    }

    static void buzz(Context c, long[] pattern) {
        Vibrator v = (Vibrator) c.getSystemService(Context.VIBRATOR_SERVICE);
        if (v == null || !v.hasVibrator()) return;
        if (Build.VERSION.SDK_INT >= 26) v.vibrate(VibrationEffect.createWaveform(pattern, -1));
        else v.vibrate(pattern, -1);
    }
}
