package app.equalchat.sign

import ai.onnxruntime.OnnxTensor
import ai.onnxruntime.OrtEnvironment
import ai.onnxruntime.OrtSession
import android.content.Context
import android.graphics.Bitmap
import com.google.mediapipe.framework.image.BitmapImageBuilder
import com.google.mediapipe.tasks.core.BaseOptions
import com.google.mediapipe.tasks.core.Delegate
import com.google.mediapipe.tasks.vision.core.RunningMode
import com.google.mediapipe.tasks.vision.handlandmarker.HandLandmarker
import com.google.mediapipe.tasks.vision.poselandmarker.PoseLandmarker
import org.json.JSONArray
import java.nio.FloatBuffer

/** 25 body + 21 per hand. */
const val POINTS = 67

/** One frame's points, x/y interleaved. NaN = not seen. */
class Frame(val t: Long, val pts: FloatArray) // size POINTS * 2

/** MediaPipe hand and pose trackers plus the ONNX sign model (assets/models). */
class SignModel private constructor(
    private val hands: HandLandmarker,
    private val pose: PoseLandmarker,
    private val env: OrtEnvironment,
    private val session: OrtSession,
    val labels: List<String>,
    /** Offered words, as label indices. */
    val allowed: IntArray,
) {
    private var lastTs = 0L

    /** Points in one picture. Single thread only. */
    fun detect(bitmap: Bitmap, tMs: Long): Pair<FloatArray, Int> {
        val ts = if (tMs > lastTs) tMs else lastTs + 1
        lastTs = ts
        val image = BitmapImageBuilder(bitmap).build()
        val hr = hands.detectForVideo(image, ts)
        val pr = pose.detectForVideo(image, ts)

        val body = pr.landmarks().firstOrNull()?.take(25)?.map { floatArrayOf(it.x(), it.y()) }
        val handPts = hr.landmarks().map { h -> h.map { floatArrayOf(it.x(), it.y()) } }
        val (h1, h2) = assign(handPts, body)

        val out = FloatArray(POINTS * 2) { Float.NaN }
        body?.forEachIndexed { i, p -> out[i * 2] = p[0]; out[i * 2 + 1] = p[1] }
        h1?.forEachIndexed { i, p -> out[(25 + i) * 2] = p[0]; out[(25 + i) * 2 + 1] = p[1] }
        h2?.forEachIndexed { i, p -> out[(46 + i) * 2] = p[0]; out[(46 + i) * 2 + 1] = p[1] }
        return out to handPts.size
    }

    /** Hand 1 is nearest body point 15, hand 2 nearest 16. */
    private fun assign(hands: List<List<FloatArray>>, pose: List<FloatArray>?): Pair<List<FloatArray>?, List<FloatArray>?> {
        if (pose == null || pose.size < 17) return hands.getOrNull(0) to hands.getOrNull(1)
        fun d2(a: FloatArray, b: FloatArray) = (a[0] - b[0]) * (a[0] - b[0]) + (a[1] - b[1]) * (a[1] - b[1])
        var h1: List<FloatArray>? = null
        var h2: List<FloatArray>? = null
        for (h in hands) {
            val nearLeft = d2(h[0], pose[15]) <= d2(h[0], pose[16])
            if (nearLeft && h1 == null) h1 = h
            else if (h2 == null) h2 = h
            else if (h1 == null) h1 = h
        }
        return h1 to h2
    }

    /** Word probabilities for one sign. */
    fun probs(frames: List<Frame>, aspect: Float): FloatArray {
        val (data, n) = SignMath.rawPoints(frames)
        val points = OnnxTensor.createTensor(env, FloatBuffer.wrap(data), longArrayOf(1, n.toLong(), POINTS.toLong(), 2))
        val asp = OnnxTensor.createTensor(env, FloatBuffer.wrap(floatArrayOf(aspect)), longArrayOf(1))
        points.use { p ->
            asp.use { a ->
                session.run(mapOf("points" to p, "aspect" to a)).use { res ->
                    val t = res.get("probs").get() as OnnxTensor
                    val buf = t.floatBuffer
                    return FloatArray(buf.remaining()).also { buf.get(it) }
                }
            }
        }
    }

    fun close() {
        hands.close(); pose.close(); session.close()
    }

    companion object {
        fun load(context: Context): SignModel {
            val app = context.applicationContext
            fun landmarkerBase(path: String) =
                BaseOptions.builder().setModelAssetPath(path).setDelegate(Delegate.CPU).build()

            val hands = HandLandmarker.createFromOptions(
                app,
                HandLandmarker.HandLandmarkerOptions.builder()
                    .setBaseOptions(landmarkerBase("models/hand_landmarker.task"))
                    .setRunningMode(RunningMode.VIDEO)
                    .setNumHands(2)
                    .setMinHandDetectionConfidence(0.5f)
                    .setMinTrackingConfidence(0.5f)
                    .build(),
            )
            val pose = PoseLandmarker.createFromOptions(
                app,
                PoseLandmarker.PoseLandmarkerOptions.builder()
                    .setBaseOptions(landmarkerBase("models/pose_landmarker_lite.task"))
                    .setRunningMode(RunningMode.VIDEO)
                    .build(),
            )

            val env = OrtEnvironment.getEnvironment()
            val modelBytes = app.assets.open("models/isl_signs.onnx").use { it.readBytes() }
            val session = env.createSession(modelBytes, OrtSession.SessionOptions().apply { setIntraOpNumThreads(2) })
            check("points" in session.inputNames) { "Unsupported sign model: expected a 'points' input, got ${session.inputNames}" }

            fun strings(path: String) = app.assets.open(path).use { String(it.readBytes()) }.let { s ->
                JSONArray(s).let { a -> List(a.length()) { a.getString(it) } }
            }
            val labels = strings("models/isl_labels.json")
            val vocab = runCatching { strings("models/isl_vocab.json") }.getOrNull()
            val allowed = (if (vocab != null) vocab.map { labels.indexOf(it) }.filter { it >= 0 } else labels.indices.toList()).toIntArray()
            return SignModel(hands, pose, env, session, labels, allowed)
        }
    }
}
