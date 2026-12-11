package app.equalchat.ui

import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.Preview
import androidx.camera.core.resolutionselector.ResolutionSelector
import androidx.camera.core.resolutionselector.ResolutionStrategy
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import app.equalchat.SignViewModel
import kotlin.math.roundToInt

@Composable
fun SignScreen(vm: SignViewModel) {
    val ui by vm.ui.collectAsStateWithLifecycle()
    var front by remember { mutableStateOf(true) }

    Column(Modifier.fillMaxSize().background(Color(0xFF0F1115)).statusBarsPadding().navigationBarsPadding()) {
        Box(Modifier.weight(1f).fillMaxWidth().padding(12.dp).clip(RoundedCornerShape(20.dp))) {
            CameraPreview(vm, front)
            val status = when {
                ui.error != null -> "Could not load the sign model"
                ui.loading -> "Loading sign model…"
                ui.recording -> "Reading your sign…"
                ui.hands -> "Hands seen. Sign a word."
                else -> "Raise your hands and sign one word"
            }
            Chip(status, if (ui.recording) Color(0xFFE5484D) else Color(0xCC000000), Modifier.align(Alignment.TopStart).padding(12.dp))
            FilledTonalButton(onClick = { front = !front }, modifier = Modifier.align(Alignment.TopEnd).padding(8.dp)) { Text("Flip") }
            if (ui.hint.isNotEmpty()) Chip(ui.hint, Color(0xCC8A5A00), Modifier.align(Alignment.BottomCenter).padding(12.dp))
        }

        Column(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 8.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            ui.error?.let { Text(it, color = MaterialTheme.colorScheme.error) }

            if (ui.needsConfirm) {
                Text("Did you sign…?", style = MaterialTheme.typography.titleMedium, color = Color.White)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    ui.guesses.forEach { g ->
                        Button(onClick = { vm.confirm(g.word) }) { Text("${g.word}  ${(g.score * 100).roundToInt()}%") }
                    }
                    OutlinedButton(onClick = vm::dismissGuess) { Text("None") }
                }
            } else if (ui.guesses.isNotEmpty()) {
                Text(
                    "Heard: " + ui.guesses.joinToString(" · ") { "${it.word} ${(it.score * 100).roundToInt()}%" },
                    style = MaterialTheme.typography.bodyMedium, color = Color(0xFFB8B8C4),
                )
            }

            Text(
                ui.sentence.ifEmpty { "Your signed sentence appears here" },
                style = MaterialTheme.typography.headlineSmall,
                color = if (ui.sentence.isEmpty()) Color(0xFF6B6B7A) else Color.White,
                modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(Color(0xFF1B1E26)).padding(16.dp),
            )
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(onClick = vm::speak, enabled = ui.words.isNotEmpty()) { Text("Say it") }
                OutlinedButton(onClick = vm::undo, enabled = ui.words.isNotEmpty()) { Text("Undo") }
                OutlinedButton(onClick = vm::clear, enabled = ui.words.isNotEmpty()) { Text("Clear") }
            }
        }
    }
}

@Composable
private fun Chip(text: String, bg: Color, modifier: Modifier) {
    Text(text, color = Color.White, style = MaterialTheme.typography.labelLarge,
        modifier = modifier.clip(RoundedCornerShape(50)).background(bg).padding(horizontal = 14.dp, vertical = 8.dp))
}

/** CameraX preview + frame analysis; rebinds when the camera is flipped. */
@Composable
private fun CameraPreview(vm: SignViewModel, front: Boolean) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val previewView = remember { PreviewView(context).apply { scaleType = PreviewView.ScaleType.FILL_CENTER } }

    LaunchedEffect(front) {
        val provider = ProcessCameraProvider.getInstance(context)
        provider.addListener({
            val cameraProvider = provider.get()
            val preview = Preview.Builder().build().also { it.surfaceProvider = previewView.surfaceProvider }
            val analysis = ImageAnalysis.Builder()
                .setResolutionSelector(
                    ResolutionSelector.Builder()
                        .setResolutionStrategy(
                            ResolutionStrategy(android.util.Size(640, 480), ResolutionStrategy.FALLBACK_RULE_CLOSEST_HIGHER_THEN_LOWER),
                        ).build(),
                )
                .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
                .setOutputImageFormat(ImageAnalysis.OUTPUT_IMAGE_FORMAT_RGBA_8888)
                .build()
                .also { it.setAnalyzer(vm.cameraExecutor, vm) }
            val selector = if (front) CameraSelector.DEFAULT_FRONT_CAMERA else CameraSelector.DEFAULT_BACK_CAMERA
            runCatching {
                cameraProvider.unbindAll()
                cameraProvider.bindToLifecycle(lifecycleOwner, selector, preview, analysis)
            }
        }, ContextCompat.getMainExecutor(context))
    }
    AndroidView(factory = { previewView }, modifier = Modifier.fillMaxSize())
}
