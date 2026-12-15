# Free and Premium: what to set up

The app code is done. Ads and purchases only work after you set up four things outside the code: the Play subscription, AdMob, the repository variables, and the Play Console declarations. Until then the app shows Google's **test ads** and the Subscribe button finds no product.

## How it behaves

| | Free | Premium (₹55/month) |
|---|---|---|
| Create and edit | Yes | Yes |
| Export videos | Unlimited, with a "ToonMaker AI" watermark | No watermark |
| Ads | Banner on the home screen only. One full-screen ad after an export (when the result panel is closed), at most once per 4 minutes. Never while editing, saving or at launch | None, and no consent form |

- Premium is checked with Google Play every time the app opens or resumes and after a purchase, so **Restore purchase** is automatic on a new phone with the same Google account (the Settings and upgrade screens also have a Restore button).
- If the phone is offline, "Premium" is trusted for up to 7 days since the last successful check, then the app falls back to Free until it can ask Google Play again.
- When a subscription is cancelled, Play keeps it active until the paid period ends; after that the app turns Free. Cartoons and exported videos are never deleted.
- The subscription id is `toonmaker_premium` (constant `PREMIUM_PRODUCT` in `src/monetization.ts`).
- Purchases are not verified on a server. That is fine to start, but someone with a rooted phone could fake Premium. If this matters later, add a small backend that checks purchases with the Google Play Developer API (never put its credentials in the app).

## 1. Create the subscription in Play Console

1. Play Console › your app › **Monetize with Play › Products › Subscriptions › Create subscription**.
2. **Product ID:** `toonmaker_premium` (it cannot be changed later). Name: `ToonMaker Premium`.
3. Add a **base plan**: ID `monthly`, **Auto-renewing**, billing period **Monthly**, price **₹55** for India (set other countries or let Play convert), grace period and account hold left on.
4. Add the benefits text: "No ads and no watermark on exported videos."
5. **Activate** the base plan. A subscription only appears in the app once the app version that contains Billing has been uploaded to a testing track or production.
6. **Setup › License testing:** add your own Gmail as a license tester so test purchases are free and renew every few minutes.

The app must be installed **from Google Play** (internal testing link) to buy. A debug APK from GitHub cannot buy: the Subscribe button stays disabled.

## 2. Create the AdMob ads

1. Sign up at https://admob.google.com and add your payment details and a payments profile.
2. **Apps › Add app › Android**, "Yes, it is listed on Google Play" (or add it later once published), name `ToonMaker AI`. Copy the **App ID** (looks like `ca-app-pub-1234567890123456~1234567890`).
3. Create two ad units for the app: **Banner** (adaptive is handled by the app) and **Interstitial**. Copy both **ad unit IDs** (`ca-app-pub-…/…`).
4. **Privacy & messaging › GDPR** (and US states if you wish): create a consent message for the app and publish it. Without it no consent form appears, and ads in Europe may not serve.
5. In AdMob **App settings**, set the maximum ad content rating to match what the app sets (General, "G").

## 3. Give the IDs to the build

On GitHub: **Settings › Secrets and variables › Actions › Variables** (the *Variables* tab, not Secrets) › New repository variable, three times:

| Name | Value |
|---|---|
| `ADMOB_APP_ID` | your App ID, with the `~` |
| `ADMOB_BANNER_ID` | the banner ad unit ID |
| `ADMOB_INTERSTITIAL_ID` | the interstitial ad unit ID |

These IDs are not secret. Re-run the build; the log line "Using the real AdMob IDs." confirms it. Without them the build prints a warning and uses Google's test ads. **Never click your own real ads**; use test ads or AdMob test devices while developing, or your AdMob account can be disabled.

## 4. Play Console declarations (App content)

- **Ads:** Yes, the app contains ads.
- **Advertising ID:** change the answer to **Yes** (purposes: Advertising or marketing; Fraud prevention, security and compliance).
- **Data safety:** declare, for ads (collected and shared with Google AdMob): Device or other IDs (advertising ID), approximate location (from IP), App interactions, Diagnostics. Purchases: "Purchase history" is handled by Google Play. Keep the existing Google sign-in and profile answers. Mark data as encrypted in transit; users can request deletion via the deletion page.
- **Target audience:** see the warning below before choosing.
- **Store listing:** update the description with the text in `release/listing.md` (mentions ads, the watermark and the ₹55 subscription).
- **Privacy Policy and Terms** pages are updated in `docs/site/`; publish them (copy to the `gh-pages` branch) before you release.

## Children

If the app is for children, or children are a target audience, Google Play's **Families** policy applies. Ads must then come from Families-certified networks, you cannot use some data, and sign-in and purchases need extra care. The app already limits ads to rating G, but this still needs a decision from you: choose a **13+ or all-ages (non-children) audience** if you do not want to follow the Families program.

## 5. Testing checklist

On a phone with the internal-testing install and your license-tester account:

1. Free: banner on the home screen only; none in the editor, Settings or gallery.
2. Export a video: it has the watermark; closing the result panel shows one full-screen ad (not again within 4 minutes).
3. Go Premium › Subscribe › complete the test purchase: ads disappear, "Premium is active" in Settings, the next export has no watermark.
4. Settings › Manage subscription opens the Play subscription page. Cancel there: Premium stays until the period ends, then Free.
5. Uninstall, reinstall, open the app: Premium returns without paying again (or press Restore purchase).
6. Airplane mode: Premium still works; Free ad areas collapse with no crash.
7. Decline the consent form (EEA test device): the app still works.

## Not done / to decide

- Free exports are unlimited. A daily or total limit is easy to add if you want one.
- No server-side purchase check (see above).
- No "ad-free for a day by watching a video" option.
- Real-world billing, ads and consent could not be tested from the build environment, only on your phone.
