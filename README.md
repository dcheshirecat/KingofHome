# 👑 King of Home

One Android app that brings together **Good Partner**, **Chore Champion** and **Echo** — chores, acts of love and personal growth in one place, with one shared reward system, pets to hatch and an avatar to make your own.

## What's inside

| Tab | What it does | Came from |
|---|---|---|
| 🏠 **Today** | Morning check-in, today's chores, pinned must-dos, schedule, acts of love, growth tasks due, promises and a reflection prompt — with one progress bar | All three |
| 🧹 **Chores** | Chores with emoji + colour, flexible frequencies (daily, weekdays, weekends, alternate days, picked days, one-time), 3-day look-ahead, monthly calendar | Chore Champion |
| 💕 **Love** | Task pool (toggle built-ins, add your own), pinned daily/weekly/monthly habits (half crowns), schedule blocks that acts of love are fitted around | Good Partner |
| 🌀 **Growth** | Feedback (with recurrence + practice reminders), good moments, journal with mood chart & streak, tasks with urgency/due dates, relationship contract + weekly check-in, "Say It" conversation drafts, insights | Echo |
| 👑 **Rewards** | Egg that hatches on every level-up, pet nursery with accessories/habitats/tints and a companion that bonds with you, vault of custom rewards, unlockable themes, 31 achievements | Good Partner + new |
| ⚙️ **Settings** (tap your avatar) | Name & avatar builder, all reminders in one place, backup export/import, credits | New |

### One economy
Everything you complete earns **XP** (drives your level) and the same number of **crowns 👑** (spendable). Un-ticking something takes back exactly what it gave. Each new level lays an egg — rarer pets become likelier as you level up.

| Action | XP / crowns |
|---|---|
| Morning check-in | 5 |
| Chore | 10 (adjustable per chore) |
| Act of love | its points (half if done after its time slot) |
| Pinned habit | half its points |
| Growth task | 10–25 by urgency |
| Reflection | 10 (once per feedback per day) |
| Feedback / good moment / Say It draft | 5 |
| Promise honored (per day) | 3 |
| Weekly check-in | 25 |
| Achievement unlocked | +20 bonus |

### Alarms & reminders
Everything is scheduled with Android's exact alarms by a small native engine (`android/app/src/main/java/com/kingofhome/app/Alarm*.java`), so alarms fire with the app closed and are re-armed after a reboot. **Settings → Alarms & reminders** works like a Clock app:

- **Your own alarms**: time, repeat days (or one-time on a date), label, emoji and message.
- **Daily reminders**: morning check-in, evening reflection, streak saver, weekly check-in. Same controls; each is skipped once you've done it that day.
- **Other reminders**: chores, calendar, pinned habits, growth, sharing one style.
- Each has a **style**: 🔔 *Notification* (sound once), ⏰ *Ring until dismissed* (full-screen, loops on the alarm volume for up to 10 min), or 🤫 *Quiet cover* (full-screen, silent). It also has a **sound** (built-in, or any MP3/M4A/OGG/WAV picked from the phone and copied into the app), **vibration** and **snooze** (off/5/10/15/30 min).
- Alarm buttons act directly: **✓ Check in**, **✓ Done** for chores and calendar tasks, **Reflect**, **Snooze** and **Dismiss**.

On Android 12+ the app may need "Alarms & reminders". On Android 14+ full-screen alarms may need "Full-screen notifications". Settings shows a **Fix** button when either is missing.

### Backup
Data is stored on the phone (Android SharedPreferences), which Android's automatic Google backup includes. **Settings → Backup & restore** exports everything to one `.json` file via the share sheet (save to Drive, email it…) and imports it back.

## Building the APK

Every push runs `.github/workflows/android.yml`, which type-checks, runs the tests, builds the web app, wraps it with Capacitor and produces an APK:

- **Artifacts → KingOfHome-APK** on the workflow run, or
- **Releases** — pushes to `main` also publish a release with the APK attached (easiest to download on the phone).

### One-time: signing secrets
So that each new build installs *over* the previous one, the APK is signed with your own release key, stored as GitHub secrets (never in the repo). In **Settings → Secrets and variables → Actions** add:

| Secret | Value |
|---|---|
| `KOH_KEYSTORE_BASE64` | base64 of your `.jks` keystore |
| `KOH_KEYSTORE_PASSWORD` | keystore password |
| `KOH_KEY_ALIAS` | key alias |
| `KOH_KEY_PASSWORD` | key password |

To make a key yourself: `keytool -genkeypair -keystore kingofhome.jks -alias kingofhome -keyalg RSA -keysize 2048 -validity 10000`, then `base64 -w0 kingofhome.jks`. Without these secrets the workflow still builds a debug-signed APK, but you'd have to uninstall before installing each update.

## Developing

```bash
npm install
npm run dev        # open in a browser (reminders are Android-only)
npm test           # unit tests (rules, reminders, rewards economy, backups)
npm run typecheck
npm run build && npx cap sync android   # then open android/ in Android Studio
```

Stack: React 19 + TypeScript + Vite, Zustand (one persisted document — see `src/store/types.ts`), Capacitor 8 (local notifications, preferences, filesystem, share).

```
src/
  store/      data model, defaults, the store + all actions, persistence, UI state
  lib/        pure rules (schedules, levels, streaks), reminders, backup, dates — unit-tested
  data/       catalogs: love tasks, categories, pets, avatars, themes, achievements
  screens/    Today, Chores, Love, Growth (+forms), Rewards, Settings
  components/ shared UI: sheets, toasts, avatar, pet view, colour picker…
```

## Credits & licences
- Pet & accessory art: [Microsoft Fluent Emoji](https://github.com/microsoft/fluentui-emoji) — MIT (`public/assets/fluent/LICENSE`).
- Avatars: [DiceBear](https://www.dicebear.com) — Lorelei (Lisa Wischofsky), Notionists (Zoish), Pixel Art & Thumbs (DiceBear), Open Peeps (Pablo Stanley): CC0 1.0; Avataaars & Bottts (Pablo Stanley): free for personal and commercial use.
- Fonts: Nunito and Pacifico — SIL Open Font License.
- Alarm sounds (`koh_*.wav`): synthesized for this app.
