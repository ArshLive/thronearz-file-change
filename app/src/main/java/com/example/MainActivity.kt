package com.example

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Context
import android.content.Intent
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import android.net.Uri
import android.os.Bundle
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarDuration
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.SnackbarResult
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.viewinterop.AndroidView
import androidx.webkit.WebViewAssetLoader
import com.example.ui.theme.MyApplicationTheme
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject

class MainActivity : ComponentActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    configureAppCheck(this, intent)
    enableEdgeToEdge()
    setContent {
      MyApplicationTheme {
        ThroneArzWebShell(onExitApp = { finish() })
      }
    }
  }
}

private fun hasActiveInternetCapability(context: Context): Boolean {
  val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager ?: return false
  val network = cm.activeNetwork ?: return false
  val caps = cm.getNetworkCapabilities(network) ?: return false
  return caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
}

private const val PREFS_NAME = "thronearz_prefs"
private const val KEY_NETWORK_MODE = "network_mode"

private fun resolveWebCacheMode(context: Context, isOfflineAllowed: Boolean): Int {
  return if (!hasActiveInternetCapability(context) && isOfflineAllowed) {
    WebSettings.LOAD_CACHE_ELSE_NETWORK
  } else {
    WebSettings.LOAD_DEFAULT
  }
}

