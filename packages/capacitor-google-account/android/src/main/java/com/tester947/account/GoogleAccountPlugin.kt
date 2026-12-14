package com.tester947.account

import androidx.core.content.ContextCompat
import androidx.credentials.ClearCredentialStateRequest
import androidx.credentials.CredentialManager
import androidx.credentials.CredentialManagerCallback
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.GetCredentialResponse
import androidx.credentials.exceptions.ClearCredentialException
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.credentials.exceptions.GetCredentialException
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.google.firebase.FirebaseApp
import com.google.firebase.auth.AuthCredential
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.FirebaseAuthRecentLoginRequiredException
import com.google.firebase.auth.GoogleAuthProvider

/**
 * Sign-in is available only when the build contained google-services.json, which creates the
 * Firebase app and the "default_web_client_id" value. Without it every method says so.
 */
@CapacitorPlugin(name = "GoogleAccount")
class GoogleAccountPlugin : Plugin() {

    private fun webClientId(): String? {
        val id = context.resources.getIdentifier("default_web_client_id", "string", context.packageName)
        return if (id == 0 || FirebaseApp.getApps(context).isEmpty()) null else context.getString(id)
    }

    private fun answer(): JSObject {
        val result = JSObject()
        val configured = webClientId() != null
        result.put("configured", configured)
        val user = if (configured) FirebaseAuth.getInstance().currentUser else null
        if (user != null) {
            val account = JSObject()
            account.put("name", user.displayName ?: "")
            account.put("email", user.email ?: "")
            account.put("photo", user.photoUrl?.toString() ?: "")
            result.put("user", account)
        }
        return result
    }

    @PluginMethod
    fun status(call: PluginCall) = call.resolve(answer())

    /** Shows Google's account chooser and turns the answer into a Firebase credential. */
    private fun chooseAccount(call: PluginCall, use: (AuthCredential) -> Unit) {
        val clientId = webClientId() ?: return call.reject("Google sign-in is not set up in this build.")
        val request = GetCredentialRequest.Builder()
            .addCredentialOption(GetSignInWithGoogleOption.Builder(clientId).build())
            .build()
        CredentialManager.create(context).getCredentialAsync(
            activity, request, null, ContextCompat.getMainExecutor(context),
            object : CredentialManagerCallback<GetCredentialResponse, GetCredentialException> {
                override fun onResult(result: GetCredentialResponse) {
                    val credential = result.credential
                    if (credential !is CustomCredential || credential.type != GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL) {
                        return call.reject("Google did not return an account.")
                    }
                    try {
                        use(GoogleAuthProvider.getCredential(GoogleIdTokenCredential.createFrom(credential.data).idToken, null))
                    } catch (e: Exception) {
                        call.reject(e.localizedMessage ?: "Sign-in failed.")
                    }
                }

                override fun onError(e: GetCredentialException) {
                    if (e is GetCredentialCancellationException) call.reject("Cancelled", "CANCELLED")
                    else call.reject(e.errorMessage?.toString() ?: "Sign-in failed.")
                }
            })
    }

    @PluginMethod
    fun signIn(call: PluginCall) = chooseAccount(call) { credential ->
        FirebaseAuth.getInstance().signInWithCredential(credential).addOnCompleteListener { task ->
            if (task.isSuccessful) call.resolve(answer())
            else call.reject(task.exception?.localizedMessage ?: "Sign-in failed.")
        }
    }

    /** Also forgets which Google account was chosen, so the next sign-in asks again. */
    private fun forget(call: PluginCall) {
        FirebaseAuth.getInstance().signOut()
        CredentialManager.create(context).clearCredentialStateAsync(
            ClearCredentialStateRequest(), null, ContextCompat.getMainExecutor(context),
            object : CredentialManagerCallback<Void?, ClearCredentialException> {
                override fun onResult(result: Void?) = call.resolve(answer())
                override fun onError(e: ClearCredentialException) = call.resolve(answer())
            })
    }

    @PluginMethod
    fun signOut(call: PluginCall) {
        if (webClientId() == null) return call.resolve(answer())
        forget(call)
    }

    @PluginMethod
    fun deleteAccount(call: PluginCall) {
        if (webClientId() == null) return call.reject("Google sign-in is not set up in this build.")
        val user = FirebaseAuth.getInstance().currentUser ?: return call.reject("Sign in first.")
        user.delete().addOnCompleteListener { first ->
            when {
                first.isSuccessful -> forget(call)
                // Firebase wants a fresh sign-in before it will delete an older session.
                first.exception is FirebaseAuthRecentLoginRequiredException -> chooseAccount(call) { credential ->
                    user.reauthenticate(credential).addOnCompleteListener { again ->
                        if (!again.isSuccessful) call.reject("Choose the same Google account you signed in with.")
                        else user.delete().addOnCompleteListener { second ->
                            if (second.isSuccessful) forget(call)
                            else call.reject(second.exception?.localizedMessage ?: "The account was not deleted.")
                        }
                    }
                }
                else -> call.reject(first.exception?.localizedMessage ?: "The account was not deleted.")
            }
        }
    }
}
