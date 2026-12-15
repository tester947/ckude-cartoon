package com.tester947.ads

import android.view.Gravity
import android.view.ViewGroup
import android.widget.FrameLayout
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.google.android.gms.ads.AdError
import com.google.android.gms.ads.AdListener
import com.google.android.gms.ads.AdRequest
import com.google.android.gms.ads.AdSize
import com.google.android.gms.ads.AdView
import com.google.android.gms.ads.FullScreenContentCallback
import com.google.android.gms.ads.LoadAdError
import com.google.android.gms.ads.MobileAds
import com.google.android.gms.ads.RequestConfiguration
import com.google.android.gms.ads.interstitial.InterstitialAd
import com.google.android.gms.ads.interstitial.InterstitialAdLoadCallback
import com.google.android.ump.ConsentInformation
import com.google.android.ump.ConsentRequestParameters
import com.google.android.ump.UserMessagingPlatform

/**
 * Google AdMob. The ad unit IDs come from res/values/ads.xml (Google's test ads until the build is given real ones).
 * Ads are asked for only after the user-consent step has said that is allowed.
 */
@CapacitorPlugin(name = "Ads")
class AdsPlugin : Plugin() {

    private var started = false
    private var banner: AdView? = null
    private var full: InterstitialAd? = null
    private var loadingFull = false
    private var bannerNote = "not asked for yet"
    private var fullNote = "not asked for yet"

    private fun text(name: String): String? {
        val id = context.resources.getIdentifier(name, "string", context.packageName)
        return if (id == 0) null else context.getString(id)
    }

    private val consent: ConsentInformation get() = UserMessagingPlatform.getConsentInformation(context)

    private fun state(): JSObject {
        val s = JSObject()
        s.put("canRequestAds", consent.canRequestAds())
        s.put("privacyOptionsRequired", consent.privacyOptionsRequirementStatus == ConsentInformation.PrivacyOptionsRequirementStatus.REQUIRED)
        return s
    }

    private fun begin() {
        if (started || !consent.canRequestAds()) return
        started = true
        // Ads shown in this app should suit everyone, so the strictest content rating is asked for.
        MobileAds.setRequestConfiguration(RequestConfiguration.Builder().setMaxAdContentRating(RequestConfiguration.MAX_AD_CONTENT_RATING_G).build())
        MobileAds.initialize(context) { }
    }

    /** Asks for consent where the law needs it (shows Google's message if one is set up), then starts the ads SDK. */
    @PluginMethod
    fun start(call: PluginCall) {
        activity.runOnUiThread {
            consent.requestConsentInfoUpdate(activity, ConsentRequestParameters.Builder().build(), {
                UserMessagingPlatform.loadAndShowConsentFormIfRequired(activity) { begin(); call.resolve(state()) }
            }, { begin(); call.resolve(state()) })
        }
    }

    /** What the ads are doing, in words, so a missing ad can be explained instead of guessed at. */
    @PluginMethod
    fun status(call: PluginCall) {
        val s = JSObject()
        s.put("started", started)
        s.put("canRequestAds", consent.canRequestAds())
        s.put("banner", bannerNote)
        s.put("fullScreen", fullNote)
        s.put("realIds", !(text("admob_banner_id") ?: "").startsWith("ca-app-pub-3940256099942544"))
        call.resolve(s)
    }

    /** Lets the user change their ad choices again. Needed where the law requires it. */
    @PluginMethod
    fun privacyOptions(call: PluginCall) {
        activity.runOnUiThread { UserMessagingPlatform.showPrivacyOptionsForm(activity) { call.resolve(state()) } }
    }

    private fun bottomInset(): Int =
        ViewCompat.getRootWindowInsets(activity.window.decorView)?.getInsets(WindowInsetsCompat.Type.systemBars())?.bottom ?: 0

    /** Shows a banner along the bottom. Returns the height it takes, in the web page's units, so the page can leave room. */
    @PluginMethod
    fun showBanner(call: PluginCall) {
        activity.runOnUiThread {
            if (!started) return@runOnUiThread call.resolve(JSObject().put("height", 0))
            val density = context.resources.displayMetrics.density
            val width = (context.resources.displayMetrics.widthPixels / density).toInt()
            val size = AdSize.getCurrentOrientationAnchoredAdaptiveBannerAdSize(context, width)
            val margin = bottomInset()
            val height = size.getHeightInPixels(context) + margin
            val current = banner
            if (current != null) {
                current.visibility = android.view.View.VISIBLE
                current.resume()
                return@runOnUiThread call.resolve(JSObject().put("height", height / density))
            }
            val view = AdView(context)
            view.setAdSize(size)
            view.adUnitId = text("admob_banner_id") ?: return@runOnUiThread call.resolve(JSObject().put("height", 0))
            view.adListener = object : AdListener() {
                override fun onAdLoaded() { bannerNote = "loaded" }
                override fun onAdFailedToLoad(error: LoadAdError) { bannerNote = "failed: ${error.message} (code ${error.code})"; notifyListeners("bannerFailed", JSObject().put("message", error.message)) }
            }
            val place = FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL)
            place.bottomMargin = margin
            activity.addContentView(view, place)
            bannerNote = "loading"
            view.loadAd(AdRequest.Builder().build())
            banner = view
            call.resolve(JSObject().put("height", height / density))
        }
    }

    @PluginMethod
    fun hideBanner(call: PluginCall) {
        activity.runOnUiThread {
            banner?.let { it.pause(); it.visibility = android.view.View.GONE }
            call.resolve()
        }
    }

    /** Removes the banner for good, for a user who has just become Premium. */
    @PluginMethod
    fun removeAll(call: PluginCall) {
        activity.runOnUiThread {
            banner?.let { it.destroy(); (it.parent as? ViewGroup)?.removeView(it) }
            banner = null; full = null
            call.resolve()
        }
    }

    private fun loadFull() {
        if (!started || loadingFull || full != null) return
        val unit = text("admob_interstitial_id") ?: return
        loadingFull = true
        InterstitialAd.load(context, unit, AdRequest.Builder().build(), object : InterstitialAdLoadCallback() {
            override fun onAdLoaded(ad: InterstitialAd) { full = ad; loadingFull = false; fullNote = "ready" }
            override fun onAdFailedToLoad(error: LoadAdError) { full = null; loadingFull = false; fullNote = "failed: ${error.message} (code ${error.code})" }
        })
    }

    /** Starts getting a full-screen ad ready, so it can be shown at a calm moment without a wait. */
    @PluginMethod
    fun prepareFullScreen(call: PluginCall) {
        activity.runOnUiThread { loadFull(); call.resolve() }
    }

    /** Shows the full-screen ad if one is ready. Answers when it has been closed, or at once if there is none. */
    @PluginMethod
    fun showFullScreen(call: PluginCall) {
        activity.runOnUiThread {
            val ad = full
            if (ad == null) { loadFull(); return@runOnUiThread call.resolve(JSObject().put("shown", false)) }
            full = null
            ad.fullScreenContentCallback = object : FullScreenContentCallback() {
                override fun onAdDismissedFullScreenContent() { loadFull(); call.resolve(JSObject().put("shown", true)) }
                override fun onAdFailedToShowFullScreenContent(error: AdError) { loadFull(); call.resolve(JSObject().put("shown", false)) }
            }
            ad.show(activity)
        }
    }
}
