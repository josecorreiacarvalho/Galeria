package expo.modules.galleryactions

import android.os.Build
import android.os.Bundle
import android.content.ContentUris
import android.provider.MediaStore
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.activityresult.AppContextActivityResultLauncher
import android.content.ClipData
import android.content.Intent
import android.net.Uri
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class GalleryActionsModule : Module() {
  // GALERIA_RENAME_V1
  private var renamePromise: expo.modules.kotlin.Promise? = null
  private var renameTarget: android.net.Uri? = null
  private var renameFilename: String? = null
  private val renameRequestCode = 41807

  private fun readDisplayName(uri: android.net.Uri): String {
    val resolver = appContext.reactContext?.contentResolver ?: error("Galeria indisponível.")
    return resolver.query(uri, arrayOf("_display_name"), null, null, null)?.use {
      check(it.moveToFirst()) { "Arquivo não encontrado." }
      it.getString(0)
    } ?: error("Arquivo não encontrado.")
  }

  private fun updateDisplayName(uri: android.net.Uri, name: String): String {
    val resolver = appContext.reactContext?.contentResolver ?: error("Galeria indisponível.")
    val values = android.content.ContentValues().apply { put("_display_name", name) }
    check(resolver.update(uri, values, null, null) == 1) { "O Android não confirmou a alteração." }
    return readDisplayName(uri)
  }

  private fun finishRename(accepted: Boolean) {
    val promise = renamePromise ?: return
    val uri = renameTarget
    val name = renameFilename
    renamePromise = null
    renameTarget = null
    renameFilename = null
    try {
      if (!accepted) promise.resolve(null)
      else {
        check(uri != null && name != null) { "Reabra a imagem e tente novamente." }
        promise.resolve(updateDisplayName(uri, name))
      }
    } catch (e: Exception) { promise.reject("ERR_RENAME", e.message, e) }
  }

  private lateinit var trashLauncher: AppContextActivityResultLauncher<TrashInput, Boolean>
  override fun definition() = ModuleDefinition {
    Name("GalleryActions")
    Function("modoSelecao") {
    appContext.currentActivity?.javaClass?.simpleName ==
        "MediaPickerActivity"
}
    AsyncFunction("selecionarMidia") { address: String ->
    val activity = appContext.currentActivity
        ?: error("Galeria indisponível.")

    val uri = Uri.parse(address)

    require(uri.scheme == "content" && uri.authority == "media") {
        "Arquivo inválido."
    }

    val resultado = Intent().apply {
        data = uri
        clipData = ClipData.newRawUri("Galeria", uri)
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    }

    activity.setResult(android.app.Activity.RESULT_OK, resultado)
    activity.finish()
}.runOnQueue(expo.modules.kotlin.functions.Queues.MAIN)
    AsyncFunction("rename") { address: String, requestedName: String, promise: expo.modules.kotlin.Promise ->
      try {
        check(renamePromise == null) { "Já existe uma alteração em andamento." }
        check(Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) { "Renomear requer Android 11 ou superior." }
        val uri = Uri.parse(address)
        require(uri.scheme == "content" && uri.authority == "media") { "Arquivo de mídia inválido." }
        val name = requestedName.trim()
        require(name.isNotEmpty() && name != "." && name != ".." && name.toByteArray(Charsets.UTF_8).size <= 240) { "Nome vazio ou muito comprido." }
        require(name.none { it.code < 32 || it in "\\/:*?\"<>|" }) { "Nome contém caracteres inválidos." }
        val oldName = readDisplayName(uri)
        val extension = oldName.substringAfterLast('.', "")
        require(extension.isEmpty() || name.endsWith(".$extension", ignoreCase = true)) { "Mantenha a extensão original." }
        if (name == oldName) promise.resolve(oldName)
        else {
          try { promise.resolve(updateDisplayName(uri, name)) }
          catch (security: SecurityException) {
            val activity = appContext.currentActivity ?: error("Abra a Galeria para confirmar a alteração.")
            val resolver = appContext.reactContext?.contentResolver ?: error("Galeria indisponível.")
            val request = MediaStore.createWriteRequest(resolver, listOf(uri))
            renamePromise = promise
            renameTarget = uri
            renameFilename = name
            try { activity.startIntentSenderForResult(request.intentSender, renameRequestCode, null, 0, 0, 0) }
            catch (e: Exception) {
              renamePromise = null; renameTarget = null; renameFilename = null
              throw e
            }
          }
        }
      } catch (e: Exception) { promise.reject("ERR_RENAME", e.message, e) }
    }.runOnQueue(expo.modules.kotlin.functions.Queues.MAIN)

    OnActivityResult { _, payload ->
      if (payload.requestCode == renameRequestCode) finishRename(payload.resultCode == android.app.Activity.RESULT_OK)
    }
    OnDestroy {
      renamePromise?.reject("ERR_RENAME", "A Galeria foi encerrada. Reabra o arquivo para conferir o nome.", null)
      renamePromise = null; renameTarget = null; renameFilename = null
    }

    RegisterActivityContracts {
      trashLauncher = registerForActivityResult(TrashContract(this@GalleryActionsModule))
    }
    AsyncFunction("setTrashed") Coroutine { addresses: List<String>, trashed: Boolean ->
      check(Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) { "A Lixeira requer Android 11 ou superior." }
      require(addresses.isNotEmpty() && addresses.size <= 200) { "Selecione de 1 a 200 itens por vez." }
      val uris = addresses.distinct().map { address ->
        Uri.parse(address).also { require(it.scheme == "content" && it.authority == "media") }
      }
      trashLauncher.launch(TrashInput(uris, trashed))
    }
    AsyncFunction("deleteTrashed") Coroutine { addresses: List<String> ->
      check(Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) { "A Lixeira requer Android 11 ou superior." }
      require(addresses.isNotEmpty() && addresses.size <= 200)
      val uris = addresses.distinct().map { address ->
        Uri.parse(address).also { require(it.scheme == "content" && it.authority == "media") }
      }
      trashLauncher.launch(TrashInput(uris, true, true))
    }
    AsyncFunction("listTrashed") { offset: Int ->
      check(Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) { "A Lixeira requer Android 11 ou superior." }
      require(offset >= 0)
      val resolver = appContext.reactContext?.contentResolver ?: error("Galeria indisponível.")
      val projection = arrayOf("_id", "_display_name", "media_type", "width", "height", "duration", "date_added", "date_modified", "volume_name", "date_expires")
      val args = Bundle().apply {
        putInt(MediaStore.QUERY_ARG_MATCH_TRASHED, MediaStore.MATCH_ONLY)
        putString(android.content.ContentResolver.QUERY_ARG_SQL_SELECTION, "media_type IN (1,3)")
        putStringArray(android.content.ContentResolver.QUERY_ARG_SORT_COLUMNS, arrayOf("date_modified", "_id"))
        putInt(android.content.ContentResolver.QUERY_ARG_SORT_DIRECTION, android.content.ContentResolver.QUERY_SORT_DIRECTION_DESCENDING)
        putInt(android.content.ContentResolver.QUERY_ARG_LIMIT, 61)
        putInt(android.content.ContentResolver.QUERY_ARG_OFFSET, offset)
      }
      val rows = mutableListOf<Map<String, Any?>>()
      resolver.query(MediaStore.Files.getContentUri("external"), projection, args, null)?.use { cursor ->
        while (cursor.moveToNext()) {
          val video = cursor.getInt(2) == 3
          val volume = cursor.getString(8) ?: "external"
          val collection = if (video) MediaStore.Video.Media.getContentUri(volume) else MediaStore.Images.Media.getContentUri(volume)
          val uri = ContentUris.withAppendedId(collection, cursor.getLong(0)).toString()
          rows.add(mapOf("id" to uri, "uri" to uri, "filename" to cursor.getString(1), "mediaType" to if (video) "video" else "image",
            "width" to cursor.getInt(3), "height" to cursor.getInt(4), "duration" to cursor.getLong(5) / 1000.0,
            "creationTime" to cursor.getLong(6) * 1000.0, "modificationTime" to cursor.getLong(7) * 1000.0,
            "isFavorite" to false, "expiresAt" to cursor.getLong(9) * 1000.0))
        }
      }
      mapOf("items" to rows.take(60), "hasMore" to (rows.size > 60), "nextOffset" to (offset + minOf(rows.size, 60)))
    }
    AsyncFunction("shareMany") { addresses: List<String>, mimeType: String ->
      val context = appContext.reactContext ?: throw IllegalStateException("Galeria indisponível.")
      require(addresses.isNotEmpty()) { "Selecione fotos ou vídeos." }
      require(mimeType in setOf("image/*", "video/*", "*/*")) { "Tipo de mídia inválido." }
      val uris = ArrayList(addresses.distinct().map { address ->
        val uri = Uri.parse(address)
        require(uri.scheme == "content" && uri.authority == "media") { "Somente arquivos da biblioteca de mídia podem ser compartilhados." }
        context.contentResolver.openAssetFileDescriptor(uri, "r")?.use { }
          ?: throw IllegalStateException("Um dos arquivos não está mais disponível.")
        uri
      })
      val clips = ClipData.newUri(context.contentResolver, "Galeria", uris.first())
      for (index in 1 until uris.size) clips.addItem(ClipData.Item(uris[index]))
      val send = Intent(if (uris.size == 1) Intent.ACTION_SEND else Intent.ACTION_SEND_MULTIPLE).apply {
        type = mimeType
        if (uris.size == 1) putExtra(Intent.EXTRA_STREAM, uris.first())
        else putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris)
        clipData = clips
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }
      context.startActivity(Intent.createChooser(send, "Compartilhar pela Galeria").apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_GRANT_READ_URI_PERMISSION)
      })
    }
  }
}
