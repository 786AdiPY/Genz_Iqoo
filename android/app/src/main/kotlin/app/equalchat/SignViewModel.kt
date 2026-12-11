package app.equalchat

import android.app.Application
import android.graphics.Bitmap
import android.graphics.Matrix
import android.os.SystemClock
import android.speech.tts.TextToSpeech
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageProxy
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import app.equalchat.sign.Frame
import app.equalchat.sign.Guess
import app.equalchat.sign.SignMath
import app.equalchat.sign.SignModel
import app.equalchat.sign.SignReader
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.util.Locale
import java.util.concurrent.Executors

data class SignUiState(
    val loading: Boolean = true,
    val error: String? = null,
    val hands: Boolean = false,
    val recording: Boolean = false,
    val hint: String = "",
    /** Last reading. When not sure, the person picks one ("Did you sign…?"). */
    val guesses: List<Guess> = emptyList(),
    val needsConfirm: Boolean = false,
    val words: List<String> = emptyList(),
) {
    val sentence: String get() = SignMath.glossToSentence(words)
}

class SignViewModel(app: Application) : AndroidViewModel(app), ImageAnalysis.Analyzer {
    private val _ui = MutableStateFlow(SignUiState())
    val ui: StateFlow<SignUiState> = _ui.asStateFlow()

    /** One thread reads the camera (MediaPipe VIDEO mode needs that); another runs the sign model. */
    val cameraExecutor = Executors.newSingleThreadExecutor()
    private val modelExecutor = Executors.newSingleThreadExecutor()

    @Volatile private var model: SignModel? = null
    private var reader: SignReader? = null
    private var lastFrameAt = 0L
    private var hintAt = 0L
    private var tts: TextToSpeech? = null
    private var ttsReady = false

    init {
        viewModelScope.launch(Dispatchers.Default) {
            runCatching { SignModel.load(app) }
                .onSuccess { m ->
                    model = m
                    reader = SignReader(m, modelExecutor, ::onSign) { hands, rec -> _ui.update { it.copy(hands = hands, recording = rec) } }
                    _ui.update { it.copy(loading = false) }
                }
                .onFailure { e -> _ui.update { it.copy(loading = false, error = e.message ?: e.toString()) } }
        }
        tts = TextToSpeech(app) { status ->
            ttsReady = status == TextToSpeech.SUCCESS
            if (ttsReady) tts?.language = Locale.getDefault()
        }
    }

    /** Called by CameraX for every frame (on [cameraExecutor]). */
    override fun analyze(image: ImageProxy) {
        val m = model
        val r = reader
        try {
            val now = SystemClock.uptimeMillis()
            if (m == null || r == null || now - lastFrameAt < 30) return // ~30 fps is plenty
            lastFrameAt = now
            val bmp = image.toUprightBitmap()
            val (pts, handCount) = m.detect(bmp, now)
            val aspect = bmp.width.toFloat() / bmp.height
            r.step(Frame(now, pts), handCount > 0, aspect)
            if (now - hintAt > 500) { // framing tip, a couple of times a second
                hintAt = now
                val pose = !pts[11 * 2].isNaN()
                val hint = SignMath.framingHint(pts, pose, aspect)
                _ui.update { if (it.hint == hint) it else it.copy(hint = hint) }
            }
        } finally {
            image.close()
        }
    }

    private fun onSign(guesses: List<Guess>) {
        if (guesses.isEmpty()) return
        val sure = SignMath.isSure(guesses)
        _ui.update {
            if (sure) it.copy(guesses = guesses, needsConfirm = false, words = it.words + guesses[0].word)
            else it.copy(guesses = guesses, needsConfirm = true)
        }
    }

    /** The person picked one of the "Did you sign…?" guesses. */
    fun confirm(word: String) = _ui.update { it.copy(words = it.words + word, needsConfirm = false) }
    fun dismissGuess() = _ui.update { it.copy(needsConfirm = false) }
    fun undo() = _ui.update { it.copy(words = it.words.dropLast(1)) }
    fun clear() = _ui.update { it.copy(words = emptyList(), guesses = emptyList(), needsConfirm = false) }

    fun speak() {
        val s = _ui.value.sentence
        if (s.isNotEmpty() && ttsReady) tts?.speak(s, TextToSpeech.QUEUE_FLUSH, null, "sentence")
    }

    override fun onCleared() {
        cameraExecutor.shutdown()
        modelExecutor.shutdown()
        tts?.shutdown()
        modelExecutor.execute { model?.close() }
    }
}

/** CameraX RGBA frame -> bitmap rotated upright (the way the person sees the picture). */
private fun ImageProxy.toUprightBitmap(): Bitmap {
    val bmp = toBitmap()
    val deg = imageInfo.rotationDegrees
    if (deg == 0) return bmp
    return Bitmap.createBitmap(bmp, 0, 0, bmp.width, bmp.height, Matrix().apply { postRotate(deg.toFloat()) }, false)
}
