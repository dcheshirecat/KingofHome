import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import type { StateStorage } from 'zustand/middleware';

// On Android, data goes to SharedPreferences (included in Android's automatic
// Google backup). In the browser (dev / preview) it uses localStorage.
const native = Capacitor.isNativePlatform();

export const appStorage: StateStorage = native
  ? {
      getItem: async (k) => (await Preferences.get({ key: k })).value,
      setItem: async (k, v) => Preferences.set({ key: k, value: v }),
      removeItem: async (k) => Preferences.remove({ key: k }),
    }
  : {
      getItem: (k) => {
        try {
          return localStorage.getItem(k);
        } catch {
          return null;
        }
      },
      setItem: (k, v) => {
        try {
          localStorage.setItem(k, v);
        } catch {
          /* storage unavailable */
        }
      },
      removeItem: (k) => {
        try {
          localStorage.removeItem(k);
        } catch {
          /* storage unavailable */
        }
      },
    };
