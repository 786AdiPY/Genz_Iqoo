package app.equalchat.sign

import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

data class Guess(val word: String, val score: Float)

/** Pure functions ported from src/sign.ts (no Android types, so they are unit-testable on the JVM). */
object SignMath {
    private const val RAW_FPS = 30
    private const val RAW_MAX = 192
    const val H1 = 25
    const val H2 = 46

    /**
     * Raw points for the v4 model, which does all its own preparation inside the model file: even 30 fps timing
     * (nearest frame, "not seen" stays NaN), drop hand-less frames at the start/end, at most 192 frames.
     */
    fun rawPoints(frames: List<Frame>): Pair<FloatArray, Int> {
        val t0 = frames.first().t
        val n0 = max(1, (((frames.last().t - t0) / 1000.0) * RAW_FPS).roundToInt() + 1)
        var rows = ArrayList<FloatArray>(n0)
        var j = 0
        for (i in 0 until n0) {
            val t = t0 + i * 1000.0 / RAW_FPS
            while (j < frames.size - 1 && abs(frames[j + 1].t - t) <= abs(frames[j].t - t)) j++
            rows.add(frames[j].pts)
        }
        val seen = rows.map { !it[H1 * 2].isNaN() || !it[H2 * 2].isNaN() }
        val first = seen.indexOf(true)
        val last = seen.lastIndexOf(true)
        if (first >= 0) {
            val lo = max(0, first - 2)
            val hi = min(rows.size, last + 3)
            if (hi - lo >= 8) rows = ArrayList(rows.subList(lo, hi))
        }
        if (rows.size > RAW_MAX) {
            rows = ArrayList(List(RAW_MAX) { i -> rows[((i * (rows.size - 1).toDouble()) / (RAW_MAX - 1)).roundToInt()] })
        }
        val data = FloatArray(rows.size * POINTS * 2)
        rows.forEachIndexed { i, r -> System.arraycopy(r, 0, data, i * POINTS * 2, POINTS * 2) }
        return data to rows.size
    }

    /** The model's word probabilities -> best 3 guesses (renormalised over the words the app offers). */
    fun readGuesses(probs: FloatArray, labels: List<String>, ids: IntArray): List<Guess> {
        val sum = ids.sumOf { probs[it].toDouble() }.let { if (it == 0.0) 1.0 else it }
        return ids.map { Guess(labels[it], (probs[it] / sum).toFloat()) }.sortedByDescending { it.score }.take(3)
    }

    /** Sure enough to use a sign without asking: at least 50% and twice the next guess. */
    fun isSure(g: List<Guess>) = g.isNotEmpty() && g[0].score >= 0.5f && (g.size < 2 || g[0].score >= g[1].score * 2)

    /** Signed words (ISL word order, no small words) -> a readable sentence. */
    fun glossToSentence(words: List<String>): String {
        val s = words.joinToString(" ").replace(Regex("\\s+"), " ").trim()
        return if (s.isEmpty()) "" else s.replaceFirstChar { it.uppercase() } + "."
    }

    /**
     * A framing tip for signing, or "" when the picture is fine. Distances are in shoulder widths.
     * [pts] is one frame's points (x/y interleaved), [aspect] = picture width / height.
     */
    fun framingHint(pts: FloatArray, pose: Boolean, aspect: Float): String {
        if (!pose) return "Make sure your head and shoulders are in the picture."
        val lx = pts[11 * 2]; val ly = pts[11 * 2 + 1]; val rx = pts[12 * 2]; val ry = pts[12 * 2 + 1]
        if (!lx.isNaN() && !rx.isNaN()) {
            val w = abs(lx - rx) * aspect
            val y = (ly + ry) / 2
            val noseY = pts[1]
            if (w > 0.65f) return "Move back a little: you are very close, so your hands go out of the picture."
            if ((1 - y) / w < 0.9f) return "Sit back a little so your chest is in the picture. Now your hands leave it when you sign."
            if (!noseY.isNaN() && noseY / w < 0.35f) return "Tilt the phone back a little: your head is at the top edge."
            if (w < 0.12f) return "Come a bit closer: you look small in the picture."
        }
        for (p in 25 until POINTS) {
            val x = pts[p * 2]; val y = pts[p * 2 + 1]
            if (!x.isNaN() && (x < 0.02f || x > 0.98f || y < 0.02f || y > 0.98f)) return "A hand is at the edge of the picture."
        }
        return ""
    }
}
