import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.kingofhome.app',
  appName: 'King of Home',
  webDir: 'dist',
  android: {
    backgroundColor: '#5b3cc4',
  },
  plugins: {
    SystemBars: {
      insetsHandling: 'css',
      initialViewportFitValueHint: 'cover',
      style: 'DARK', // light status-bar icons over the purple header
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_crown',
      iconColor: '#6a45d6',
    },
  },
};

export default config;
