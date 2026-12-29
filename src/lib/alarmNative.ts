// Bridge to the native alarm engine (android/app/src/main/java/.../AlarmPlugin.java).
import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import type { AlarmMode } from '../store/types';

/** One alarm as the native side stores and fires it. */
export interface NativeAlarm {
  id: number;
  at: number; // epoch ms
  title: string;
  body: string;
  emoji: string;
  mode: AlarmMode;
  sound: string;
  vibrate: boolean;
  snooze: number;
  actionLabel: string; // button that opens the app ('' = none)
  action: AlarmAction;
}

/** What the app should do when the alarm's button is pressed. */
export type AlarmAction =
  | { kind: 'open'; tab: string; sub?: string }
  | { kind: 'checkin' }
  | { kind: 'chore'; id: string; date: string }
  | { kind: 'event'; id: string; date: string };

interface KohAlarmPlugin {
  schedule(o: { alarms: NativeAlarm[] }): Promise<{ count: number }>;
  cancelAll(): Promise<void>;
  test(o: { alarm: NativeAlarm }): Promise<void>;
  status(): Promise<{ exact: boolean; fullScreen: boolean; sdk: number }>;
  openFullScreenSettings(): Promise<void>;
  openExactSettings(): Promise<void>;
  pickSound(): Promise<{ path: string; name: string }>;
  deleteSound(o: { path: string }): Promise<void>;
  preview(o: { sound: string; alarm?: boolean }): Promise<void>;
  stopPreview(): Promise<void>;
  getLaunchAction(): Promise<{ alarm?: NativeAlarm }>;
  addListener(event: 'action', fn: (e: { alarm: NativeAlarm }) => void): Promise<PluginListenerHandle>;
}

export const KohAlarm = registerPlugin<KohAlarmPlugin>('KohAlarm');
export const nativeAlarms = () => Capacitor.getPlatform() === 'android';

/** Preview a sound: natively on the phone, with an <audio> tag in the browser preview. */
let audio: HTMLAudioElement | null = null;
export async function previewSound(sound: string, alarm = false) {
  stopSoundPreview();
  if (sound === 'silent') return;
  if (nativeAlarms()) return KohAlarm.preview({ sound, alarm }).catch(() => undefined);
  if (sound === 'default' || sound.startsWith('/')) return;
  audio = new Audio(`sounds/koh_${sound}.wav`);
  void audio.play().catch(() => undefined);
}
export function stopSoundPreview() {
  if (nativeAlarms()) void KohAlarm.stopPreview().catch(() => undefined);
  audio?.pause();
  audio = null;
}
