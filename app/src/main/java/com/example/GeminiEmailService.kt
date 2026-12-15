package com.example

import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.util.Log
import com.google.firebase.Firebase
import com.google.firebase.ai.GenerativeModel
import com.google.firebase.ai.ai
import com.google.firebase.ai.type.QuotaExceededException
import com.google.firebase.ai.type.RequestTimeoutException
import com.google.firebase.ai.type.Schema
import com.google.firebase.ai.type.ServerException
import com.google.firebase.ai.type.ThinkingLevel
import com.google.firebase.ai.type.content
import com.google.firebase.ai.type.generationConfig
import com.google.firebase.ai.type.thinkingConfig
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.TimeoutCancellationException
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.withTimeout
import org.json.JSONObject
import java.io.IOException
import java.net.UnknownHostException

object GeminiEmailService {
  private const val TAG = "GeminiEmailService"
  private const val PRIMARY_TIMEOUT_MS = 25_000L
  private const val FALLBACK_TIMEOUT_MS = 35_000L

  private val TRANSIENT_HTTP_STATUS_REGEX = Regex("\\b(?:429|503|504)\\b")
  private val NON_TRANSIENT_HTTP_STATUS_REGEX = Regex("\\b(?:400|401|403)\\b")
  private val TRANSIENT_SERVER_ERROR_PHRASES = listOf(
    "unavailable",
    "overloaded",
    "high demand",
    "resource exhausted",
    "resource_exhausted",
    "quota",
    "rate limit",
    "too many requests",
    "deadline exceeded",
  )

  data class EmailGenerationResult(
    val ok: Boolean,
    val subject: String = "",
    val body: String = "",
    val error: String = ""
  )

  private val emailSchema = Schema.obj(
    properties = mapOf(
      "subject" to Schema.string(description = "A clear, engaging email subject line matching the requested language and tone"),
      "body" to Schema.string(description = "Complete formatted email body including greeting, well-structured paragraphs matching the requested length, and closing sign-off")
    )
  )

  private val sharedSystemInstruction = content {
    text(
      """
      You are an expert multilingual email assistant.
      Generate a complete, ready-to-send email based on the user's topic, tone, length, and language.
      Rules:
      1. Output strictly valid JSON matching the schema with "subject" and "body".
      2. Write both the subject and the entire email body strictly in the requested language:
         - "English": clear, natural English.
         - "Hindi": natural Hindi written in Devanagari script (हिंदी).
         - "Hinglish": conversational Hindi-English blend written in Latin/Roman script.
         - Any other requested language (Spanish, French, German, Arabic, Tamil, Telugu, Marathi, Bengali, Gujarati, Punjabi, Portuguese, Japanese): fluent native script/language.
      3. Match the requested length carefully:
         - "Short": concise ~60-110 words (brief greeting, 1-2 short paragraphs, clean sign-off).
         - "Medium": balanced ~130-220 words (greeting, 2-3 clear paragraphs, clean sign-off).
         - "Long": detailed ~260-400 words (greeting, thorough structured paragraphs with clear next steps, clean sign-off).
      4. Match the requested tone ("Professional", "Formal", "Polite", or "Direct").
      5. Do not wrap output in markdown fences or add commentary outside the JSON fields.
      """.trimIndent()
    )
  }

  private fun buildEmailConfig(level: ThinkingLevel) = generationConfig {
    responseMimeType = "application/json"
    responseSchema = emailSchema
    maxOutputTokens = 4096
    thinkingConfig = thinkingConfig {
      thinkingLevel = level
    }
  }

  private val primaryModel: GenerativeModel by lazy {
    Firebase.ai.generativeModel(
      modelName = "gemini-4-hydrogen",
      generationConfig = buildEmailConfig(ThinkingLevel.LOW),
      systemInstruction = sharedSystemInstruction
    )
  }

  private val fallbackModel: GenerativeModel by lazy {
    Firebase.ai.generativeModel(
      modelName = "gemini-3.5-flash-lite",
      generationConfig = buildEmailConfig(ThinkingLevel.MINIMAL),
      systemInstruction = sharedSystemInstruction
    )
  }

  fun hasNetworkConnectivity(context: Context): Boolean {
    val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager ?: return false
    val network = cm.activeNetwork ?: return false
    val caps = cm.getNetworkCapabilities(network) ?: return false
    return caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
  }

