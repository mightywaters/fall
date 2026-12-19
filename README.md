# FALL (test version, stage 1)

A web app that watches phone movement for falls, tipping, leaning, sliding, and stumbles.

**This is not a medical device.** It can miss falls. It only watches while the app is open and the screen is on, and it cannot call anyone by itself. Keep using the phone, call button, seatbelt, and helpers you rely on now.

## Put it on GitHub

1. Create a repository named `fall`.
2. Upload every file from the zip to the top level. There are no folders.
3. Go to Settings, then Pages. Choose the `main` branch and save.
4. Open the https address GitHub gives you on your phone. Motion sensing only works on https.

## Updating from the first version

Upload these files over the old ones. Your log and settings stay on your phone. If the old screens still show, close FALL fully and open it twice.

## Files

| File | What it does |
|---|---|
| `index.html` | The page |
| `styles.css` | Colors, shapes, and layout |
| `app.js` | Screens, alarm, log, export |
| `engine.js` | Motion detection. Sensitivity numbers are in `LEVELS` at the top |
| `sw.js` | Lets FALL open without internet |
| `manifest.webmanifest`, `icon-*.png` | Home Screen name and icons |
| `font.woff2`, `font-license.txt` | Hanken Grotesk font and its license |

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
