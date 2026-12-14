# Publishing ToonMaker AI on Google Play

The code is ready for your own accounts and pages. These steps need you, and nothing here claims the app already complies with Play policy.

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

## 2. Upload key (for the file you give Play)

On your computer (needs Java, which comes with Android Studio):

```
keytool -genkeypair -v -keystore upload.keystore -alias upload -keyalg RSA -keysize 2048 -validity 10000
```

In Windows PowerShell, copy it as text with `[Convert]::ToBase64String([IO.File]::ReadAllBytes("upload.keystore")) | Set-Clipboard`.

Add these repository secrets: `UPLOAD_KEYSTORE_BASE64`, `UPLOAD_KEYSTORE_PASSWORD`, `UPLOAD_KEY_ALIAS` (`upload`), `UPLOAD_KEY_PASSWORD`.
**Keep the file and passwords safe and never commit them.** This repository is public.

## 3. Your pages and contact

Replace every `example.com` value in `src/config.ts`: Privacy Policy, Terms, account deletion page and support email.
The signed build stops until you do.

- `docs/site/delete-account.html` is a starting page. Fill in the brackets. GitHub Pages can host it (Settings › Pages).
- The privacy policy and terms are **not** written here. The policy must be a public web page (not a PDF) naming you, with a contact, and cover data collected, use, sharing, security, retention and deletion.

## 4. What the app handles (check this before writing the policy)

| Data | When | Where it goes |
| --- | --- | --- |
| Name, email, account ID, profile photo address | Only if the user signs in | Firebase Authentication |
| IP address, device and app details | When signing in | Collected by the Firebase SDK ([Google's list](https://firebase.google.com/docs/android/play-data-disclosure)) |
| Cartoons, recordings, pictures, music | While using the editor | Stay on the phone. Android's automatic backup may copy app data to the user's Google Drive |
| Microphone | Only while recording | Stays on the phone |
| AI model download | If the user chooses it | Downloaded from huggingface.co, whose servers see the IP address |
| Spoken lines | If a voice is made | The phone's text-to-speech engine, which may use online voices |
| Videos | When the user taps Save / Share | Wherever the user sends them |

There are no ads and no analytics.

## 5. Play Console

- **Data safety:** likely "collects" Name, Email address and User IDs for account management, encrypted in transit, deletion available. Check it against the table and Google's Firebase list.
- **Account deletion URL:** your published deletion page.
- **Privacy policy URL:** your published policy.
- **Ads:** No.
- **App access:** nothing needs an account; say so.
- **Content rating**, **Target audience**: if children are a target audience, Google's Families rules apply, including to sign-in and the AI helper. Decide this before submitting.
- **Store listing:** title, short and full description, 512×512 icon, 1024×500 feature graphic, phone screenshots, category, support email. The app still has Capacitor's default launcher icon, so supply your own.
- **AI-generated content:** Google [requires apps that generate content with AI](https://support.google.com/googleplay/android-developer/answer/13985936) to let users report offensive results without leaving the app. The AI helper has no report button yet, and one needs somewhere to send reports.
- **New personal accounts** (created after 13 November 2023) must first run a [closed test with 12 testers for 14 days](https://support.google.com/googleplay/android-developer/answer/14151465).

## 6. Releasing

Run the GitHub build, download **cartoon-maker-play-store**, and upload `app-release.aab`. The `.apk` beside it is for testing.
The version code is the GitHub run number, so it rises by itself. Change the version name in `package.json`.

Before submitting, on a real phone: sign in, sign out, delete the account, open all three links, and try the release APK including the AI helper.
