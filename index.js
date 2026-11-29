/**
 * Host half of the Selection assistant bundle.
 *
 * GENERATED from src/ by `node build.js` — do not edit by hand.
 */

// src/shared/protocol.ts
var RUN_ROUTE = "/api/selection-assistant/run";
var HEALTH_ROUTE = "/api/selection-assistant/health";
var ACTIONS = ["translate", "explain", "ask"];
var MAX_TEXT_CHARS = 4e3;
var MAX_CONTEXT_CHARS = 1200;
var MAX_HISTORY_TURNS = 6;
var MAX_TURN_CHARS = 1e3;
var MAX_BODY_BYTES = 256 * 1024;
var NOTE_MARKER = "<<<NOTE>>>";

// src/host/routes.ts
import { appendFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// src/host/prompt.ts
var LAYOUT = [
  "The answer is drawn in a small floating panel beside the text, so it must stay compact.",
  "Never open with a restatement of the selection, never add a preamble, never use headings.",
  "Markdown is allowed only where a mode asks for it."
].join(" ");
var PUNCTUATION = [
  "Use one punctuation mark where one belongs: never double a semicolon, comma, period or colon, and never mix the fullwidth and halfwidth forms of the same mark."
].join(" ");
function buildSystem(request) {
  switch (request.action) {
    case "translate":
      return [
        `Translate the selected text into ${request.targetLanguage || "English"}.`,
        request.sourceLanguage === "" ? "" : `The text is written in ${request.sourceLanguage}.`,
        "Output the translation only — no source text, no explanation, no quotation marks.",
        "Preserve the original line breaks and punctuation style.",
        PUNCTUATION,
        "If the selection is a single word, give the most likely meaning in this context, then at most one short gloss of another common sense.",
        `After the translation, on its own line, write exactly ${NOTE_MARKER} and then one short sentence that says how the term is used in the surrounding passage.`,
        `When there is nothing worth adding, still write ${NOTE_MARKER} and leave the line after it empty.`,
        LAYOUT
      ].filter(Boolean).join("\n");
    case "explain":
      return [
        "Explain the selected text to a capable developer who has just met this term in the surrounding passage.",
        // The answer language is named outright, not left as "the reader's own
        // language". That phrase was ambiguous and the model resolved it against
        // the *selection*: an English passage got an English explanation even
        // when the reader's interface was Chinese. The selection's language and
        // the reader's language are two different facts, and only the second one
        // decides how the panel talks back.
        `Write the whole answer in ${request.answerLanguage || "the language of the surrounding interface"}.`,
        "The selected text may be in another language; do not switch to it. Quoted terms may stay in their original form.",
        "Structure the answer exactly as:",
        "1. One sentence saying what it is.",
        '2. Exactly three bullet lines, each starting with "- ", each one short sentence.',
        "   The three bullets cover, in order: what it does, why it matters here, and the one thing people get wrong about it.",
        "Use the surrounding passage to ground the explanation in what the reader is actually reading.",
        "Do not use headings, bold labels, or a closing summary.",
        PUNCTUATION,
        LAYOUT
      ].join("\n");
    case "suggest":
      return [
        "Offer three follow-up questions about the selected text.",
        `Write them in ${request.answerLanguage || "the reader's language"}.`,
        "Each question is a single short line that a reader could click to ask.",
        'Output exactly three lines, each starting with "- ", and nothing else.',
        "Base them on what the selection actually is and where it appears; do not repeat the same question with different wording.",
        PUNCTUATION
      ].join("\n");
    default: {
      const language = request.answerLanguage || "the language of the question";
      return [
        "Answer a follow-up question about the selected text.",
        `Reply in ${language}, in plain prose.`,
        "Keep it under about 120 words unless the question genuinely needs more.",
        "The earlier question-and-answer turns are given for context; do not repeat them.",
        PUNCTUATION,
        LAYOUT
      ].join("\n");
    }
  }
}
function buildUser(request) {
  const parts = [];
  if (request.context !== "") {
    parts.push("Surrounding passage (for context only — do not translate or explain it):");
    parts.push('"""');
    parts.push(request.context);
    parts.push('"""');
    parts.push("");
  }
  parts.push("Selected text:");
  parts.push('"""');
  parts.push(request.text);
  parts.push('"""');
  if (request.action === "ask") {
    parts.push("");
    if (request.history.length > 0) {
      parts.push("Earlier exchange about this selection:");
      for (const turn of request.history) {
        parts.push(`Q: ${turn.question}`);
        parts.push(`A: ${turn.answer}`);
      }
      parts.push("");
    }
    parts.push(`Question: ${request.question}`);
  }
  return parts.join("\n");
}

// src/host/model.ts
var PluginError = class extends Error {
  code;
  constructor(code, message) {
    super(message);
    this.name = "PluginError";
    this.code = code;
  }
};
function resolveRoute(ctx, settings) {
  if (settings.provider !== void 0 && settings.model !== void 0) {
    return {
      provider: settings.provider,
      model: settings.model,
      ...settings.reasoningEffort === void 0 ? {} : { reasoningEffort: settings.reasoningEffort }
    };
  }
  const defaults = ctx.get("agentDefaultModel");
  const selection = defaults?.currentSelection?.();
  if (selection === void 0 || selection === null || typeof selection.provider !== "string" || typeof selection.model !== "string") {
    throw new PluginError(
      "E_NO_MODEL",
      "no model is selected; set provider and model in this plugin's configuration"
    );
  }
  return {
    provider: selection.provider,
    model: selection.model,
    ...typeof selection.reasoningEffort === "string" ? { reasoningEffort: selection.reasoningEffort } : {}
  };
}
async function prepareCall(ctx, route, settings, signal) {
  if (ctx.llm === void 0) {
    throw new PluginError("E_NO_LLM", "the llm service is not available");
  }
  const controls = {
    maxTokens: settings.maxTokens,
    ...settings.temperature === void 0 ? {} : { temperature: settings.temperature }
  };
  try {
    return await ctx.llm.prepareCall({ ...route, ...controls }, signal);
  } catch (error) {
    if (route.reasoningEffort === void 0) throw error;
    signal.throwIfAborted();
    try {
      return await ctx.llm.prepareCall(
        { provider: route.provider, model: route.model, ...controls },
        signal
      );
    } catch {
      throw error;
    }
  }
}
function streamAnswer(call, request, signal, ctx, onTrace) {
  const messages = [{ role: "user", content: [{ type: "text", text: buildUser(request) }] }];
  const system = buildSystem(request);
  return new ReadableStream({
    async start(controller) {
      const encoder = new TextEncoder();
      let closed = false;
      const startedAt = Date.now();
      let emitted = false;
      let firstDeltaAt = 0;
      let deltaCount = 0;
      let reasoningCount = 0;
      const send = (event) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}
`));
        } catch {
        }
      };
      try {
        for await (const raw of call.stream({ ...call.config, system, messages, signal })) {
          const chunk = raw;
          if (chunk.type === "text-delta" && typeof chunk.text === "string") {
            send({ type: "delta", text: chunk.text });
            emitted = true;
            deltaCount += 1;
            if (firstDeltaAt === 0) firstDeltaAt = Date.now();
          } else if (chunk.type === "reasoning-delta" && typeof chunk.text === "string") {
            send({ type: "reasoning", text: chunk.text });
            reasoningCount += 1;
          }
          if (chunk.type === "finish" && chunk.reason?.kind === "max-tokens" && !emitted) {
            throw new PluginError(
              "E_TOO_LONG",
              "the model used the whole output budget without answering; retry or shorten the selection"
            );
          }
          if (chunk.type === "finish" && chunk.reason?.kind === "error") {
            throw new PluginError(
              "E_INTERNAL",
              chunk.reason.failure?.message ?? "the model request failed"
            );
          }
        }
        signal.throwIfAborted();
        try {
          const line = `stream ok firstDeltaMs=${firstDeltaAt === 0 ? "-" : firstDeltaAt - startedAt} deltas=${deltaCount} reasoning=${reasoningCount}`;
          if (onTrace !== void 0) onTrace(line);
          if (typeof ctx?.log === "function") ctx.log("info", `[selection-assistant] ${line}`);
          else if (typeof ctx?.logger?.info === "function") ctx.logger.info(`[selection-assistant] ${line}`);
        } catch {
        }
        send({ type: "done" });
      } catch (error) {
        try {
          const code = classify(error, signal);
          const line = `[selection-assistant] stream failed code=${code} message=${messageOf(error)}`;
          if (typeof ctx?.log === "function") ctx.log("warn", line);
          else if (typeof ctx?.logger?.warn === "function") ctx.logger.warn(line);
        } catch {
        }
        send({ type: "error", code: classify(error, signal), message: messageOf(error) });
      } finally {
        closed = true;
        try {
          controller.close();
        } catch {
        }
      }
    }
  });
}
function classify(error, signal) {
  if (signal?.aborted === true) return "E_TIMEOUT";
  if (error !== null && typeof error === "object") {
    const code = error.code;
    if (typeof code === "string") {
      if (code.startsWith("E_")) return code;
      const mapped = HOST_CODES[code];
      if (mapped !== void 0) return mapped;
      if (/rate/iu.test(code)) return "E_RATE_LIMIT";
      if (/auth|key|credential|unauthor/iu.test(code)) return "E_AUTH";
      if (/no_adapter|unsupported/iu.test(code)) return "E_NO_MODEL";
      if (/timeout|aborted/iu.test(code)) return "E_TIMEOUT";
    }
  }
  const text = messageOf(error);
  if (/rate.?limit|too many requests|429/iu.test(text)) return "E_RATE_LIMIT";
  if (/unauthor|invalid.{0,20}key|credential|401|403/iu.test(text)) return "E_AUTH";
  if (/no adapter registered|unsupported reasoning/iu.test(text)) return "E_NO_MODEL";
  if (/timeout|timed out/iu.test(text)) return "E_TIMEOUT";
  if (/content|body|empty|no text/iu.test(text)) return "E_EMPTY";
  return "E_INTERNAL";
}
var HOST_CODES = {
  AUTH: "E_AUTH",
  INVALID_API_KEY: "E_AUTH",
  RATE_LIMIT: "E_RATE_LIMIT",
  TIMEOUT: "E_TIMEOUT",
  ABORTED: "E_TIMEOUT",
  NO_ADAPTER: "E_NO_MODEL",
  UNSUPPORTED_REASONING_EFFORT: "E_NO_MODEL",
  INVALID_CATALOG: "E_NO_MODEL",
  CONTEXT_OVERFLOW: "E_TOO_LONG",
  INVALID_REQUEST: "E_INTERNAL"
};
function messageOf(error) {
  if (error instanceof Error && error.message !== "") return error.message.split("\n")[0] ?? "";
  if (typeof error === "string" && error !== "") return error.split("\n")[0] ?? "";
  return "the model request failed";
}

// src/host/request.ts
function parseRequest(body) {
  if (body === null || typeof body !== "object" || Array.isArray(body)) {
    return { error: "body must be a JSON object" };
  }
  const raw = body;
  const action = typeof raw.action === "string" ? raw.action : "";
  if (!isAction(action)) {
    return { error: `action must be one of ${[...ACTIONS, "suggest"].join(", ")}` };
  }
  const text = clamp(typeof raw.text === "string" ? raw.text.trim() : "", MAX_TEXT_CHARS);
  if (text === "") return { error: "text must not be empty" };
  const context = clamp(typeof raw.context === "string" ? raw.context.trim() : "", MAX_CONTEXT_CHARS);
  const question = clamp(typeof raw.question === "string" ? raw.question.trim() : "", MAX_TURN_CHARS);
  if (action === "ask" && question === "") return { error: "ask needs a question" };
  return {
    request: {
      action,
      text,
      context,
      question,
      history: history(raw.history),
      sourceLanguage: label(raw.sourceLanguage),
      targetLanguage: label(raw.targetLanguage),
      answerLanguage: label(raw.answerLanguage),
      locale: label(raw.locale)
    }
  };
}
function isAction(value) {
  return value === "suggest" || ACTIONS.includes(value);
}
function history(value) {
  if (!Array.isArray(value)) return [];
  const turns = [];
  for (const item of value) {
    if (item === null || typeof item !== "object") continue;
    const turn = item;
    const question = clamp(typeof turn.question === "string" ? turn.question.trim() : "", MAX_TURN_CHARS);
    const answer = clamp(typeof turn.answer === "string" ? turn.answer.trim() : "", MAX_TURN_CHARS);
    if (question === "" || answer === "") continue;
    turns.push({ question, answer });
  }
  return turns.slice(-MAX_HISTORY_TURNS);
}
function label(value) {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  return trimmed === "" || trimmed.length > 40 ? "" : trimmed;
}
function clamp(value, max) {
  return value.length > max ? value.slice(0, max) : value;
}

// src/host/routes.ts
var DIAGNOSTIC_LOG = fileURLToPath(new URL("./selection-assistant.log", import.meta.url));
function trace(line) {
  try {
    appendFileSync(DIAGNOSTIC_LOG, `${(/* @__PURE__ */ new Date()).toISOString()} [selection-assistant] ${line}
`);
  } catch {
  }
}
function json(status, payload) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}
async function readJsonBody(request) {
  if (request.method !== "POST") return { response: json(405, { error: "method not allowed" }) };
  const mediaType = String(request.headers.get("content-type") ?? "").split(";", 1)[0]?.trim().toLowerCase() ?? "";
  if (mediaType !== "application/json") {
    return { response: json(415, { error: "content-type must be application/json" }) };
  }
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
    return { response: json(413, { error: "request body is too large", code: "E_TOO_LONG" }) };
  }
  try {
    return { body: await request.json() };
  } catch {
    return { response: json(400, { error: "request body must be JSON", code: "E_EMPTY" }) };
  }
}
function healthResponse(ctx, settings) {
  let provider = settings.provider ?? "";
  let model = settings.model ?? "";
  let reason = "";
  if (provider === "" || model === "") {
    try {
      const route = resolveRoute(ctx, settings);
      provider = route.provider;
      model = route.model;
    } catch (error) {
      reason = messageOf(error);
    }
  }
  const snapshot = {
    ok: settings.enabled && reason === "",
    enabled: settings.enabled,
    provider,
    model,
    llm: ctx.llm !== void 0,
    ...reason === "" ? {} : { reason }
  };
  trace(`health enabled=${snapshot.enabled} llm=${snapshot.llm} provider=${provider === "" ? "-" : provider} model=${model === "" ? "-" : model} ok=${snapshot.ok}${reason === "" ? "" : ` reason=${reason}`}`);
  return json(200, snapshot);
}
async function runResponse(ctx, settings, request) {
  if (!settings.enabled) {
    return json(503, { error: "the selection assistant is disabled", code: "E_INTERNAL" });
  }
  const decoded = await readJsonBody(request);
  if (decoded.response !== void 0) return decoded.response;
  const parsed = parseRequest(decoded.body);
  if (parsed.error !== void 0) {
    return json(400, { error: parsed.error, code: "E_EMPTY" });
  }
  let route;
  try {
    route = resolveRoute(ctx, settings);
  } catch (error) {
    report(ctx, "run: no model route", error, "");
    return json(503, { error: messageOf(error), code: classify(error) });
  }
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(settings.timeoutMs)]);
  let call;
  try {
    call = await prepareCall(ctx, route, settings, signal);
  } catch (error) {
    report(ctx, "run: prepareCall failed", error, `${route.provider}/${route.model}`);
    return json(502, { error: messageOf(error), code: classify(error, signal) });
  }
  return new Response(streamAnswer(call, parsed.request, signal, ctx, trace), {
    status: 200,
    headers: {
      "content-type": "application/x-ndjson; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff"
    }
  });
}
function report(ctx, label2, error, route) {
  const code = error !== null && typeof error === "object" ? String(error.code ?? "") : "";
  const detail = `[selection-assistant] ${label2}${route === "" ? "" : ` route=${route}`}${code === "" ? "" : ` code=${code}`} message=${messageOf(error)}`;
  trace(`${label2}${route === "" ? "" : ` route=${route}`}${code === "" ? "" : ` code=${code}`} message=${messageOf(error)}`);
  try {
    if (typeof ctx.log === "function") ctx.log("warn", detail);
    else if (typeof ctx.logger?.warn === "function") ctx.logger.warn(detail);
  } catch {
  }
}

// src/host/settings.ts
function readSettings(config) {
  const source = config !== null && typeof config === "object" ? config : {};
  return {
    provider: nonEmpty(source.provider),
    model: nonEmpty(source.model),
    reasoningEffort: nonEmpty(source.reasoningEffort),
    // Generous on purpose. This build routes to reasoning models, and a thinking
    // turn is billed against the same ceiling as the visible answer: at 1200 a
    // high-effort model could spend the whole budget thinking and emit nothing,
    // which reached the panel as a successful-but-empty answer.
    maxTokens: positive(source.maxTokens, 4096),
    // Undefined unless the row names one: see the field comment. A reasoning
    // route that rejects `temperature` is common enough that defaulting it made
    // the plugin look broken on this machine's own configuration.
    temperature: optionalFinite(source.temperature),
    // A reasoning model at high effort routinely needs more than a minute for a
    // paragraph, and a premature deadline looked exactly like a dead provider.
    timeoutMs: positive(source.timeoutMs, 12e4),
    contextChars: nonNegative(source.contextChars, 1200),
    enabled: source.enabled !== false
  };
}
function nonEmpty(value) {
  return typeof value === "string" && value.trim() !== "" ? value.trim() : void 0;
}
function positive(value, fallback) {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : fallback;
}
function nonNegative(value, fallback) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : fallback;
}
function optionalFinite(value) {
  return typeof value === "number" && Number.isFinite(value) ? value : void 0;
}

// src/index.ts
var name = "selection-assistant";
var inject = ["llm", "connection"];
function apply(ctx, config) {
  const settings = readSettings(config);
  trace(`apply: mounting routes llm=${ctx.llm !== void 0} provider=${settings.provider ?? "auto"} model=${settings.model ?? "auto"}`);
  ctx.effect(() => ctx.connection.fetch.register({
    path: RUN_ROUTE,
    methods: ["POST"],
    requestBody: "buffered",
    fetch: (request) => runResponse(ctx, settings, request)
  }), `selection-assistant: POST ${RUN_ROUTE}`);
  ctx.effect(() => ctx.connection.fetch.register({
    path: HEALTH_ROUTE,
    methods: ["GET"],
    requestBody: "buffered",
    fetch: async () => healthResponse(ctx, settings)
  }), `selection-assistant: GET ${HEALTH_ROUTE}`);
  trace("apply: both routes registered");
}
export {
  apply,
  inject,
  name
};
