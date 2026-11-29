# CHANGELOG.md

> 用户可感知的变化，按时间倒序。**只写已发生的**——计划、草案、设想不进这里。
> 内部规则与取舍理由见 `AGENTS.md` / `DECISIONS.md`。

---

## 2026-11-29 · 英文用户覆盖：英文 README 与英文详情页

之前只有中文文档，但市场面向所有 DSH 用户。现在补齐：

**`README.en.md`**：中文 README 的完整英译，不是摘要。结构、表格、五张截图一一对应，用的是**英文界面的真实截图**（`docs/images/en/`），不是中文截图配英文标题——那样看起来仍是个中文产品。

**英文详情页**：`docs/DETAIL.en.md` + `docs/preview.en.svg`，`locale/en.json` 的 `meta.detail` 指向它；中文仍指向 `DETAIL.md`。两份 SVG 都是 640×300、内嵌真实截图、无 script/style/text/动画/远程资源。

**描述精简**：中英文 `meta.description` 都删掉了「点哪一个才发请求，所以只想复制时划词不花钱。每个模式的结果都会缓存…答案一律用你的界面语言…思考过程不显示…」四句——那些是设计理由，属于 README，不属于一句描述。现在描述只讲**它是什么、有哪四个动作、怎么用**。中文从 271 字符降到 178，英文从 941 降到 624。

### 顺带修掉一个真实缺陷：英文下的「1 words」

英文界面里单数仍显示复数：`1 words`、`Chinese · 1 words`。`countLabel` 只会拼 `unitWord`，而英文的 `unitWord` 是 `words`。

修法是给 `Copy` 增加 `unitWordOne` / `unitCharOne` 两个单数字段（中文两个字段填一样的字，所以行为不变）。同时删掉 `panel.ts` 里 `translationMeta` 那段**内联重复实现**——它自己又写了一遍同样的分支，导致修一处漏一处：元信息行说 `1 words` 而它上方的 chip 是对的。现在只有 `countLabel` 一个实现。

- 涉及：`README.en.md`（新增）、`docs/DETAIL.en.md`、`docs/preview.en.svg`、`docs/images/en/`（5 张）、`locale/*.json`、`src/client/dictionaries.ts`、`src/client/machine.ts`、`src/client/panel.ts`、`preview.mjs`（新增 `PREVIEW_LOCALE=en`）、`package.json`（`files` 补 `README.en.md`）。
- 新增测试 `a count of one takes the singular unit`，测试数 169 → 170。

---

## 2026-11-29 · 配图换成真实组件截图

原来 README 顶部那张 `docs/preview.svg` 是手绘的示意图——灰条、色块拼出来的"像截图的东西"。它没有说假话，但也没说什么真话：看不出译文有多重、要点长什么样、失败卡片怎么排。示意图能表达"有个面板"，表达不了"这个面板值不值得装"。

**现在用真实组件截图**：`preview.mjs` 渲染真实 React 组件 → 浏览器 2× 像素密度截图 → 五张进 `docs/images/`（动作条、翻译、解释、追问、失败）。读者看到的就是装上之后的样子，像素级一致。

**详情页仍是规范要求的单图 SVG**（`DETAIL.md` 只允许一行图片），但图里嵌的是**真实截图**的 base64，不是重绘。640×300、无 script/style/text/动画/事件处理器/远程资源，符合 `plugin-details.md` 的全部约束。

**删掉「和别的插件一起用」里的划词查词卡一节**：那段在教用户怎么和另一个插件共存，但读者根本不认识那个插件，也不知道自己装没装。现在只保留内置引用按钮被接管这一条——那是用户会真实撞上的事。

- 涉及：`README.md`、`docs/preview.svg`（重制）、`docs/images/`（5 张新增）、`CHANGELOG.md`。
- 顺带修正：`docs/images/bubble.png` 第一版误用了含大片空白的场景截图，已换成精确裁剪的 239×34。

---

## 2026-11-29 · README 与描述改成使用者视角

面向市场意味着读者变了：从"我自己"变成"一个不认识这个项目的人"。原来的 README 176 行里，约六成在讲 NDJSON 事件、`__ModuleLoader__`、`createPortal`、reducer 归属——那是给接手代码的人看的，而使用者只想知道装完之后怎么用、会不会花钱、会不会偷看别的东西。

**README 重写为 93 行**，按使用者真正会问的顺序组织：安装 → 怎么用（四个动作各自的表格，含"花不花钱"一列）→ 为什么划词不弹面板 → 关于等待 → 出问题的时候 → 它读走什么 → 配置 → 关闭。技术细节没有丢：`__ModuleLoader__` 单文件约束、`createPortal` 挂载点、`<<<NOTE>>>` 分隔标记这三条构建期约束并入了 `AGENTS.md` §6.1（那里是编码时该看的地方），其余已有归属。

