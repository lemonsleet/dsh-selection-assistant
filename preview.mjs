/**
 * Build a visual preview of the real components.
 *
 * This exists because the panel cannot be inspected inside DSH from this machine:
 * the Web surface answers 401 without the process launch token, which is generated
 * in memory and never written to disk. That does not stop a *visual* check — the
 * components are ordinary React, so they can be rendered against the real
 * stylesheet in a plain page and photographed by `agent-browser`.
 *
 * What this proves: layout, spacing, icon legibility, colour, and text hierarchy.
 * What it cannot prove: how the panel positions itself against a live selection, or
 * how the host's own theme tokens resolve inside the real page — the preview
 * supplies fallback values for those.
 *
 * All non-ASCII text is written as `\u` escapes: this file has been mangled twice
 * by a shell that re-encoded it as GBK, and escapes are immune to that.
 *
 * @module @local/dsh-selection-assistant/preview
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as esbuild from 'esbuild'

const ROOT = dirname(fileURLToPath(import.meta.url))
const OUT = join(ROOT, 'preview')

/**
 * Render the English interface instead of Chinese.
 *
 * Set `PREVIEW_LOCALE=en` to build the English variant. Both the panel's own copy
 * and the sample content switch, so the screenshots are a real English UI rather
 * than Chinese text inside English chrome — the market asks for a localized
 * preview, and a half-translated one is worse than none.
 */
const ENGLISH = process.env.PREVIEW_LOCALE === 'en'

/** The states worth photographing, each with the copy a reader would see. */
const SCENES = [
  { id: 'bubble', title: 'selection bubble' },
  { id: 'translate', title: 'translate result' },
  { id: 'explain', title: 'explain result' },
  { id: 'ask-empty', title: 'ask, empty thread' },
  { id: 'loading', title: 'loading' },
  { id: 'thinking', title: 'thinking, no text yet' },
  { id: 'ask-sent', title: 'ask, question sent' },
  { id: 'failed', title: 'failed' },
]

/** Sample copy, escaped so no shell can corrupt it. */
const SAMPLE = {
  // 协调（reconciliation）
  translation: '\u534f\u8c03\uff08reconciliation\uff09',
  // Vue / React 中的术语，指把新旧两棵树对齐的过程。
  note: 'Vue / React \u4e2d\u7684\u672f\u8bed\uff0c\u6307\u628a\u65b0\u65e7\u4e24\u68f5\u6811\u5bf9\u9f50\u7684\u8fc7\u7a0b\u3002',
  // 两棵树的逐层比对，只改真正变化的节点。
  explainLead: '\u4e24\u68f5\u6811\u7684\u9010\u5c42\u6bd4\u5bf9\uff0c\u53ea\u6539\u771f\u6b63\u53d8\u5316\u7684\u8282\u70b9\u3002',
  // 只更新变化的节点，跳过整树重建。
  bullet1: '\u53ea\u66f4\u65b0\u53d8\u5316\u7684\u8282\u70b9\uff0c\u8df3\u8fc7\u6574\u6811\u91cd\u5efa\u3002',
  // 代价随节点数线性增长。
  bullet2: '\u4ee3\u4ef7\u968f\u8282\u70b9\u6570\u7ebf\u6027\u589e\u957f\u3002',
  // 前提是 key 稳定。
  bullet3: '\u524d\u63d0\u662f key \u7a33\u5b9a\u3002',
  // 这里的上下文是什么？
  ask1: '\u8fd9\u91cc\u7684\u4e0a\u4e0b\u6587\u662f\u4ec0\u4e48\uff1f',
  // 有没有反例或边界情况？
  ask2: '\u6709\u6ca1\u6709\u53cd\u4f8b\u6216\u8fb9\u754c\u60c5\u51b5\uff1f',
  // 用一句话讲清楚
  ask3: '\u7528\u4e00\u53e5\u8bdd\u8bb2\u6e05\u695a',
  // The Host's own reason, on its own line, which is what makes a failure
  // diagnosable instead of merely disappointing. The panel already prints its own
  // heading (`t.failedTitle`), so this line must NOT repeat it: `panel.ts` filters
  // a line equal to the heading, and a heading-plus-reason line would be joined
  // back into one run-on sentence.
  failed: '\u4f9b\u5e94\u5546\u4e0d\u652f\u6301\u63a8\u7406\u5f3a\u5ea6 \u201chigh\u201d\uff08UNSUPPORTED_REASONING_EFFORT\uff09',
  // Deliberately present in the state and deliberately absent from the picture:
  // the "thinking" scene proves D-013 — this text must not appear anywhere.
  reasoning: '\u6211\u4eec\u9700\u8981\u5148\u7406\u89e3 reconciliation \u5728 Vue \u91cc\u7684\u542b\u4e49\u2026',
}

