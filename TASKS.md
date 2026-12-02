# TASKS.md

> 任务清单。**做完的画勾保留，不删除**——这份文件同时是待办和已完成记录，翻一遍能看出项目走到哪一步。
> 条目只写"做什么"和必要的上下文；取舍理由进 `DECISIONS.md`，用户可感知的变化进 `CHANGELOG.md`。

---

## 总览

| 阶段 | 状态 |
|---|---|
| 实现与测试 | ✅ 完成（170 项测试） |
| 文档 | ✅ 完成（五份主文档 + 双语 README + 双语详情页） |
| 市场合规 | ✅ 完成（MIT、图标、双语描述、真实截图） |
| GitHub 仓库 | ✅ 完成（已公开并推送） |
| npm 发布 | ✅ 完成（0.1.0 已发布并验证可安装） |
| 市场收录 | ✅ 已提交 Issue #939，等维护者审核 |

---

## 一、核心实现

- [x] 读取 `SPEC.md` 与 `panel.html` 原型，确定插件形态（DSH 插件，非浏览器扩展）
- [x] Host 半：Cordis 插件，`inject = ['llm', 'connection']`，注册 `/api/selection-assistant/{health,run,suggest}`
- [x] Client 半：`__ModuleLoader__` 单文件产物，React 保持 external 与宿主共用实例
- [x] 选区检测：`selectionchange` + 120ms 防抖，不用 `mouseup`（触屏没有）
- [x] 气泡条：四个动作固定顺序（引用 → 翻译 → 解释 → 追问），位置由实测矩形计算
- [x] 面板：`createPortal` 挂到 `document.body`，避开 composer 的滚动裁剪
- [x] 三种模式：翻译 / 解释 / 追问，共用容器，切换不改变尺寸与位置
- [x] 流式渲染：`text-delta` 累积，`reasoning-delta` 只用于状态判定不渲染
- [x] 翻译的语境说明用 `<<<NOTE>>>` 分隔，半到达的标记暂扣不画
- [x] 追问多轮线程，保留最近 6 轮（`slice(-6)`）
- [x] 问法胶囊：按选区生成三条，失败时兜底不出现空白盒
- [x] 面板可拖动、可钉住，钉住后不跟随选区、点外部不关闭
- [x] 键盘：`Esc` 关闭、`1/2/3` 切模式、`Tab` 不逃出面板
- [x] 无障碍：焦点环、`aria-live`、`prefers-reduced-motion` 覆盖全部动效

## 二、成本控制

- [x] 划词不发请求——意图必须由一次点击确定
- [x] 结果缓存 `AnswerCache`（MAX_ENTRIES=32），同选区同模式同语言复用
- [x] `Generation` 计数器 + `AbortController`，换选区立即真正中止在途请求
- [x] 长选区两级门槛：超过 2000 字符先确认，超过 4000 字符直接拒绝
- [x] 不接管 `Ctrl/Cmd+C`
- [x] 发送前 preflight 检查路由可用性（不调模型、不花钱）

## 三、测试

- [x] 170 项测试，覆盖 reducer、定位、Host 路由、成本控制、产物结构
- [x] 守护测试：`panel.ts` 不出现 `sa-thinking` 与 `state.reasoning`（确保思考不渲染）
- [x] 守护测试：间距必须落在刻度上，`.sa-bubble` 是唯一例外
- [x] 守护测试：产物里必须有 suggest 请求，且没有冗余的开始按钮
- [x] 单复数测试：`countLabel` 在 count=1 时用单数单位

## 四、文档

- [x] `README.md`——使用者视角：装、用、为什么不直接弹面板、省钱的地方、出问题怎么办
- [x] `README.en.md`——英文版，逐节对应，非摘要
- [x] `AGENTS.md`——硬规则、边界、反模式、交付前检查
- [x] `DECISIONS.md`——D-001 至 D-016
- [x] `CHANGELOG.md`——按 Keep a Changelog 标准，一次发布一条
- [x] `docs/SPEC.md`——数值权威
- [x] `docs/streaming.md`——流式链路说明
- [x] 五份主文档职责不重叠（见 AGENTS §1）
- [x] 归档过期设计稿到 `_archive/2026-11-28-selection-assistant-docs/`

## 五、市场合规

- [x] 包名去掉 `@local` 作用域，改为 `@lemonsleet/dsh-selection-assistant`
- [x] 移除 `private: true`，补 `publishConfig.access: "public"`
- [x] 补 MIT `LICENSE`、`repository` / `homepage` / `bugs` / `author` / `keywords`
- [x] `cordis.patch.yml` 的 `name` 与 `package.json` 的 `name` 一致
- [x] 图标 `icon.svg` 重绘为 36×36，**不画背景块**，字面色值（不用 `currentColor`）
- [x] 双语 `meta.title` / `meta.description`，描述精简到讲"是什么、怎么用"
- [x] 详情页 `docs/DETAIL.md` + `docs/DETAIL.en.md`，各自恰好一行图片
- [x] 详情图改为**真实组件截图**内嵌的自包含 SVG（640×300，无 script/style/text/动画/远程资源）
- [x] README 配图换成真实截图，中英各一套
- [x] `preview.mjs` 支持 `PREVIEW_LOCALE=en` 出英文界面
- [x] 同步本机 profile 依赖键与 junction，清除旧 `@local` 链接
- [x] 包管理器统一为 **pnpm**（`packageManager: "pnpm@10.15.1"`，`pnpm-lock.yaml` 已重新生成并通过 `--frozen-lockfile`）。归档畸形的 `package-lock.json` 到 `_archive/2026-11-29-npm-lock-revert/`，见 D-017

