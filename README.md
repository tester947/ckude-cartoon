# Cartoon Maker

2D puppet-cartoon maker for Android. Works offline, no login.

## Features
- **Projects:** tall, wide or square; 24 or 30 fps; blank or sample story; rename, copy, delete, autosave, undo and redo
- **Scenes:** add, copy, reorder and delete; cut, fade, dip and slide transitions; preview the whole film or loop one scene
- **Characters:** 10 ready-made characters, reusable custom looks, editable skin/hair/outfit and eye/nose/mouth/eyebrow options, 15 actions and 9 expressions
- **Posing:** drag hands, feet and head (elbows and knees follow), tilt, lean, mirror and reset; keyframes with three movement styles
- **Stage:** drag, pinch and turn; layers with hide and lock; 14 props, 10 backgrounds and your own pictures
- **Camera:** pan, zoom and shake; safe-area guides
- **Text:** speech and thought bubbles, captions, titles and stickers, each with start and end times
- **Sound:** record or import voices and music, built-in effects and a tune; trim, volume, fade, mute; mouth movement follows loudness
- **Export:** 720p or 1080p video with sound, then save or share. Upright and sideways editing. No watermark

Mouth movement follows how loud the voice is, not the exact sounds spoken.

## Get the APK
1. Open the **Actions** tab on GitHub and pick the latest **Build Android APK** run.
2. Download **cartoon-maker-apk** and unzip it.
3. Copy `app-debug.apk` to your phone, open it and allow installing from that source.

This is a test build (debug signed), not one for the Play Store.

## Develop
    npm ci
    npm run dev     # open the shown address in a browser
    npm test


## Editing workspace behavior
- A 9:16 Short project uses a portrait preview and a compact portrait editing workspace.
- A 16:9 project keeps a landscape preview and uses a wide editing workspace on larger screens.
- A 1:1 project keeps a square preview.
- The editor layout follows the saved project format rather than the phone's orientation.
- Character controls are grouped into Characters, Animate, Scene and Audio. Advanced scene tools remain available inside collapsible sections.
- Existing character looks remain compatible; new face options include eye style and colour, eyebrow style, nose style and mouth style.
