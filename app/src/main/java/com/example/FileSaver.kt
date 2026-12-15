package com.example

import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
import androidx.core.content.FileProvider
import java.io.File
import java.io.FileOutputStream

data class SavedFileResult(
  val fileName: String,
  val mimeType: String,
  val shareUri: Uri,
  val locationLabel: String
)

object FileSaver {
  fun saveBase64File(
    context: Context,
    base64Data: String,
    rawFileName: String,
    rawMimeType: String
  ): SavedFileResult {
    val bytes = Base64.decode(base64Data, Base64.DEFAULT)
    val safeName = rawFileName.replace(Regex("[^a-zA-Z0-9._-]"), "_").ifBlank { "file.bin" }
    val mimeType = rawMimeType.ifBlank { guessMimeType(safeName) }

    val sharedDir = File(context.cacheDir, "shared").apply { mkdirs() }
    val cacheFile = File(sharedDir, safeName)
    FileOutputStream(cacheFile).use { it.write(bytes) }
    val shareUri =
      FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", cacheFile)

    var locationLabel = "Downloads"

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      val resolver = context.contentResolver
      val isImage = mimeType.startsWith("image/")
      val collection =
        if (isImage) {
          locationLabel = "Gallery (Pictures)"
          MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
        } else {
          MediaStore.Downloads.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
        }

      val values =
        ContentValues().apply {
          put(MediaStore.MediaColumns.DISPLAY_NAME, safeName)
          put(MediaStore.MediaColumns.MIME_TYPE, mimeType)
          put(
            MediaStore.MediaColumns.RELATIVE_PATH,
            if (isImage) "${Environment.DIRECTORY_PICTURES}/throneArz"
            else "${Environment.DIRECTORY_DOWNLOADS}/throneArz"
          )
          put(MediaStore.MediaColumns.IS_PENDING, 1)
        }

      val itemUri = resolver.insert(collection, values)
      if (itemUri != null) {
        resolver.openOutputStream(itemUri)?.use { out -> out.write(bytes) }
        values.clear()
        values.put(MediaStore.MediaColumns.IS_PENDING, 0)
        resolver.update(itemUri, values, null, null)
      }
    } else {
      val appDownloads = context.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS) ?: context.filesDir
      appDownloads.mkdirs()
      val outFile = File(appDownloads, safeName)
      FileOutputStream(outFile).use { it.write(bytes) }
    }

    return SavedFileResult(
      fileName = safeName,
      mimeType = mimeType,
      shareUri = shareUri,
      locationLabel = locationLabel
    )
  }

  fun openShareSheet(context: Context, result: SavedFileResult) {
    val shareIntent =
      Intent(Intent.ACTION_SEND).apply {
        type = result.mimeType
        putExtra(Intent.EXTRA_STREAM, result.shareUri)
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }
    context.startActivity(Intent.createChooser(shareIntent, "Share ${result.fileName}"))
  }

  fun createTempShareResult(
    context: Context,
    base64Data: String,
    rawFileName: String,
    rawMimeType: String
  ): SavedFileResult {
    val bytes = Base64.decode(base64Data, Base64.DEFAULT)
    val safeName = rawFileName.replace(Regex("[^a-zA-Z0-9._-]"), "_").ifBlank { "file.bin" }
    val mimeType = rawMimeType.ifBlank { guessMimeType(safeName) }
    val sharedDir = File(context.cacheDir, "shared").apply { mkdirs() }
    val cacheFile = File(sharedDir, safeName)
    FileOutputStream(cacheFile).use { it.write(bytes) }
    val shareUri =
      FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", cacheFile)
    return SavedFileResult(
      fileName = safeName,
      mimeType = mimeType,
      shareUri = shareUri,
      locationLabel = "Device Cache"
    )
  }

  fun openWithSystemViewer(context: Context, result: SavedFileResult): Boolean {
    return try {
      val viewIntent =
        Intent(Intent.ACTION_VIEW).apply {
          setDataAndType(result.shareUri, result.mimeType)
          addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
        }
      context.startActivity(Intent.createChooser(viewIntent, "Open ${result.fileName}"))
      true
    } catch (_: Exception) {
      false
    }
  }

  fun clearAppCaches(context: Context) {
    try {
      context.cacheDir?.listFiles()?.forEach { child ->
        child.deleteRecursively()
      }
    } catch (_: Exception) {}
  }

  private fun guessMimeType(name: String): String {
    return when (name.substringAfterLast('.', "").lowercase()) {
      "pdf" -> "application/pdf"
      "jpg", "jpeg" -> "image/jpeg"
      "png" -> "image/png"
      "webp" -> "image/webp"
      "txt", "csv", "json" -> "text/plain"
      "zip" -> "application/zip"
      "docx" -> "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      "xlsx" -> "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      "pptx" -> "application/vnd.openxmlformats-officedocument.presentationml.presentation"
      "mp3" -> "audio/mpeg"
      else -> "application/octet-stream"
    }
  }
}