## 六、发布

### 已完成

- [x] **GitHub 仓库**：<https://github.com/lemonsleet/dsh-selection-assistant>，已公开，`main` 已推送
- [x] **npm 发布**：`@lemonsleet/dsh-selection-assistant@0.1.0` 已上线
  <https://www.npmjs.com/package/@lemonsleet/dsh-selection-assistant>
  `PUT` 返回 202（已接受、异步处理），约 1 分钟后 registry 可查
- [x] **验证发布结果**：`npm view` 返回 `0.1.0`，`latest` 指向它，MIT，27 文件 / 884.2 KB
- [x] **验证可安装**：在干净临时目录 `npm install @lemonsleet/dsh-selection-assistant@0.1.0` 成功；
      `client.js` 与本地构建 SHA256 一致；包名与 `cordis.patch.yml` 的 `name` 一致

### 经历过的问题（备查）

- 2026-11-29 用恢复码登录 npm 网站，触发 72 小时只读保护（12-02 11:44 解除）。根因是 2FA 用安全密钥、产不出 CLI 需要的 TOTP，详见 D-016
- 停用期间既有 token 被撤销，需重新创建
- **token 必须选 `Read and write (publish and stage)`**，不是 `(stage only)`——后者只能暂存，不能直接发布，会留下 `0.0.0-stage` 占位版本
- **Bypass 2FA 必须勾**，否则 CLI 拿不到验证码
- **Organizations 权限设为 `No access`**：组织权限只管成员与设置，不给予发布权限；选它会要求指定组织否则无法提交
- 探测发布权限时 `PUT` 返回 **402** 属正常（scope 首次发布前的占位响应），不代表无权限

### 待办

- [x] **提交市场收录**：Issue <https://github.com/polang233/dsh-plugin-index/issues/939>（2026-12-02）
  正文用纯中文，附 4 张真实截图（指向 GitHub raw 链接）。等维护者审核合并进索引。
  索引不是自动抓 npm 的，是人工审核的 GitHub 仓库，所以发布 npm 后仍需这一步。
- [ ] **重设 2FA 为认证器 App（TOTP）**：下次发布不再依赖 bypass token
  <https://www.npmjs.com/settings/lemonsleet/profile> → 双因素身份验证 → 修改 → 选认证器 App → 扫码
  **同时重新生成恢复码**——旧的 5 个已在对话中暴露
- [ ] **删除已暴露的 `dsh-publish` token**：<https://www.npmjs.com/settings/lemonsleet/tokens>
- [ ] **处理 `0.0.0-stage`**：stage-only token 留下的占位版本，不影响安装，可 deprecate 标记
- [ ] **长期**：Bypass 2FA 的 token 自 2027-01 起不能再用于直接发布（npm 页面警告），届时必须改用 TOTP

## 七、待验证

- [ ] **重启 DSH 后确认插件仍能加载**：包名已改为 `@lemonsleet/dsh-selection-assistant`，profile 依赖键与 junction 已同步（备份在 `_archive/2026-11-29-pkgrename/` 与 `package.json.bak-20261129-*`）
- [ ] **英文界面下验证单复数**：`countLabel` 新增单数字段，`1 word` / `1 char` 应正确；中文行为不变（两字段同字）
- [ ] **详情页在 DSH 插件页的实际渲染**：两套 SVG 已在浏览器验证，但未在 DSH 里看过；切换界面语言应分别显示中/英图
- [ ] **暗色主题**：`preview.mjs` 目前只出浅色，面板与截图的暗色观感始终未确认
- [ ] **非推理路由**：在不先吐 `reasoning-delta` 的 provider 上，骨架屏 → 正文的过渡仍正常
- [ ] **日志轮转**：`selection-assistant.log` 已长到 20KB+，确认是否需要清理策略

---

## 已知边界（不是待办，是设计如此）

- 思考过程**按设计不显示**，见 D-013。不要因为"等待时显得空"而把它加回来。
- 追问线程只保留最近 6 轮（`slice(-6)`），更早的轮次从 `history` 淘汰，这是有意的内存边界。
- `.sa-bubble` 的 `gap: 1px` 与 `padding: 3px` 不在间距刻度上，见 AGENTS §2.3——它们参与气泡定位计算，不是装饰。
- 图标**不画背景块**：Plugin Manager 自己绘制外围方块，自绘会叠成两层并在另一主题下露馅。
- 包名带 `@lemonsleet` 作用域：无作用域的 `dsh-selection-assistant` 已被他人占用（v0.2.5）。
