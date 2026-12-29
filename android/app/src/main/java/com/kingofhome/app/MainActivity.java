package com.kingofhome.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(AlarmPlugin.class); // alarm-clock reminders (ring / quiet cover / your own MP3s)
        super.onCreate(savedInstanceState);
    }
}
