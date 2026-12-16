# ToonMaker AI

2D cartoon maker for Android. Works offline, no login, no watermark.

## Character Studio
- 24 original ready-made characters (kids, teens, adults, elderly, jobs, fantasy, heroes, animals)
- Search, category filters and favourites
- Create step by step or change any character: body, age, skin, face, eyes, brows, nose, mouth, hair, beard, clothes, shoes, glasses, hats, earrings
- Random, reset, undo, redo, zoom, turn and try expressions
- My Characters: save, rename, duplicate, delete, share as picture. Ready-made characters are never overwritten

## Videos
- Short (9:16) videos are edited upright, landscape (16:9) videos sideways, square upright
- Five sections: Add, Edit, Sound, Camera, Scene. Less-used options are under "More"
- Scenes with transitions, actions, expressions, posing by dragging, keyframes, layers, camera moves
- Speech bubbles, captions, titles, stickers, voice recording, imported sound and pictures
- 720p or 1080p export

Mouth movement follows how loud the voice is, not the exact sounds spoken.
The app does not use any AI service; "AI" is part of the name only.

## Get the APK
1. Open the **Actions** tab on GitHub and pick the latest **Build Android APK** run.
2. Download **cartoon-maker-apk** and unzip it.
3. Copy `app-debug.apk` to your phone, open it and allow installing from that source.

This is a test build (debug signed), not one for the Play Store.

## Develop
    npm ci
    npm run dev     # open the shown address in a browser
    npm test

## AI helper (✨ in the editor) and AI chat

**💬 Make a video by chatting with AI** on the home screen opens a full-screen chat. Describe a cartoon; the AI plans it, picks or **creates** the characters, writes the lines and animates it. You see the plan first, then press **Make the video**. The video plays inside the chat, and every later message changes it ("make the rabbit happy", "add a scene at the beach"), with **Undo** for each change. **Edit** and **Export** open the normal editor. Any video can be continued in the chat from its ⋯ menu.

When a story needs a character the app doesn't have (say "Pink Elephant" or "Pirate Captain"), one is made from the app's own drawn parts: kind of creature, colour, clothes and hat come from the words in the name, and the model fills in names it can't read. New characters are kept in your characters once you apply.

Say in English what should happen. The app lists the changes, and nothing changes until you press **Apply**. One **Undo** reverses the whole request.

- **Simple requests work at once**, with no model: adding characters and things, backgrounds, actions, faces, speech in "quotes", new scenes, zoom, camera pan.
  Example: `Add a rabbit in a garden, make it jump three times and look happy`. (These built-in rules also still understand some Telugu.)
- **Free-form requests** need a model on the phone. Open **AI model** in the helper and download **Qwen3 0.6B** (about 350 MB, suits most phones) or **Gemma 4 E2B** (about 2.6 GB, 6 GB+ phones), or choose a `.litertlm` file you downloaded yourself. Downloads use Wi-Fi by default and are checked with SHA-256.
- **A whole cartoon from one request**: tick *Make a whole cartoon* (it ticks itself for requests like `Create a 1-minute funny cartoon about a tomato and brinjal becoming friends`). The model plans the story, then writes each scene; you see a storyboard with every line before applying it.
- **Test a model** on your phone from the AI model settings: 30 requests and 2 stories, with a score and the time taken.
- **Voices** come from the phone's own speech engine.
- Words and projects stay on the phone. The internet is only used to download the model.

After a download finishes, open the helper again if it was closed, so the file can be checked.

**Not yet tried on a real phone:** model speed and memory use, answer quality, and the phone's voices. Examples and test prompts are in [ai-training/](ai-training/README.md).

## Character and object library

123 characters, 87 things and 17 backgrounds. All artwork is drawn by code (`species.ts`, `person.ts`, `props.ts`), so it adds no image files and works offline.

- **Characters:** people of different ages, jobs and dress; animals; birds; insects; fruits; vegetables; fantasy characters. Search works in English and, for most, Telugu.
- **Things:** grouped as Home, Kitchen, Tech, Vehicles, School & work and Nature & places.
- **Actions:** people and creatures also clap, eat, sleep, fly, swim, fall, spin, shake and bounce. Things can be switched on or opened, spun, shaken and bounced. Wheels turn as a vehicle moves.
- **Action library:** 1,000 named actions (ACT_001 to ACT_1000, in 20 categories) played by 255 code-drawn motions. A character that can't do an action plays the nearest one it can: a tomato asked to cycle rolls, a parrot asked to type pecks, a car asked to dance shakes. The AI helper uses the library, and plain requests such as `Ravi brushes his teeth` work without a model. See [docs/ACTION_LIBRARY.md](docs/ACTION_LIBRARY.md).

Not built yet: character-to-object interactions (sitting on a chair, riding, holding), drawn movement paths, favourites for things, and separate animations for each animal such as a trunk spraying water.


## Accounts and Google Play

Settings (⚙️) has optional Google sign-in, sign-out, account deletion, legal links and the version. Sign-in stays off until you add your Firebase file. See [docs/PLAY_STORE.md](docs/PLAY_STORE.md).

## Characters and face editing

The Character Studio's **Move** step lets you drag the eyes, nose and lips, or pinch to resize them. The **Stick** category holds stick-figure people, fruits, animals and more.

## Publishing

Pages: https://tester947.github.io/ckude-cartoon/ · Guide: [docs/PLAY_STORE.md](docs/PLAY_STORE.md) · Store text and images: [release/](release/)

## Face, voice and profile

- **Face** (bottom bar of the animation screen): drag or use arrows to move and resize a character's eyes, nose and lips, for the whole video or animated to the time on the slider.
- **Sound:** open a recording or imported sound and pick Child, Young, Old age, Deep or Robot, or slide the pitch. The length stays the same.
- **Settings › My profile:** name, email and picture, kept on the phone.

## Free and Premium

Free: unlimited editing and exports, ToonMaker AI watermark on videos, Google AdMob ads (a banner on the home screen, and one full-screen ad after an export, at most every 4 minutes). Premium: ₹55 per month through Google Play Billing, no ads and no watermark. Setup, testing and Play Console declarations: [docs/MONETIZATION.md](docs/MONETIZATION.md).