private class AndroidDownloadBridge(
  private val context: Context,
  private val onSaveRequest: (base64: String, filename: String, mimeType: String) -> Unit,
  private val onShareFileRequest: (base64: String, filename: String, mimeType: String) -> Unit,
  private val onOpenFileRequest: (base64: String, filename: String, mimeType: String) -> Unit,
  private val onClearCacheRequest: () -> Unit,
  private val onThemeModeChange: (isDark: Boolean) -> Unit,
  private val onNetworkModeChange: (isOfflineAllowed: Boolean) -> Unit,
  private val onGenerateEmailRequest: (requestId: String, payloadJson: String) -> Unit,
  private val onCheckGrammarRequest: (requestId: String, payloadJson: String) -> Unit
) {
  @JavascriptInterface
  fun saveFile(base64Data: String, filename: String, mimeType: String) {
    onSaveRequest(base64Data, filename, mimeType)
  }

  @JavascriptInterface
  fun shareFile(base64Data: String, filename: String, mimeType: String) {
    onShareFileRequest(base64Data, filename, mimeType)
  }

  @JavascriptInterface
  fun openFile(base64Data: String, filename: String, mimeType: String) {
    onOpenFileRequest(base64Data, filename, mimeType)
  }

  @JavascriptInterface
  fun clearAppCache() {
    onClearCacheRequest()
  }

  @JavascriptInterface
  fun isNetworkConnected(): Boolean {
    return hasActiveInternetCapability(context)
  }

  @JavascriptInterface
  fun setThemeMode(mode: String) {
    onThemeModeChange(mode == "dark")
  }

  @JavascriptInterface
  fun setNetworkMode(mode: String) {
    val offlineAllowed = mode == "offline-allowed"
    context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
      .edit()
      .putString(KEY_NETWORK_MODE, if (offlineAllowed) "offline-allowed" else "online-only")
      .apply()
    onNetworkModeChange(offlineAllowed)
  }

  @JavascriptInterface
  fun generateEmail(requestId: String, payloadJson: String) {
    onGenerateEmailRequest(requestId, payloadJson)
  }

  @JavascriptInterface
  fun checkGrammar(requestId: String, payloadJson: String) {
    onCheckGrammarRequest(requestId, payloadJson)
  }
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
fun ThroneArzWebShell(onExitApp: () -> Unit) {
  val context = LocalContext.current
  val scope = rememberCoroutineScope()
  val snackbarHostState = remember { SnackbarHostState() }

  var loadProgress by remember { mutableIntStateOf(0) }
  var isWebDarkMode by remember { mutableStateOf(false) }
  var isOfflineAllowedMode by remember {
    mutableStateOf(
      context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        .getString(KEY_NETWORK_MODE, "online-only") == "offline-allowed"
    )
  }
  var webViewRef by remember { mutableStateOf<WebView?>(null) }
  var pendingFileCallback by remember { mutableStateOf<ValueCallback<Array<Uri>>?>(null) }

  val fileChooserLauncher =
    rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
      val callback = pendingFileCallback
      pendingFileCallback = null
      if (callback == null) return@rememberLauncherForActivityResult

      val uris = mutableListOf<Uri>()
      if (result.resultCode == Activity.RESULT_OK && result.data != null) {
        val data = result.data!!
        val clipData = data.clipData
        if (clipData != null) {
          for (i in 0 until clipData.itemCount) {
            clipData.getItemAt(i)?.uri?.let { uris.add(it) }
          }
        } else {
          data.data?.let { uris.add(it) }
        }
      }
      callback.onReceiveValue(uris.toTypedArray())
    }

  DisposableEffect(context, webViewRef) {
    val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
    val callback =
      object : ConnectivityManager.NetworkCallback() {
        private fun notifyWeb() {
          val connected = hasActiveInternetCapability(context)
          scope.launch(Dispatchers.Main) {
            webViewRef?.settings?.cacheMode = resolveWebCacheMode(context, isOfflineAllowedMode)
            webViewRef?.evaluateJavascript(
              "window.onNativeNetworkChange && window.onNativeNetworkChange($connected)",
              null
            )
          }
        }

        override fun onAvailable(network: Network) = notifyWeb()
        override fun onLost(network: Network) = notifyWeb()
        override fun onUnavailable() = notifyWeb()
        override fun onCapabilitiesChanged(network: Network, caps: NetworkCapabilities) = notifyWeb()
      }

    if (cm != null) {
      try {
        val request =
          NetworkRequest.Builder()
            .addCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
            .build()
        cm.registerNetworkCallback(request, callback)
      } catch (_: Exception) {}
    }

    onDispose {
      if (cm != null) {
        try {
          cm.unregisterNetworkCallback(callback)
        } catch (_: Exception) {}
      }
    }
  }

  DisposableEffect(Unit) {
    onDispose {
      webViewRef?.apply {
        stopLoading()
        destroy()
      }
      webViewRef = null
    }
  }

  BackHandler {
    val wv = webViewRef
    if (wv != null) {
      wv.evaluateJavascript("window.handleNativeBack ? window.handleNativeBack() : 'exit'") { raw ->
        val cleaned = raw?.trim('"')
        if (cleaned == "exit") {
          if (wv.canGoBack()) wv.goBack() else onExitApp()
        }
      }
    } else {
      onExitApp()
    }
  }

  Scaffold(
    modifier = Modifier.fillMaxSize(),
    containerColor =
      if (isWebDarkMode) {
        androidx.compose.ui.graphics.Color(0xFF0B1120)
      } else {
        androidx.compose.ui.graphics.Color(0xFFF8FAFC)
      },
    contentWindowInsets = WindowInsets.safeDrawing,
    snackbarHost = { SnackbarHost(hostState = snackbarHostState) }
  ) { innerPadding ->
    Box(modifier = Modifier.fillMaxSize().padding(innerPadding)) {
      AndroidView(
        modifier = Modifier.fillMaxSize().testTag("main_webview"),
        factory = { ctx ->
          val assetLoader =
            WebViewAssetLoader.Builder()
              .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(ctx))
              .build()

          WebView(ctx).apply {
            setBackgroundColor(android.graphics.Color.TRANSPARENT)
            settings.apply {
              javaScriptEnabled = true
              javaScriptCanOpenWindowsAutomatically = true
              domStorageEnabled = true
              allowFileAccess = true
              allowContentAccess = true
              useWideViewPort = true
              loadWithOverviewMode = true
              cacheMode = resolveWebCacheMode(ctx, isOfflineAllowedMode)
              mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
            }

            addJavascriptInterface(
              AndroidDownloadBridge(
                context = context,
                onSaveRequest = { base64, filename, mime ->
                  scope.launch {
                    try {
                      val saved =
                        withContext(Dispatchers.IO) {
                          FileSaver.saveBase64File(context, base64, filename, mime)
                        }
                      val actionResult =
                        snackbarHostState.showSnackbar(
                          message = "Saved ${saved.fileName} to ${saved.locationLabel}",
                          actionLabel = "Share",
                          duration = SnackbarDuration.Long
                        )
                      if (actionResult == SnackbarResult.ActionPerformed) {
                        FileSaver.openShareSheet(context, saved)
                      }
                    } catch (e: Exception) {
                      snackbarHostState.showSnackbar("Save failed: ${e.localizedMessage ?: "error"}")
                    }
                  }
                },
                onShareFileRequest = { base64, filename, mime ->
                  scope.launch {
                    try {
                      val temp =
                        withContext(Dispatchers.IO) {
                          FileSaver.createTempShareResult(context, base64, filename, mime)
                        }
                      FileSaver.openShareSheet(context, temp)
                    } catch (e: Exception) {
                      snackbarHostState.showSnackbar("Share failed: ${e.localizedMessage ?: "error"}")
                    }
                  }
                },
                onOpenFileRequest = { base64, filename, mime ->
                  scope.launch {
                    try {
                      val temp =
                        withContext(Dispatchers.IO) {
                          FileSaver.createTempShareResult(context, base64, filename, mime)
                        }
                      val opened = FileSaver.openWithSystemViewer(context, temp)
                      if (!opened) {
                        val saved =
                          withContext(Dispatchers.IO) {
                            FileSaver.saveBase64File(context, base64, filename, mime)
                          }
                        snackbarHostState.showSnackbar("Saved ${saved.fileName} to ${saved.locationLabel}")
                      }
                    } catch (e: Exception) {
                      snackbarHostState.showSnackbar("Open failed: ${e.localizedMessage ?: "error"}")
                    }
                  }
                },
                onClearCacheRequest = {
                  scope.launch {
                    withContext(Dispatchers.IO) {
                      FileSaver.clearAppCaches(context)
                    }
                    webViewRef?.clearCache(false)
                  }
                },
                onThemeModeChange = { isDark ->
                  scope.launch(Dispatchers.Main) {
                    isWebDarkMode = isDark
                  }
                },
                onNetworkModeChange = { offlineAllowed ->
                  scope.launch(Dispatchers.Main) {
                    isOfflineAllowedMode = offlineAllowed
                    webViewRef?.settings?.cacheMode = resolveWebCacheMode(context, offlineAllowed)
                  }
                },
                onGenerateEmailRequest = { requestId, payloadJson ->
                  scope.launch {
                    val resultJson = withContext(Dispatchers.IO) {
                      try {
                        val payload = JSONObject(payloadJson)
                        val result = GeminiEmailService.generateEmail(
                          context = context,
                          topic = payload.optString("topic", ""),
                          length = payload.optString("length", "Medium"),
                          tone = payload.optString("tone", "Professional"),
                          language = payload.optString("language", "English")
                        )
                        JSONObject().apply {
                          put("requestId", requestId)
                          put("ok", result.ok)
                          put("subject", result.subject)
                          put("body", result.body)
                          put("error", result.error)
                        }.toString()
                      } catch (e: Exception) {
                        JSONObject().apply {
                          put("requestId", requestId)
                          put("ok", false)
                          put("subject", "")
                          put("body", "")
                          put("error", e.localizedMessage ?: "Failed to process email generation request.")
                        }.toString()
                      }
                    }
                    withContext(Dispatchers.Main) {
                      val quoted = JSONObject.quote(resultJson)
                      webViewRef?.evaluateJavascript(
                        "window.onNativeAiEmailResult && window.onNativeAiEmailResult($quoted)",
                        null
                      )
                    }
                  }
                },
                onCheckGrammarRequest = { requestId, payloadJson ->
                  scope.launch {
                    val resultJson = withContext(Dispatchers.IO) {
                      try {
                        val payload = JSONObject(payloadJson)
                        val result = GeminiGrammarService.checkGrammar(
                          context = context,
                          text = payload.optString("text", ""),
                          language = payload.optString("language", "English"),
                          tone = payload.optString("tone", "Professional")
                        )
                        JSONObject().apply {
                          put("requestId", requestId)
                          put("ok", result.ok)
                          put("fixedText", result.fixedText)
                          put("corrections", JSONArray(result.corrections))
                          put("polishedEmail", result.polishedEmail)
                          put("error", result.error)
                        }.toString()
                      } catch (e: Exception) {
                        JSONObject().apply {
                          put("requestId", requestId)
                          put("ok", false)
                          put("fixedText", "")
                          put("corrections", JSONArray())
                          put("polishedEmail", "")
                          put("error", e.localizedMessage ?: "Failed to process grammar check request.")
                        }.toString()
                      }
                    }
                    withContext(Dispatchers.Main) {
                      val quoted = JSONObject.quote(resultJson)
                      webViewRef?.evaluateJavascript(
                        "window.onNativeAiGrammarResult && window.onNativeAiGrammarResult($quoted)",
                        null
                      )
                    }
                  }
                }
              ),
              "AndroidBridge"
            )

            webViewClient =
              object : WebViewClient() {
                override fun shouldInterceptRequest(
                  view: WebView,
                  request: WebResourceRequest
                ): WebResourceResponse? {
                  return assetLoader.shouldInterceptRequest(request.url)
                }

                override fun shouldOverrideUrlLoading(
                  view: WebView,
                  request: WebResourceRequest
                ): Boolean {
                  val uri = request.url ?: return false
                  if (uri.host == "appassets.androidplatform.net") {
                    return false
                  }
                  val scheme = uri.scheme?.lowercase()
                  if (scheme == "http" || scheme == "https") {
                    return try {
                      val intent = Intent(Intent.ACTION_VIEW, uri).apply {
                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                      }
                      view.context.startActivity(intent)
                      true
                    } catch (_: Exception) {
                      false
                    }
                  }
                  return false
                }
              }

            webChromeClient =
              object : WebChromeClient() {
                override fun onProgressChanged(view: WebView?, newProgress: Int) {
                  loadProgress = newProgress
                }

                override fun onShowFileChooser(
                  webView: WebView?,
                  filePathCallback: ValueCallback<Array<Uri>>?,
                  fileChooserParams: FileChooserParams?
                ): Boolean {
                  pendingFileCallback?.onReceiveValue(null)
                  pendingFileCallback = filePathCallback

                  val allowMultiple =
                    fileChooserParams?.mode == FileChooserParams.MODE_OPEN_MULTIPLE
                  val acceptTypes =
                    fileChooserParams?.acceptTypes?.filter { it.isNotBlank() } ?: emptyList()

                  val intent =
                    Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                      addCategory(Intent.CATEGORY_OPENABLE)
                      putExtra(Intent.EXTRA_ALLOW_MULTIPLE, allowMultiple)
                      type =
                        when {
                          acceptTypes.any { it.startsWith("image/") } &&
                            acceptTypes.none { !it.startsWith("image/") } -> "image/*"
                          acceptTypes.any { it.startsWith("video/") } &&
                            acceptTypes.none { !it.startsWith("video/") } -> "video/*"
                          else -> "*/*"
                        }
                    }

                  try {
                    fileChooserLauncher.launch(Intent.createChooser(intent, "Select File"))
                  } catch (_: Exception) {
                    pendingFileCallback?.onReceiveValue(null)
                    pendingFileCallback = null
                    return false
                  }
                  return true
                }
              }

            loadUrl("https://appassets.androidplatform.net/assets/index.html")
            webViewRef = this
          }
        }
      )

      if (loadProgress in 1..99) {
        LinearProgressIndicator(
          progress = { loadProgress / 100f },
          modifier = Modifier.fillMaxWidth()
        )
      }
    }
  }
}
