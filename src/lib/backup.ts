import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { withDefaults } from '../store/defaults';
import type { AppData } from '../store/types';
import { dateKey } from './dates';

export const BACKUP_APP = 'king-of-home';

export interface BackupFile {
  app: typeof BACKUP_APP;
  format: 1;
  exportedAt: string;
  data: AppData;
}

export const makeBackup = (data: AppData): BackupFile => ({ app: BACKUP_APP, format: 1, exportedAt: new Date().toISOString(), data });

/** Parse and validate a backup file's text. Throws a friendly error if it isn't one. */
export function parseBackup(text: string): AppData {
  let obj: unknown;
  try {
    obj = JSON.parse(text);
  } catch {
    throw new Error('That file isn’t valid JSON.');
  }
  const b = obj as Partial<BackupFile>;
  if (!b || b.app !== BACKUP_APP || !b.data || typeof b.data !== 'object') throw new Error('That isn’t a King of Home backup file.');
  return withDefaults(b.data);
}

/** Export: on Android, opens the share sheet (save to Drive, Files, email…). In a browser, downloads. */
export async function exportBackup(data: AppData): Promise<void> {
  const json = JSON.stringify(makeBackup(data), null, 1);
  const name = `KingOfHome-backup-${dateKey()}.json`;
  if (Capacitor.isNativePlatform()) {
    const res = await Filesystem.writeFile({ path: name, data: json, directory: Directory.Cache, encoding: Encoding.UTF8 });
    await Share.share({ title: 'King of Home backup', text: 'King of Home backup', files: [res.uri], dialogTitle: 'Save your backup' });
    return;
  }
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
