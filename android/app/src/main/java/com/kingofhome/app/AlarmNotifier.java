package com.kingofhome.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import org.json.JSONObject;

/** Builds the notifications for alarms (heads-up, or full-screen for ring / quiet cover). */
final class AlarmNotifier {
    static final String CH_RING = "koh_alarm_ring";
    static final String CH_COVER = "koh_alarm_cover";
    static final String CH_NOTIFY = "koh_alarm_notify";

    private AlarmNotifier() {}

    static void ensureChannels(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm == null) return;
        // Sound and vibration are played by the app itself (so any sound, incl. your MP3s,
        // can be used and ring mode can loop), so every channel is silent.
        nm.createNotificationChannel(channel(CH_RING, "Alarms (ring until dismissed)", "Full-screen alarms that ring until you snooze or dismiss them"));
        nm.createNotificationChannel(channel(CH_COVER, "Alarms (quiet cover)", "Silent full-screen reminders"));
        nm.createNotificationChannel(channel(CH_NOTIFY, "Alarm reminders", "Your daily reminders and custom alarms"));
    }

    @androidx.annotation.RequiresApi(26)
    private static NotificationChannel channel(String id, String name, String desc) {
        NotificationChannel ch = new NotificationChannel(id, name, NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription(desc);
        ch.setSound(null, null);
        ch.enableVibration(false);
        ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        return ch;
    }

    static int notifId(JSONObject a) {
        return 900_000 + Math.abs(a.optInt("id") % 900_000);
    }

    private static PendingIntent broadcast(Context c, String action, JSONObject a, int code) {
        Intent i = new Intent(c, AlarmReceiver.class).setAction(action).putExtra(AlarmScheduler.EXTRA_ALARM, a.toString());
        return PendingIntent.getBroadcast(c, code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** Opens the app and tells it what to do (navigate, check in…). */
    static PendingIntent openApp(Context c, JSONObject a, int code) {
        Intent i = new Intent(c, MainActivity.class)
            .setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP)
            .putExtra(AlarmPlugin.EXTRA_LAUNCH, a.toString());
        return PendingIntent.getActivity(c, code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static PendingIntent fullScreen(Context c, JSONObject a) {
        Intent i = new Intent(c, AlarmActivity.class)
            .setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_USER_ACTION)
            .putExtra(AlarmScheduler.EXTRA_ALARM, a.toString());
        return PendingIntent.getActivity(c, notifId(a), i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static Notification build(Context c, JSONObject a) {
        ensureChannels(c);
        String mode = a.optString("mode", "notify");
        boolean full = "ring".equals(mode) || "cover".equals(mode);
        String ch = "ring".equals(mode) ? CH_RING : "cover".equals(mode) ? CH_COVER : CH_NOTIFY;
        int id = notifId(a);
        String emoji = a.optString("emoji", "");
        String title = (emoji.isEmpty() ? "" : emoji + " ") + a.optString("title", "King of Home");
        NotificationCompat.Builder b = new NotificationCompat.Builder(c, ch)
            .setSmallIcon(R.drawable.ic_stat_crown)
            .setColor(Color.parseColor("#6A45D6"))
            .setContentTitle(title)
            .setContentText(a.optString("body", ""))
            .setStyle(new NotificationCompat.BigTextStyle().bigText(a.optString("body", "")))
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setCategory(full ? NotificationCompat.CATEGORY_ALARM : NotificationCompat.CATEGORY_REMINDER)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setSilent(true)
            .setAutoCancel(!"ring".equals(mode))
            .setOngoing("ring".equals(mode))
            .setDeleteIntent(broadcast(c, AlarmScheduler.ACTION_DISMISS, a, id + 3));
        if (full) {
            b.setFullScreenIntent(fullScreen(c, a), true);
            b.setContentIntent(fullScreen(c, a));
        } else {
            b.setContentIntent(openApp(c, a, id + 4));
        }
        String actionLabel = a.optString("actionLabel", "");
        if (!actionLabel.isEmpty()) b.addAction(0, actionLabel, openApp(c, a, id + 1));
        int snooze = a.optInt("snooze", 0);
        if (snooze > 0) b.addAction(0, "😴 Snooze " + snooze + " min", broadcast(c, AlarmScheduler.ACTION_SNOOZE, a, id + 2));
        if ("ring".equals(mode)) b.addAction(0, "Dismiss", broadcast(c, AlarmScheduler.ACTION_DISMISS, a, id + 3));
        return b.build();
    }

    static void cancel(Context c, JSONObject a) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.cancel(notifId(a));
    }
}
