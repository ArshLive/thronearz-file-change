package com.example

import android.content.Context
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

object GeminiGrammarService {
  private const val TAG = "GeminiGrammarService"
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

  data class GrammarCheckResult(
    val ok: Boolean,
    val fixedText: String = "",
    val corrections: List<String> = emptyList(),
    val polishedEmail: String = "",
    val error: String = ""
  )

  private val grammarSchema = Schema.obj(
    properties = mapOf(
      "fixedText" to Schema.string(
        description = "The input text with spelling, grammar, punctuation, and syntax errors corrected while preserving the original meaning, structure, and length"
      ),
      "corrections" to Schema.array(
        items = Schema.string(description = "Brief one-line note of a key fix made, e.g. '\"recieve\" -> \"receive\" (spelling)'"),
        description = "Short, easy-to-scan list of up to 6 key corrections made; empty array if no errors were found"
      ),
      "polishedEmail" to Schema.string(
        description = "A stronger, clearer, well-structured improved/polished email or message version matching the requested tone and language"
      )
    )
  )

  private val sharedSystemInstruction = content {
    text(
      """
      You are a precise multilingual grammar, spelling, and email polishing assistant.
      Analyze the user's input (which may be a single word, a short phrase, a sentence, or a full email/paragraph) and produce strictly valid JSON matching the schema:
      1. "fixedText": Fix all spelling, grammar, punctuation, capitalization, and syntax mistakes in the requested language while keeping the user's original meaning, wording style, and approximate length intact. If the input is a single word or short phrase, return only the corrected word or phrase. If there are no mistakes, return the input cleanly as-is.
      2. "corrections": Provide a brief, easy-to-scan list of key fixes (up to 6 concise items like '"teh" -> "the" (spelling)' or 'Fixed subject-verb agreement'). Return an empty list [] if no corrections were needed.
      3. "polishedEmail": Provide a stronger, clearer, and more fluent version tailored to the requested tone ("Natural", "Professional", "Polite", or "Direct") and language. If the input is an email or message draft, elevate it into a clean, ready-to-send email. If the input is a short phrase or single word, provide a clear, well-phrased email-ready sentence/expression in that tone.
      4. Language rules:
         - "English": fluent standard English.
         - "Hindi": natural Hindi in Devanagari script (हिंदी).
         - "Hinglish": conversational Hindi-English blend in Latin/Roman script.
         - Other requested languages: fluent native script and natural phrasing for that language.
      5. Never add markdown code fences or commentary outside the JSON object.
      """.trimIndent()
    )
  }

  private fun buildGrammarConfig(level: ThinkingLevel) = generationConfig {
    responseMimeType = "application/json"
    responseSchema = grammarSchema
    maxOutputTokens = 4096
    thinkingConfig = thinkingConfig {
      thinkingLevel = level
    }
  }

  private val primaryModel: GenerativeModel by lazy {
    Firebase.ai.generativeModel(
      modelName = "gemini-4-hydrogen",
      generationConfig = buildGrammarConfig(ThinkingLevel.LOW),
      systemInstruction = sharedSystemInstruction
    )
  }

  private val fallbackModel: GenerativeModel by lazy {
    Firebase.ai.generativeModel(
      modelName = "gemini-3.5-flash-lite",
      generationConfig = buildGrammarConfig(ThinkingLevel.MINIMAL),
      systemInstruction = sharedSystemInstruction
    )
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

  suspend fun checkGrammar(
    context: Context,
    text: String,
    language: String,
    tone: String
  ): GrammarCheckResult {
    val cleanText = text.trim()
    if (cleanText.isEmpty()) {
      return GrammarCheckResult(
        ok = false,
        error = "Please enter a word, phrase, or email text to check."
      )
    }

    if (!GeminiEmailService.hasNetworkConnectivity(context)) {
      return GrammarCheckResult(
        ok = false,
        error = "An active internet connection is required to check grammar and spelling."
      )
    }

    val safeLanguage = language.trim().ifEmpty { "English" }
    val safeTone = tone.trim().ifEmpty { "Professional" }

    val prompt = """
      Check and polish the following text:
      - Target Language: $safeLanguage
      - Tone for Polished Version: $safeTone
      - Input Text:
      $cleanText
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
        return GrammarCheckResult(
          ok = false,
          error = "Gemini returned an empty response. Please try again."
        )
      }

      val parsed = JSONObject(jsonString)
      val fixedText = parsed.optString("fixedText", "").trim()
      val polishedEmail = parsed.optString("polishedEmail", "").trim()
      val correctionsArr = parsed.optJSONArray("corrections")
      val corrections = buildList {
        if (correctionsArr != null) {
          for (i in 0 until correctionsArr.length()) {
            val item = correctionsArr.optString(i, "").trim()
            if (item.isNotEmpty()) add(item)
          }
        }
      }

      if (fixedText.isEmpty() && polishedEmail.isEmpty()) {
        GrammarCheckResult(
          ok = false,
          error = "Could not generate corrected text. Please try again."
        )
      } else {
        GrammarCheckResult(
          ok = true,
          fixedText = fixedText.ifEmpty { cleanText },
          corrections = corrections,
          polishedEmail = polishedEmail.ifEmpty { fixedText.ifEmpty { cleanText } }
        )
      }
    } catch (e: TimeoutCancellationException) {
      Log.e(TAG, "Grammar check timed out after fallback attempt", e)
      GrammarCheckResult(
        ok = false,
        error = "Request timed out. Please check your internet connection and try again."
      )
    } catch (e: CancellationException) {
      throw e
    } catch (e: Exception) {
      Log.e(TAG, "Firebase AI Logic grammar check failed", e)
      val msg = e.localizedMessage.orEmpty()
      val isConnectivityFailure =
        !GeminiEmailService.hasNetworkConnectivity(context) ||
          e is UnknownHostException ||
          e is IOException ||
          msg.contains("Unable to resolve host", ignoreCase = true) ||
          msg.contains("network", ignoreCase = true) ||
          msg.contains("Failed to connect", ignoreCase = true)

      val userMessage = if (isConnectivityFailure) {
        "An active internet connection is required to check grammar and spelling. Please check your network and try again."
      } else {
        msg.ifBlank { "Failed to check grammar via Gemini AI. Please try again." }
      }
      GrammarCheckResult(ok = false, error = userMessage)
    }
  }
}
