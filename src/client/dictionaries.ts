/**
 * Panel copy, keyed by locale.
 *
 * The panel's own strings live here; the plugin's row title and description in
 * `locale/*.json` are separate, because Plugin Manager reads those without
 * activating the plugin.
 *
 * @module @lemonsleet/dsh-selection-assistant/client/dictionaries
 */

/** Locale namespace owned by this plugin. */
export const NS = 'selectionAssistant'

/** The keys the panel asks its translator for. */
export interface Copy {
  title: string
  modes: { translate: string; explain: string; ask: string }
  copy: string
  copied: string
  speak: string
  speakStop: string
  close: string
  pin: string
  unpin: string
  quote: string
  quoted: string
  placeholder: string
  send: string
  retry: string
  emptyTitle: string
  emptyBody: string
  emptyCopy: string
  explainLead: string
  unitWord: string
  unitChar: string
  /**
   * Singular forms, used only when the count is exactly one.
   *
   * English needs them ("1 word", not "1 words"); Chinese does not, so its entries
   * repeat the same character. Kept as two fields rather than a pluralization
   * callback because only one locale has the distinction and a callback would put
   * English grammar rules in the shared machine.
   */
  unitWordOne: string
  unitCharOne: string
  noQuestion: string
  stopped: string
  /**
   * The live "still working" label.
   *
   * Shown instead of the model's reasoning (D-013): the reader needs to know the
   * request is alive, not to read the deliberation. Kept short because it sits in
   * the answer area and pulses next to the text that will replace it.
   */
  streaming: string
  failedTitle: string
  failedKeep: string
  /**
   * The one line that makes a failure diagnosable.
   *
   * The panel used to say "the model was unreachable" and nothing else, which is
   * true of every failure from a missing credential to a rejected control — and
   * therefore useless. This carries the Host's own reason so the reader can tell
   * "no model selected" from "the provider said 401".
   */
  failedDetail: string
  notWritable: string
  truncated: string
  /** Route label above a translation: the answer came from the model. */
  routeAi: string
  /** Metadata shape for a single term, and for a full sentence. */
  shapeTerm: string
  shapeSentence: string
  /** Interface language name, for telling a foreign selection apart. */
  language: string
  /** Accessible name for the selection bubble. */
  bubbleLabel: string
  /** The second look before a very long selection is sent. */
  confirm: { title: string; body: string; send: string; cancel: string }
  /** Empty follow-up thread: one sentence of guidance, never an answer. */
  askHint: string
  /** Questions offered in the empty follow-up thread, by selection kind. */
  suggest: {
    term: readonly string[]
    sentence: readonly string[]
    code: readonly string[]
    foreign: readonly string[]
  }
}

/** Chinese copy. */
export const zh: Copy = {
  title: '划词助手',
  modes: { translate: '翻译', explain: '解释', ask: '追问' },
  copy: '复制',
  copied: '已复制',
  speak: '朗读',
  speakStop: '停止朗读',
  close: '关闭面板',
  pin: '固定面板',
  unpin: '取消固定',
  quote: '引用',
  quoted: '已引用',
  placeholder: '追问这段内容…',
  send: '发送',
  retry: '重试',
  emptyTitle: '没有可分析的内容',
  emptyBody: '先选中一段文字，或直接在下方追问。',
  emptyCopy: '复制选区',
  explainLead: '这段文字里的三件事：',
  unitWord: '词',
  unitChar: '字',
  unitWordOne: '词',
  unitCharOne: '字',
  noQuestion: '先写一个问题。',
  stopped: '已停止，以上是收到的部分。',
  streaming: '正在生成…',
  failedTitle: '这次没连上模型',
  failedKeep: '选区已保留，重试不会丢上下文。',
  failedDetail: '原因',
  notWritable: '当前会话不能插入内容。',
  truncated: '选区太长，只分析了前面一部分。',
  routeAi: 'AI 翻译',
  shapeTerm: '术语',
  shapeSentence: '整句',
  language: 'Chinese',
  bubbleLabel: '对选中文字做什么',
  confirm: {
    title: '这段比较长',
    body: '继续会消耗较多额度。',
    send: '继续',
    cancel: '取消',
  },
  askHint: '选中的内容已作为上下文，直接问就行。',
  suggest: {
    term: ['这里的上下文是什么？', '有没有反例或边界情况？', '用一句话讲清楚'],
    sentence: ['这段的结论是什么？', '换种说法重述', '它假设了什么前提？'],
    code: ['这段代码在做什么？', '为什么会出错？', '怎么改？'],
    foreign: ['这句的准确翻译？', '有没有习语或言外之意？', '换个更自然的说法'],
  },
}

/** English copy. */
export const en: Copy = {
  title: 'Selection assistant',
  modes: { translate: 'Translate', explain: 'Explain', ask: 'Ask' },
  copy: 'Copy',
  copied: 'Copied',
  speak: 'Read aloud',
  speakStop: 'Stop reading',
  close: 'Close panel',
  pin: 'Pin panel',
  unpin: 'Unpin',
  quote: 'Quote',
  quoted: 'Quoted',
  placeholder: 'Ask about this selection…',
  send: 'Send',
  retry: 'Retry',
  emptyTitle: 'Nothing to analyse',
  emptyBody: 'Select some text first, or ask a question below.',
  emptyCopy: 'Copy selection',
  explainLead: 'Three things happen here:',
  unitWord: 'words',
  unitChar: 'chars',
  unitWordOne: 'word',
  unitCharOne: 'char',
  noQuestion: 'Write a question first.',
  stopped: 'Stopped. What arrived is kept above.',
  streaming: 'Generating…',
  failedTitle: 'The model was unreachable',
  failedKeep: 'Your selection is kept; retrying keeps the context.',
  failedDetail: 'Reason',
  notWritable: 'This conversation cannot accept inserted text.',
  truncated: 'The selection was long; only the beginning was analysed.',
  routeAi: 'AI translation',
  shapeTerm: 'term',
  shapeSentence: 'sentence',
  language: 'English',
  bubbleLabel: 'What to do with the selection',
  confirm: {
    title: 'That selection is long',
    body: 'Continuing spends more of your quota.',
    send: 'Continue',
    cancel: 'Cancel',
  },
  askHint: 'Your selection is already the context — just ask.',
  suggest: {
    term: ["What's the context here?", 'Any counterexamples or edge cases?', 'Explain it in one sentence'],
    sentence: ['What is this passage concluding?', 'Rephrase it', 'What does it assume?'],
    code: ['What does this code do?', 'Why is it failing?', 'How do I fix it?'],
    foreign: ['Translate this accurately', 'Any idiom or subtext?', 'A more natural wording'],
  },
}
