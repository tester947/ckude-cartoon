package com.tester947.billing

import android.content.Intent
import android.net.Uri
import com.android.billingclient.api.AcknowledgePurchaseParams
import com.android.billingclient.api.BillingClient
import com.android.billingclient.api.BillingClientStateListener
import com.android.billingclient.api.BillingFlowParams
import com.android.billingclient.api.BillingResult
import com.android.billingclient.api.PendingPurchasesParams
import com.android.billingclient.api.ProductDetails
import com.android.billingclient.api.Purchase
import com.android.billingclient.api.PurchasesUpdatedListener
import com.android.billingclient.api.QueryProductDetailsParams
import com.android.billingclient.api.QueryPurchasesParams
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

/**
 * Premium is a monthly subscription bought through Google Play. Play itself is the record of who has paid:
 * every check asks Play, so a reinstall or a new phone with the same Google account is recognised.
 * Nothing about the purchase is sent to any server of ours.
 */
@CapacitorPlugin(name = "PlayBilling")
class PlayBillingPlugin : Plugin(), PurchasesUpdatedListener {

    private var client: BillingClient? = null
    private var product: ProductDetails? = null
    private var buying: PluginCall? = null

    override fun load() {
        client = BillingClient.newBuilder(context)
            .setListener(this)
            .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
            .enableAutoServiceReconnection()
            .build()
    }

    /** Connects to Google Play if needed, then runs [then] with the result of the connection. */
    private fun connected(then: (ok: Boolean, why: String) -> Unit) {
        val c = client ?: return then(false, "Google Play billing is not available.")
        if (c.isReady) return then(true, "")
        c.startConnection(object : BillingClientStateListener {
            override fun onBillingSetupFinished(result: BillingResult) {
                then(result.responseCode == BillingClient.BillingResponseCode.OK, result.debugMessage)
            }
            override fun onBillingServiceDisconnected() {}
        })
    }

    private fun mine(p: Purchase, id: String) = p.products.contains(id)

    /** Play takes a purchase back after three days unless the app confirms it. */
    private fun confirm(p: Purchase) {
        if (p.purchaseState != Purchase.PurchaseState.PURCHASED || p.isAcknowledged) return
        client?.acknowledgePurchase(AcknowledgePurchaseParams.newBuilder().setPurchaseToken(p.purchaseToken).build()) { }
    }

    /** Fills in what Play says about the user's purchases and the product's price. */
    private fun report(id: String, done: (JSObject) -> Unit) {
        val answer = JSObject()
        answer.put("checked", false); answer.put("available", false); answer.put("premium", false); answer.put("pending", false)
        connected { ok, why ->
            if (!ok) { answer.put("message", why); return@connected done(answer) }
            val params = QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.SUBS).build()
            client!!.queryPurchasesAsync(params) { result, purchases ->
                if (result.responseCode == BillingClient.BillingResponseCode.OK) {
                    answer.put("checked", true)
                    for (p in purchases.filter { mine(it, id) }) {
                        confirm(p)
                        if (p.purchaseState == Purchase.PurchaseState.PURCHASED) { answer.put("premium", true); answer.put("autoRenewing", p.isAutoRenewing) }
                        else if (p.purchaseState == Purchase.PurchaseState.PENDING) answer.put("pending", true)
                    }
                }
                val query = QueryProductDetailsParams.newBuilder().setProductList(listOf(
                    QueryProductDetailsParams.Product.newBuilder().setProductId(id).setProductType(BillingClient.ProductType.SUBS).build())).build()
                client!!.queryProductDetailsAsync(query) { _, found ->
                    product = found.productDetailsList.firstOrNull()
                    // The plain monthly plan, not an introductory offer, so the price shown is the price paid each month.
                    val plan = product?.subscriptionOfferDetails?.let { offers -> offers.firstOrNull { it.offerId == null } ?: offers.firstOrNull() }
                    val phase = plan?.pricingPhases?.pricingPhaseList?.lastOrNull()
                    if (phase != null) {
                        answer.put("available", true)
                        answer.put("price", phase.formattedPrice)
                        answer.put("period", phase.billingPeriod)
                    }
                    done(answer)
                }
            }
        }
    }

    @PluginMethod
    fun status(call: PluginCall) = report(call.getString("productId") ?: "") { call.resolve(it) }

    @PluginMethod
    fun subscribe(call: PluginCall) {
        val id = call.getString("productId") ?: return call.reject("No product.")
        if (buying != null) return call.reject("A purchase is already open.")
        report(id) { state ->
            val details = product
            val plan = details?.subscriptionOfferDetails?.let { offers -> offers.firstOrNull { it.offerId == null } ?: offers.firstOrNull() }
            when {
                state.optBoolean("premium") -> call.resolve(state)
                details == null || plan == null -> call.reject("Premium is not available yet. It works in the version installed from Google Play.")
                else -> activity.runOnUiThread {
                    val flow = BillingFlowParams.newBuilder().setProductDetailsParamsList(listOf(
                        BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(details).setOfferToken(plan.offerToken).build())).build()
                    val started = client!!.launchBillingFlow(activity, flow)
                    if (started.responseCode == BillingClient.BillingResponseCode.OK) buying = call
                    else call.reject(started.debugMessage.ifEmpty { "Google Play could not open." })
                }
            }
        }
    }

    /** Play reports the outcome of a purchase here, including one that finishes later outside the app. */
    override fun onPurchasesUpdated(result: BillingResult, purchases: MutableList<Purchase>?) {
        val call = buying
        buying = null
        val code = result.responseCode
        purchases?.forEach { confirm(it) }
        val id = call?.getString("productId") ?: purchases?.firstOrNull()?.products?.firstOrNull() ?: ""
        if (code == BillingClient.BillingResponseCode.USER_CANCELED) {
            call?.reject("Cancelled", "CANCELLED")
            return
        }
        report(id) { state ->
            if (call != null) {
                if (code == BillingClient.BillingResponseCode.OK || code == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) call.resolve(state)
                else call.reject(result.debugMessage.ifEmpty { "The purchase did not finish." })
            }
            notifyListeners("changed", state)
        }
    }

    /** Opens this subscription in the Google Play app, where it can be changed or cancelled. */
    @PluginMethod
    fun manage(call: PluginCall) {
        val id = call.getString("productId") ?: ""
        val link = "https://play.google.com/store/account/subscriptions?sku=$id&package=${context.packageName}"
        try {
            activity.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(link)))
            call.resolve()
        } catch (e: Exception) {
            call.reject("Google Play could not be opened.")
        }
    }
}
