package com.kingofhome.app;

import android.app.KeyguardManager;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import androidx.appcompat.app.AppCompatActivity;
import java.lang.ref.WeakReference;
import java.text.DateFormat;
import java.util.Date;
import org.json.JSONException;
import org.json.JSONObject;

/** The full-screen alarm page shown over the lock screen (ring and quiet-cover modes). */
public class AlarmActivity extends AppCompatActivity {
    private static WeakReference<AlarmActivity> showing = new WeakReference<>(null);
    private JSONObject alarm;

    static void closeIfShowing() {
        AlarmActivity a = showing.get();
        if (a != null && !a.isFinishing()) a.runOnUiThread(a::finish);
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        showOverLockScreen();
        try {
            alarm = new JSONObject(getIntent().getStringExtra(AlarmScheduler.EXTRA_ALARM));
        } catch (JSONException | NullPointerException e) {
            finish();
            return;
        }
        showing = new WeakReference<>(this);
        setContentView(buildUi());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        try {
            alarm = new JSONObject(intent.getStringExtra(AlarmScheduler.EXTRA_ALARM));
            setContentView(buildUi());
        } catch (JSONException | NullPointerException ignored) {
        }
    }

    private void showOverLockScreen() {
        if (Build.VERSION.SDK_INT >= 27) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
            KeyguardManager km = (KeyguardManager) getSystemService(Context.KEYGUARD_SERVICE);
            if (km != null) km.requestDismissKeyguard(this, null);
        } else {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON | WindowManager.LayoutParams.FLAG_DISMISS_KEYGUARD);
        }
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }

    private int dp(int v) {
        return (int) TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics());
    }

    private TextView text(String s, int sp, boolean bold, int alpha) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        t.setTextColor(Color.argb(alpha, 255, 255, 255));
        t.setGravity(Gravity.CENTER);
        if (bold) t.setTypeface(Typeface.DEFAULT_BOLD);
        return t;
    }

    private Button button(String label, boolean primary, View.OnClickListener onClick) {
        Button b = new Button(this);
        b.setText(label);
        b.setAllCaps(false);
        b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 18);
        b.setTypeface(Typeface.DEFAULT_BOLD);
        b.setTextColor(primary ? Color.parseColor("#4A2FA8") : Color.WHITE);
        GradientDrawable bg = new GradientDrawable();
        bg.setCornerRadius(dp(18));
        bg.setColor(primary ? Color.WHITE : Color.argb(60, 255, 255, 255));
        b.setBackground(bg);
        b.setOnClickListener(onClick);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(60));
        lp.topMargin = dp(12);
        b.setLayoutParams(lp);
        return b;
    }

    private View buildUi() {
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setGravity(Gravity.CENTER);
        root.setPadding(dp(28), dp(48), dp(28), dp(36));
        GradientDrawable bg = new GradientDrawable(GradientDrawable.Orientation.TL_BR, new int[] { Color.parseColor("#3B2490"), Color.parseColor("#7B4FD8"), Color.parseColor("#D9A43A") });
        root.setBackground(bg);

        boolean ring = "ring".equals(alarm.optString("mode"));
        root.addView(text(DateFormat.getTimeInstance(DateFormat.SHORT).format(new Date()), 64, true, 255));
        root.addView(text(ring ? "⏰" : "🤫", 18, false, 200));
        String emoji = alarm.optString("emoji", "");
        if (!emoji.isEmpty()) {
            TextView e = text(emoji, 72, false, 255);
            e.setPadding(0, dp(24), 0, dp(8));
            root.addView(e);
        }
        TextView title = text(alarm.optString("title", "King of Home"), 28, true, 255);
        title.setPadding(0, dp(8), 0, dp(8));
        root.addView(title);
        String body = alarm.optString("body", "");
        if (!body.isEmpty()) root.addView(text(body, 17, false, 220));

        View spacer = new View(this);
        root.addView(spacer, new LinearLayout.LayoutParams(1, 0, 1f));

        String actionLabel = alarm.optString("actionLabel", "");
        if (!actionLabel.isEmpty()) {
            root.addView(button(actionLabel, true, v -> {
                AlarmReceiver.stop(this, alarm);
                try {
                    AlarmNotifier.openApp(this, alarm, AlarmNotifier.notifId(alarm) + 1).send();
                } catch (Exception ignored) {
                }
                finish();
            }));
        }
        int snooze = alarm.optInt("snooze", 0);
        if (snooze > 0) {
            root.addView(button("😴 Snooze " + snooze + " min", actionLabel.isEmpty(), v -> {
                AlarmReceiver.stop(this, alarm);
                AlarmScheduler.snooze(this, alarm, snooze);
                finish();
            }));
        }
        root.addView(button(ring ? "Dismiss" : "Close", actionLabel.isEmpty() && snooze == 0, v -> {
            AlarmReceiver.stop(this, alarm);
            finish();
        }));
        return root;
    }

    @Override
    protected void onDestroy() {
        if (showing.get() == this) showing = new WeakReference<>(null);
        super.onDestroy();
    }
}
