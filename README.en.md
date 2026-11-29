# Selection assistant

[简体中文](./README.md) · **English**

Select text in a DSH conversation and four action buttons appear under it: **Quote · Translate · Explain · Ask**. Nothing opens and nothing is sent until you click one.

![The action strip that appears under a selection](docs/images/en/bubble.png)

**Translate** — the translation is the main event; metadata and a context note sit below it:

![Translation result](docs/images/en/translate.png)

**Explain** — always three points, readable at a glance:

![Explanation result](docs/images/en/explain.png)

**Ask** — three questions generated from this passage; click one to send it:

![Follow-up thread](docs/images/en/ask-empty.png)

When something goes wrong, the panel says why and keeps your selection:

![Failure state](docs/images/en/failed.png)

## Install

```bash
dsh plugin --profile desktop add @lemonsleet/dsh-selection-assistant
```

Or open **Plugins → Add plugin** in DSH and enter `@lemonsleet/dsh-selection-assistant`. Restart DSH afterwards.

No API key and no model setup: it uses whichever channel your current session already runs on.

## Using it

1. Select a passage in the conversation with your mouse.
2. An action strip appears under the selection. Click the action you want.
3. The panel opens and streams the answer.

| Action | What it does | Cost |
|---|---|---|
| **Quote** | Inserts the passage into the composer as a citation, then closes the panel | Free |
| **Translate** | Translates into your interface language, with part of speech, language, character count and a one-line context note | One call |
| **Explain** | A lead sentence plus three points: what it is, why it matters here, and what people most often get wrong | One call |
| **Ask** | Opens a multi-turn thread, seeded with three suggested questions; you can also type your own | One call per question |

**Quote comes first** for a reason: it is the only action that costs nothing, so a reader who just wants to quote a passage does not have to step past three buttons to reach it.

The four buttons never reorder themselves. A tool used dozens of times a day is better served by muscle memory than by "smart" sorting.

### Translate and explain

- **Answers are always in your interface language.** If your interface is English and you select Chinese text, the explanation is in English. The passage's own language only decides the direction of a translation.
- The translation is the largest thing on the panel (18px, dropping to 16px for Chinese, where characters carry more weight). Metadata and the context note sit below it in smaller type.
- Explain always gives exactly three points rather than a wall of prose.

### Ask

Click **Ask** and the panel offers three questions generated from the passage itself. Click one to send it immediately, or type your own in the box.

Your question appears in the thread the moment you send it, with the answer streaming in below. The thread keeps the most recent six turns; older ones drop off. That is a deliberate memory bound, not a bug.

### The panel

- **Position**: 8px below the selection, left edges aligned. It flips above when there is no room below, and always keeps 12px from the window edges.
- **Follows the selection**: unless pinned, it tracks the selection as you scroll or resize.
- **Drag**: grab the strip along the top of the panel to move it off the selection.
- **Pin** (📌): a pinned panel ignores outside clicks and stops following the selection, so you can work elsewhere while reading. **Closing the panel unpins it.**
- **Keyboard**: `Esc` closes; `1` / `2` / `3` switch to Translate / Explain / Ask. Digits type normally while the caret is in the ask box.

## Why selecting text does not open the panel

This is the core design decision: **selecting text only produces buttons, and buttons cost nothing.**

| What you do | Cost |
|---|---|
| Select text | **0** |
| Copy it, or just select and move on | **0** |
| Click one of the buttons | One call |

Most selection tools open on select, and some translate immediately. But how often do you actually want a translation when you select text? Most of the time you just want to copy it. Calling the model by default gambles on your intent every time you select something — and a wrong guess costs a request and a wait.

So here, **intent is never guessed, only asked — and asking costs nothing.**

### Four more places it saves

1. **Result cache**: the same passage, same action, same question is reused rather than requested again. Select the same term ten times in one document and you pay once.
2. **Changing the selection aborts**: a new selection really aborts the request in flight, rather than ignoring its result. Ignoring it still means you paid.
3. **Long selections ask first**: past 2000 characters it shows the count and waits for a second click; past 4000 it refuses. Accidentally selecting a whole page cannot become one huge request.
4. **No `Ctrl/Cmd+C` hijacking**: copying belongs to the system, not to a plugin.

## While it is working

The model may spend a few seconds thinking before answering. During that time the panel shows a single line — "Generating…" — with three pulsing dots.

**The thinking text itself is never shown.** That is deliberate: the last thing you need while waiting is a block of text that makes you work out whether it is reasoning or the answer. Once the answer starts arriving, the indicator disappears and the text streams in.

## When something goes wrong

- **Failures explain themselves**: the card has three parts — what happened, why, and what you can still do. Known errors (no model selected, unsupported reasoning effort, expired credentials) each say their own thing instead of collapsing into one generic "could not connect".
- **Your selection is kept**: retrying repeats the same request; you do not have to select the passage again.
- **A preflight check runs first**: before the real request, the panel checks that the route resolves at all (no model call, no cost). If it cannot work, it says so instead of letting you wait.

## What it reads

The selected text, plus up to 1200 characters of surrounding context, sent to your current session's model channel.

Beyond that: it does not read the page, upload files, write to any external service, or store an API key. Selections inside an input field (`textarea` or editable area) do **not** trigger it — that is editing, not reading.

## Configuration

Everything works out of the box. To pin a model or lower the output ceiling, override the row in your profile's `cordis.patch.yml`:

```yaml
- id: selection-assistant
  config:
    model: deepseek-v4.1-flash
    maxTokens: 4096
```

| Field | Default | Meaning |
|---|---|---|
| `provider`, `model` | follows the session | Pins the answering model; leave empty to follow the session's selection |
| `reasoningEffort` | follows the route | Retried once at a lower effort if the route rejects it |
| `maxTokens` | `4096` | Output ceiling per answer |
| `temperature` | not sent | Sampling is left alone unless you configure it explicitly |
| `timeoutMs` | `120000` | End-to-end limit, including the first token |
| `contextChars` | `1200` | How much surrounding context travels with the selection |
| `enabled` | `true` | Master switch; when off the endpoints return 503 |

## Turning it off

Disable it in the plugin manager. It takes effect immediately with no restart: the panel disappears and the endpoints unregister. Conversation content you already have is unaffected.

## Alongside other plugins

DSH's built-in **Quote** button is taken over and replaced with an empty cell, so a selection does not produce two quote buttons a few pixels apart. The other capabilities of that plugin keep working.

## Development

Sources, build, tests and architecture are described in [`AGENTS.md`](./AGENTS.md) and [`docs/`](./docs).

```bash
npm install && npm run build   # produces index.js and client.js
npm run check                  # type check + artifact consistency + tests
```

`index.js` and `client.js` are build artifacts — do not edit them by hand. Design values live in [`docs/SPEC.md`](./docs/SPEC.md); the reasoning behind the choices is in [`DECISIONS.md`](./DECISIONS.md).

## License

[MIT](./LICENSE)
