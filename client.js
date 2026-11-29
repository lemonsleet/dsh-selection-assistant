/**
 * Browser half of the Selection assistant bundle.
 *
 * GENERATED from src/client by `node build.js` — do not edit by hand.
 *
 * The loader's `require` resolves only the shell's module table, so every
 * relative import in the source is bundled in here and React stays external.
 */
window.__ModuleLoader__.load({
  id: "@lemonsleet/dsh-selection-assistant",
  factory(require) {
    const react = require('react')
    const reactDom = require('react-dom')
    const jsxRuntime = require('react/jsx-runtime')

    "use strict";
    var SelectionAssistantBundle = (() => {
      var __defProp = Object.defineProperty;
      var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
      var __getOwnPropNames = Object.getOwnPropertyNames;
      var __hasOwnProp = Object.prototype.hasOwnProperty;
      var __require = /* @__PURE__ */ ((x) => typeof require !== "undefined" ? require : typeof Proxy !== "undefined" ? new Proxy(x, {
        get: (a, b) => (typeof require !== "undefined" ? require : a)[b]
      }) : x)(function(x) {
        if (typeof require !== "undefined") return require.apply(this, arguments);
        throw Error('Dynamic require of "' + x + '" is not supported');
      });
      var __export = (target, all) => {
        for (var name in all)
          __defProp(target, name, { get: all[name], enumerable: true });
      };
      var __copyProps = (to, from, except, desc) => {
        if (from && typeof from === "object" || typeof from === "function") {
          for (let key of __getOwnPropNames(from))
            if (!__hasOwnProp.call(to, key) && key !== except)
              __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
        }
        return to;
      };
      var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

      // src/client/bundle.ts
      var bundle_exports = {};
      __export(bundle_exports, {
        NATIVE_QUOTE_KEY: () => NATIVE_QUOTE_KEY,
        NS: () => NS,
        TEXT_INTERACTION_SLOT: () => TEXT_INTERACTION_SLOT,
        createAssistant: () => createAssistant,
        dictionaries: () => dictionaries,
        hideNativeQuote: () => hideNativeQuote
      });

      // src/client/index.ts
      var import_react4 = __require("react");
      var import_react_dom = __require("react-dom");

      // src/shared/language.ts
      var RANGES = [
        ["Kana", /[\u3040-\u309f\u30a0-\u30ff]/gu],
        ["Hangul", /[\u1100-\u11ff\u3130-\u318f\uac00-\ud7af]/gu],
        ["Han", /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/gu],
        ["Cyrillic", /[\u0400-\u04ff]/gu],
        ["Arabic", /[\u0600-\u06ff\u0750-\u077f]/gu],
        ["Hebrew", /[\u0590-\u05ff]/gu],
        ["Greek", /[\u0370-\u03ff]/gu],
        ["Thai", /[\u0e00-\u0e7f]/gu],
        ["Devanagari", /[\u0900-\u097f]/gu],
        ["Latin", /[A-Za-z\u00c0-\u024f]/gu]
      ];
      function detectScript(text) {
        if (typeof text !== "string" || text === "") return "Unknown";
        const counts = /* @__PURE__ */ new Map();
        for (const [script, pattern] of RANGES) {
          const matched = text.match(new RegExp(pattern.source, "gu"));
          if (matched !== null && matched.length > 0) counts.set(script, matched.length);
        }
        if (counts.size === 0) return "Unknown";
        if (counts.has("Kana")) return "Kana";
        let best = "Unknown";
        let bestCount = 0;
        for (const [script, count] of counts) {
          if (count > bestCount) {
            best = script;
            bestCount = count;
          }
        }
        return best;
      }
      function languageOfScript(script) {
        switch (script) {
          case "Han":
            return "Chinese";
          case "Kana":
            return "Japanese";
          case "Hangul":
            return "Korean";
          case "Cyrillic":
            return "Russian";
          case "Arabic":
            return "Arabic";
          case "Hebrew":
            return "Hebrew";
          case "Greek":
            return "Greek";
          case "Thai":
            return "Thai";
          case "Devanagari":
            return "Hindi";
          case "Latin":
            return "English";
          default:
            return "";
        }
      }
      function defaultTarget(source, uiLanguage) {
        const preferred = uiLanguage === "Chinese" ? "Chinese" : "English";
        const fallback = preferred === "Chinese" ? "English" : "Chinese";
        return source === preferred ? fallback : preferred;
      }

      // src/shared/protocol.ts
      var RUN_ROUTE = "/api/selection-assistant/run";
      var HEALTH_ROUTE = "/api/selection-assistant/health";
      var MAX_TEXT_CHARS = 4e3;
      var CONFIRM_TEXT_CHARS = 2e3;
      var MAX_CONTEXT_CHARS = 1200;
      var MAX_BODY_BYTES = 256 * 1024;
      var NOTE_MARKER = "<<<NOTE>>>";
      var PANEL_WIDTH = 420;
      var PANEL_MAX_HEIGHT = 540;
      var PANEL_MIN_HEIGHT = 150;
      var PANEL_GAP = 8;
      var PANEL_MARGIN = 12;

      // src/client/api.ts
      function transportOf() {
        const candidate = globalThis.__DSH_TRANSPORT__;
        return candidate !== void 0 && typeof candidate === "object" ? candidate : void 0;
      }
      function send(route, init) {
        const target = route.replace(/^\/+/u, "");
        const transport = transportOf();
        if (typeof transport?.fetch === "function") return transport.fetch(target, init);
        return fetch(target, init);
      }
      function transportContext(route) {
        try {
          const transport = transportOf();
          const base = typeof document === "undefined" ? "-" : document.baseURI;
          const origin = typeof location === "undefined" ? "-" : location.origin;
          return `route=${route} base=${base} origin=${origin} shellTransport=${transport === void 0 ? "absent" : "present"} shellFetch=${typeof transport?.fetch === "function" ? "yes" : "no"}`;
        } catch {
          return `route=${route} (context unavailable)`;
        }
      }
      var FAILURE_TEXT = {
        E_NO_LLM: "The model service is not available in this build.",
        E_NO_MODEL: "No model is selected. Pick one in the composer, then retry.",
        E_AUTH: "The model route rejected its credentials. Check the provider settings.",
        E_RATE_LIMIT: "The model route is rate limiting. Wait a moment, then retry.",
        E_TIMEOUT: "The answer took too long and was stopped.",
        E_EMPTY: "There was nothing to analyse in that selection.",
        E_TOO_LONG: "That selection is too long to analyse at once. Select less.",
        E_TRANSPORT: "The request never reached the Host.",
        E_CLIENT: "The panel could not build that request.",
        E_INTERNAL: "The answer failed. Retrying keeps your selection."
      };
      function failureOf(code, detail, fallback = FAILURE_TEXT.E_INTERNAL) {
        const reason = typeof detail === "string" ? detail.trim() : "";
        const known = code !== void 0 && code in FAILURE_TEXT;
        const base = known ? FAILURE_TEXT[code] : fallback;
        const message = reason === "" ? base : `${base}
    ${reason}`;
        return { message, code: code ?? "E_INTERNAL" };
      }
      async function* readEvents(stream) {
        const reader = stream.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        try {
          for (; ; ) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            let index = buffer.indexOf("\n");
            while (index >= 0) {
              const line = buffer.slice(0, index).trim();
              buffer = buffer.slice(index + 1);
              index = buffer.indexOf("\n");
              if (line === "") continue;
              const event = parseEvent(line);
              if (event !== null) yield event;
            }
          }
          const tail = buffer.trim();
          if (tail !== "") {
            const event = parseEvent(tail);
            if (event !== null) yield event;
          }
        } finally {
          try {
            reader.releaseLock();
          } catch {
          }
        }
      }
      function parseEvent(line) {
        let value;
        try {
          value = JSON.parse(line);
        } catch {
          return null;
        }
        if (value === null || typeof value !== "object") return null;
        const event = value;
        if (event.type === "delta" && typeof event.text === "string") {
          return { type: "delta", text: event.text };
        }
        if (event.type === "reasoning" && typeof event.text === "string") {
          return { type: "reasoning", text: event.text };
        }
        if (event.type === "done") return { type: "done" };
        if (event.type === "error") {
          return {
            type: "error",
            code: typeof event.code === "string" ? event.code : "E_INTERNAL",
            message: typeof event.message === "string" ? event.message : ""
          };
        }
        return null;
      }
      async function runAction(request, onDelta, signal, onReasoning) {
        let response;
        try {
          response = await send(RUN_ROUTE, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(request),
            signal,
            credentials: "same-origin"
          });
        } catch (error) {
          if (signal.aborted) return { ok: false, failure: { message: "Stopped.", code: "stopped" } };
          const detail = messageOf(error);
          return {
            ok: false,
            failure: {
              message: detail === "" ? "the request could not be sent" : `the request could not be sent: ${detail}`,
              code: "E_TRANSPORT"
            },
            transport: transportContext(RUN_ROUTE)
          };
        }
        if (!response.ok) {
          const body = await readJsonSafely(response);
          return { ok: false, failure: failureOf(body?.code, body?.error) };
        }
        if (response.body === null) {
          return { ok: false, failure: failureOf("E_INTERNAL", void 0) };
        }
        let answer = "";
        let reasoning = "";
        try {
          for await (const event of readEvents(response.body)) {
            if (event.type === "reasoning") {
              reasoning += event.text;
              onReasoning?.(reasoning);
              continue;
            }
            if (event.type === "delta") {
              answer += event.text;
              onDelta(answer);
              continue;
            }
            if (event.type === "error") {
              return { ok: false, failure: failureOf(event.code, event.message) };
            }
            return { ok: true, text: answer };
          }
        } catch (error) {
          if (signal.aborted) return { ok: false, failure: { message: "Stopped.", code: "stopped" } };
          return { ok: false, failure: failureOf(void 0, messageOf(error)) };
        }
        return signal.aborted ? { ok: false, failure: { message: "Stopped.", code: "stopped" } } : { ok: false, failure: failureOf("E_INTERNAL", "the answer stream ended early") };
      }
      async function readHealth(signal) {
        try {
          const response = await send(HEALTH_ROUTE, { signal, credentials: "same-origin" });
          if (!response.ok) return null;
          return await response.json();
        } catch {
          return null;
        }
      }
      async function readJsonSafely(response) {
        try {
          const value = await response.json();
          if (value === null || typeof value !== "object") return null;
          const body = value;
          return {
            code: typeof body.code === "string" ? body.code : void 0,
            error: typeof body.error === "string" ? body.error : void 0
          };
        } catch {
          return null;
        }
      }
      function messageOf(error) {
        if (error instanceof Error && error.message !== "") return error.message;
        return "";
      }

      // src/client/cache.ts
      var MAX_ENTRIES = 32;
      function cacheKey(request) {
        return [
          request.action,
          request.text,
          request.question ?? "",
          request.context ?? ""
        ].join("\0");
      }
      var AnswerCache = class {
        entries = /* @__PURE__ */ new Map();
        clock = 0;
        /**
         * Read one answer.
         * @param key - from {@link cacheKey}.
         * @returns the cached text, or undefined on a miss.
         */
        get(key) {
          const hit = this.entries.get(key);
          if (hit === void 0) return void 0;
          this.entries.delete(key);
          this.entries.set(key, { text: hit.text, at: this.clock += 1 });
          return hit.text;
        }
        /**
         * Store one answer, evicting the least recently used when full.
         * @param key - from {@link cacheKey}.
         * @param text - the finished answer.
         */
        set(key, text) {
          if (text === "") return;
          this.entries.delete(key);
          this.entries.set(key, { text, at: this.clock += 1 });
          while (this.entries.size > MAX_ENTRIES) {
            const oldest = this.entries.keys().next();
            if (oldest.done === true) break;
            this.entries.delete(oldest.value);
          }
        }
        /** Forget everything; used when the plugin is disposed. */
        clear() {
          this.entries.clear();
        }
        /** How many answers are held, for the tests and for diagnostics. */
        get size() {
          return this.entries.size;
        }
      };
      var Generation = class {
        current = 0;
        controller = null;
        /** Begin a new generation, aborting whatever the previous one had in flight. */
        begin() {
          this.controller?.abort();
          const next = new AbortController();
          this.controller = next;
          this.current += 1;
          return next.signal;
        }
        /** The generation a caller should carry. */
        get value() {
          return this.current;
        }
        /**
         * Whether a reply still belongs to the live generation.
         * @param generation - the value captured when the request started.
         * @returns true when the reply may be used.
         */
        isCurrent(generation) {
          return generation === this.current;
        }
        /** Abort anything in flight; used on close and on dispose. */
        cancel() {
          this.controller?.abort();
          this.controller = null;
          this.current += 1;
        }
      };

      // src/client/dictionaries.ts
      var NS = "selectionAssistant";
      var zh = {
        title: "划词助手",
        modes: { translate: "翻译", explain: "解释", ask: "追问" },
        copy: "复制",
        copied: "已复制",
        speak: "朗读",
        speakStop: "停止朗读",
        close: "关闭面板",
        pin: "固定面板",
        unpin: "取消固定",
        quote: "引用",
        quoted: "已引用",
        placeholder: "追问这段内容…",
        send: "发送",
        retry: "重试",
        emptyTitle: "没有可分析的内容",
        emptyBody: "先选中一段文字，或直接在下方追问。",
        emptyCopy: "复制选区",
        explainLead: "这段文字里的三件事：",
        unitWord: "词",
        unitChar: "字",
        unitWordOne: "词",
        unitCharOne: "字",
        noQuestion: "先写一个问题。",
        stopped: "已停止，以上是收到的部分。",
        streaming: "正在生成…",
        failedTitle: "这次没连上模型",
        failedKeep: "选区已保留，重试不会丢上下文。",
        failedDetail: "原因",
        notWritable: "当前会话不能插入内容。",
        truncated: "选区太长，只分析了前面一部分。",
        routeAi: "AI 翻译",
        shapeTerm: "术语",
        shapeSentence: "整句",
        language: "Chinese",
        bubbleLabel: "对选中文字做什么",
        confirm: {
          title: "这段比较长",
          body: "继续会消耗较多额度。",
          send: "继续",
          cancel: "取消"
        },
        askHint: "选中的内容已作为上下文，直接问就行。",
        suggest: {
          term: ["这里的上下文是什么？", "有没有反例或边界情况？", "用一句话讲清楚"],
          sentence: ["这段的结论是什么？", "换种说法重述", "它假设了什么前提？"],
          code: ["这段代码在做什么？", "为什么会出错？", "怎么改？"],
          foreign: ["这句的准确翻译？", "有没有习语或言外之意？", "换个更自然的说法"]
        }
      };
      var en = {
        title: "Selection assistant",
        modes: { translate: "Translate", explain: "Explain", ask: "Ask" },
        copy: "Copy",
        copied: "Copied",
        speak: "Read aloud",
        speakStop: "Stop reading",
        close: "Close panel",
        pin: "Pin panel",
        unpin: "Unpin",
        quote: "Quote",
        quoted: "Quoted",
        placeholder: "Ask about this selection…",
        send: "Send",
        retry: "Retry",
        emptyTitle: "Nothing to analyse",
        emptyBody: "Select some text first, or ask a question below.",
        emptyCopy: "Copy selection",
        explainLead: "Three things happen here:",
        unitWord: "words",
        unitChar: "chars",
        unitWordOne: "word",
        unitCharOne: "char",
        noQuestion: "Write a question first.",
        stopped: "Stopped. What arrived is kept above.",
        streaming: "Generating…",
        failedTitle: "The model was unreachable",
        failedKeep: "Your selection is kept; retrying keeps the context.",
        failedDetail: "Reason",
        notWritable: "This conversation cannot accept inserted text.",
        truncated: "The selection was long; only the beginning was analysed.",
        routeAi: "AI translation",
        shapeTerm: "term",
        shapeSentence: "sentence",
        language: "English",
        bubbleLabel: "What to do with the selection",
        confirm: {
          title: "That selection is long",
          body: "Continuing spends more of your quota.",
          send: "Continue",
          cancel: "Cancel"
        },
        askHint: "Your selection is already the context — just ask.",
        suggest: {
          term: ["What's the context here?", "Any counterexamples or edge cases?", "Explain it in one sentence"],
          sentence: ["What is this passage concluding?", "Rephrase it", "What does it assume?"],
          code: ["What does this code do?", "Why is it failing?", "How do I fix it?"],
          foreign: ["Translate this accurately", "Any idiom or subtext?", "A more natural wording"]
        }
      };

      // src/client/machine.ts
      function initialState() {
        return {
          phase: "closed",
          mode: "translate",
          results: {},
          source: "",
          answer: "",
          reasoning: "",
          streaming: false,
          failure: "",
          failureCode: "",
          notice: "",
          question: "",
          pending: "",
          history: [],
          pinned: false,
          dragged: null,
          anchor: null,
          bounds: null,
          markRects: [],
          bubbleSize: null,
          suggestions: null,
          suggesting: false
        };
      }
      function select(state, action) {
        if (action.text === "") return state;
        if (state.pinned) return state;
        return {
          ...initialState(),
          // A completed selection produces the bubble and nothing else. Nothing is
          // requested and no mode is chosen: the reader's click does both (SPEC §12.3).
          phase: "bubble",
          source: action.text,
          streaming: false,
          anchor: action.anchor,
          bounds: action.bounds,
          markRects: action.rects,
          // The strip's own size carries over: its four buttons and their labels are the
          // same for every selection, so re-measuring would only blank it for a frame.
          bubbleSize: state.bubbleSize
        };
      }
      function record(state, patch) {
        const current = state.results[state.mode] ?? {
          phase: "loading",
          answer: "",
          reasoning: "",
          failure: "",
          failureCode: ""
        };
        const next = { ...current, ...patch };
        const results = { ...state.results, [state.mode]: next };
        return {
          ...state,
          results,
          phase: next.phase,
          answer: next.answer,
          reasoning: next.reasoning,
          failure: next.failure,
          failureCode: next.failureCode
        };
      }
      function reduce(state, action) {
        switch (action.type) {
          case "select":
            return select(state, action);
          case "confirm":
            return {
              ...state,
              mode: action.mode,
              notice: "",
              streaming: false,
              phase: "confirm",
              answer: "",
              reasoning: "",
              failure: "",
              failureCode: ""
            };
          case "open":
            return {
              ...state,
              mode: action.mode,
              notice: "",
              streaming: action.mode !== "ask",
              phase: action.mode === "ask" ? "idle" : "loading",
              answer: "",
              reasoning: "",
              failure: "",
              failureCode: "",
              // A fresh open is a fresh session: an in-flight question from the
              // previous one belongs to a thread this panel no longer shows.
              pending: ""
            };
          case "loading":
            if (state.phase === "closed") return state;
            return {
              ...record(state, { phase: "loading", answer: "", reasoning: "", failure: "", failureCode: "" }),
              streaming: true,
              notice: ""
            };
          case "reasoning":
            if (state.phase !== "loading" && state.phase !== "ready") return state;
            return {
              ...record(state, { phase: "ready", reasoning: state.reasoning + action.text }),
              streaming: true
            };
          case "delta":
            if (state.phase !== "loading" && state.phase !== "ready") return state;
            return {
              ...record(state, { phase: "ready", answer: state.answer + action.text }),
              streaming: true
            };
          case "done":
            if (state.phase === "closed") return state;
            return { ...record(state, { phase: "ready" }), streaming: false };
          case "fail": {
            if (state.phase === "closed") return state;
            const restore = state.mode === "ask" && state.pending !== "" ? { question: state.pending, pending: "" } : {};
            return {
              ...record(state, {
                phase: "failed",
                failure: action.message,
                failureCode: action.code
              }),
              ...restore,
              streaming: false
            };
          }
          case "stop": {
            if (state.phase === "closed") return state;
            const restore = state.mode === "ask" && state.pending !== "" ? { question: state.pending, pending: "" } : {};
            return {
              ...record(state, { phase: state.answer === "" ? "failed" : "ready" }),
              ...restore,
              streaming: false
            };
          }
          case "mode": {
            if (state.mode === action.mode) return state;
            const cached = state.results[action.mode];
            const unanswered = cached === void 0 && action.mode !== "ask";
            return {
              ...state,
              mode: action.mode,
              notice: "",
              streaming: unanswered,
              phase: cached?.phase ?? (unanswered ? "loading" : "idle"),
              answer: cached?.answer ?? "",
              reasoning: cached?.reasoning ?? "",
              failure: cached?.failure ?? "",
              failureCode: cached?.failureCode ?? ""
            };
          }
          case "question":
            return { ...state, question: action.text };
          case "asking": {
            const asked = action.question.trim();
            if (asked === "") return state;
            return {
              ...record(state, { phase: "loading", answer: "", reasoning: "", failure: "", failureCode: "" }),
              pending: asked,
              question: "",
              streaming: true,
              notice: ""
            };
          }
          case "pushed": {
            const pushed = {
              ...state,
              history: [...state.history, { question: action.question, answer: action.answer }].slice(-6),
              question: "",
              pending: ""
            };
            return {
              ...record(pushed, { phase: "ready", answer: "", reasoning: "", failure: "", failureCode: "" }),
              streaming: false
            };
          }
          case "notice":
            return { ...state, notice: action.text };
          case "pin":
            return { ...state, pinned: action.pinned };
          case "drag":
            return { ...state, dragged: { left: action.left, top: action.top } };
          case "undrag":
            return state.dragged === null ? state : { ...state, dragged: null };
          case "anchor":
            return { ...state, anchor: action.anchor };
          case "bubble-size": {
            const current = state.bubbleSize;
            if (current !== null && Math.abs(current.width - action.size.width) <= 1 && Math.abs(current.height - action.size.height) <= 1) {
              return state;
            }
            return { ...state, bubbleSize: action.size };
          }
          case "marks": {
            if (sameRects(state.markRects, action.rects)) return state;
            return { ...state, markRects: action.rects };
          }
          case "suggesting":
            return state.suggesting ? state : { ...state, suggesting: true };
          case "suggested":
            return { ...state, suggestions: action.questions, suggesting: false };
          case "suggest-failed":
            return { ...state, suggestions: [], suggesting: false };
          case "empty":
            return {
              ...record(state, { phase: "empty", answer: "", reasoning: "", failure: "", failureCode: "" }),
              streaming: false,
              notice: action.message,
              pending: ""
            };
          case "close":
            if (state.phase === "closed") return state;
            return { ...state, phase: "closed", streaming: false, pinned: false, dragged: null };
          default:
            return state;
        }
      }
      function sameRects(a, b) {
        if (a === b) return true;
        if (a.length !== b.length) return false;
        for (let index = 0; index < a.length; index += 1) {
          const left = a[index];
          const right = b[index];
          if (left === void 0 || right === void 0) return false;
          if (Math.abs(left.left - right.left) > 1 || Math.abs(left.top - right.top) > 1 || Math.abs(left.width - right.width) > 1 || Math.abs(left.height - right.height) > 1) {
            return false;
          }
        }
        return true;
      }
      function isOpen(state) {
        return state.phase !== "closed";
      }
      function showsPanel(state) {
        return isOpen(state) && state.phase !== "bubble";
      }
      function showsBubble(state) {
        return state.phase === "bubble";
      }
      function closesOnOutsidePress(state) {
        return isOpen(state) && !state.pinned;
      }
      function followsSelection(state) {
        return isOpen(state) && !state.pinned && state.dragged === null && state.bounds !== null;
      }
      function countLabel(text, unit) {
        const han = (text.match(/[\u3400-\u4dbf\u4e00-\u9fff]/gu) ?? []).length;
        if (han > 0) return `${han} ${han === 1 ? unit.charOne : unit.char}`;
        const words = text.trim().split(/\s+/u).filter(Boolean).length;
        return `${words} ${words === 1 ? unit.wordOne : unit.word}`;
      }

      // src/client/bubble.ts
      var import_react = __require("react");

      // src/client/icons.ts
      function svg(path, width = 1.4) {
        return `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">` + path + "</svg>";
      }
      function solid(path) {
        return '<svg viewBox="0 0 16 16" fill="currentColor" stroke="none" aria-hidden="true">' + path + "</svg>";
      }
      var ICON_TRANSLATE = svg(
        '<path d="M2 4h6M5 2.5V4M6.6 4c0 2.6-1.8 4.6-4.1 5.6M3.4 6.3c.7 1.4 1.9 2.4 3.3 2.9"/><path d="M9.2 13.5 11.8 7l2.6 6.5M10.2 11.4h3.2"/>'
      );
      var ICON_EXPLAIN = svg(
        '<path d="M8 1.8 9.6 6l4.2 1.6-4.2 1.6L8 13.4 6.4 9.2 2.2 7.6 6.4 6z"/><path d="M12.2 11.4l.6 1.3 1.3.6-1.3.6-.6 1.3-.6-1.3-1.3-.6 1.3-.6z"/>'
      );
      var ICON_ASK = svg(
        '<path d="M13.6 7.6c0 2.8-2.5 5-5.6 5-2 0-3.7-.9-4.7-2.3L2 11.4l.7-2.1a4.6 4.6 0 0 1-.5-1.9c0-2.8 2.5-5 5.6-5s5.8 2.4 5.8 5.2z"/>'
      );
      var ICON_CLOSE = svg('<path d="M4 4l8 8M12 4l-8 8"/>', 1.5);
      var ICON_COPY = svg(
        '<rect x="5.5" y="5.5" width="8" height="8" rx="2"/><path d="M10.5 3.5v-.2a1.8 1.8 0 0 0-1.8-1.8H4.3a1.8 1.8 0 0 0-1.8 1.8v4.4c0 1 .8 1.8 1.8 1.8h.2"/>'
      );
      var ICON_PIN = svg(
        '<path d="M6 2.2h4l-.6 3.3 2.1 1.9v1H4.5v-1l2.1-1.9z"/><path d="M8 8.4v5.4"/>'
      );
      var ICON_SPEAK = svg(
        '<path d="M7.5 2.8 4.4 5.4H2.4v5.2h2l3.1 2.6z"/><path d="M10.2 5.8a3 3 0 0 1 0 4.4M12.2 4a5.6 5.6 0 0 1 0 8"/>'
      );
      var ICON_SEND = svg('<path d="M8 12.8V3.6M4.2 7.2 8 3.4l3.8 3.8"/>', 1.6);
      var ICON_ALERT = svg(
        '<path d="M8 2.8 13.8 13H2.2z"/><path d="M8 6.6v2.9M8 11.3v.1"/>'
      );
      var ICON_QUOTE = solid(
        '<path d="M6.6 3.4C4.3 4.7 3 6.6 3 8.8c0 1.6 1 2.8 2.5 2.8 1.2 0 2.1-.9 2.1-2.1 0-1.1-.8-1.9-1.9-1.9h-.3c.2-1 .9-1.9 2-2.5z"/><path d="M12.8 3.4C10.5 4.7 9.2 6.6 9.2 8.8c0 1.6 1 2.8 2.5 2.8 1.2 0 2.1-.9 2.1-2.1 0-1.1-.8-1.9-1.9-1.9h-.3c.2-1 .9-1.9 2-2.5z"/>'
      );

      // src/client/bubble.ts
      function Bubble(props) {
        const { t, onPick, onQuote, canQuote } = props;
        return (0, import_react.createElement)(
          "div",
          {
            className: "sa-bubble",
            role: "group",
            "aria-label": t.bubbleLabel,
            ref: props.innerRef,
            style: {
              left: `${Math.round(props.left)}px`,
              top: `${Math.round(props.top)}px`,
              visibility: props.hidden === true ? "hidden" : "visible"
            },
            // A press inside the strip is not "the reader clicked elsewhere", so the
            // outside-press dismiss must not see it at all.
            onPointerDown: (event) => event.stopPropagation()
          },
          (0, import_react.createElement)(
            "button",
            {
              type: "button",
              className: "sa-bub-act",
              "aria-label": canQuote ? t.quote : t.notWritable,
              title: canQuote ? t.quote : t.notWritable,
              disabled: !canQuote,
              onClick: onQuote
            },
            (0, import_react.createElement)("span", { dangerouslySetInnerHTML: { __html: ICON_QUOTE } }),
            (0, import_react.createElement)("span", null, t.quote)
          ),
          (0, import_react.createElement)(
            "button",
            {
              type: "button",
              className: "sa-bub-act",
              "aria-label": t.modes.translate,
              title: t.modes.translate,
              onClick: () => onPick("translate")
            },
            (0, import_react.createElement)("span", { dangerouslySetInnerHTML: { __html: ICON_TRANSLATE } }),
            (0, import_react.createElement)("span", null, t.modes.translate)
          ),
          (0, import_react.createElement)(
            "button",
            {
              type: "button",
              className: "sa-bub-act",
              "aria-label": t.modes.explain,
              title: t.modes.explain,
              onClick: () => onPick("explain")
            },
            (0, import_react.createElement)("span", { dangerouslySetInnerHTML: { __html: ICON_EXPLAIN } }),
            (0, import_react.createElement)("span", null, t.modes.explain)
          ),
          (0, import_react.createElement)(
            "button",
            {
              type: "button",
              className: "sa-bub-act",
              "aria-label": t.modes.ask,
              title: t.modes.ask,
              onClick: () => onPick("ask")
            },
            (0, import_react.createElement)("span", { dangerouslySetInnerHTML: { __html: ICON_ASK } }),
            (0, import_react.createElement)("span", null, t.modes.ask)
          )
        );
      }

      // src/client/mark.ts
      var import_react2 = __require("react");
      function Mark({ rects, pinned }) {
        const visible = rects.filter((box) => box.width > 0 && box.height > 0);
        if (visible.length === 0) return null;
        return (0, import_react2.createElement)(
          "div",
          { className: "sa-mark-layer", "aria-hidden": "true" },
          ...visible.map((box, index) => (0, import_react2.createElement)("div", {
            key: index,
            className: "sa-mark",
            "data-pinned": pinned ? "true" : "false",
            style: {
              left: `${Math.round(box.left)}px`,
              top: `${Math.round(box.top)}px`,
              width: `${Math.round(box.width)}px`,
              height: `${Math.round(box.height)}px`
            }
          }))
        );
      }

      // src/client/panel.ts
      var import_react3 = __require("react");

      // src/client/suggest.ts
      var CODE_MARKERS = /[{}();]|=>|\b\w*Error\b|\bat\s+\w+\.|\bthrow\b|\bundefined\b|\bnull\b|\w+Exception\b/u;
      var MAX_TERM_LATIN = 20;
      var MAX_TERM_CJK = 8;
      var HAS_HAN = /[\u3400-\u4dbf\u4e00-\u9fff]/u;
      function suggestKind(text, uiLanguage) {
        const trimmed = typeof text === "string" ? text.trim() : "";
        if (trimmed === "") return null;
        if (CODE_MARKERS.test(trimmed)) return "code";
        const isHan = HAS_HAN.test(trimmed);
        const termLimit = isHan ? MAX_TERM_CJK : MAX_TERM_LATIN;
        if (!/\s/u.test(trimmed) && trimmed.length <= termLimit) return "term";
        const uiIsChinese = /^zh/iu.test(uiLanguage) || uiLanguage === "Chinese";
        if (isHan !== uiIsChinese) return "foreign";
        return "sentence";
      }
      var MAX_SUGGESTIONS = 3;
      function parseSuggestions(answer) {
        if (typeof answer !== "string" || answer.trim() === "") return [];
        const lines = answer.split("\n").map((line) => line.trim()).map((line) => line.replace(/^(?:[-*•]|\d+[.)])\s*/u, "").trim()).filter((line) => line !== "");
        const questions = [];
        for (const line of lines) {
          if (!/[?？]/u.test(line)) continue;
          if (questions.includes(line)) continue;
          questions.push(line);
          if (questions.length === MAX_SUGGESTIONS) break;
        }
        return questions;
      }

      // src/client/text.ts
      var PAIRS = [
        ["；", ";"],
        ["，", ","],
        ["。", "."],
        ["：", ":"],
        ["！", "!"],
        ["？", "?"]
      ];
      function collapseDoubledPunctuation(text) {
        let out = text;
        for (const [wide, narrow] of PAIRS) {
          const escapedWide = wide.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
          const escapedNarrow = narrow.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
          const run = new RegExp(`(?:${escapedWide}|${escapedNarrow}){2,}`, "gu");
          out = out.replace(run, (match) => match.includes(wide) ? wide : match);
        }
        return out;
      }
      function separateClauses(text) {
        return text.replace(/\s*[;；]\s*(?=\S)/gu, "\n").replace(/\n{3,}/gu, "\n\n");
      }
      function tidyAnswer(text, options = {}) {
        if (typeof text !== "string" || text === "") return "";
        const collapsed = text.split("\n").map(collapseDoubledPunctuation).join("\n");
        return options.lines === true ? separateClauses(collapsed) : collapsed;
      }

      // src/client/translate.ts
      var MARKER_PATTERN = /<\s*<\s*<\s*N\s*O\s*T\s*E\s*>\s*>\s*>/giu;
      function stripMarkers(text) {
        return text.replace(MARKER_PATTERN, "");
      }
      function splitTranslation(raw) {
        if (typeof raw !== "string" || raw === "") {
          return { text: "", note: "", separated: false };
        }
        MARKER_PATTERN.lastIndex = 0;
        const match = MARKER_PATTERN.exec(raw);
        if (match !== null) {
          const before = raw.slice(0, match.index);
          const after = raw.slice(match.index + match[0].length);
          return {
            text: stripMarkers(before).trimEnd(),
            note: stripMarkers(after).trim(),
            separated: true
          };
        }
        return { text: trimPartialMarker(raw), note: "", separated: false };
      }
      function trimPartialMarker(text) {
        const stripped = stripMarkers(text.trimEnd());
        if (stripped !== text.trimEnd()) return stripped.trimEnd();
        for (let length = Math.min(NOTE_MARKER.length - 1, stripped.length); length > 0; length -= 1) {
          const suffix = stripped.slice(stripped.length - length);
          if (NOTE_MARKER.startsWith(suffix)) return stripped.slice(0, stripped.length - length).trimEnd();
        }
        return stripped;
      }

      // src/client/panel.ts
      var MODES = [
        { mode: "translate", icon: ICON_TRANSLATE, label: "translate" },
        { mode: "explain", icon: ICON_EXPLAIN, label: "explain" },
        { mode: "ask", icon: ICON_ASK, label: "ask" }
      ];
      function Panel(props) {
        const { state, t, dispatch, canQuote } = props;
        const root = (0, import_react3.useRef)(null);
        const input = (0, import_react3.useRef)(null);
        const body = (0, import_react3.useRef)(null);
        const [speaking, setSpeaking] = (0, import_react3.useState)(false);
        (0, import_react3.useEffect)(() => {
          if (root.current !== null) props.onMeasure(root.current);
        });
        (0, import_react3.useEffect)(() => {
          root.current?.focus({ preventScroll: true });
        }, []);
        (0, import_react3.useEffect)(() => {
          if (state.mode === "ask" && state.phase !== "empty") {
            input.current?.focus({ preventScroll: true });
          }
        }, [state.mode, state.phase]);
        (0, import_react3.useEffect)(() => {
          if (!state.streaming) return;
          const node = body.current;
          if (node !== null) node.scrollTop = node.scrollHeight;
        }, [state.answer, state.streaming, state.history.length]);
        const heading = (0, import_react3.useRef)(null);
        const speak = (0, import_react3.useCallback)(() => {
          const synth = typeof window !== "undefined" ? window.speechSynthesis : void 0;
          if (synth === void 0) return;
          if (speaking) {
            synth.cancel();
            setSpeaking(false);
            return;
          }
          const text = state.answer !== "" ? state.answer : state.source;
          if (text === "") return;
          const utterance = new SpeechSynthesisUtterance(text);
          utterance.onend = () => setSpeaking(false);
          utterance.onerror = () => setSpeaking(false);
          synth.cancel();
          synth.speak(utterance);
          setSpeaking(true);
          heading.current = null;
        }, [speaking, state.answer, state.source]);
        (0, import_react3.useEffect)(() => {
          if (state.phase !== "closed" || !speaking) return;
          window.speechSynthesis?.cancel();
          setSpeaking(false);
        }, [state.phase, speaking]);
        (0, import_react3.useEffect)(() => () => {
          window.speechSynthesis?.cancel();
        }, []);
        const onKeyDown = (0, import_react3.useCallback)((event) => {
          if (event.key === "Escape") {
            event.stopPropagation();
            dispatch({ type: "close" });
            return;
          }
          if (event.key === "Tab") {
            trap(event, root.current);
            return;
          }
          const target = event.target;
          if (target instanceof HTMLTextAreaElement) return;
          if (event.key === "1") dispatch({ type: "mode", mode: "translate" });
          if (event.key === "2") dispatch({ type: "mode", mode: "explain" });
          if (event.key === "3") dispatch({ type: "mode", mode: "ask" });
        }, [dispatch]);
        const busy = state.streaming;
        const askThread = state.mode === "ask" && (state.history.length > 0 || state.pending !== "" || state.answer !== "" || busy);
        const hasAnswer = state.answer !== "" || askThread;
        const thinking = busy && state.answer === "" && (state.phase === "ready" || state.phase === "loading" && state.pending !== "");
        const speech = typeof window !== "undefined" && "speechSynthesis" in window;
        return (0, import_react3.createElement)(
          "div",
          {
            ref: root,
            className: "sa-panel",
            role: "dialog",
            "aria-modal": "false",
            "aria-label": t.title,
            tabIndex: -1,
            "data-closing": state.phase === "closed" ? "true" : "false",
            style: styleOf(state),
            onKeyDown
          },
          // The drag handle spans the header's top edge but stays out of the way of
          // the mode buttons: pressing a button must never start a drag.
          (0, import_react3.createElement)("div", {
            className: "sa-grip",
            "aria-hidden": "true",
            onPointerDown: (event) => props.onDragStart({
              clientX: event.clientX,
              clientY: event.clientY,
              button: event.button,
              target: event.target
            })
          }),
          (0, import_react3.createElement)(
            "div",
            { className: "sa-head" },
            (0, import_react3.createElement)(
              "div",
              { className: "sa-modes", role: "tablist", "aria-label": t.title },
              ...MODES.map(({ mode, icon, label }) => (0, import_react3.createElement)("button", {
                key: mode,
                type: "button",
                className: "sa-mode",
                role: "tab",
                "aria-selected": state.mode === mode ? "true" : "false",
                title: t.modes[label],
                onClick: () => dispatch({ type: "mode", mode })
              }, (0, import_react3.createElement)("span", { dangerouslySetInnerHTML: { __html: icon } }), (0, import_react3.createElement)("span", null, t.modes[label])))
            ),
            (0, import_react3.createElement)(
              "div",
              { className: "sa-head-end" },
              (0, import_react3.createElement)("button", {
                type: "button",
                className: "sa-icon",
                "aria-pressed": state.pinned ? "true" : "false",
                "aria-label": state.pinned ? t.unpin : t.pin,
                title: state.pinned ? t.unpin : t.pin,
                onClick: props.onTogglePin
              }, (0, import_react3.createElement)("span", { dangerouslySetInnerHTML: { __html: ICON_PIN } })),
              (0, import_react3.createElement)("button", {
                type: "button",
                className: "sa-icon",
                "aria-label": t.close,
                title: t.close,
                onClick: () => dispatch({ type: "close" })
              }, (0, import_react3.createElement)("span", { dangerouslySetInnerHTML: { __html: ICON_CLOSE } }))
            )
          ),
          (0, import_react3.createElement)(
            "div",
            { className: "sa-source" },
            (0, import_react3.createElement)(
              "div",
              { className: "sa-source-text", title: state.source },
              (0, import_react3.createElement)("mark", null, state.source)
            ),
            (0, import_react3.createElement)("span", { className: "sa-chip" }, countLabel(state.source, { word: t.unitWord, char: t.unitChar, wordOne: t.unitWordOne, charOne: t.unitCharOne }))
          ),
          (0, import_react3.createElement)("div", { className: "sa-body", tabIndex: -1, ref: body }, ...bodyOf(props, busy, hasAnswer, thinking)),
          (0, import_react3.createElement)(
            "div",
            { className: "sa-foot" },
            speech ? (0, import_react3.createElement)("button", {
              type: "button",
              className: "sa-btn",
              title: speaking ? t.speakStop : t.speak,
              disabled: state.answer === "" && state.source === "",
              onClick: speak
            }, (0, import_react3.createElement)("span", { dangerouslySetInnerHTML: { __html: ICON_SPEAK } }), (0, import_react3.createElement)("span", null, t.speak)) : null,
            (0, import_react3.createElement)("button", {
              type: "button",
              className: "sa-btn",
              disabled: state.answer === "",
              onClick: () => props.onCopy(state.answer)
            }, (0, import_react3.createElement)("span", { dangerouslySetInnerHTML: { __html: ICON_COPY } }), (0, import_react3.createElement)("span", null, t.copy)),
            (0, import_react3.createElement)("button", {
              type: "button",
              className: "sa-btn",
              disabled: !canQuote || state.source === "",
              title: canQuote ? t.quote : t.notWritable,
              onClick: props.onQuote
            }, (0, import_react3.createElement)("span", { dangerouslySetInnerHTML: { __html: ICON_QUOTE } }), (0, import_react3.createElement)("span", null, t.quote)),
            (0, import_react3.createElement)("div", { className: "sa-spacer" }),
            (0, import_react3.createElement)("button", {
              type: "button",
              className: "sa-btn",
              "data-accent": "true",
              onClick: () => dispatch({ type: "mode", mode: "ask" })
            }, (0, import_react3.createElement)("span", { dangerouslySetInnerHTML: { __html: ICON_ASK } }), (0, import_react3.createElement)("span", null, t.modes.ask))
          ),
          state.mode === "ask" ? (0, import_react3.createElement)(
            "div",
            { className: "sa-ask" },
            (0, import_react3.createElement)("textarea", {
              ref: input,
              rows: 1,
              maxLength: 500,
              placeholder: t.placeholder,
              value: state.question,
              onChange: (event) => dispatch({
                type: "question",
                text: event.currentTarget.value
              }),
              onKeyDown: (event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  props.onSend();
                }
              }
            }),
            (0, import_react3.createElement)("button", {
              type: "button",
              className: "sa-send",
              "aria-label": t.send,
              title: t.send,
              disabled: busy,
              onClick: props.onSend
            }, (0, import_react3.createElement)("span", { dangerouslySetInnerHTML: { __html: ICON_SEND } }))
          ) : null
        );
      }
      function bodyOf(props, busy, hasAnswer, thinking) {
        const { state, t, dispatch } = props;
        if (state.phase === "empty") {
          return [(0, import_react3.createElement)(
            "div",
            { key: "empty", className: "sa-empty" },
            (0, import_react3.createElement)("h4", null, t.emptyTitle),
            (0, import_react3.createElement)("p", null, t.emptyBody),
            (0, import_react3.createElement)(
              "div",
              { className: "sa-empty-acts" },
              (0, import_react3.createElement)("button", {
                type: "button",
                className: "sa-btn",
                onClick: () => props.onCopy(state.source)
              }, (0, import_react3.createElement)("span", { dangerouslySetInnerHTML: { __html: ICON_COPY } }), (0, import_react3.createElement)("span", null, t.emptyCopy)),
              (0, import_react3.createElement)("button", {
                type: "button",
                className: "sa-btn",
                "data-accent": "true",
                onClick: () => dispatch({ type: "mode", mode: "ask" })
              }, (0, import_react3.createElement)("span", { dangerouslySetInnerHTML: { __html: ICON_ASK } }), (0, import_react3.createElement)("span", null, t.modes.ask))
            )
          )];
        }
        if (state.phase === "confirm") {
          const size = countLabel(state.source, { word: t.unitWord, char: t.unitChar, wordOne: t.unitWordOne, charOne: t.unitCharOne });
          return [
            (0, import_react3.createElement)(
              "div",
              { key: "confirm", className: "sa-confirm" },
              (0, import_react3.createElement)("p", { className: "sa-confirm-title" }, t.confirm.title),
              (0, import_react3.createElement)("p", { className: "sa-confirm-body" }, `${state.source.length} ${t.unitChar} · ${size} · ${t.confirm.body}`),
              (0, import_react3.createElement)(
                "div",
                { className: "sa-confirm-acts" },
                (0, import_react3.createElement)("button", {
                  type: "button",
                  className: "sa-retry",
                  onClick: () => props.onConfirmSend(state.mode)
                }, t.confirm.send),
                (0, import_react3.createElement)("button", {
                  type: "button",
                  className: "sa-btn",
                  onClick: () => dispatch({ type: "close" })
                }, t.confirm.cancel)
              )
            )
          ];
        }
        if (state.phase === "failed") {
          const lines = state.failure.split("\n").map((line) => line.trim()).filter((line) => line !== "" && line !== t.failedTitle);
          return [
            (0, import_react3.createElement)(
              "div",
              { key: "err", className: "sa-error", role: "alert" },
              (0, import_react3.createElement)("span", { dangerouslySetInnerHTML: { __html: ICON_ALERT } }),
              (0, import_react3.createElement)(
                "div",
                { className: "sa-error-body" },
                (0, import_react3.createElement)("p", null, t.failedTitle),
                lines.length === 0 ? null : (0, import_react3.createElement)(
                  "p",
                  { className: "sa-error-reason" },
                  (0, import_react3.createElement)("span", { className: "sa-error-label" }, `${t.failedDetail}：`),
                  lines.join(" ")
                ),
                (0, import_react3.createElement)("p", { className: "sa-error-keep" }, t.failedKeep)
              )
            ),
            (0, import_react3.createElement)(
              "div",
              { key: "retry", style: { marginTop: "10px", display: "flex", gap: "6px" } },
              (0, import_react3.createElement)("button", { type: "button", className: "sa-retry", onClick: props.onRetry }, t.retry)
            )
          ];
        }
        const blocks = [];
        if (state.phase === "loading" && !hasAnswer && !thinking) {
          blocks.push((0, import_react3.createElement)("div", { key: "skel", className: "sa-skeleton" }, (0, import_react3.createElement)("i"), (0, import_react3.createElement)("i"), (0, import_react3.createElement)("i")));
        }
        if (thinking && state.mode !== "ask") {
          blocks.push((0, import_react3.createElement)(Streaming, { key: "thinking", label: t.streaming }));
        }
        if (state.mode === "ask" && state.history.length === 0 && !hasAnswer && !busy && !thinking) {
          blocks.push(...emptyAskBlocks(props));
        }
        if (hasAnswer) {
          if (state.mode === "translate") {
            blocks.push(...translateBlocks(state.answer, busy, t, props.targetLanguage));
          } else if (state.mode === "explain") {
            blocks.push(...explainBlocks(state.answer, t, busy));
          } else {
            blocks.push((0, import_react3.createElement)(
              "div",
              { key: "answer", className: "sa-thread" },
              ...state.history.flatMap((turn, index) => [
                (0, import_react3.createElement)("div", { key: `q${index}`, className: "sa-q" }, turn.question),
                (0, import_react3.createElement)("p", { key: `a${index}`, className: "sa-a" }, turn.answer)
              ]),
              state.pending === "" ? null : (0, import_react3.createElement)("div", { key: "q-live", className: "sa-q" }, state.pending),
              // The answer area appears with the question, not with the first token:
              // an empty column under the reader's bubble is what makes the wait read
              // as "the agent is working" instead of "nothing happened".
              state.pending !== "" || state.answer !== "" || busy ? (0, import_react3.createElement)(
                "p",
                { key: "a", className: "sa-a" },
                state.answer === "" ? null : tidyAnswer(state.answer),
                busy && state.answer !== "" ? (0, import_react3.createElement)("span", { className: "sa-caret" }) : null,
                busy && state.answer === "" ? (0, import_react3.createElement)(Streaming, { label: t.streaming }) : null
              ) : null
            ));
          }
        }
        if (state.notice !== "") {
          blocks.push((0, import_react3.createElement)("p", { key: "notice", className: "sa-note" }, state.notice));
        }
        return blocks;
      }
      function Streaming(props) {
        return (0, import_react3.createElement)(
          "span",
          { className: "sa-live", role: "status", "aria-live": "polite" },
          (0, import_react3.createElement)("span", { className: "sa-live-dots", "aria-hidden": "true" }, (0, import_react3.createElement)("i"), (0, import_react3.createElement)("i"), (0, import_react3.createElement)("i")),
          (0, import_react3.createElement)("span", { className: "sa-live-label" }, props.label)
        );
      }
      function translateBlocks(answer, busy, t, targetLanguage) {
        const parts = splitTranslation(answer);
        const text = tidyAnswer(parts.text, { lines: true });
        const note = tidyAnswer(parts.note);
        const cjk = /[\u3400-\u4dbf\u4e00-\u9fff]/u.test(text);
        const meta = translationMeta(text, t, targetLanguage);
        const blocks = [
          (0, import_react3.createElement)(
            "div",
            { key: "route", className: "sa-trans-head" },
            (0, import_react3.createElement)("span", null, t.routeAi)
          ),
          (0, import_react3.createElement)("p", {
            key: "answer",
            className: "sa-trans",
            "data-cjk": cjk ? "true" : "false"
          }, text, busy && !parts.separated ? (0, import_react3.createElement)("span", { className: "sa-caret" }) : null)
        ];
        if (meta !== "") blocks.push((0, import_react3.createElement)("p", { key: "meta", className: "sa-trans-meta" }, meta));
        if (note !== "") blocks.push((0, import_react3.createElement)("p", { key: "note", className: "sa-trans-note" }, note));
        return blocks;
      }
      function translationMeta(text, t, targetLanguage) {
        const trimmed = text.trim();
        if (trimmed === "") return "";
        const shape = /\s/u.test(trimmed) || trimmed.length > 20 ? t.shapeSentence : t.shapeTerm;
        const size = countLabel(trimmed, {
          word: t.unitWord,
          char: t.unitChar,
          wordOne: t.unitWordOne,
          charOne: t.unitCharOne
        });
        return [shape, targetLanguage, size].filter((part) => typeof part === "string" && part !== "").join(" · ");
      }
      function emptyAskBlocks(props) {
        const { t, onSuggest, state } = props;
        const fromModel = state.suggestions ?? [];
        const kind = suggestKind(state.source, t.language);
        const fallback = kind === null ? [] : [...t.suggest[kind]];
        const questions = fromModel.length > 0 ? fromModel : fallback;
        return [
          (0, import_react3.createElement)(
            "div",
            { key: "ask-empty", className: "sa-ask-empty" },
            (0, import_react3.createElement)("p", { className: "sa-ask-hint" }, t.askHint),
            state.suggesting && fromModel.length === 0 ? (0, import_react3.createElement)(
              "div",
              { key: "chip-skel", className: "sa-chip-skeleton" },
              (0, import_react3.createElement)("i"),
              (0, import_react3.createElement)("i"),
              (0, import_react3.createElement)("i")
            ) : questions.length === 0 ? null : (0, import_react3.createElement)(
              "div",
              { className: "sa-chips" },
              ...questions.map((question) => (0, import_react3.createElement)("button", {
                key: question,
                type: "button",
                className: "sa-suggest",
                onClick: () => onSuggest(question)
              }, question))
            )
          )
        ];
      }
      function explainBlocks(answer, t, busy) {
        const lines = tidyAnswer(answer).split("\n").map((line) => line.trim()).filter((line) => line !== "");
        const bullets = [];
        const lead = [];
        for (const line of lines) {
          if (/^[-*•]\s+/u.test(line)) bullets.push(line.replace(/^[-*•]\s+/u, ""));
          else if (bullets.length === 0) lead.push(line);
          else bullets[bullets.length - 1] = `${bullets[bullets.length - 1] ?? ""} ${line}`;
        }
        const caret = busy ? (0, import_react3.createElement)("span", { className: "sa-caret" }) : null;
        if (bullets.length === 0) {
          return [(0, import_react3.createElement)("p", { key: "lead", className: "sa-answer" }, answer, caret)];
        }
        return [
          (0, import_react3.createElement)("p", { key: "lead", className: "sa-lead" }, lead.length > 0 ? lead.join(" ") : t.explainLead, caret),
          (0, import_react3.createElement)(
            "ul",
            { key: "list", className: "sa-list" },
            ...bullets.map((text, index) => (0, import_react3.createElement)("li", { key: index }, (0, import_react3.createElement)("span", null, text)))
          )
        ];
      }
      function styleOf(state) {
        const anchor = state.anchor;
        const dragged = state.dragged;
        const left = dragged?.left ?? anchor?.left ?? 16;
        const top = dragged?.top ?? anchor?.top ?? 80;
        return {
          left: `${left}px`,
          top: `${top}px`,
          maxHeight: anchor === null ? "540px" : `${anchor.maxHeight}px`,
          "--sa-origin": anchor?.origin ?? "50% 0%"
        };
      }
      function trap(event, root) {
        if (root === null) return;
        const focusable = [...root.querySelectorAll(
          'button:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )].filter((element) => element.offsetParent !== null || element === document.activeElement);
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const active = document.activeElement;
        if (event.shiftKey && (active === first || active === root)) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && active === last) {
          event.preventDefault();
          first?.focus();
        }
      }

      // src/client/selection.ts
      var EXCLUDED = [
        "[data-composer-seat]",
        "[data-text-interaction-exclude]",
        "input",
        "textarea",
        "select",
        '[contenteditable="true"]',
        ".sa-panel",
        ".sa-mark"
      ].join(", ");
      function toBox(rect) {
        return {
          left: rect.left,
          top: rect.top,
          right: rect.left + rect.width,
          bottom: rect.top + rect.height,
          width: rect.width,
          height: rect.height
        };
      }
      function unionOf(boxes) {
        if (boxes.length === 0) return null;
        let left = Infinity;
        let top = Infinity;
        let right = -Infinity;
        let bottom = -Infinity;
        for (const box of boxes) {
          if (box.left < left) left = box.left;
          if (box.top < top) top = box.top;
          if (box.right > right) right = box.right;
          if (box.bottom > bottom) bottom = box.bottom;
        }
        if (!Number.isFinite(left)) return null;
        return { left, top, right, bottom, width: right - left, height: bottom - top };
      }
      function place(anchor, size, viewport, gap = PANEL_GAP, margin = PANEL_MARGIN) {
        const below = viewport.height - anchor.bottom - gap;
        const above = anchor.top - gap;
        const flip = below < size.height && below < above;
        const originY = flip ? 100 : 0;
        const room = Math.max(0, flip ? above - margin : viewport.height - anchor.bottom - gap - margin);
        const maxHeight = Math.round(
          Math.min(size.height, PANEL_MAX_HEIGHT, Math.max(PANEL_MIN_HEIGHT, room))
        );
        const rawTop = flip ? anchor.top - gap - maxHeight : anchor.bottom + gap;
        const top = clamp(rawTop, margin, Math.max(margin, viewport.height - margin - maxHeight));
        let left = anchor.left;
        const widest = viewport.width - margin * 2;
        if (left + size.width > viewport.width - margin) left = viewport.width - margin - size.width;
        if (left < margin) left = margin;
        if (size.width > widest) left = margin;
        return {
          left: Math.round(left),
          top: Math.round(top),
          maxHeight,
          origin: `50% ${originY}%`,
          flipped: flip,
          clipped: size.height > maxHeight
        };
      }
      function clamp(value, min, max) {
        return Math.min(Math.max(value, min), max);
      }
      function placeBubble(rects, size, viewport, gap = 6, margin = 8) {
        const bounds = unionOf(rects);
        if (bounds === null) return { left: margin, top: margin };
        const left = clamp(bounds.left, margin, Math.max(margin, viewport.width - margin - size.width));
        const below = bounds.bottom + gap;
        const above = bounds.top - gap - size.height;
        const fitsBelow = below + size.height <= viewport.height - margin;
        const top = fitsBelow ? below : Math.max(margin, above);
        return { left: Math.round(left), top: Math.round(top) };
      }
      function describeSelection(text, rects, context, source) {
        if (text === "") return null;
        const visible = rects.filter((box) => box.width > 0 && box.height > 0);
        const bounds = unionOf(visible);
        if (bounds === null) return null;
        return {
          text,
          bounded: text.length > MAX_TEXT_CHARS ? text.slice(0, MAX_TEXT_CHARS) : text,
          rects: visible,
          bounds,
          context: context.length > MAX_CONTEXT_CHARS ? context.slice(0, MAX_CONTEXT_CHARS) : context,
          source
        };
      }
      function readSelection(document2, contextBudget = MAX_CONTEXT_CHARS) {
        let selection;
        try {
          selection = document2.getSelection();
        } catch {
          return null;
        }
        if (selection === null || selection === void 0 || selection.rangeCount === 0) return null;
        if (selection.isCollapsed) return null;
        const text = String(selection).replace(/\s+/gu, " ").trim();
        if (text === "") return null;
        const range = selection.getRangeAt(0);
        const node = range.startContainer;
        const element = node instanceof Element ? node : node.parentElement;
        if (element === null) return null;
        if (element.closest(EXCLUDED) !== null) return null;
        let rects = [];
        try {
          rects = [...range.getClientRects()].map(toBox);
        } catch {
          return null;
        }
        const source = element.closest("[data-text-interaction-source]") ?? (range.commonAncestorContainer instanceof Element ? range.commonAncestorContainer : range.commonAncestorContainer.parentElement);
        if (source === null) return null;
        const context = surroundingText(range, source, contextBudget);
        const described = describeSelection(text, rects, context, source);
        if (described === null) return null;
        return { ...described, range: cloneRange(range) };
      }
      function cloneRange(range) {
        try {
          return range.cloneRange();
        } catch {
          return null;
        }
      }
      function rectsOfRange(range) {
        if (range === null) return [];
        try {
          return [...range.getClientRects()].map(toBox).filter((box) => box.width > 0 && box.height > 0);
        } catch {
          return [];
        }
      }
      function surroundingText(range, source, budget) {
        if (budget <= 0) return "";
        const block = (source.textContent ?? "").replace(/\s+/gu, " ").trim();
        if (block === "") return "";
        const selected = String(range).replace(/\s+/gu, " ").trim();
        const at = selected === "" ? -1 : block.indexOf(selected);
        if (at < 0) return block.slice(0, budget);
        const half = Math.floor(budget / 2);
        const before = block.slice(Math.max(0, at - half), at);
        const after = block.slice(at + selected.length, at + selected.length + half);
        return `${before} ${after}`.replace(/\s+/gu, " ").trim().slice(0, budget);
      }
      function panelSize(element) {
        return {
          width: element.offsetWidth || PANEL_WIDTH,
          height: Math.min(element.scrollHeight || element.offsetHeight, PANEL_MAX_HEIGHT)
        };
      }
      function viewportOf(document2) {
        const view = document2.defaultView;
        if (view === null) return { width: 1024, height: 768 };
        return { width: view.innerWidth, height: view.innerHeight };
      }

      // src/client/index.ts
      var dictionaries = { zh, en };
      function copyOf(locale) {
        return String(locale).toLowerCase().startsWith("zh") ? zh : en;
      }
      function answerLanguageOf(locale) {
        const tag = String(locale).toLowerCase();
        if (tag.startsWith("zh")) return "Chinese";
        return "English";
      }
      function createAssistant(ctx) {
        return function SelectionAssistant(props) {
          const [state, dispatch] = (0, import_react4.useReducer)(reduce, void 0, initialState);
          const stateRef = (0, import_react4.useRef)(state);
          stateRef.current = state;
          const controller = (0, import_react4.useRef)(null);
          const answers = (0, import_react4.useRef)(new AnswerCache());
          const generations = (0, import_react4.useRef)(new Generation());
          const panel = (0, import_react4.useRef)(null);
          const selection = (0, import_react4.useRef)(null);
          const timer = (0, import_react4.useRef)(null);
          const copy = copyOf(ctx.locale.getLocale().active ?? "zh");
          const writable = props.useSession === void 0 ? true : props.useSession((snapshot) => snapshot.removed !== true && (snapshot.subagent === null || snapshot.subagent === void 0 || snapshot.subagent.address?.mode === "continuable"));
          const sizeOf = (0, import_react4.useCallback)(() => panel.current === null ? { width: PANEL_WIDTH, height: 220 } : panelSize(panel.current), []);
          const anchorOf = (0, import_react4.useCallback)((next) => place(next.bounds, sizeOf(), viewportOf(document)), [sizeOf]);
          const adopt = (0, import_react4.useCallback)((next) => {
            selection.current = next;
            generations.current.begin();
            dispatch({
              type: "select",
              text: next.bounded,
              anchor: anchorOf(next),
              bounds: next.bounds,
              rects: next.rects
            });
          }, [anchorOf]);
          const pick = (0, import_react4.useCallback)(() => {
            const next = readSelection(document, MAX_CONTEXT_CHARS);
            if (next === null) return;
            adopt(next);
          }, [adopt]);
          (0, import_react4.useEffect)(() => {
            const schedule = () => {
              if (timer.current !== null) window.clearTimeout(timer.current);
              timer.current = window.setTimeout(() => {
                timer.current = null;
                if (stateRef.current.pinned) return;
                pick();
              }, 120);
            };
            const onPointerUp = (event) => {
              const target = event.target;
              if (target instanceof Element && target.closest(".sa-panel, .sa-bubble") !== null) return;
              window.setTimeout(schedule, 0);
            };
            const onKeyUp = (event) => {
              if (event.key === "Shift" || event.shiftKey) schedule();
            };
            document.addEventListener("selectionchange", schedule);
            document.addEventListener("pointerup", onPointerUp);
            document.addEventListener("keyup", onKeyUp);
            return () => {
              document.removeEventListener("selectionchange", schedule);
              document.removeEventListener("pointerup", onPointerUp);
              document.removeEventListener("keyup", onKeyUp);
              if (timer.current !== null) window.clearTimeout(timer.current);
            };
          }, [pick]);
          (0, import_react4.useEffect)(() => {
            if (!closesOnOutsidePress(state)) return;
            const onPointerDown = (event) => {
              if (!closesOnOutsidePress(stateRef.current)) return;
              const target = event.target;
              if (!(target instanceof Element)) return;
              if (target.closest(".sa-panel, .sa-bubble") !== null) return;
              controller.current?.abort();
              dispatch({ type: "close" });
            };
            document.addEventListener("pointerdown", onPointerDown, true);
            return () => document.removeEventListener("pointerdown", onPointerDown, true);
          }, [state.phase, state.pinned]);
          (0, import_react4.useEffect)(() => {
            if (!isOpen(state) || state.dragged !== null) return;
            const follow = () => {
              const current = selection.current;
              if (current === null || stateRef.current.dragged !== null) return;
              const rects = rectsOfRange(current.range);
              if (rects.length === 0) return;
              const bounds = unionOf(rects);
              if (bounds === null) return;
              dispatch({ type: "marks", rects });
              if (!followsSelection(stateRef.current)) return;
              dispatch({ type: "anchor", anchor: place(bounds, sizeOf(), viewportOf(document)) });
            };
            window.addEventListener("resize", follow);
            document.addEventListener("scroll", follow, true);
            const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(follow);
            observer?.observe(document.body);
            return () => {
              window.removeEventListener("resize", follow);
              document.removeEventListener("scroll", follow, true);
              observer?.disconnect();
            };
          }, [state.phase, state.pinned, state.dragged, anchorOf]);
          (0, import_react4.useEffect)(() => () => {
            controller.current?.abort();
          }, []);
          const requested = (0, import_react4.useRef)({ source: "", modes: /* @__PURE__ */ new Set() });
          const resetRequested = (source) => {
            if (requested.current.source !== source) {
              requested.current = { source, modes: /* @__PURE__ */ new Set() };
            }
          };
          const run = (0, import_react4.useCallback)(async (action, question = "", text = "") => {
            const current = selection.current;
            const source = text !== "" ? text : stateRef.current.source;
            if (source === "") {
              dispatch({ type: "empty", message: copy.emptyBody });
              return;
            }
            if (action === "ask" && question.trim() === "") {
              dispatch({ type: "notice", text: copy.noQuestion });
              return;
            }
            controller.current?.abort();
            const scope = new AbortController();
            controller.current = scope;
            if (stateRef.current.phase !== "loading") dispatch({ type: "loading" });
            resetRequested(source);
            requested.current.modes.add(action);
            const isFollowUp = action === "ask";
            let outcome;
            try {
              const script = detectScript(source);
              const uiLanguage = answerLanguageOf(ctx.locale.getLocale().active ?? "zh");
              const request = {
                action,
                text: source.slice(0, MAX_TEXT_CHARS),
                context: current?.context ?? "",
                answerLanguage: uiLanguage,
                ...action === "ask" ? { question, history: stateRef.current.history } : {},
                ...action === "translate" ? {
                  sourceLanguage: languageOfScript(script),
                  targetLanguage: defaultTarget(languageOfScript(script), uiLanguage)
                } : {}
              };
              const key = cacheKey(request);
              const cached = answers.current.get(key);
              if (cached !== void 0) {
                if (isFollowUp) dispatch({ type: "pushed", question, answer: cached });
                else dispatch({ type: "delta", text: cached });
                dispatch({ type: "done" });
                return;
              }
              let painted = "";
              let paintedReasoning = "";
              const generation = generations.current.value;
              outcome = await runAction(request, (accumulated) => {
                if (!generations.current.isCurrent(generation)) return;
                const delta = accumulated.slice(painted.length);
                if (delta === "") return;
                painted = accumulated;
                dispatch({ type: "delta", text: delta });
              }, scope.signal, (accumulatedReasoning) => {
                if (!generations.current.isCurrent(generation)) return;
                const delta = accumulatedReasoning.slice(paintedReasoning.length);
                if (delta === "") return;
                paintedReasoning = accumulatedReasoning;
                dispatch({ type: "reasoning", text: delta });
              });
              if (outcome.ok && outcome.text !== "") answers.current.set(key, outcome.text);
              if (!generations.current.isCurrent(generation)) return;
            } catch (error) {
              const detail = error instanceof Error && error.message !== "" ? error.message : String(error);
              console.error("[selection-assistant] request wiring threw:", error);
              dispatch({
                type: "fail",
                message: `${copy.failedTitle}
    ${detail}`,
                code: "E_CLIENT"
              });
              return;
            }
            if (scope.signal.aborted) {
              dispatch({ type: "stop" });
              return;
            }
            if (outcome.ok) {
              if (isFollowUp) {
                dispatch({ type: "pushed", question, answer: outcome.text });
                dispatch({ type: "done" });
              } else {
                dispatch({ type: "done" });
              }
              return;
            }
            dispatch({
              type: "fail",
              message: outcome.transport === void 0 ? outcome.failure.message : `${outcome.failure.message}
    ${outcome.transport}`,
              code: outcome.failure.code
            });
          }, [ctx, copy]);
          const fetchSuggestions = (0, import_react4.useCallback)(async (body) => {
            dispatch({ type: "suggesting" });
            try {
              const outcome = await runAction(
                { ...body, action: "suggest" },
                () => void 0,
                new AbortController().signal
              );
              if (!outcome.ok) {
                dispatch({ type: "suggest-failed" });
                return;
              }
              dispatch({ type: "suggested", questions: parseSuggestions(outcome.text) });
            } catch {
              dispatch({ type: "suggest-failed" });
            }
          }, []);
          (0, import_react4.useEffect)(() => {
            if (state.mode !== "ask" || state.phase === "closed") return;
            if (state.suggestions !== null || state.suggesting) return;
            if (state.source === "") return;
            const current = selection.current;
            void fetchSuggestions({
              text: state.source,
              context: current?.context ?? "",
              locale: ctx.locale.getLocale().active ?? "zh",
              answerLanguage: answerLanguageOf(ctx.locale.getLocale().active ?? "zh")
            });
          }, [state.mode, state.phase, state.source, state.suggestions, state.suggesting, ctx, copy, fetchSuggestions]);
          (0, import_react4.useEffect)(() => {
            if (state.phase !== "loading") return;
            if (state.mode === "ask") return;
            if (state.source === "") return;
            if (requested.current.source === state.source && requested.current.modes.has(state.mode)) return;
            void run(state.mode, "", state.source);
          }, [state.phase, state.mode, state.source, run]);
          (0, import_react4.useEffect)(() => {
            if (!showsPanel(state) || state.phase !== "loading" || state.source === "") return;
            const source = state.source;
            const scope = new AbortController();
            void readHealth(scope.signal).then((snapshot) => {
              if (scope.signal.aborted || snapshot === null) return;
              if (snapshot.ok) return;
              const now = stateRef.current;
              if (now.phase !== "loading" || now.source !== source) return;
              const detail = snapshot.reason !== void 0 && snapshot.reason !== "" ? snapshot.reason : !snapshot.llm ? "the model service is not available in this build" : "no model route resolves for this profile";
              dispatch({ type: "fail", message: detail, code: "E_NO_MODEL" });
            });
            return () => scope.abort();
          }, [state.phase, state.source]);
          const onRetryRequested = (0, import_react4.useCallback)(() => {
            const { mode, question, source } = stateRef.current;
            resetRequested(source);
            requested.current.modes.delete(mode);
            if (mode === "ask") {
              const asked = question.trim() !== "" ? question : stateRef.current.history.at(-1)?.question ?? "";
              if (asked === "") return;
              dispatch({ type: "asking", question: asked });
              void run("ask", asked, source);
              return;
            }
            void run(mode, "", source);
          }, [run]);
          const onCopy = (0, import_react4.useCallback)((text) => {
            if (text === "") return;
            void navigator.clipboard?.writeText(text).catch(() => void 0);
            dispatch({ type: "notice", text: copy.copied });
            window.setTimeout(() => {
              if (stateRef.current.notice === copy.copied) dispatch({ type: "notice", text: "" });
            }, 1400);
          }, [copy]);
          const onQuote = (0, import_react4.useCallback)(() => {
            const text = stateRef.current.source;
            if (text === "" || props.inputActions === void 0) return;
            if (!props.inputActions.insertQuote(text)) {
              dispatch({ type: "notice", text: copy.notWritable });
              return;
            }
            dispatch({ type: "notice", text: copy.quoted });
            if (!stateRef.current.pinned) dispatch({ type: "close" });
          }, [copy, props.inputActions]);
          const onSend = (0, import_react4.useCallback)(() => {
            const { question, source } = stateRef.current;
            if (question.trim() === "") {
              dispatch({ type: "notice", text: copy.noQuestion });
              return;
            }
            dispatch({ type: "asking", question });
            resetRequested(source);
            requested.current.modes.delete("ask");
            void run("ask", question, source);
          }, [run, copy]);
          const onTogglePin = (0, import_react4.useCallback)(() => {
            const pinned = !stateRef.current.pinned;
            dispatch({ type: "pin", pinned });
            if (!pinned) {
              dispatch({ type: "undrag" });
              const current = selection.current;
              if (current !== null) {
                dispatch({ type: "anchor", anchor: anchorOf(current) });
              }
            }
          }, [anchorOf]);
          const onSuggest = (0, import_react4.useCallback)((question) => {
            const source = stateRef.current.source;
            dispatch({ type: "asking", question });
            resetRequested(source);
            requested.current.modes.delete("ask");
            void run("ask", question, source);
          }, [run]);
          const onPickMode = (0, import_react4.useCallback)((mode) => {
            if (mode !== "ask" && stateRef.current.source.length > CONFIRM_TEXT_CHARS) {
              dispatch({ type: "confirm", mode });
              return;
            }
            dispatch({ type: "open", mode });
            if (mode === "ask") return;
            void run(mode, "", stateRef.current.source);
          }, [run]);
          const onConfirmSend = (0, import_react4.useCallback)((mode) => {
            dispatch({ type: "open", mode });
            void run(mode, "", stateRef.current.source);
          }, [run]);
          const onDragStart = (0, import_react4.useCallback)((event) => {
            if (event.button !== 0) return;
            if (event.target instanceof Element && event.target.closest("button, textarea, input, select") !== null) return;
            const origin = { x: event.clientX, y: event.clientY };
            const base = stateRef.current.dragged ?? stateRef.current.anchor ?? { left: 16, top: 80 };
            const onMove = (move) => {
              dispatch({
                type: "drag",
                left: base.left + (move.clientX - origin.x),
                top: base.top + (move.clientY - origin.y)
              });
            };
            const onUp = () => {
              document.removeEventListener("pointermove", onMove);
              document.removeEventListener("pointerup", onUp);
            };
            document.addEventListener("pointermove", onMove);
            document.addEventListener("pointerup", onUp);
          }, []);
          if (!isOpen(state)) return null;
          if (showsBubble(state)) {
            const viewport = viewportOf(document);
            const measured = state.bubbleSize;
            const at = measured === null ? { left: (state.bounds?.right ?? 0) - 260, top: (state.bounds?.top ?? 0) - 40 } : placeBubble(state.markRects, measured, viewport);
            return (0, import_react_dom.createPortal)((0, import_react4.createElement)(
              import_react4.Fragment,
              null,
              (0, import_react4.createElement)(Mark, { rects: state.markRects, pinned: false }),
              (0, import_react4.createElement)(Bubble, {
                t: copy,
                left: at.left,
                top: at.top,
                // Until the width is measured the position is a guess, so the strip is
                // measured but not shown; the next render places it exactly.
                hidden: measured === null,
                onPick: onPickMode,
                canQuote: writable && props.inputActions !== void 0,
                // `onQuote` already closes an unpinned panel; a bubble is never pinned,
                // so it needs no second close here.
                onQuote,
                innerRef: (node) => {
                  if (node === null) return;
                  const next = { width: node.offsetWidth, height: node.offsetHeight };
                  const current = stateRef.current.bubbleSize;
                  if (current !== null && Math.abs(current.width - next.width) <= 1 && Math.abs(current.height - next.height) <= 1) return;
                  dispatch({ type: "bubble-size", size: next });
                }
              })
            ), document.body);
          }
          if (!showsPanel(state)) return null;
          const element = (0, import_react4.createElement)(Panel, {
            state,
            t: copy,
            dispatch,
            canQuote: writable && props.inputActions !== void 0,
            onCopy,
            onQuote,
            onRetry: onRetryRequested,
            onSend,
            onTogglePin,
            onSuggest,
            onStart: onPickMode,
            onConfirmSend,
            // Recomputed per render from the same inputs the request uses, so the
            // metadata line states the language that was actually asked for.
            targetLanguage: defaultTarget(
              languageOfScript(detectScript(state.source)),
              answerLanguageOf(ctx.locale.getLocale().active ?? "zh")
            ),
            onDragStart,
            onMeasure: (node) => {
              panel.current = node;
              const current = selection.current;
              if (current === null || stateRef.current.pinned || stateRef.current.dragged !== null) return;
              const next = anchorOf(current);
              const previous = stateRef.current.anchor;
              if (previous === null || next.maxHeight !== previous.maxHeight || next.top !== previous.top || next.left !== previous.left) {
                dispatch({ type: "anchor", anchor: next });
              }
            }
          });
          return (0, import_react_dom.createPortal)((0, import_react4.createElement)(
            import_react4.Fragment,
            null,
            (0, import_react4.createElement)(Mark, {
              // While the panel follows the selection, the live selection already
              // paints itself; drawing our own wash on top would double the colour.
              // The mark is what keeps the anchor visible once the reader has focused
              // the panel or scrolled, so it is drawn whenever the panel is open.
              rects: state.markRects,
              pinned: state.pinned
            }),
            element
          ), document.body);
        };
      }

      // src/client/native.ts
      var TEXT_INTERACTION_SLOT = "conversation.chat.text-interaction";
      var NATIVE_QUOTE_KEY = "quote";
      function hideNativeQuote(slots) {
        try {
          slots.inject(TEXT_INTERACTION_SLOT, () => slots.register({
            name: TEXT_INTERACTION_SLOT,
            key: NATIVE_QUOTE_KEY,
            id: "selection-assistant:quote"
          }, () => null));
        } catch (error) {
          console.warn("[selection-assistant] could not hide the native quote button", error);
        }
      }
      return __toCommonJS(bundle_exports);
    })();


    // esbuild hands back a CommonJS-style namespace: the symbols live on
    // getters, so they are read once here rather than assumed to be plain keys.
    const entry = SelectionAssistantBundle
    const NS = entry.NS
    const dictionaries = entry.dictionaries
    const createAssistant = entry.createAssistant
    const hideNativeQuote = entry.hideNativeQuote

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => {
          const tag = document.createElement('style')
          tag.setAttribute('data-plugin', "@lemonsleet/dsh-selection-assistant")
          tag.textContent = "/*\n * Selection assistant panel styles.\n *\n * Every colour is a host design token (--dsw-*, --ds-*) so the panel follows the\n * product's light and dark themes with no second palette to keep in sync. Two\n * deliberate departures, both documented where they occur:\n *\n *  - auxiliary 11-12px text uses the secondary label token rather than the\n *    tertiary one, because the tertiary token does not reach 4.5:1 on the light\n *    surface and these sizes are below the large-text exemption;\n *  - the popover shadow is spelled out rather than taken from --dsw-shadow-lv3,\n *    because the panel must read as floating above the transcript instead of as\n *    a second modal layer.\n *\n * Class names are prefixed `sa-` so nothing here can collide with the host's own\n * stylesheets or another plugin's.\n */\n\n.sa-panel {\n  position: fixed;\n  z-index: 60;\n  display: flex;\n  flex-direction: column;\n  width: 420px;\n  max-width: calc(100vw - 24px);\n  overflow: hidden;\n  border: 1px solid var(--dsw-alias-border-l2);\n  border-radius: var(--dsw-radius-md);\n  background: var(--dsw-specific-menu);\n  color: var(--dsw-alias-label-primary);\n  font-family: var(--dsw-font-family);\n  font-size: 14px;\n  line-height: 1.6;\n  transform-origin: var(--sa-origin, 50% 0%);\n  box-shadow:\n    0 14px 38px -12px rgb(20 28 45 / 22%),\n    0 3px 10px -2px rgb(20 28 45 / 8%);\n  -webkit-backdrop-filter: blur(24px) saturate(180%);\n  backdrop-filter: blur(24px) saturate(180%);\n  animation: sa-in var(--ds-transition-duration) cubic-bezier(0.16, 1, 0.3, 1) both;\n}\n\n/*\n * The drag handle occupies the header's top edge, which is also where the mode\n * buttons start. It is a thin band rather than a full row so it never covers a\n * control: a press on a button must stay a press on that button.\n */\n.sa-grip {\n  position: absolute;\n  inset: 0 0 auto 0;\n  z-index: 1;\n  height: 10px;\n  cursor: grab;\n}\n\n.sa-grip:active {\n  cursor: grabbing;\n}\n\n.sa-panel:hover .sa-grip::after {\n  opacity: 1;\n}\n\n.sa-grip::after {\n  display: block;\n  width: 30px;\n  height: 3px;\n  margin: 4px auto 0;\n  border-radius: 2px;\n  background: var(--dsw-alias-border-l3);\n  opacity: 0;\n  transition: opacity var(--ds-transition-duration) var(--ds-ease-in-out);\n  content: '';\n}\n\n.sa-panel:focus {\n  outline: none;\n}\n\n.sa-panel[data-closing='true'] {\n  animation: sa-out var(--ds-transition-duration-fast) var(--ds-ease-in-out) both;\n}\n\n@keyframes sa-in {\n  from { opacity: 0; transform: translateY(-3px) scale(0.988); }\n  to { opacity: 1; transform: none; }\n}\n\n@keyframes sa-out {\n  to { opacity: 0; transform: translateY(-2px) scale(0.992); }\n}\n\n/* A browser without backdrop-filter gets an opaque surface rather than the\n   half-transparent menu token over unreadable content. */\n@supports not (backdrop-filter: blur(1px)) {\n  .sa-panel {\n    background: var(--dsw-alias-bg-layer-1);\n  }\n}\n\n/* ---------- the three-action bubble ---------- */\n\n/*\n * What a selection produces: three buttons, nothing else (SPEC 搂3, 搂12.3).\n *\n * It sits beside the highlighted text rather than over it, and it carries no\n * answer 鈥?its whole job is to turn \"something is selected\" into a click that\n * says what to do. Every pixel here costs nothing to show, which is the point.\n */\n.sa-bubble {\n  position: fixed;\n  z-index: 61;\n  display: inline-flex;\n  /* 1px and 3px sit outside the spacing scale on purpose (AGENTS 搂2.3 records\n   * the exception). This strip's width is measured and then used to place it\n   * against the selection, so its padding and gaps are not decoration 鈥?they\n   * are the numbers `placeBubble` computes with. Rounding them to the scale\n   * would move every bubble and gain nothing a reader can see. */\n  gap: 1px;\n  align-items: center;\n  padding: 3px;\n  border: 1px solid var(--dsw-alias-border-l1);\n  border-radius: var(--dsw-radius-sm);\n  background: var(--dsw-alias-bg-layer-1);\n  box-shadow: var(--dsw-shadow-lv2);\n  animation: sa-bubble-in var(--ds-transition-duration) cubic-bezier(0.16, 1, 0.3, 1) both;\n}\n\n@keyframes sa-bubble-in {\n  from { opacity: 0; transform: translateY(-2px); }\n  to { opacity: 1; transform: none; }\n}\n\n.sa-bub-act {\n  display: inline-flex;\n  gap: 4px;\n  align-items: center;\n  height: 26px;\n  padding: 0 8px;\n  border: 0;\n  border-radius: 6px;\n  background: transparent;\n  color: var(--dsw-alias-label-secondary);\n  font: inherit;\n  font-size: 12px;\n  font-weight: 500;\n  line-height: 1;\n  cursor: pointer;\n  transition:\n    background var(--ds-transition-duration-fast) var(--ds-ease-in-out),\n    color var(--ds-transition-duration-fast) var(--ds-ease-in-out);\n}\n\n.sa-bub-act:hover {\n  background: var(--dsw-alias-interactive-bg-hover);\n  color: var(--dsw-alias-label-primary);\n}\n\n.sa-bub-act svg {\n  display: block;\n  flex: none;\n  width: 13px;\n  height: 13px;\n}\n\n/* Quote is the only action here that costs nothing, so it reads as the lighter\n   one: no accent tint at all. The analysis actions keep the neutral label colour\n   until hovered 鈥?none of them is the \"right\" answer in advance. */\n.sa-bub-act[disabled] {\n  opacity: 0.4;\n  cursor: not-allowed;\n}\n\n.sa-bub-act[disabled]:hover {\n  background: transparent;\n  color: var(--dsw-alias-label-secondary);\n}\n\n/* A hairline between actions, drawn on the later one so it never leads the row. */\n.sa-bub-act + .sa-bub-act {\n  position: relative;\n}\n\n.sa-bub-act + .sa-bub-act::before {\n  position: absolute;\n  top: 5px;\n  bottom: 5px;\n  left: -1px;\n  width: 1px;\n  background: var(--dsw-alias-border-l1);\n  content: '';\n}\n\n@media (prefers-reduced-motion: reduce) {\n  .sa-bubble {\n    animation: none;\n  }\n}\n\n/* ---------- selection highlight ---------- */\n\n/*\n * The wash sits under the text, not over it: a low-opacity accent mixed into the\n * page reads as \"this is what I asked about\" while the words stay black on white.\n * `pointer-events: none` keeps the transcript selectable and clickable.\n */\n.sa-mark-layer {\n  position: fixed;\n  inset: 0;\n  z-index: 55;\n  pointer-events: none;\n}\n\n.sa-mark {\n  position: absolute;\n  border-radius: 3px;\n  background: color-mix(in srgb, var(--dsw-alias-brand-primary-new-colorprimary-new-color) 16%, transparent);\n  box-shadow: inset 0 -1.5px 0 0 var(--dsw-alias-brand-primary-new-colorprimary-new-color);\n  animation: sa-mark-in var(--ds-transition-duration) cubic-bezier(0.16, 1, 0.3, 1) both;\n}\n\n/* A frozen highlight is quieter: the panel is pinned, so the reading anchor is\n   already established and a strong wash would just compete with the text. */\n.sa-mark[data-pinned='true'] {\n  background: color-mix(in srgb, var(--dsw-alias-brand-primary-new-colorprimary-new-color) 10%, transparent);\n}\n\n@keyframes sa-mark-in {\n  from { opacity: 0; }\n  to { opacity: 1; }\n}\n\n@media (prefers-reduced-motion: reduce) {\n  .sa-mark {\n    animation: none;\n  }\n}\n\n/* ---------- header ---------- */\n\n.sa-head {\n  display: flex;\n  flex: none;\n  gap: 8px;\n  align-items: center;\n  padding: 10px 8px 10px 10px;\n  border-bottom: 1px solid var(--dsw-alias-border-l1);\n}\n\n.sa-modes {\n  display: flex;\n  gap: 2px;\n  padding: 2px;\n  border-radius: var(--dsw-radius-sm);\n  background: var(--dsw-alias-interactive-bg-hover);\n}\n\n.sa-mode {\n  display: inline-flex;\n  gap: 6px;\n  align-items: center;\n  height: 26px;\n  padding: 0 10px;\n  border: 0;\n  border-radius: 6px;\n  background: transparent;\n  color: var(--dsw-alias-label-secondary);\n  font: inherit;\n  font-size: 13px;\n  font-weight: 500;\n  /* The icon is wrapped in a span by the renderer, so the span must not add its\n     own baseline: `line-height: 1` plus `display: inline-flex` on every wrapper\n     keeps the glyph centred against the cap height instead of the font box. */\n  line-height: 1;\n  cursor: pointer;\n  transition:\n    background var(--ds-transition-duration-fast) var(--ds-ease-in-out),\n    color var(--ds-transition-duration-fast) var(--ds-ease-in-out);\n}\n\n.sa-mode:hover {\n  color: var(--dsw-alias-label-primary);\n}\n\n.sa-mode[aria-selected='true'] {\n  background: var(--dsw-alias-bg-layer-1);\n  color: var(--dsw-alias-label-primary);\n  box-shadow: var(--dsw-shadow-lv1);\n}\n\n/* Every icon wrapper in the panel: a flex box that owns the glyph, so the SVG\n   is laid out by the parent's `align-items` rather than by text baseline. */\n.sa-mode > span,\n.sa-btn > span,\n.sa-icon > span,\n.sa-send > span {\n  display: inline-flex;\n  flex: none;\n  align-items: center;\n  justify-content: center;\n  line-height: 1;\n}\n\n.sa-mode svg,\n.sa-btn svg,\n.sa-icon svg,\n.sa-send svg {\n  display: block;\n  flex: none;\n  width: 14px;\n  height: 14px;\n}\n\n.sa-head-end {\n  display: flex;\n  gap: 2px;\n  align-items: center;\n  margin-left: auto;\n}\n\n.sa-icon {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  width: 28px;\n  height: 28px;\n  border: 0;\n  border-radius: var(--dsw-radius-xs);\n  background: transparent;\n  color: var(--dsw-alias-label-secondary);\n  line-height: 1;\n  cursor: pointer;\n  transition: background var(--ds-transition-duration-fast) var(--ds-ease-in-out);\n}\n\n.sa-icon:hover {\n  background: var(--dsw-alias-interactive-bg-hover);\n  color: var(--dsw-alias-label-primary);\n}\n\n.sa-icon[aria-pressed='true'] {\n  background: var(--dsw-alias-interactive-bg-active);\n  color: var(--dsw-alias-label-primary);\n}\n\n.sa-icon svg {\n  width: 15px;\n  height: 15px;\n}\n\n/* ---------- source line ---------- */\n\n.sa-source {\n  display: flex;\n  flex: none;\n  gap: 8px;\n  align-items: center;\n  padding: 10px 14px 0;\n}\n\n.sa-source-text {\n  flex: 1 1 auto;\n  min-width: 0;\n  overflow: hidden;\n  color: var(--dsw-alias-label-secondary);\n  font-size: 13px;\n  line-height: 1.5;\n  white-space: nowrap;\n  text-overflow: ellipsis;\n}\n\n.sa-source-text mark {\n  background: transparent;\n  color: var(--dsw-alias-label-primary);\n  font-weight: 500;\n  box-shadow: inset 0 -1.5px 0 var(--dsw-alias-brand-primary-new-colorprimary-new-color);\n}\n\n.sa-chip {\n  display: inline-flex;\n  flex: none;\n  align-items: center;\n  height: 18px;\n  padding: 0 6px;\n  border-radius: var(--dsw-radius-xs);\n  background: var(--dsw-alias-interactive-bg-hover);\n  color: var(--dsw-alias-label-secondary);\n  font-size: 11px;\n  font-weight: 500;\n  font-variant-numeric: tabular-nums;\n  white-space: nowrap;\n}\n\n/* ---------- body ---------- */\n\n.sa-body {\n  flex: 1 1 auto;\n  /* A panel that collapses to one line the moment an answer is short makes the\n     reader feel the tool is broken, and a one-line window cannot show a\n     translated sentence plus its note. The floor is measured in lines, not\n     pixels: roughly three lines of body copy plus the section padding. */\n  min-height: 96px;\n  padding: 10px 14px 14px;\n  overflow-y: auto;\n  overscroll-behavior: contain;\n  scrollbar-color: var(--dsw-alias-border-l3) transparent;\n  scrollbar-width: thin;\n}\n\n.sa-body:focus {\n  outline: none;\n}\n\n.sa-body::-webkit-scrollbar {\n  width: 8px;\n}\n\n.sa-body::-webkit-scrollbar-thumb {\n  border: 2px solid transparent;\n  border-radius: 4px;\n  background: var(--dsw-alias-border-l3);\n  background-clip: padding-box;\n}\n\n/*\n * The translation itself.\n *\n * 18px at weight 500, exactly as the spec's 搂4.0 table states: the translation is\n * the only thing in this panel that is content rather than chrome, and at 16px it\n * read like a second line of body copy. Chinese output drops to 16px because Han\n * glyphs carry more ink per em and 18px of Han is visibly heavier than 18px of\n * Latin at the same weight.\n */\n.sa-trans {\n  margin: 0;\n  color: var(--dsw-alias-label-primary);\n  font-size: 18px;\n  font-weight: 500;\n  line-height: 1.5;\n  letter-spacing: -0.011em;\n  white-space: pre-wrap;\n}\n\n.sa-trans[data-cjk='true'] {\n  font-size: 16px;\n}\n\n/*\n * The route label above a translation.\n *\n * It answers \"where did this come from\" before the reader has read a word of the\n * answer, so it is small, tinted, and set apart 鈥?never competing with the\n * translation itself.\n */\n.sa-trans-head {\n  margin: 0 0 6px;\n}\n\n.sa-trans-head span {\n  padding: 2px 6px;\n  border-radius: var(--dsw-radius-xs);\n  background: color-mix(in srgb, var(--dsw-alias-brand-primary-new-colorprimary-new-color) 10%, transparent);\n  color: color-mix(in srgb, var(--dsw-alias-brand-primary-new-colorprimary-new-color) 80%, var(--dsw-alias-label-primary));\n  font-size: 11px;\n  font-weight: 500;\n  letter-spacing: 0.02em;\n}\n\n/* Shape, language and size under the translation: facts, so tabular figures.\n * 6px rather than the design source's 7px, to stay on the spacing scale\n * (AGENTS 搂2.3); the difference is one pixel at this size. */\n.sa-trans-meta {\n  margin: 6px 0 0;\n  color: var(--dsw-alias-label-secondary);\n  font-size: 11px;\n  font-variant-numeric: tabular-nums;\n  line-height: 1.5;\n}\n\n/*\n * The context note: the sentence that says how the term is used here.\n *\n * panel.html has no left border here 鈥?just secondary text at 12px. The border\n * was a divergence that read as a blockquote and competed with the translation\n * for structure; removing it matches the design's flat four-layer stack.\n */\n.sa-trans-note {\n  margin: 8px 0 0;\n  color: var(--dsw-alias-label-secondary);\n  font-size: 12px;\n  line-height: 1.6;\n  white-space: pre-wrap;\n}\n\n/* ---------- streaming indicator ---------- */\n\n/*\n * The live \"still working\" mark.\n *\n * It stands where the thinking block used to be, and the difference is the point:\n * the model's reasoning is not shown at all (D-013). While a reasoning route\n * thinks, the reader gets three pulsing dots and a label 鈥?enough to know the\n * request is alive, nothing to read, and no half-formed deliberation on screen\n * that could be mistaken for the answer.\n *\n * It is `role=\"status\"` with the label in text rather than a tooltip, because the\n * dots alone say nothing to a screen reader and stop moving under\n * `prefers-reduced-motion` 鈥?the words are what survives that downgrade.\n */\n.sa-live {\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n  color: var(--dsw-alias-label-secondary);\n  font-size: 12px;\n  line-height: 1.6;\n}\n\n.sa-live-dots {\n  display: inline-flex;\n  gap: 2px;\n}\n\n.sa-live-dots i {\n  width: 4px;\n  height: 4px;\n  border-radius: 50%;\n  background: currentcolor;\n  opacity: 0.35;\n  animation: sa-pulse 1.2s var(--ds-ease-in-out) infinite;\n}\n\n.sa-live-dots i:nth-child(2) { animation-delay: 0.15s; }\n.sa-live-dots i:nth-child(3) { animation-delay: 0.3s; }\n\n@keyframes sa-pulse {\n  0%, 100% { opacity: 0.3; transform: scale(0.9); }\n  40% { opacity: 1; transform: scale(1); }\n}\n\n/* ---------- long-selection confirmation ---------- */\n\n/*\n * The one deliberate interruption in the panel.\n *\n * It appears only above 2000 characters, and it exists to make a costly action\n * visible before it happens: the size, in the same unit the source line uses, and\n * two plain buttons. Softly tinted rather than alarming 鈥?a long selection is\n * usually a real intent, just an expensive one.\n */\n.sa-confirm {\n  padding: 6px 0 2px;\n}\n\n.sa-confirm-title {\n  margin: 0 0 4px;\n  color: var(--dsw-alias-label-primary);\n  font-size: 13px;\n  font-weight: 600;\n}\n\n.sa-confirm-body {\n  margin: 0 0 12px;\n  color: var(--dsw-alias-label-secondary);\n  font-size: 12px;\n  line-height: 1.6;\n  font-variant-numeric: tabular-nums;\n}\n\n.sa-confirm-acts {\n  display: flex;\n  gap: 6px;\n  align-items: center;\n}\n\n/* ---------- empty follow-up thread ---------- */\n\n.sa-ask-empty {\n  padding: 2px 0 4px;\n}\n\n.sa-ask-hint {\n  margin: 0 0 10px;\n  color: var(--dsw-alias-label-secondary);\n  font-size: 12px;\n  line-height: 1.65;\n}\n\n.sa-chips {\n  display: flex;\n  flex-wrap: wrap;\n  gap: 6px;\n}\n\n/* While the questions are being written: three pill-shaped placeholders, sized\n   like the chips they will become so the thread does not jump. */\n.sa-chip-skeleton {\n  display: flex;\n  flex-wrap: wrap;\n  gap: 6px;\n}\n\n.sa-chip-skeleton i {\n  display: block;\n  height: 26px;\n  border-radius: 13px;\n  background: linear-gradient(\n    90deg,\n    var(--dsw-alias-interactive-bg-hover),\n    var(--dsw-alias-interactive-bg-active),\n    var(--dsw-alias-interactive-bg-hover)\n  );\n  background-size: 200% 100%;\n  animation: sa-shimmer 1.4s var(--ds-ease-in-out) infinite;\n}\n\n.sa-chip-skeleton i:nth-child(1) { width: 128px; }\n.sa-chip-skeleton i:nth-child(2) { width: 104px; }\n.sa-chip-skeleton i:nth-child(3) { width: 86px; }\n\n/*\n * A suggested question. Pill-shaped and quiet: three of them sit together, so any\n * weight here would outshout the input row they are meant to feed.\n */\n.sa-suggest {\n  height: 26px;\n  padding: 0 10px;\n  border: 1px solid var(--dsw-alias-border-l2);\n  border-radius: 13px;\n  background: transparent;\n  color: var(--dsw-alias-label-secondary);\n  font: inherit;\n  font-size: 12px;\n  cursor: pointer;\n  transition:\n    background var(--ds-transition-duration-fast) var(--ds-ease-in-out),\n    color var(--ds-transition-duration-fast) var(--ds-ease-in-out),\n    border-color var(--ds-transition-duration-fast) var(--ds-ease-in-out);\n}\n\n.sa-suggest:hover {\n  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary-new-colorprimary-new-color) 30%, transparent);\n  background: var(--dsw-alias-interactive-bg-hover);\n  color: var(--dsw-alias-label-primary);\n}\n\n.sa-note {\n  margin: 8px 0 0;\n  color: var(--dsw-alias-label-secondary);\n  font-size: 12px;\n  line-height: 1.6;\n}\n\n.sa-lead {\n  margin: 0 0 10px;\n  color: var(--dsw-alias-label-primary);\n  font-size: 13px;\n  line-height: 1.65;\n}\n\n.sa-list {\n  display: flex;\n  flex-direction: column;\n  gap: 8px;\n  margin: 0;\n  padding: 0;\n  list-style: none;\n}\n\n.sa-list li {\n  display: flex;\n  gap: 8px;\n  color: var(--dsw-alias-label-secondary);\n  font-size: 13px;\n  line-height: 1.65;\n}\n\n.sa-list li::before {\n  flex: none;\n  width: 3px;\n  margin: 8px 0;\n  border-radius: 2px;\n  background: var(--dsw-alias-brand-primary-new-colorprimary-new-color);\n  content: '';\n}\n\n.sa-answer {\n  margin: 0;\n  color: var(--dsw-alias-label-primary);\n  font-size: 13px;\n  line-height: 1.7;\n  white-space: pre-wrap;\n  overflow-wrap: anywhere;\n}\n\n.sa-a {\n  margin: 0;\n  color: var(--dsw-alias-label-secondary);\n  font-size: 13px;\n  line-height: 1.7;\n  white-space: pre-wrap;\n  overflow-wrap: anywhere;\n}\n\n.sa-caret {\n  display: inline-block;\n  width: 1.5px;\n  height: 1em;\n  margin-left: 2px;\n  background: var(--dsw-alias-brand-primary-new-colorprimary-new-color);\n  vertical-align: -0.16em;\n  animation: sa-blink 1s steps(2) infinite;\n}\n\n@keyframes sa-blink {\n  0%, 50% { opacity: 1; }\n  51%, 100% { opacity: 0; }\n}\n\n/* ---------- thread ---------- */\n\n.sa-thread {\n  display: flex;\n  flex-direction: column;\n  gap: 10px;\n}\n\n.sa-q {\n  align-self: flex-end;\n  max-width: 86%;\n  padding: 6px 10px;\n  border-radius: var(--dsw-radius-md) var(--dsw-radius-md) 3px var(--dsw-radius-md);\n  /* SPEC 搂4.1: the question bubble is the accent at 12%, not the generic\n   * interactive fill. The latter read as a disabled button rather than a chat\n   * turn and was one of the visible differences from panel.html. */\n  background: color-mix(in srgb, var(--dsw-alias-brand-primary-new-colorprimary-new-color) 12%, transparent);\n  color: var(--dsw-alias-label-primary);\n  font-size: 13px;\n  line-height: 1.55;\n}\n\n/* ---------- states ---------- */\n\n.sa-skeleton {\n  display: flex;\n  flex-direction: column;\n  gap: 8px;\n  padding: 4px 0 2px;\n}\n\n.sa-skeleton i {\n  display: block;\n  height: 11px;\n  border-radius: 3px;\n  background: linear-gradient(\n    90deg,\n    var(--dsw-alias-interactive-bg-hover),\n    var(--dsw-alias-interactive-bg-active),\n    var(--dsw-alias-interactive-bg-hover)\n  );\n  background-size: 200% 100%;\n  animation: sa-shimmer 1.4s var(--ds-ease-in-out) infinite;\n}\n\n.sa-skeleton i:nth-child(1) { width: 58%; height: 17px; }\n.sa-skeleton i:nth-child(2) { width: 96%; }\n.sa-skeleton i:nth-child(3) { width: 72%; }\n\n@keyframes sa-shimmer {\n  from { background-position: 120% 0; }\n  to { background-position: -60% 0; }\n}\n\n.sa-empty {\n  padding: 16px 4px;\n  text-align: center;\n}\n\n.sa-empty h4 {\n  margin: 0 0 6px;\n  color: var(--dsw-alias-label-primary);\n  font-size: 13px;\n  font-weight: 600;\n}\n\n.sa-empty p {\n  max-width: 32ch;\n  margin: 0 auto;\n  color: var(--dsw-alias-label-secondary);\n  font-size: 12px;\n  line-height: 1.7;\n}\n\n.sa-empty-acts {\n  display: flex;\n  flex-wrap: wrap;\n  gap: 6px;\n  justify-content: center;\n  margin-top: 14px;\n}\n\n.sa-error {\n  display: flex;\n  gap: 8px;\n  padding: 8px 10px;\n  border: 1px solid color-mix(in srgb, var(--dsw-alias-state-error-primary) 22%, transparent);\n  border-radius: var(--dsw-radius-sm);\n  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 7%, transparent);\n}\n\n.sa-error svg {\n  flex: none;\n  width: 15px;\n  height: 15px;\n  margin-top: 2px;\n  color: var(--dsw-alias-state-error-primary);\n}\n\n.sa-error p {\n  margin: 0;\n  color: var(--dsw-alias-label-primary);\n  font-size: 12px;\n  line-height: 1.6;\n}\n\n/* The reason line is the one that makes a failure actionable, so it gets the\n * readable secondary colour rather than the faint one the keep-line uses. */\n.sa-error-body {\n  min-width: 0;\n}\n\n.sa-error-reason {\n  margin-top: 4px !important;\n  color: var(--dsw-alias-label-secondary) !important;\n  font-size: 11.5px !important;\n  overflow-wrap: anywhere;\n}\n\n.sa-error-label {\n  color: var(--dsw-alias-label-tertiary, var(--dsw-alias-label-secondary));\n}\n\n.sa-error-keep {\n  margin-top: 4px !important;\n  color: var(--dsw-alias-label-tertiary, var(--dsw-alias-label-secondary)) !important;\n  font-size: 11px !important;\n}\n\n/* ---------- footer ---------- */\n\n.sa-foot {\n  display: flex;\n  flex: none;\n  gap: 4px;\n  align-items: center;\n  padding: 8px 10px;\n  border-top: 1px solid var(--dsw-alias-border-l1);\n  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1) 42%, transparent);\n}\n\n.sa-spacer {\n  flex: 1;\n}\n\n.sa-btn {\n  display: inline-flex;\n  gap: 6px;\n  align-items: center;\n  height: 28px;\n  padding: 0 10px;\n  border: 0;\n  border-radius: var(--dsw-radius-sm);\n  background: transparent;\n  color: var(--dsw-alias-label-secondary);\n  font: inherit;\n  font-size: 13px;\n  font-weight: 500;\n  line-height: 1;\n  cursor: pointer;\n  transition:\n    background var(--ds-transition-duration-fast) var(--ds-ease-in-out),\n    color var(--ds-transition-duration-fast) var(--ds-ease-in-out);\n}\n\n.sa-btn:hover {\n  background: var(--dsw-alias-interactive-bg-hover);\n  color: var(--dsw-alias-label-primary);\n}\n\n.sa-btn[data-accent='true'] {\n  color: var(--dsw-alias-brand-primary-new-colorprimary-new-color);\n}\n\n.sa-btn[data-accent='true']:hover {\n  background: color-mix(in srgb, var(--dsw-alias-brand-primary-new-colorprimary-new-color) 10%, transparent);\n}\n\n.sa-btn[disabled] {\n  opacity: 0.4;\n  cursor: not-allowed;\n}\n\n.sa-retry {\n  height: 28px;\n  padding: 0 12px;\n  border: 1px solid var(--dsw-alias-border-l2);\n  border-radius: var(--dsw-radius-sm);\n  background: var(--dsw-alias-bg-layer-1);\n  color: var(--dsw-alias-label-primary);\n  font: inherit;\n  font-size: 12px;\n  cursor: pointer;\n}\n\n.sa-retry:hover {\n  background: var(--dsw-alias-interactive-bg-hover);\n}\n\n/* ---------- follow-up row ---------- */\n\n.sa-ask {\n  display: flex;\n  flex: none;\n  gap: 6px;\n  align-items: flex-end;\n  padding: 8px 10px;\n  border-top: 1px solid var(--dsw-alias-border-l1);\n  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1) 42%, transparent);\n}\n\n.sa-ask textarea {\n  flex: 1;\n  min-width: 0;\n  max-height: 76px;\n  padding: 4px 0;\n  border: 0;\n  outline: 0;\n  background: transparent;\n  color: var(--dsw-alias-label-primary);\n  font: inherit;\n  font-size: 13px;\n  line-height: 1.6;\n  resize: none;\n}\n\n.sa-ask textarea::placeholder {\n  color: var(--dsw-alias-label-secondary);\n}\n\n.sa-send {\n  display: inline-flex;\n  flex: none;\n  align-items: center;\n  justify-content: center;\n  width: 28px;\n  height: 28px;\n  border: 0;\n  border-radius: var(--dsw-radius-sm);\n  background: var(--dsw-alias-brand-primary-new-colorprimary-new-color);\n  color: var(--dsw-alias-label-primary-foreground, #fff);\n  cursor: pointer;\n  transition: transform var(--ds-transition-duration-fast) var(--ds-ease-in-out);\n}\n\n.sa-send[disabled] {\n  opacity: 0.32;\n  cursor: not-allowed;\n}\n\n.sa-send:active:not([disabled]) {\n  transform: scale(0.94);\n}\n\n.sa-send svg {\n  width: 15px;\n  height: 15px;\n}\n\n/* ---------- focus, motion, touch ---------- */\n\n.sa-panel :focus-visible {\n  border-radius: var(--dsw-radius-xs);\n  outline: 2px solid var(--dsw-alias-brand-primary-new-colorprimary-new-color);\n  outline-offset: 2px;\n}\n\n@media (prefers-reduced-motion: reduce) {\n  .sa-panel,\n  .sa-skeleton i,\n  .sa-caret,\n  .sa-live-dots i {\n    animation-duration: 0.01ms !important;\n    animation-iteration-count: 1 !important;\n  }\n\n  /* The dots stop moving here, so the label alone has to carry the meaning. The\n     indicator must not collapse to nothing once the animation is gone. */\n  .sa-live-dots i {\n    opacity: 0.6;\n  }\n\n  .sa-panel {\n    transform: none !important;\n  }\n}\n\n@media (pointer: coarse) {\n  .sa-icon { width: 36px; height: 36px; }\n  .sa-btn { height: 34px; padding: 0 12px; }\n  .sa-send { width: 34px; height: 34px; }\n  .sa-mode { height: 32px; }\n\n  /* The visual sizes above stay below the 44px touch target, so each control\n     gains an invisible 4-6px hit extension instead of growing. */\n  .sa-icon,\n  .sa-btn,\n  .sa-send,\n  .sa-mode,\n  .sa-retry {\n    position: relative;\n  }\n\n  .sa-icon::after,\n  .sa-btn::after,\n  .sa-send::after,\n  .sa-mode::after,\n  .sa-retry::after {\n    position: absolute;\n    inset: -6px;\n    content: '';\n  }\n}\n\n@media (width < 480px) {\n  .sa-panel {\n    width: calc(100vw - 24px);\n  }\n}\n"
          document.head.appendChild(tag)
          return () => { tag.remove() }
        }, 'selection-assistant: styles')
        ctx.effect(
          () => ctx.locale.register(NS, dictionaries),
          'selection-assistant: dictionaries',
        )
        // The shell's own quote button is replaced by an empty cell: this bundle
        // offers the same action as the first button of its bubble, and leaving
        // both in place put two identical buttons beside one selection.
        ctx.effect(
          () => { hideNativeQuote(ctx.slots) },
          'selection-assistant: hide the native quote button',
        )
        // `conversation.composer.dock` is a session-scope list: additive, always
        // mounted, and it carries the session props this panel needs
        // (`useSession`, `inputActions`) which a root-scope slot such as
        // `shell.overlay` does not provide. The panel itself is portalled to
        // `document.body`, so the dock's clipping and scrolling never reach it.
        ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
          name: 'conversation.composer.dock',
          id: 'selection-assistant',
          order: 6,
          locale: NS,
        }, createAssistant(ctx)))
      },
    }
  },
})
