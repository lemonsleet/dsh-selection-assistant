/**
 * Language sampling by writing system.
 *
 * Deliberately not a statistical language model: this only needs to answer
 * "should the translation go to Chinese or to English", and within the Latin
 * script the answer is the reader's own interface language. Everything finer
 * than that is a guess the reader would have to correct anyway.
 *
 * The counting is script-based for one practical reason: the selection is often
 * one word, and no n-gram model can name the language of a single word. A Han
 * character, however, is unambiguous about the writing system.
 *
 * @module @lemonsleet/dsh-selection-assistant/shared/language
 */

/** A writing system this sampler can distinguish. */
export const SCRIPTS = [
  'Han',
  'Kana',
  'Hangul',
  'Cyrillic',
  'Arabic',
  'Hebrew',
  'Greek',
  'Thai',
  'Devanagari',
  'Latin',
  'Unknown',
] as const

/** One writing system. */
export type Script = (typeof SCRIPTS)[number]

/** Character ranges, most specific first. Kana is tested before Han. */
const RANGES: ReadonlyArray<readonly [Script, RegExp]> = [
  ['Kana', /[\u3040-\u309f\u30a0-\u30ff]/gu],
  ['Hangul', /[\u1100-\u11ff\u3130-\u318f\uac00-\ud7af]/gu],
  ['Han', /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/gu],
  ['Cyrillic', /[\u0400-\u04ff]/gu],
  ['Arabic', /[\u0600-\u06ff\u0750-\u077f]/gu],
  ['Hebrew', /[\u0590-\u05ff]/gu],
  ['Greek', /[\u0370-\u03ff]/gu],
  ['Thai', /[\u0e00-\u0e7f]/gu],
  ['Devanagari', /[\u0900-\u097f]/gu],
  ['Latin', /[A-Za-z\u00c0-\u024f]/gu],
]

/**
 * Sample the dominant writing system of a piece of text.
 *
 * Kana wins over Han because Japanese prose contains Han characters: a text
 * with any kana is Japanese, never Chinese.
 *
 * @param text - the selected text.
 * @returns a script name, or `'Unknown'` when nothing matched.
 */
export function detectScript(text: string): Script {
  if (typeof text !== 'string' || text === '') return 'Unknown'
  const counts = new Map<Script, number>()
  for (const [script, pattern] of RANGES) {
    const matched = text.match(new RegExp(pattern.source, 'gu'))
    if (matched !== null && matched.length > 0) counts.set(script, matched.length)
  }
  if (counts.size === 0) return 'Unknown'
  if (counts.has('Kana')) return 'Kana'
  let best: Script = 'Unknown'
  let bestCount = 0
  for (const [script, count] of counts) {
    if (count > bestCount) {
      best = script
      bestCount = count
    }
  }
  return best
}

/**
 * Name a writing system as a language label a model understands.
 * @param script - a value from {@link detectScript}.
 * @returns a language name, or an empty string when unknown.
 */
export function languageOfScript(script: Script): string {
  switch (script) {
    case 'Han': return 'Chinese'
    case 'Kana': return 'Japanese'
    case 'Hangul': return 'Korean'
    case 'Cyrillic': return 'Russian'
    case 'Arabic': return 'Arabic'
    case 'Hebrew': return 'Hebrew'
    case 'Greek': return 'Greek'
    case 'Thai': return 'Thai'
    case 'Devanagari': return 'Hindi'
    case 'Latin': return 'English'
    default: return ''
  }
}

/**
 * Pick a translation target that is not the source's own language.
 *
 * A Chinese selection translates into the reader's interface language and a
 * non-Chinese one into Chinese; when those collide, the other direction wins.
 *
 * @param source - the sampled source language.
 * @param uiLanguage - the reader's interface language.
 * @returns the language to translate into.
 */
export function defaultTarget(source: string, uiLanguage: string): string {
  const preferred = uiLanguage === 'Chinese' ? 'Chinese' : 'English'
  const fallback = preferred === 'Chinese' ? 'English' : 'Chinese'
  return source === preferred ? fallback : preferred
}
