package com.tester947.localai

import android.app.Activity
import android.app.ActivityManager
import android.app.DownloadManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.util.Base64
import androidx.activity.result.ActivityResult
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import com.google.ai.edge.litertlm.Backend
import com.google.ai.edge.litertlm.Contents
import com.google.ai.edge.litertlm.ConversationConfig
import com.google.ai.edge.litertlm.Engine
import com.google.ai.edge.litertlm.EngineConfig
import com.google.ai.edge.litertlm.SamplerConfig
import java.io.File
import java.security.MessageDigest
import java.util.Locale
import java.util.concurrent.Executors

@CapacitorPlugin(name = "LocalAi")
class LocalAiPlugin : Plugin() {
    private val model = Executors.newSingleThreadExecutor() // all engine work, one at a time
    private val files = Executors.newSingleThreadExecutor() // copying and checking large files
    private var engine: Engine? = null
    private var loaded: String? = null
    private var loadedTokens = 0
    private var tts: TextToSpeech? = null

    @Volatile private var checking = false
    @Volatile private var problem: String? = null

    private val prefs get() = context.getSharedPreferences("local-ai", Context.MODE_PRIVATE)
    private val downloads get() = context.getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
    private fun folder() = File(context.getExternalFilesDir(null), "models").apply { mkdirs() }
    private fun modelFile(id: String) = File(folder(), "${id.replace(Regex("[^a-z0-9-]"), "")}.litertlm")

    @PluginMethod
    fun status(call: PluginCall) {
        val memory = ActivityManager.MemoryInfo()
        (context.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager).getMemoryInfo(memory)
        val installed = JSObject()
        folder().listFiles()?.filter { it.extension == "litertlm" }?.forEach { installed.put(it.nameWithoutExtension, it.length()) }
        val result = JSObject()
        result.put("ram", memory.totalMem)
        result.put("free", folder().usableSpace)
        result.put("installed", installed)
        result.put("download", progress())
        call.resolve(result)
    }

    /** Where the current download has got to. Also starts the file check when it has finished. */
    private fun progress(): JSObject {
        val out = JSObject()
        val id = prefs.getString("model", null)
        out.put("error", problem)
        if (id == null) return out
        out.put("id", id)
        if (checking) return out.apply { put("state", "checking") }
        val cursor = downloads.query(DownloadManager.Query().setFilterById(prefs.getLong("download", -1)))
        cursor.use {
            if (!it.moveToFirst()) { forget(); return out }
            fun number(column: String) = it.getLong(it.getColumnIndexOrThrow(column))
            out.put("received", number(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR))
            out.put("total", number(DownloadManager.COLUMN_TOTAL_SIZE_BYTES))
            when (number(DownloadManager.COLUMN_STATUS).toInt()) {
                DownloadManager.STATUS_SUCCESSFUL -> { check(id); out.put("state", "checking") }
                DownloadManager.STATUS_FAILED -> {
                    problem = "The download failed. Please try again."
                    out.put("error", problem)
                    drop()
                }
                DownloadManager.STATUS_PAUSED -> out.put("state", "waiting")
                else -> out.put("state", "downloading")
            }
        }
        return out
    }

    private fun forget() = prefs.edit().clear().apply()

    private fun drop() {
        val id = prefs.getString("model", null)
        if (prefs.contains("download")) downloads.remove(prefs.getLong("download", -1))
        if (id != null) File(folder(), "$id.part").delete()
        forget()
    }

    private fun check(id: String) {
        checking = true
        val expected = prefs.getString("sha256", "")!!
        files.execute {
            val part = File(folder(), "$id.part")
            try {
                val digest = MessageDigest.getInstance("SHA-256")
                part.inputStream().use { input ->
                    val buffer = ByteArray(1 shl 20)
                    while (true) {
                        val n = input.read(buffer)
                        if (n < 0) break
                        digest.update(buffer, 0, n)
                    }
                }
                val actual = digest.digest().joinToString("") { "%02x".format(it) }
                if (actual == expected && part.renameTo(modelFile(id))) forget()
                else { problem = "The downloaded file was damaged, so it was removed."; drop() }
            } catch (e: Exception) {
                problem = "Could not check the downloaded file: ${e.message}"
                drop()
            } finally {
                checking = false
            }
        }
    }

