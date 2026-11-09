package expo.modules.galleryactions

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.MediaStore
import androidx.activity.result.IntentSenderRequest
import androidx.activity.result.contract.ActivityResultContracts.StartIntentSenderForResult.Companion.ACTION_INTENT_SENDER_REQUEST
import androidx.activity.result.contract.ActivityResultContracts.StartIntentSenderForResult.Companion.EXTRA_INTENT_SENDER_REQUEST
import expo.modules.kotlin.activityresult.AppContextActivityResultContract
import expo.modules.kotlin.providers.AppContextProvider
import java.io.Serializable

data class TrashInput(val uris: List<Uri>, val trashed: Boolean, val permanentlyDelete: Boolean = false) : Serializable

class TrashContract(private val provider: AppContextProvider) : AppContextActivityResultContract<TrashInput, Boolean> {
  override fun createIntent(context: Context, input: TrashInput): Intent {
    check(Build.VERSION.SDK_INT >= Build.VERSION_CODES.R)
    val resolver = provider.appContext.reactContext?.contentResolver ?: error("Galeria indisponível.")
    if (input.permanentlyDelete) {
      for (uri in input.uris) {
        val args = android.os.Bundle().apply { putInt(MediaStore.QUERY_ARG_MATCH_TRASHED, MediaStore.MATCH_INCLUDE) }
        val isTrashed = resolver.query(uri, arrayOf(MediaStore.MediaColumns.IS_TRASHED), args, null)?.use { it.moveToFirst() && it.getInt(0) == 1 } ?: false
        check(isTrashed) { "O arquivo não está mais na Lixeira. Atualize a lista." }
      }
    }
    val request = if (input.permanentlyDelete) MediaStore.createDeleteRequest(resolver, input.uris)
      else MediaStore.createTrashRequest(resolver, input.uris, input.trashed)
    return Intent(ACTION_INTENT_SENDER_REQUEST).putExtra(EXTRA_INTENT_SENDER_REQUEST, IntentSenderRequest.Builder(request.intentSender).build())
  }
  override fun parseResult(input: TrashInput, resultCode: Int, intent: Intent?): Boolean = resultCode == Activity.RESULT_OK
}
