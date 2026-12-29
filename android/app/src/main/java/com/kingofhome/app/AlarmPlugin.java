package com.kingofhome.app;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.Intent;
import android.database.Cursor;
import android.media.MediaPlayer;
import android.net.Uri;
import android.os.Build;
import android.provider.OpenableColumns;
import android.provider.Settings;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import org.json.JSONException;
import org.json.JSONObject;

/** JS bridge for King of Home's alarm-clock reminders ("KohAlarm"). */
@CapacitorPlugin(name = "KohAlarm")
public class AlarmPlugin extends Plugin {
    static final String EXTRA_LAUNCH = "koh_alarm_launch";
    private MediaPlayer preview;

    @Override
    public void load() {
        AlarmNotifier.ensureChannels(getContext());
    }

    // ── Scheduling ──────────────────────────────────────────────────────────
    @PluginMethod
    public void schedule(PluginCall call) {
        JSArray alarms = call.getArray("alarms", new JSArray());
        AlarmScheduler.replacePlanned(getContext(), alarms);
        JSObject r = new JSObject();
        r.put("count", alarms.length());
        call.resolve(r);
    }

    @PluginMethod
    public void cancelAll(PluginCall call) {
        AlarmScheduler.cancelPlanned(getContext());
        call.resolve();
    }

    @PluginMethod
    public void test(PluginCall call) {
        JSObject a = call.getObject("alarm");
        if (a == null) {
            call.reject("No alarm");
            return;
        }
        AlarmScheduler.scheduleTest(getContext(), a);
        call.resolve();
    }

    @PluginMethod
    public void status(PluginCall call) {
        JSObject r = new JSObject();
        r.put("exact", AlarmScheduler.canExact(getContext()));
        r.put("fullScreen", AlarmScheduler.canFullScreen(getContext()));
        r.put("sdk", Build.VERSION.SDK_INT);
        call.resolve(r);
    }

    @PluginMethod
    public void openFullScreenSettings(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 34) {
            Intent i = new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:" + getContext().getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
        }
        call.resolve();
    }

    @PluginMethod
    public void openExactSettings(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 31) {
            Intent i = new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + getContext().getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
        }
        call.resolve();
    }

    // ── Your own sounds ─────────────────────────────────────────────────────
    @PluginMethod
    public void pickSound(PluginCall call) {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType("audio/*");
        startActivityForResult(call, i, "onSoundPicked");
    }

    @ActivityCallback
    private void onSoundPicked(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null || result.getData().getData() == null) {
            call.reject("cancelled");
            return;
        }
        Uri uri = result.getData().getData();
        try {
            String name = displayName(uri);
            File dir = new File(getContext().getFilesDir(), "alarm_sounds");
            if (!dir.exists() && !dir.mkdirs()) throw new Exception("Can't create sound folder");
            String safe = name.replaceAll("[^A-Za-z0-9._ -]", "_");
            File out = new File(dir, System.currentTimeMillis() + "_" + safe);
            // Copy it in, so the alarm still works if the original file is moved or deleted.
            try (InputStream in = getContext().getContentResolver().openInputStream(uri); OutputStream os = new FileOutputStream(out)) {
                if (in == null) throw new Exception("Can't read that file");
                byte[] buf = new byte[64 * 1024];
                long total = 0;
                int n;
                while ((n = in.read(buf)) > 0) {
                    total += n;
                    if (total > 25L * 1024 * 1024) throw new Exception("That file is too big (max 25 MB)");
                    os.write(buf, 0, n);
                }
            }
            // Make sure Android can actually play it.
            MediaPlayer check = new MediaPlayer();
            try {
                check.setDataSource(out.getAbsolutePath());
                check.prepare();
            } catch (Exception e) {
                //noinspection ResultOfMethodCallIgnored
                out.delete();
                throw new Exception("Android can't play that file");
            } finally {
                check.release();
            }
            JSObject r = new JSObject();
            r.put("path", out.getAbsolutePath());
            r.put("name", name.replaceAll("\\.[A-Za-z0-9]{2,4}$", ""));
            call.resolve(r);
        } catch (Exception e) {
            call.reject(e.getMessage() != null ? e.getMessage() : "Couldn't add that sound");
        }
    }

    private String displayName(Uri uri) {
        ContentResolver cr = getContext().getContentResolver();
        try (Cursor c = cr.query(uri, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)) {
            if (c != null && c.moveToFirst()) {
                String n = c.getString(0);
                if (n != null && !n.isEmpty()) return n;
            }
        } catch (Exception ignored) {
        }
        return "My sound";
    }

    @PluginMethod
    public void deleteSound(PluginCall call) {
        String path = call.getString("path", "");
        File f = new File(path);
        File dir = new File(getContext().getFilesDir(), "alarm_sounds");
        if (f.getParentFile() != null && f.getParentFile().equals(dir)) {
            //noinspection ResultOfMethodCallIgnored
            f.delete();
        }
        call.resolve();
    }

    @PluginMethod
    public void preview(PluginCall call) {
        stopPreviewPlayer();
        String sound = call.getString("sound", "default");
        if ("silent".equals(sound)) {
            call.resolve();
            return;
        }
        preview = AlarmService.createPlayer(getContext(), sound, call.getBoolean("alarm", false), false);
        if (preview == null) {
            call.reject("Can't play that sound");
            return;
        }
        preview.setOnCompletionListener(mp -> stopPreviewPlayer());
        preview.start();
        call.resolve();
    }

    @PluginMethod
    public void stopPreview(PluginCall call) {
        stopPreviewPlayer();
        call.resolve();
    }

    private void stopPreviewPlayer() {
        if (preview != null) {
            try {
                preview.stop();
            } catch (IllegalStateException ignored) {
            }
            preview.release();
            preview = null;
        }
    }

    // ── Buttons pressed on an alarm ("Check in", "Open") ────────────────────
    /** The action that opened the app, if any (cleared once read). */
    @PluginMethod
    public void getLaunchAction(PluginCall call) {
        JSObject r = new JSObject();
        JSONObject a = takeLaunchAction(getActivity() != null ? getActivity().getIntent() : null);
        if (a != null) r.put("alarm", toJS(a));
        call.resolve(r);
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        JSONObject a = takeLaunchAction(intent);
        if (a != null) {
            JSObject ev = new JSObject();
            ev.put("alarm", toJS(a));
            notifyListeners("action", ev, true);
        }
    }

    private JSONObject takeLaunchAction(Intent intent) {
        if (intent == null || !intent.hasExtra(EXTRA_LAUNCH)) return null;
        String s = intent.getStringExtra(EXTRA_LAUNCH);
        intent.removeExtra(EXTRA_LAUNCH);
        try {
            JSONObject a = new JSONObject(s);
            AlarmReceiver.stop(getContext(), a);
            return a;
        } catch (JSONException | NullPointerException e) {
            return null;
        }
    }

    private static JSObject toJS(JSONObject a) {
        try {
            return JSObject.fromJSONObject(a);
        } catch (JSONException e) {
            return new JSObject();
        }
    }

    @Override
    protected void handleOnDestroy() {
        stopPreviewPlayer();
        super.handleOnDestroy();
    }
}
