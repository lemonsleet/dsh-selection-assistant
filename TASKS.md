# TASKS.md

> 现在要做什么、卡在哪。**完成即删**——做完的事进 `CHANGELOG.md`，这里不留历史。
> 只写正在进行的活；没有在做的活就留空，不要用"未来可能"填满它。

---

## 进行中

**发布到插件市场**。代码与元数据已就绪，卡在 npm 账号停用。

### 阻塞：npm 账号预防性停用

2026-11-29 用恢复码登录 npm 网站，触发预防性保护，账号 `lemonsleet` 进入**只读模式 72 小时**。

- 解除时间：**2026-12-02 03:44 UTC = 北京时间 12-02 11:44**
- 期间：可浏览/安装，**不能发布、不能建 token、不能改设置**
- 官方说明：恢复码登录属安全敏感操作，72 小时自动解除，**无需申诉**；提前联系 support 无效（邮件第 7 条写明窗口结束后仍有问题才联系）

**根因记录**（避免重犯）：账号 2FA 用的是**安全密钥**（WebAuthn），无法产生 CLI 所需的 6 位 TOTP，于是走恢复码登录 → 触发停用。后续若需 CLI 发布，应在浏览器创建**勾选 Bypass 2FA 的 granular token**；若要换 2FA 类型，选**认证器 App（TOTP）**，它会给出可扫的二维码。

### 解除后按顺序做

- [x] **1. GitHub 仓库**：<https://github.com/lemonsleet/dsh-selection-assistant>，已公开，`main` 分支已推送。
- [ ] **2. 解除后第一件事：重设 2FA 为认证器 App**
  停用窗口内无法修改。窗口结束后去 <https://www.npmjs.com/settings/lemonsleet/profile> → 双因素身份验证 → 修改，改为 TOTP 并扫码。**同时重新生成恢复码**——旧的 5 个已在对话中暴露。
- [ ] **3. 发布 npm**：`npm publish`（`publishConfig.access: "public"` 已就位，`prepublishOnly` 自动跑 `check` + `build`）。
  发布前先确认写权限，避免又一轮失败重试：`Invoke-WebRequest -Method Put` 探测应返回 **400**（认证通过、body 不合法），而不是 401/403/404。
- [ ] **4. 提交收录**：<https://github.com/polang233/dsh-plugin-index/issues/new?template=plugin-add.yml>
  表单只要求「npm 包名**或**仓库地址」，两者不同名不影响。截图可选，可拖入 `docs/images/` 里的真实截图（1–6 张，每张配一句说明）。

## 待确认

- [ ] **重启 DSH 后验证本机安装**：包名改为 `@lemonsleet/dsh-selection-assistant`，profile 依赖键与 junction 已同步（备份在 `_archive/2026-11-29-pkgrename/` 与 `package.json.bak-20261129-*`）。重启后确认插件仍能加载、面板正常。
- [ ] **英文界面下验证单复数修复**：`countLabel` 新增单数字段，`1 word` / `1 char` 应正确。中文界面行为不变（两个字段填同一个字）。
- [ ] **市场详情页实际渲染**：两套 SVG（`preview.svg` / `preview.en.svg`）已在浏览器里验证过，但**未在 DSH 插件页里实际看过**。切换界面语言应分别显示中文图与英文图。
- [ ] **暗色主题**：`preview.mjs` 不支持暗色，面板与截图的暗色观感始终未确认。
- [ ] 非推理路由验证：在不先吐 `reasoning-delta` 的 provider 上，骨架屏 → 正文的过渡仍正常。
- [ ] `selection-assistant.log` 已长到 20KB+，确认是否需要清理策略。

---

## 已知边界（不是待办，是设计如此）

- 思考过程**按设计不显示**，见 `DECISIONS.md` D-013。不要因为"等待时显得空"而把它加回来。
- 追问线程只保留最近 6 轮（`slice(-6)`），更早的轮次从 `history` 中淘汰，这是有意的内存边界。
- `.sa-bubble` 的 `gap: 1px` 与 `padding: 3px` 不在间距刻度上，见 `AGENTS.md` §2.3——它们参与气泡定位计算，不是装饰。
- 图标**不画背景块**：Plugin Manager 自己绘制外围方块，自绘会叠成两层并在另一主题下露馅。
