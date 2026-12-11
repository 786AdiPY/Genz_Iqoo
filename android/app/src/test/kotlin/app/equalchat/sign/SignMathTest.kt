package app.equalchat.sign

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class SignMathTest {
    private fun frame(t: Long, hand: Boolean): Frame {
        val p = FloatArray(POINTS * 2) { Float.NaN }
        if (hand) for (i in 0 until 21) { p[(SignMath.H1 + i) * 2] = 0.5f; p[(SignMath.H1 + i) * 2 + 1] = 0.5f }
        return Frame(t, p)
    }

    @Test fun rawPointsTrimsHandlessEnds() {
        val frames = (0 until 60).map { frame(it * 33L, it in 20..40) }
        val (data, n) = SignMath.rawPoints(frames)
        assertEquals(n * POINTS * 2, data.size)
        assertTrue("trimmed to the hands (+2 each side)", n in 21..30)
    }

    @Test fun rawPointsCapsAt192() {
        val frames = (0 until 400).map { frame(it * 33L, true) }
        assertEquals(192, SignMath.rawPoints(frames).second)
    }

    @Test fun guessesAreTop3AndNormalised() {
        val labels = listOf("a", "b", "c", "d", "e")
        val probs = floatArrayOf(0.1f, 0.5f, 0.2f, 0.15f, 0.05f)
        val g = SignMath.readGuesses(probs, labels, intArrayOf(0, 1, 2, 3)) // "e" not offered
        assertEquals(listOf("b", "c", "d"), g.map { it.word })
        assertEquals(0.5f / 0.95f, g[0].score, 1e-5f)
    }

    @Test fun sureNeedsHalfAndDoubleTheNext() {
        assertTrue(SignMath.isSure(listOf(Guess("a", 0.6f), Guess("b", 0.3f))))
        assertFalse(SignMath.isSure(listOf(Guess("a", 0.6f), Guess("b", 0.4f))))
        assertFalse(SignMath.isSure(listOf(Guess("a", 0.4f), Guess("b", 0.1f))))
    }

    @Test fun sentence() {
        assertEquals("Hello friend.", SignMath.glossToSentence(listOf("hello", "friend")))
        assertEquals("", SignMath.glossToSentence(emptyList()))
    }
}