**`package.json` 的 description 也还是最初版本**，而且与现在的实现不符（只提"翻译、解释、追问"，漏了引用）。已重写。`locale` 的双语描述同步扩充——市场详情页把 `meta.description` 当正文用，一句话简介撑不起详情页。

- 涉及：`README.md`（重写）、`AGENTS.md`（新增 §6.1）、`package.json`、`locale/en.json`、`locale/zh.json`。

---

## 2026-11-29 · 准备发布到插件市场

从"本机自用"改成"可以给别人装"。行为没有变化，变的是这个包能不能被一个陌生人在市场里装起来。

**包名**：`@local/dsh-selection-assistant` → `@lemonsleet/dsh-selection-assistant`。`@local` 是本地占位作用域，npm 不接受发布，市场也无从收录。同时去掉 `private: true`。

无作用域短名 `dsh-selection-assistant` 在 npm 上已被占用（`evanliu3594`，v0.2.5，2026-11-11 发布），而且它也是划词助手、只是范围扩大到任意桌面应用——名字和功能都撞了，只能改用带 scope 的名字。

**补齐市场要求的元数据**：`license`（MIT）与 `LICENSE` 文件、`author`、`repository`、`homepage`、`bugs`、`keywords`。市场收录要求"明确的许可证"，此前这个包一个都没有。

**安装说明进了 README**：新增「安装」一节，写清包名、安装命令、只使用当前会话的模型通道（不需另配 Key）、成本边界（划词不花钱）、以及它到底读走什么（选区 + 最多 1200 字符上下文）。这些是陌生人在装之前唯一想知道的事。

**市场详情页**：新增 `docs/DETAIL.md`（单图）+ `docs/preview.svg`（640×300 特性图），双语 `locale` 都声明了 `meta.detail`。`meta.description` 重写成完整的能力与边界说明——市场详情页把描述当正文用，不是一句话简介。

**图标按规范重画**：原图 64×64 且自带深色底块。规范要求 36×36 且**不画背景块**（Plugin Manager 自己会画外围方块，自绘会叠成两层、并在另一主题下露馅）。顺带修掉一个真问题：原来用 `currentColor` 描线，而图标是通过 `<img>` 加载的，`currentColor` 在那里解析为黑色，暗色主题下整张图会消失。改成字面色值。

**新增 `prepublishOnly`**：`npm publish` 前自动跑 `check` + `build`，避免把没构建或没过测试的产物推上去。

- 涉及：`package.json`、`LICENSE`、`icon.svg`、`locale/*.json`、`docs/DETAIL.md`、`docs/preview.svg`、`README.md`、`.gitignore`，以及 27 处源码里的包名引用。
- 本机安装同步改名（profile 依赖键 + junction），需重启 DSH 生效。

---

## 2026-11-29 · 间距回归刻度

面板内部的 17 处间距值不在刻度上（`5 / 7 / 9 / 11 / 18px`），是几轮迭代里逐个漂移出来的。单看每一处都只差一两像素，合起来让面板的纵向节奏显得随意——同一列按钮之间的间隙各不相同，列表与线程的行距也对不齐。

现在全部对齐到 2 / 4 / 6 / 8 / 10 / 12 / 14 / 16 / 24 / 32，改动集中在 `src/client/styles.css`：按钮与 tab 的 gap 统一为 4–6，水平内边距 8–12，列表与骨架屏的 gap 统一为 8，线程间距 10，错误卡片内距 8×10。

**唯一保留的例外是气泡条**（`.sa-bubble` 的 `gap: 1px` 与 `padding: 3px`）：它的宽度会被实测后用于定位，这两个值参与计算而不是装饰，改刻度会移动每个气泡。这条例外已写进 AGENTS §2.3 与 SPEC §2.2。

- 涉及：`src/client/styles.css`（17 处）、`AGENTS.md`、`docs/SPEC.md`。
- 顺带修正 SPEC §2.2 自身的一处错误：间距行原写「4 的倍数：4/6/8/10/11/14」，其中 11 不是 4 的倍数，也与刻度不符。
- 新增测试守住刻度：`spacing stays on the scale`，把 `.sa-bubble` 之外的任何非刻度间距判为失败。

---

## 2026-11-29 · 解释始终以用户首选语言作答

**问题**：解释 tab 的答案语言跟着**选区**走，而不是跟着**读者**走。选一段英文，界面是中文，解释却返回英文。

根因在提示词：解释分支只写了「用读者自己的语言」（in the reader's own language），没有点名具体语言。模型遇到这个说法时，把「读者」理解成了「这段文字的读者」，于是对齐到选区语言。翻译分支点名了目标语言，追问分支点名了 `answerLanguage`，只有解释这一条是含糊的。

**修复**：解释分支改为直接点名语言（`Write the whole answer in Chinese`），并明确禁止跟随选区语言切换——原文可以留在原语言，但解释本身必须用读者语言。翻译与追问的既有行为不变。

