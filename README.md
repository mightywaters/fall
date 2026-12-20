# Fall Less (test version, stage 1)

A web app that watches phone movement for falls, tipping, leaning, sliding, and stumbles.

**This is not a medical device.** It can miss falls. It only watches while the app is open and the screen is on, and it cannot call anyone by itself. Keep using the phone, call button, seatbelt, and helpers you rely on now.

## Put it on GitHub

1. Create a repository named `fall-less`.
2. Upload every file from the zip to the top level. There are no folders.
3. Go to Settings, then Pages. Choose the `main` branch and save.
4. Open the https address GitHub gives you on your phone. Motion sensing only works on https.

## Updating from FALL

Keep the repository you already have, even if it is named `fall`. Changing its name changes the web address.

1. On your phone, open Settings in the app and save a backup.
2. Upload these files over the old ones.
3. Close the app fully and open it twice. The new screens should show.

The Home Screen keeps the old name and icon until you replace them. **Deleting the old icon can erase your log**, so do it in this order: save the backup, add the new icon, restore the backup in the new one, check your log, and only then delete the old icon.

## Files

| File | What it does |
|---|---|
| `index.html` | The page |
| `styles.css` | Colors, shapes, and layout |
| `app.js` | Screens, alarm, log, export |
| `engine.js` | Motion detection. Sensitivity numbers are in `LEVELS` at the top |
| `sw.js` | Lets Fall Less open without internet |
| `manifest.webmanifest`, `icon-*.png` | Home Screen name and icons |
| `font.woff2`, `font-license.txt` | Hanken Grotesk font and its license |

## Watching all day

A web app cannot sense movement with the iPhone locked or another app open. Fall Less makes the open time longer and shows the gaps:

- The screen goes black after a minute but stays on.
- **Hours watched** shows when Fall Less was and was not watching.
- Long days are saved in 4-hour stretches, so a forced close loses almost nothing.
- If iPhone closes Fall Less, it offers one tap to carry on.
- Lying down slowly onto your back is recognized, so there is no alarm. Sitting up faster than about 14 degrees a second gets a warning.
- A slow slide that ends on your back can look like lying down. Fall Less says what it thinks and shows Get help.
- **Check on me** asks if you are OK every 1, 2, or 4 hours without a touch.

## How detection works

- **Fall:** a hard hit plus a lasting change in body angle. In wheelchair mode the angle is measured from your own upright position.
- **Phone drop:** near-total weightlessness before the hit. A phone held against a body rarely shows this.
- **Tip:** more than 58 degrees from upright for 1.5 seconds, with or without a hit.
- **Lean:** past the sensitivity angle (14, 20, or 28 degrees) for 1.2 seconds.
- **Slide:** a small shift that lasts 45 seconds.
- **Stumble:** one jolt much harder than the steps around it. This one is the least reliable, so it only asks; it never sounds the alarm.

## Data

Everything is stored on the phone. Back up weekly from Settings.

Motion recordings in exports: acceleration in m/s2 including gravity, with iPhone signs flipped to match Android, and rotation in degrees per second.

## Test recordings used

Used to tune and score the engine. Not included in the app.

- ASSIST-IoT Multimodal Fall Detection Dataset (CC BY 4.0), waist sensor, 10 adults, staged falls onto mats
- MotionSense, iPhone in a trouser pocket, 24 adults, no falls
