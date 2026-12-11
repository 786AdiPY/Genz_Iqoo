package app.equalchat.sign

import kotlin.math.hypot
import kotlin.math.abs
import kotlin.math.max

/**
 * Watches camera frames and turns each sign into word guesses (port of the SignReader class in src/sign.ts).
 * A sign starts when hands come up and moving, and ends when they drop for a second.
 * Not thread-safe: call [step] from the camera thread only. [onSign] is invoked on [readOn].
 */
class SignReader(
    private val model: SignModel,
    private val readOn: java.util.concurrent.Executor,
    private val onSign: (List<Guess>) -> Unit,
    private val onState: (hands: Boolean, recording: Boolean) -> Unit,
) {
    private var frames = ArrayList<Frame>()
    private var recording = false
    private var lastHands = 0L
    private var seen = 0

    fun step(f: Frame, hasHands: Boolean, aspect: Float) {
        if (hasHands) { lastHands = f.t; seen++ } else seen = 0
        frames.add(f)
        if (!recording) {
            // Keep ~half a second before the movement so the start of the sign isn't cut off.
            if (frames.size > 15) frames = ArrayList(frames.takeLast(15))
            if (seen >= 5 && moving()) recording = true
        } else {
            // A sign ends when the hands are down for a full second, or after 6 s.
            val quiet = f.t - lastHands > 1000
            val tooLong = f.t - frames.first().t > 6000
            if (quiet || tooLong) {
                val sign = frames
                frames = ArrayList()
                recording = false
                val len = sign.last().t - sign.first().t
                if (sign.size >= 10 && len >= 700) readOn.execute { read(sign, aspect) }
            }
        }
        onState(hasHands, recording)
    }

    /** Did a hand move clearly (over a fifth of a shoulder width) in the last few frames, or just come into view? */
    private fun moving(): Boolean {
        val fr = frames.takeLast(8)
        if (fr.size < 2) return false
        val last = fr.last().pts
        val lx = last[11 * 2]; val rx = last[12 * 2]
        val span = if (!lx.isNaN() && !rx.isNaN()) max(0.08f, abs(lx - rx)) else 0.25f
        return fr.dropLast(1).any { f ->
            intArrayOf(SignMath.H1, SignMath.H1 + 8, SignMath.H2, SignMath.H2 + 8).any { k ->
                val ax = f.pts[k * 2]; val ay = f.pts[k * 2 + 1]
                val bx = last[k * 2]; val by = last[k * 2 + 1]
                when {
                    bx.isNaN() -> false
                    ax.isNaN() -> true
                    else -> hypot(ax - bx, ay - by) > 0.2f * span
                }
            }
        }
    }

    private fun read(sign: List<Frame>, aspect: Float) {
        val probs = model.probs(sign, aspect)
        onSign(SignMath.readGuesses(probs, model.labels, model.allowed))
    }
}