顺带把「界面语言 → 语言名」的映射收成一个函数 `answerLanguageOf`，请求体和面板元信息共用，避免两处各算一遍导致答案语言与标签不一致。

- 涉及：`src/host/prompt.ts`（解释分支点名语言）、`src/client/index.ts`（`answerLanguageOf`，替换四处重复的三元表达式）。
- 这是 Host 侧改动，需重启 DSH 生效。

---

## 2026-11-29 · 不再显示思考过程；追问发送即显示

**思考过程不再显示。** 推理模型（`trae/DeepSeek-V4-Flash-Official` 等）会在答案正文之前先吐一大段思考内容。上一版把这段内容当作"暗色斜体思考块"渲染出来，结果是：等待时面板被半成品的推理占满，读者要去分辨哪一段是思考、哪一段才是答案，而真正想要的答案被挤到下面。

现在只显示状态，不显示内容：思考期间是一行「正在生成…」加三个依次脉冲的点，答案到达后指示器消失、正文照常逐字流入。指示器带 `role="status"`，读屏可播报；`prefers-reduced-motion` 下动画停止但文字保留，不会退化成空白。

- 涉及：`src/client/panel.ts`（移除思考块，新增流式指示器）、`src/client/styles.css`（删除 `.sa-thinking`，新增 `.sa-live`）、`src/client/dictionaries.ts`（新增 `streaming` 文案）。
- 状态机仍保留 `reasoning` 字段：它不再用于显示，而是用来区分"模型在思考"与"什么都没到"——这正是骨架屏与指示器的切换依据。
- 决策：`DECISIONS.md` D-013。

**追问发送后，问题立刻出现在线程里。** 之前点发送后，问题留在输入框里，线程要等整段回答结束（`pushed` 那一刻）才出现问答对——慢模型下这段时间线程是空的，看起来像问题没发出去。

现在按回车的那一刻，问题就作为右侧气泡进入线程，其下同时出现回答区；回答区先显示「正在生成…」，随后在同一位置逐字替换为正文。回答完成后问答对归档进历史，气泡不会重复出现。

- 涉及：`src/client/machine.ts`（新增 `pending` 字段与 `asking` 动作；`pushed` 归档时清空）、`src/client/index.ts`（`onSend` / `onSuggest` 发送前派发 `asking`）、`src/client/panel.ts`（渲染在途问题与其下的回答区）。
- 失败时问题回到输入框，重试仍然可用（重试优先读草稿）。

---

## 2026-11-28 · 流式输出修复 + 翻译 tab 样式对齐设计图

**翻译和解释 tab 看起来"没有流式"。** 根因不在链路，而在被丢弃的块：当前模型路由先吐 `reasoning_content`，而 Host 的 `streamAnswer` 只转发 `text-delta`，把 `reasoning-delta` 静默丢了。于是整个思考阶段面板显示骨架屏，思考结束后答案一次性涌出。

修复是把 `reasoning-delta` 一路转到底：Host 转发 → 协议新增 `reasoning` 事件 → 客户端 `onReasoning` 回调 → 状态机 per-mode 存储 → 面板渲染。同时 Host 每次请求结束写一行遥测到 `selection-assistant.log`（`stream ok firstDeltaMs=… deltas=… reasoning=…`），用来区分"路由不流式"与"面板不重绘"。

**翻译 tab 对齐设计图**：移除语境说明的 `border-left`（设计图无此边框，之前像 blockquote 与译文争结构）；元信息与语境说明的行距按设计图收口。

> 本次引入的思考块显示已在 2026-11-29 移除，见上。

---

## 2026-11-28 · 翻译 bug 修复 + 追问 tab 重做

**译文出现重复与标记泄漏。** 两个独立缺陷：

- 重复：React 批处理让同一 tick 内的多个 delta 都读到旧的 `stateRef.current.answer`，各自派发重叠切片。改为在 `run()` 闭包里用局部累加器 `painted` 计算增量，不再从 React 状态读偏移。
- 标记泄漏：`<<<NOTE>>>` 分隔标记被切成两半到达，半截标记被画成正文。改为容忍空白的 `MARKER_PATTERN` + `stripMarkers` + 最长真前缀暂扣。

**追问 tab 重做**：空线程给一句提示与 2–3 个按选区类型派生的问法胶囊（模型生成，请求中/失败时用静态表兜底）；问答改为问题靠右、强调色 12% 底，回答左对齐正文；流式带光标。修正了 `askThread` 判定——只看 `answer !== ''` 会让成功追问后的整段对话消失。

---

## 2026-11-28 · 初始实现

按 `SPEC.md` 与设计稿实现完整插件：四层翻译结构、解释导语加要点、追问线程与胶囊；成本控制（选区零调用、按模式缓存、代次号作废在途请求、超长选区两级门槛、不劫持复制键）；面板定位与跟随、拖动、钉住；内置引用按钮接管。
