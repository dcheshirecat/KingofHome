package com.kingofhome.app;

import android.app.AlarmManager;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Stores and schedules King of Home alarms with AlarmManager.
 *
 * An alarm is a JSON object: id, at (epoch ms), title, body, emoji, mode
 * ("notify" | "ring" | "cover"), sound, vibrate, snooze (minutes), actionLabel, action.
 * The JS side replaces the whole "planned" set on every sync; snoozed alarms are kept
 * separately so a sync never cancels an alarm you just snoozed. Both sets survive reboots.
 */
public final class AlarmScheduler {
    static final String PREFS = "koh_alarms";
    static final String KEY_PLANNED = "planned";
    static final String KEY_SNOOZED = "snoozed";
    static final String ACTION_FIRE = "com.kingofhome.app.ALARM_FIRE";
    static final String ACTION_SNOOZE = "com.kingofhome.app.ALARM_SNOOZE";
    static final String ACTION_DISMISS = "com.kingofhome.app.ALARM_DISMISS";
    static final String EXTRA_ALARM = "alarm";

    private AlarmScheduler() {}

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static JSONArray load(Context c, String key) {
        try {
            return new JSONArray(prefs(c).getString(key, "[]"));
        } catch (JSONException e) {
            return new JSONArray();
        }
    }

    private static void save(Context c, String key, JSONArray arr) {
        prefs(c).edit().putString(key, arr.toString()).apply();
    }

    /** Replace every planned alarm with this list. */
    public static void replacePlanned(Context c, JSONArray alarms) {
        cancelList(c, load(c, KEY_PLANNED));
        JSONArray future = new JSONArray();
        long now = System.currentTimeMillis();
        for (int i = 0; i < alarms.length(); i++) {
            JSONObject a = alarms.optJSONObject(i);
            if (a != null && a.optLong("at") > now) {
                future.put(a);
                schedule(c, a);
            }
        }
        save(c, KEY_PLANNED, future);
    }

    public static void cancelPlanned(Context c) {
        cancelList(c, load(c, KEY_PLANNED));
        save(c, KEY_PLANNED, new JSONArray());
    }

    /** Snooze: ring again in `minutes`, kept even if the planned set is replaced. */
    public static void snooze(Context c, JSONObject alarm, int minutes) {
        try {
            JSONObject a = new JSONObject(alarm.toString());
            a.put("id", snoozeId(alarm.optInt("id")));
            a.put("at", System.currentTimeMillis() + Math.max(1, minutes) * 60_000L);
            JSONArray snoozed = load(c, KEY_SNOOZED);
            JSONArray next = new JSONArray();
            for (int i = 0; i < snoozed.length(); i++) {
                JSONObject s = snoozed.optJSONObject(i);
                if (s != null && s.optInt("id") != a.optInt("id")) next.put(s);
            }
            next.put(a);
            save(c, KEY_SNOOZED, next);
            schedule(c, a);
        } catch (JSONException ignored) {
        }
    }

    /** One-off alarm a few seconds from now (the "Test" button). */
    public static void scheduleTest(Context c, JSONObject alarm) {
        try {
            JSONObject a = new JSONObject(alarm.toString());
            a.put("id", 1_999_999_000);
            a.put("at", System.currentTimeMillis() + 5_000L);
            schedule(c, a);
        } catch (JSONException ignored) {
        }
    }

    static int snoozeId(int id) {
        return 2_000_000_000 + Math.abs(id % 100_000_000);
    }

    /** Called when an alarm has fired: forget it if it was a snooze. */
    static void fired(Context c, JSONObject alarm) {
        int id = alarm.optInt("id");
        JSONArray snoozed = load(c, KEY_SNOOZED);
        JSONArray next = new JSONArray();
        for (int i = 0; i < snoozed.length(); i++) {
            JSONObject s = snoozed.optJSONObject(i);
            if (s != null && s.optInt("id") != id) next.put(s);
        }
        save(c, KEY_SNOOZED, next);
    }

    /** After a reboot or app update: re-arm everything still in the future. */
    public static void restore(Context c) {
        long now = System.currentTimeMillis();
        for (String key : new String[] { KEY_PLANNED, KEY_SNOOZED }) {
            JSONArray arr = load(c, key);
            JSONArray keep = new JSONArray();
            for (int i = 0; i < arr.length(); i++) {
                JSONObject a = arr.optJSONObject(i);
                if (a != null && a.optLong("at") > now) {
                    keep.put(a);
                    schedule(c, a);
                }
            }
            save(c, key, keep);
        }
    }

    private static PendingIntent firePendingIntent(Context c, JSONObject a, int flags) {
        Intent i = new Intent(c, AlarmReceiver.class).setAction(ACTION_FIRE).putExtra(EXTRA_ALARM, a.toString());
        return PendingIntent.getBroadcast(c, a.optInt("id"), i, flags | PendingIntent.FLAG_IMMUTABLE);
    }

    static boolean canExact(Context c) {
        if (Build.VERSION.SDK_INT < 31) return true;
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        return am != null && am.canScheduleExactAlarms();
    }

    static boolean canFullScreen(Context c) {
        if (Build.VERSION.SDK_INT < 34) return true;
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        return nm != null && nm.canUseFullScreenIntent();
    }

    private static void schedule(Context c, JSONObject a) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        long at = a.optLong("at");
        PendingIntent pi = firePendingIntent(c, a, PendingIntent.FLAG_UPDATE_CURRENT);
        boolean ring = !"notify".equals(a.optString("mode"));
        try {
            if (canExact(c)) {
                if (ring) {
                    // Real alarm-clock alarm: exact, wakes the phone, shows the alarm icon.
                    Intent open = new Intent(c, MainActivity.class);
                    PendingIntent show = PendingIntent.getActivity(c, 0, open, PendingIntent.FLAG_IMMUTABLE);
                    am.setAlarmClock(new AlarmManager.AlarmClockInfo(at, show), pi);
                } else {
                    am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
                }
            } else {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
            }
        } catch (SecurityException e) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
        }
    }

    private static void cancelList(Context c, JSONArray arr) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        for (int i = 0; i < arr.length(); i++) {
            JSONObject a = arr.optJSONObject(i);
            if (a == null) continue;
            PendingIntent pi = firePendingIntent(c, a, PendingIntent.FLAG_NO_CREATE);
            if (pi != null) {
                am.cancel(pi);
                pi.cancel();
            }
        }
    }
}
