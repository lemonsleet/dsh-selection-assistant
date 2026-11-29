# 流式输出架构 · Streaming Architecture

> 本文档记录划词助手从模型到面板的完整流式输出链路，以及推理模型（reasoning）的特殊处理。这份记录的目的是：下次有人报告"流式不工作"时，不用从零再查一遍。

## 链路总览

```
模型适配器 (trae/deepseek/...)
  │  yield { type: 'text-delta', text }      ← 答案正文
  │  yield { type: 'reasoning-delta', text }  ← 思考内容（推理模型才有）
  ▼
Host streamAnswer (src/host/model.ts)
  │  send { type: 'delta', text }             ← 转发答案
  │  send { type: 'reasoning', text }          ← 转发思考
  │  controller.enqueue(JSON.stringify(event) + '\n')  ← NDJSON 逐行
  ▼
HTTP bridge (dsh-client-connection/src/http-bridge.ts)
  │  for await (const chunk of response.body) res.write(chunk)  ← 带背压，不缓冲
  ▼
Electron forwardWebRequest (app.asar/lib/main.js)
  │  return new Response(response.body, {...})  ← 流式 body
  │  注意：requestBody:'buffered' 只缓冲请求体，不缓冲响应
  ▼
客户端 readEvents (src/client/api.ts)
  │  reader.read() 循环，逐完整行 yield parseEvent(line)
  ▼
客户端 runAction (src/client/api.ts)
  │  answer += event.text; onDelta(answer)        ← 答案增量
  │  reasoning += event.text; onReasoning(reasoning)  ← 思考增量
  ▼
客户端 run() (src/client/index.ts)
  │  painted / paintedReasoning 本地累加器（防 React batching 重叠）
  │  dispatch({ type: 'delta', text }) / dispatch({ type: 'reasoning', text })
  ▼
reducer (src/client/machine.ts)
  │  delta case: answer += action.text, phase='ready', streaming=true
  │  reasoning case: reasoning += action.text, phase='ready', streaming=true
  ▼
面板渲染 (src/client/panel.ts)
  │  phase='loading' 且无 token → .sa-skeleton 骨架屏
  │  phase='ready' 且答案为空 → .sa-live 思考指示器（不显示思考内容）
  │  hasAnswer → translate/explain/ask 各自的正文块（带光标）
```

## 思考内容为什么不显示

`reasoning` 会一路传到 reducer 并存进 per-mode 结果，但**面板从不渲染它的文本**（D-013）。它只承担一个判断：模型是否已经开始产出（`phase` 从 `loading` 变成 `ready`），从而决定显示骨架屏还是思考指示器。

这一条是有意为之，不是遗漏：等待时最不需要的就是一段需要判断"这是思考还是答案"的文本。想加回思考块之前，先读 `DECISIONS.md` D-013 的"被否决的替代"。

## 推理模型的问题与解决

### 问题

活跃模型路由 `provider=trae model=DeepSeek-V4-Flash-Official` 来自第三方 `dsh-connect-trae` bundle（不在 app.asar 内，安装在 desktop profile 的 node_modules 里）。该适配器使用 OpenAI 兼容 SSE 解码（`SseDecoder` 类 + `decodeRawChatChunk`），在答案正文 `content` 之前先吐 `reasoning_content`，以 `{ type: 'reasoning', text }` chunk 形式 yield。

旧版 `streamAnswer` 只处理 `text-delta`，**丢弃了所有 `reasoning-delta`**。结果：
- 思考阶段（可能持续数秒）：面板显示骨架屏，无任何内容
- 思考结束：答案正文一次性到达（或几个大块），看起来像"没有流式"

### 解决

1. **Host**：`streamAnswer` 新增 `reasoning-delta` → `reasoning` 转发
2. **协议**：`StreamEvent` 新增 `{ type: 'reasoning'; text: string }`
3. **客户端**：`runAction` 新增 `onReasoning` 回调；`run()` 用 `paintedReasoning` 累加器 dispatch `reasoning` action
4. **状态机**：`reasoning` 字段 per-mode 存储，与 `answer` 同生命周期（loading 清空、mode 恢复、pushed 清空）
5. **面板**：不渲染思考文本，改为 `.sa-live` 思考指示器（一行「正在生成…」+ 三点脉冲）

### 为什么用本地累加器

React 18 的 automatic batching 会让同一 tick 内的多个 dispatch 合并。如果从 `stateRef.current.answer` 读取已派发的文本：
- 两次 delta 在同一 tick 到达
- 第一次读到旧 answer，dispatch `text.slice(0, 50)`
- 第二次也读到旧 answer（尚未重渲染），dispatch `text.slice(0, 80)`
- 两次 dispatch 合并后，`answer = oldAnswer + slice(0,50) + slice(0,80)` → 重复

`painted` / `paintedReasoning` 是 `run()` 闭包里的局部变量，不经过 React 状态更新周期，所以每次 delta 都能读到上一次的真实累加值。

## 遥测

每次请求结束后，Host 向 `selection-assistant.log` 写一行：

```
2026-11-28T12:07:31.000Z [selection-assistant] stream ok firstDeltaMs=234 deltas=12 reasoning=8
```

- `firstDeltaMs`：从 stream 开始到第一个 `text-delta` 的毫秒数。`-` 表示没有答案 delta（纯 reasoning 或空回答）。
- `deltas`：答案 delta chunk 数。
- `reasoning`：reasoning delta chunk 数。

这行日志区分两种"流式不工作"：
- **路由不流式**：`deltas=1` 且 `firstDeltaMs` 很大 → 适配器缓冲了整个响应
- **面板不重绘**：`deltas=12` 但用户看不到逐字 → 客户端渲染问题

## 客户端传输

桌面环境下 `__DSH_TRANSPORT__` = `{ ownsHost: true, streamBaseUrl }`（**无** `fetch` 函数），所以客户端用普通 `fetch(relative)` 发请求。`send()` 永远不把相对 URL 绝对化到 `streamBaseUrl`——从 `dsh-app://app` 发跨域请求会 `Failed to fetch`。

## 相关文件

| 文件 | 职责 |
|---|---|
| `src/shared/protocol.ts` | `StreamEvent` 类型、路由常量、边界常量 |
| `src/host/model.ts` | `streamAnswer`：模型流 → NDJSON 流，reasoning 转发，遥测 |
| `src/host/routes.ts` | `runResponse`：HTTP 路由 → `streamAnswer`，`trace` 写日志 |
| `src/client/api.ts` | `runAction`：NDJSON 流 → `onDelta`/`onReasoning` 回调；`readEvents`：逐行解析 |
| `src/client/index.ts` | `run()`：`onDelta`/`onReasoning` → `painted`/`paintedReasoning` → dispatch |
| `src/client/machine.ts` | reducer：`delta`/`reasoning`/`done`/`loading`/`mode` 等 action |
| `src/client/panel.ts` | `bodyOf`：骨架屏 / 思考指示器 / 正文渲染判定 |
| `src/client/styles.css` | `.sa-live` / `.sa-live-dots` / `.sa-caret` 样式 |
| `selection-assistant.log` | 遥测日志（插件目录下） |