/**
 * The same scenes in English.
 *
 * Translating the sample content matters more than translating the chrome: a
 * screenshot with English buttons around Chinese prose still reads as a Chinese
 * product. The subject stays `reconciliation` because the whole point of the
 * translation scene is a term the reader might not know.
 */
const SAMPLE_EN = {
  translation: 'reconciliation',
  note: 'A Vue / React term for lining up the old and new tree.',
  explainLead: 'A level-by-level comparison of two trees that touches only the nodes that actually changed.',
  bullet1: 'Updates just the changed nodes and skips rebuilding the whole tree.',
  bullet2: 'Cost grows linearly with the node count.',
  bullet3: 'It only works when keys are stable.',
  ask1: 'What is the context here?',
  ask2: 'Any counterexamples or edge cases?',
  ask3: 'Explain it in one sentence',
  failed: 'Provider rejects reasoning effort "high" (UNSUPPORTED_REASONING_EFFORT)',
  reasoning: 'We need to understand what reconciliation means in Vue first\u2026',
}

/** The entry that renders every scene into the page. */
const ENTRY = `
import { createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { Bubble } from './src/client/bubble.ts'
import { Panel } from './src/client/panel.ts'
import { zh, en } from './src/client/dictionaries.ts'
import { initialState } from './src/client/machine.ts'

const T = ${JSON.stringify(process.env.PREVIEW_LOCALE === 'en' ? 'en' : 'zh')}
const t = T === 'en' ? en : zh
const SAMPLE = ${JSON.stringify(ENGLISH ? SAMPLE_EN : SAMPLE)}

const anchor = { left: 24, top: 24, maxHeight: 540, origin: '50% 0%', flipped: false, clipped: false }
const bounds = { left: 24, top: 24, right: 300, bottom: 40, width: 276, height: 16 }
const rects = [bounds]
const noop = () => undefined

function base(patch) {
  return {
    ...initialState(),
    phase: 'ready',
    mode: 'translate',
    source: 'reconciliation',
    anchor,
    bounds,
    markRects: rects,
    ...patch,
  }
}

function panel(state) {
  return h(Panel, {
    state,
    t,
    dispatch: noop,
    canQuote: true,
    targetLanguage: 'Chinese',
    onCopy: noop,
    onQuote: noop,
    onRetry: noop,
    onSend: noop,
    onTogglePin: noop,
    onSuggest: noop,
    onStart: noop,
    onConfirmSend: noop,
    onDragStart: noop,
    onMeasure: noop,
  })
}

function scene(id) {
  if (id === 'bubble') {
    // Two identical strips, both planned by the real placeBubble: the same
    // offset from the same passage at two scroll positions is what "the buttons
    // follow the selection" has to look like.
    return h('div', { className: 'follow' },
      h(Bubble, { t, left: 24, top: 24, onPick: noop, canQuote: true, onQuote: noop }),
      h(Bubble, { t, left: 24, top: 96, onPick: noop, canQuote: true, onQuote: noop }))
  }  if (id === 'translate') {
    return panel(base({ answer: SAMPLE.translation + '\\n<<<NOTE>>>' + SAMPLE.note }))
  }
  if (id === 'explain') {
    return panel(base({
      mode: 'explain',
      answer: [SAMPLE.explainLead, '- ' + SAMPLE.bullet1, '- ' + SAMPLE.bullet2, '- ' + SAMPLE.bullet3].join('\\n'),
    }))
  }
  if (id === 'ask-empty') {
    return panel(base({
      mode: 'ask',
      phase: 'idle',
      suggestions: [SAMPLE.ask1, SAMPLE.ask2, SAMPLE.ask3],
    }))
  }
  if (id === 'loading') {
    return panel(base({ phase: 'loading', answer: '', streaming: true }))
  }
  // D-013's two states, which the preview was missing and therefore never
  // checked visually: the model thinking before its first token (the streaming
  // indicator, and no reasoning text anywhere), and a follow-up that has been
  // sent but not answered (the question is already in the thread, with the
  // answer area below it).
  if (id === 'thinking') {
    return panel(base({
      phase: 'ready',
      answer: '',
      reasoning: SAMPLE.reasoning,
      streaming: true,
    }))
  }
  if (id === 'ask-sent') {
    return panel(base({
      mode: 'ask',
      phase: 'loading',
      answer: '',
      pending: SAMPLE.ask1,
      streaming: true,
    }))
  }
  return panel(base({ phase: 'failed', answer: '', failure: SAMPLE.failed, failureCode: 'E_INTERNAL' }))
}

const root = createRoot(document.getElementById('root'))
root.render(h('div', { className: 'stage' },
  ...${JSON.stringify(SCENES)}.map(({ id, title }) => h('section', { key: id, className: 'cell' },
    h('h2', null, title),
    h('div', { className: 'mount', 'data-scene': id }, scene(id))))))
`