  private fun isTransientAiFailure(e: Exception): Boolean {
    if (e is RequestTimeoutException || e is QuotaExceededException) {
      return true
    }
    if (e is ServerException) {
      val message = e.message.orEmpty().lowercase()
      if ("app check" in message || NON_TRANSIENT_HTTP_STATUS_REGEX.containsMatchIn(message)) {
        return false
      }
      return TRANSIENT_HTTP_STATUS_REGEX.containsMatchIn(message) ||
        TRANSIENT_SERVER_ERROR_PHRASES.any { phrase -> phrase in message }
    }
    return false
  }

  private suspend fun <T> runWithFallback(
    block: suspend (GenerativeModel) -> T
  ): T {
    try {
      return withTimeout(PRIMARY_TIMEOUT_MS) { block(primaryModel) }
    } catch (e: TimeoutCancellationException) {
      currentCoroutineContext().ensureActive()
      Log.w(TAG, "Primary model timed out after ${PRIMARY_TIMEOUT_MS}ms; falling back", e)
    } catch (e: CancellationException) {
      throw e
    } catch (e: Exception) {
      if (!isTransientAiFailure(e)) {
        throw e
      }
      Log.w(TAG, "Primary model hit transient error; falling back", e)
    }
    return withTimeout(FALLBACK_TIMEOUT_MS) { block(fallbackModel) }
  }

  suspend fun generateEmail(
    context: Context,
    topic: String,
    length: String,
    tone: String,
    language: String
  ): EmailGenerationResult {
    val cleanTopic = topic.trim()
    if (cleanTopic.isEmpty()) {
      return EmailGenerationResult(
        ok = false,
        error = "Please enter an email topic or details before generating."
      )
    }

    if (!hasNetworkConnectivity(context)) {
      return EmailGenerationResult(
        ok = false,
        error = "An active internet connection is required to generate emails."
      )
    }

    val safeLength = length.trim().ifEmpty { "Medium" }
    val safeTone = tone.trim().ifEmpty { "Professional" }
    val safeLanguage = language.trim().ifEmpty { "English" }

    val prompt = """
      Write an email with the following specifications:
      - Language: $safeLanguage
      - Tone: $safeTone
      - Length: $safeLength
      - Topic / Key Details: $cleanTopic
    """.trimIndent()

    return try {
      val jsonString = runWithFallback { model ->
        val buffer = StringBuilder()
        model.generateContentStream(prompt).collect { chunk ->
          val delta = chunk.text
          if (!delta.isNullOrEmpty()) {
            buffer.append(delta)
          }
        }
        buffer.toString()
      }

      if (jsonString.isBlank()) {
        return EmailGenerationResult(
          ok = false,
          error = "Gemini returned an empty response. Please try again."
        )
      }

      val parsed = JSONObject(jsonString)
      val subject = parsed.optString("subject", "").trim()
      val body = parsed.optString("body", "").trim()

      if (subject.isEmpty() || body.isEmpty()) {
        EmailGenerationResult(
          ok = false,
          error = "Could not generate a complete subject and email body. Please try again."
        )
      } else {
        EmailGenerationResult(ok = true, subject = subject, body = body)
      }
    } catch (e: TimeoutCancellationException) {
      Log.e(TAG, "Email generation timed out after fallback attempt", e)
      EmailGenerationResult(
        ok = false,
        error = "Request timed out. Please check your internet connection and try again."
      )
    } catch (e: CancellationException) {
      throw e
    } catch (e: Exception) {
      Log.e(TAG, "Firebase AI Logic email generation failed", e)
      val msg = e.localizedMessage.orEmpty()
      val isConnectivityFailure =
        !hasNetworkConnectivity(context) ||
          e is UnknownHostException ||
          e is IOException ||
          msg.contains("Unable to resolve host", ignoreCase = true) ||
          msg.contains("network", ignoreCase = true) ||
          msg.contains("Failed to connect", ignoreCase = true)

      val userMessage = if (isConnectivityFailure) {
        "An active internet connection is required to generate emails. Please check your network and try again."
      } else {
        msg.ifBlank { "Failed to generate email via Gemini AI. Please try again." }
      }
      EmailGenerationResult(ok = false, error = userMessage)
    }
  }
}
