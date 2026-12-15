# Publishing ToonMaker AI on Google Play

The pages and store material are ready. These steps need your accounts, and nothing here claims the app already complies with Play policy.

Package name: `com.tester947.cartoonmaker`. **It can never change after the first upload**, so change it now if you want another.

## 1. Firebase (switches Google sign-in on)

1. Create a project at https://console.firebase.google.com and add an **Android app** with the package name above.
2. **Authentication › Sign-in method › Google › Enable.**
3. Add fingerprints under **Project settings › your app**, both SHA-1 and SHA-256:
   - test build: printed by the "Show the test build's fingerprints" step of the GitHub build
   - upload key: printed by the "Build the signed Play Store files" step
   - Play App Signing: Play Console › your app › App integrity (after the first upload)
4. Download `google-services.json` **after** enabling Google and adding fingerprints.
5. On GitHub: **Settings › Secrets and variables › Actions › New repository secret**, name `GOOGLE_SERVICES_JSON`, value = the whole file.

The test build's key is kept in the GitHub build cache, which GitHub can clear when unused. If sign-in suddenly fails on a test build, add the newly printed fingerprint.

## 2. Upload key (signs the file you give Play)

Add these four repository secrets (**Settings › Secrets and variables › Actions**):
`UPLOAD_KEYSTORE_BASE64`, `UPLOAD_KEYSTORE_PASSWORD`, `UPLOAD_KEY_ALIAS` (`upload`), `UPLOAD_KEY_PASSWORD`.

If you do not have a key yet, make one with Java's `keytool`:

```
keytool -genkeypair -v -keystore upload.keystore -alias upload -keyalg RSA -keysize 2048 -validity 10000
```

In Windows PowerShell, copy it as text with `[Convert]::ToBase64String([IO.File]::ReadAllBytes("upload.keystore")) | Set-Clipboard`.
**Keep the file and passwords safe and never commit them.** This repository is public.

## 3. Your public pages

| Page | URL |
| --- | --- |
| Privacy Policy | https://tester947.github.io/ckude-cartoon/privacy.html |
| Terms and Conditions | https://tester947.github.io/ckude-cartoon/terms.html |
| Account deletion | https://tester947.github.io/ckude-cartoon/delete-account.html |

They name **Raheem mohamad** and **rmshm6@gmail.com**, and are dated 14 December 2026.

- **How they are hosted:** GitHub Pages serves the `gh-pages` branch (**Settings › Pages** shows this). The repository must stay public on a free GitHub plan.
- **To change wording:** edit the file on the `gh-pages` branch, and make the same edit in `docs/site/` so the copies match. Update the date. The page is live a minute or two later.
- **To change an address or the support email:** edit `src/config.ts`, build again, and update Play Console.
- **Before you submit, read them.** They are drafts written from what the app's code does, not legal advice. Check in particular: deletion requests by email are promised **within 30 days**, the terms let users publish videos containing the built-in artwork (also commercially), and no governing law is named.

## 4. What the app handles (check this before writing the policy)

| Data | When | Where it goes |
| --- | --- | --- |
| Name, email, account ID, profile photo address | Only if the user signs in | Firebase Authentication |
| IP address, device and app details | When signing in | Collected by the Firebase SDK ([Google's list](https://firebase.google.com/docs/android/play-data-disclosure)) |
| Cartoons, recordings, pictures, music | While using the editor | Stay on the phone. Android's automatic backup may copy app data to the user's Google Drive |
| Profile name, email, picture | If the user fills in My profile | Stays on the phone |
| Microphone | Only while recording | Stays on the phone |
| AI model download | If the user chooses it | Downloaded from huggingface.co, whose servers see the IP address |
| Spoken lines | If a voice is made | The phone's text-to-speech engine, which may use online voices |
| Videos | When the user taps Save / Share | Wherever the user sends them |

The Free plan shows Google AdMob ads (advertising ID, IP address, device information) and the Premium subscription is paid through Google Play. There is no other analytics. See `docs/MONETIZATION.md` for the matching Play Console declarations.

## 5. Play Console, step by step

1. Create a developer account at https://play.google.com/console (one-time fee) and complete identity verification.
2. **Create app:** name `ToonMaker AI`, app, free.
3. **App content** (left menu, under Policy):
   - **Privacy policy:** the URL above.
   - **Ads:** Yes (Google AdMob). See `docs/MONETIZATION.md` for Advertising ID (Yes), Data safety and the subscription.
   - **App access:** all features available without an account.
   - **Content rating:** answer the questionnaire. Users make their own content, and it is not shared inside the app.
   - **Target audience:** choose the ages you really mean. If children are included, Google's Families rules apply, including to sign-in and the AI helper.
   - **Data safety:** likely "collects" Name, Email address, User IDs and possibly Device or other IDs, for account management and fraud prevention; optional; encrypted in transit; users can request deletion. Check against the table above and Google's Firebase list.
   - **Account deletion URL:** the URL above.
4. **Store listing:** copy the text and images from `release/listing.md`.
5. **Testing › Closed testing** (or Internal testing first): **Create new release**, keep **Play App Signing** on, upload `app-release.aab`, paste the release notes.
6. Copy the SHA-1 and SHA-256 from **App integrity** into Firebase, or Google sign-in will fail for people who install from Play.
7. **Production:** apply once testing requirements are met, choose countries, and send for review.

Two things to settle before submitting:

- **AI-generated content:** Google [requires apps that generate content with AI](https://support.google.com/googleplay/android-developer/answer/13985936) to let users report offensive results without leaving the app. The AI helper has no report button yet.
- **New personal accounts** (created after 13 November 2023) must first run a [closed test with 12 testers for 14 days](https://support.google.com/googleplay/android-developer/answer/14151465).

## 6. Releasing

Every GitHub build saves an artifact called **cartoon-maker-play-store** (open the run under **Actions**, scroll to **Artifacts**):

- `app-release.aab` — upload this to Play. Without the four secrets it is named `app-release-UNSIGNED.aab`, which Play rejects.
- `app-release.apk` — signed test copy (only with the secrets).
- `listing.md`, `store/` images and this guide.

After adding the secrets, open the latest run and choose **Re-run all jobs**.
The version code is the GitHub run number, so it rises by itself (a re-run keeps the same number; push a change or use **Run workflow** for a new one). Change the version name in `package.json`.
GitHub deletes artifacts after 90 days, so keep a copy of what you upload.

The app icons and splash screen come from `android-res/`.

Before submitting, on a real phone: sign in, sign out, delete the account, open all three links, and try the release APK including the AI helper.