/** Fallback values for the host tokens the preview cannot inherit. */
const TOKENS = `
:root {
  --dsw-alias-label-primary: #0f1115;
  --dsw-alias-label-secondary: #61666b;
  --dsw-alias-border-l1: rgba(0,0,0,.08);
  --dsw-alias-border-l2: rgba(0,0,0,.10);
  --dsw-alias-border-l3: rgba(0,0,0,.12);
  --dsw-alias-bg-layer-1: #ffffff;
  --dsw-alias-bg-overlay: #e9ecf2;
  --dsw-specific-menu: #fcfdfe;
  --dsw-alias-interactive-bg-hover: rgba(38,49,72,.06);
  --dsw-alias-interactive-bg-active: rgba(38,49,72,.10);
  --dsw-alias-brand-primary-new-colorprimary-new-color: #4176e6;
  --dsw-alias-state-error-primary: #ef4444;
  --dsw-radius-xs: 4px; --dsw-radius-sm: 8px; --dsw-radius-md: 12px;
  --dsw-shadow-lv1: 0 2px 8px rgba(0,0,0,.06);
  --dsw-shadow-lv2: 0 4px 12px rgba(0,0,0,.08);
  --dsw-font-family: -apple-system, 'Segoe UI', 'Microsoft YaHei', sans-serif;
  --ds-font-family-code: Consolas, monospace;
  --ds-ease-in-out: cubic-bezier(.4,0,.2,1);
  --ds-transition-duration: .2s;
  --ds-transition-duration-fast: .1s;
}
body { margin: 0; background: #eef1f5; font-family: var(--dsw-font-family); }
.stage { display: flex; flex-wrap: wrap; gap: 28px; padding: 28px; align-items: flex-start; }
.cell { display: flex; flex-direction: column; gap: 8px; }
.cell h2 { margin: 0; font-size: 12px; font-weight: 600; color: #6b7078; letter-spacing: .02em; }
.mount { position: relative; min-width: 460px; min-height: 120px; }
/* The components use position: fixed / absolute against a viewport. In the preview
   each scene sits in normal flow so six of them can be compared at once. */
.mount .sa-panel, .mount .sa-bubble { position: static !important; }
`

/**
 * Build the preview page.
 * @returns the written file path.
 */
async function main() {
  await mkdir(OUT, { recursive: true })
  const result = await esbuild.build({
    stdin: { contents: ENTRY, resolveDir: ROOT, loader: 'ts' },
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    target: ['chrome120'],
    jsx: 'automatic',
    logLevel: 'warning',
    charset: 'utf8',
  })
  const js = result.outputFiles[0].text
  const css = await readFile(join(ROOT, 'src', 'client', 'styles.css'), 'utf8')
  const html = `<!doctype html>
<html lang="${ENGLISH ? 'en' : 'zh-CN'}"><head><meta charset="utf-8"><title>selection assistant preview</title>
<style>${TOKENS}</style><style>${css}</style></head>
<body><div id="root"></div><script>${js}</script></body></html>`
  const file = join(OUT, 'index.html')
  await writeFile(file, html, 'utf8')
  return file
}

console.log(await main())
