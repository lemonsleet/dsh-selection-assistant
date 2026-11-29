# TASKS.md

> 现在要做什么、卡在哪。**完成即删**——做完的事进 `CHANGELOG.md`，这里不留历史。
> 只写正在进行的活；没有在做的活就留空，不要用"未来可能"填满它。

---

## 进行中

**发布到插件市场**。代码与元数据已改造到位，剩下三步都需要账号权限，我无法代做：

- [ ] **1. 建 GitHub 仓库**：`github.com/lemonsleet/dsh-selection-assistant`，公开。
  初始化 `git init` 并首次提交（当前目录还不是 git 仓库）。`package.json` 里的 `repository` 已按这个地址写好，若实际地址不同需同步改。
- [ ] **2. 发布 npm**：`npm login` 后 `npm publish`（当前 npm 未登录，`npm whoami` 报 ENEEDAUTH）。
  `publishConfig.access: "public"` 已写在 `package.json` 里，不必再带 `--access public`；scope 包若不声明这一项会默认私有，市场就装不了。`prepublishOnly` 会自动跑 `check` + `build`。
- [ ] **3. 提交收录**：填 <https://github.com/polang233/dsh-plugin-index/issues/new?template=plugin-add.yml>。
  市场要求：公开源码 + 可安装的 npm 版本 + 明确许可证，有自己的图标与完善描述者优先。当前三项均已满足（MIT、`icon.svg`、双语 `meta.description`）。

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
