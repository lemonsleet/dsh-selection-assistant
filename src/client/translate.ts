/**
 * Splitting a translation answer into its two parts.
 *
 * The Host asks the model to emit the translation, then a marker line, then one
 * sentence of context (SPEC §4.0's fourth layer). The answer streams, so the
 * marker can arrive split across two deltas — which would flash a stray `<<<`
 * into the panel if the text were rendered verbatim. This module therefore
 * reports the translation and the note separately, and hides a trailing partial
 * marker until it resolves.
 *
 * Kept pure so the awkward cases are testable: no marker at all, marker only,
 * marker split mid-way, a spaced marker (`<<< NOTE >>>`), and marker twice.
 *
 * @module @lemonsleet/dsh-selection-assistant/client/translate
 */

import { NOTE_MARKER } from '../shared/protocol.ts'

/**
 * Match the marker with arbitrary whitespace between its characters.
 *
 * A model that writes the marker on its own line often inserts spaces around the
 * words (`<<< NOTE >>>`) or breaks it across lines. A literal `indexOf` missed all
 * of those and painted the token straight into the translation — the visible
 * "raw marker" defect. This expression is case-insensitive and whitespace-tolerant
 * on every boundary, so all the common shapes resolve to one split point.
 */
const MARKER_PATTERN = /<\s*<\s*<\s*N\s*O\s*T\s*E\s*>\s*>\s*>/giu

/**
 * The two parts of a translation answer.
 */
export interface TranslationParts {
  /** The translation itself, without the marker or the note. */
  readonly text: string
  /** The one-line context note, or an empty string when the model skipped it. */
  readonly note: string
  /** True once the marker was seen, so the caller knows the answer is complete. */
  readonly separated: boolean
}

/**
 * Strip every marker occurrence from a string.
 * @param text - the string to clean.
 * @returns the string with no marker residue.
 */
function stripMarkers(text: string): string {
  return text.replace(MARKER_PATTERN, '')
}

/**
 * Split an accumulated answer into translation and note.
 *
 * @param raw - everything received from the stream so far.
 * @returns the cleaned translation, the note, and whether the marker was found.
 */
export function splitTranslation(raw: string): TranslationParts {
  if (typeof raw !== 'string' || raw === '') {
    return { text: '', note: '', separated: false }
  }
  // Reset lastIndex: the pattern is global and reused across calls.
  MARKER_PATTERN.lastIndex = 0
  const match = MARKER_PATTERN.exec(raw)
  if (match !== null) {
    const before = raw.slice(0, match.index)
    const after = raw.slice(match.index + match[0].length)
    return {
      text: stripMarkers(before).trimEnd(),
      note: stripMarkers(after).trim(),
      separated: true,
    }
  }
  // No complete marker yet. A trailing fragment of it is almost certainly the
  // start of the real one, so it is held back rather than painted as text.
  return { text: trimPartialMarker(raw), note: '', separated: false }
}

/**
 * Remove a trailing marker fragment still being streamed.
 *
 * Only a proper prefix counts — a complete marker is handled by
 * {@link splitTranslation} — and whitespace between the characters is ignored.
 * This keeps a translation ending in a single `<` intact while hiding `<<<N` as
 * the beginning of the token it is becoming.
 *
 * @param text - the accumulated answer.
 * @returns the text with any trailing partial marker removed.
 */
function trimPartialMarker(text: string): string {
  const stripped = stripMarkers(text.trimEnd())
  if (stripped !== text.trimEnd()) return stripped.trimEnd()
  // A trailing fragment of the exact token is almost certainly the start of a
  // real one; check every proper prefix, longest first, and hide it.
  for (let length = Math.min(NOTE_MARKER.length - 1, stripped.length); length > 0; length -= 1) {
    const suffix = stripped.slice(stripped.length - length)
    if (NOTE_MARKER.startsWith(suffix)) return stripped.slice(0, stripped.length - length).trimEnd()
  }
  return stripped
}