    @PluginMethod
    fun download(call: PluginCall) {
        val id = call.getString("id")
        val url = call.getString("url")
        val sha256 = call.getString("sha256")
        if (id == null || url == null || !url.startsWith("https://") || sha256 == null) return call.reject("Bad download request")
        if (checking) return call.reject("Still checking the last file")
        drop()
        problem = null
        val mobile = call.getBoolean("mobileData", false) == true
        val request = DownloadManager.Request(Uri.parse(url))
            .setTitle("ToonMaker AI model")
            .setAllowedOverMetered(mobile)
            .setAllowedOverRoaming(false)
            .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE)
            .setDestinationInExternalFilesDir(context, null, "models/$id.part")
        val number = downloads.enqueue(request)
        prefs.edit().putString("model", id).putString("sha256", sha256).putLong("download", number).apply()
        call.resolve()
    }

    @PluginMethod
    fun cancel(call: PluginCall) {
        if (!checking) drop()
        call.resolve()
    }

    @PluginMethod
    fun remove(call: PluginCall) {
        val id = call.getString("id") ?: return call.reject("Which model?")
        model.execute {
            if (loaded == id) close()
            modelFile(id).delete()
            call.resolve()
        }
    }

    /** Lets the user choose a model file they downloaded themselves. */
    @PluginMethod
    fun importModel(call: PluginCall) {
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*")
        startActivityForResult(call, intent, "imported")
    }

    @ActivityCallback
    private fun imported(call: PluginCall?, result: ActivityResult) {
        if (call == null) return
        val uri = result.data?.data
        if (result.resultCode != Activity.RESULT_OK || uri == null) return call.reject("No file was chosen")
        files.execute {
            val part = File(folder(), "imported.part")
            try {
                context.contentResolver.openInputStream(uri)!!.use { input -> part.outputStream().use { input.copyTo(it, 1 shl 20) } }
                val header = ByteArray(8)
                part.inputStream().use { it.read(header) }
                if (String(header) != "LITERTLM") { part.delete(); call.reject("That is not a .litertlm model file"); return@execute }
                model.execute {
                    if (loaded == "imported") close()
                    modelFile("imported").delete()
                    if (part.renameTo(modelFile("imported"))) call.resolve() else call.reject("Could not save the file")
                }
            } catch (e: Exception) {
                part.delete()
                call.reject("Could not copy the file: ${e.message}")
            }
        }
    }

    /** tokens: prompt and answer together. It must not be more than the model file was built for. */
    private fun open(path: String, backend: Backend, tokens: Int) =
        Engine(EngineConfig(modelPath = path, backend = backend, maxNumTokens = tokens, cacheDir = context.cacheDir.path)).also {
            try { it.initialize() } catch (e: Throwable) { it.close(); throw e }
        }

    private fun close() {
        engine?.close()
        engine = null
        loaded = null
    }

    @PluginMethod
    fun generate(call: PluginCall) {
        val id = call.getString("id") ?: return call.reject("No model chosen")
        val system = call.getString("system") ?: ""
        val prompt = call.getString("prompt") ?: return call.reject("Nothing to ask")
        val tokens = (call.getInt("maxTokens") ?: 2048).coerceIn(512, 8192)
        model.execute {
            try {
                if (loaded != id || loadedTokens != tokens) {
                    close()
                    val file = modelFile(id)
                    if (!file.exists()) { call.reject("The model is not downloaded"); return@execute }
                    // The graphics chip is faster; phones that cannot use it fall back to the processor.
                    engine = try { open(file.path, Backend.GPU(), tokens) } catch (e: Throwable) { open(file.path, Backend.CPU(), tokens) }
                    loaded = id
                    loadedTokens = tokens
                }
                val config = ConversationConfig(
                    systemInstruction = Contents.of(system),
                    samplerConfig = SamplerConfig(topK = 1, topP = 1.0, temperature = 0.2),
                )
                val text = engine!!.createConversation(config).use { it.sendMessage(prompt).toString() }
                call.resolve(JSObject().put("text", text))
            } catch (e: Throwable) {
                close()
                call.reject("The model could not answer: ${e.message}")
            }
        }
    }

    @PluginMethod
    fun unload(call: PluginCall) {
        model.execute { close(); call.resolve() }
    }

    /** Speaks a line into a sound file with the phone's own voices, so it can go in the video. */
    @PluginMethod
    fun speak(call: PluginCall) {
        val text = call.getString("text") ?: return call.reject("Nothing to say")
        val language = call.getString("lang") ?: "en"
        val ready = tts
        if (ready != null) return synthesize(ready, text, language, call)
        activity.runOnUiThread {
            var created: TextToSpeech? = null
            created = TextToSpeech(context) { status ->
                if (status != TextToSpeech.SUCCESS) call.reject("This phone has no speech engine")
                else { tts = created; synthesize(created!!, text, language, call) }
            }
        }
    }

    private fun synthesize(speech: TextToSpeech, text: String, language: String, call: PluginCall) {
        val locale = Locale(language, "IN")
        if (speech.setLanguage(locale) < TextToSpeech.LANG_AVAILABLE) return call.reject("No voice for this language is installed")
        val file = File(context.cacheDir, "line-${System.nanoTime()}.wav")
        speech.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
            override fun onStart(utteranceId: String?) {}
            override fun onDone(utteranceId: String?) {
                val data = Base64.encodeToString(file.readBytes(), Base64.NO_WRAP)
                file.delete()
                call.resolve(JSObject().put("data", data))
            }
            @Deprecated("Deprecated in Java")
            override fun onError(utteranceId: String?) {
                file.delete()
                call.reject("The voice could not be made. It may need to be downloaded in the phone's speech settings.")
            }
        })
        if (speech.synthesizeToFile(text, Bundle(), file, file.name) != TextToSpeech.SUCCESS) call.reject("The voice could not be made")
    }

    override fun handleOnDestroy() {
        model.execute { close() }
        tts?.shutdown()
    }
}
