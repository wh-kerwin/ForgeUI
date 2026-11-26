# 跨模型执行手册：逐任务测试、提交、合并 main

适用于 Claude、GPT、Codex 和其他代码模型。用户要求先交付方案，后续再执行；本文不是本次已执行功能的记录。

## 1. 可直接复制的启动指令

```text
你在既有项目 D:\WH\AI-diy\project001 生成式业务UI客户端 中工作。
请依次阅读：
1. 项目适用 AGENTS.md/全局规则与 CONTEXT.md。
2. docs/plans/2026-11-16-controlled-ui-design.md。
3. docs/plans/2026-11-16-controlled-ui-implementation.md。
4. docs/plans/2026-11-16-controlled-ui-runbook.md。
5. docs/plans/2026-11-16-controlled-ui-progress.md。

按照台账选择第一个未完成任务，从 T00 开始，严格串行执行。
每项任务：读取当前 main -> 创建单任务分支 -> 行为测试先失败 -> 实现
-> 定向测试 -> 全部门禁 -> review -> 提交 -> 合并到 main -> 验证 main
-> 记录证据 -> 才开始下一个任务。任务内步骤不是可跳过门禁的独立任务。
不要只报告“完成”或留下未合并分支后继续下一项。
UI 必须使用方案指定的 Ant Design 6/Recharts/现有主题实现。
复用已有 v2 契约、差异预览、运行时、模板、鉴权与业务操作链路。
不生成自由 CSS/JSX，不新建并行的业务状态或鉴权系统。
不得覆盖用户修改、跳过失败测试、静默丢弃不支持字段。
执行前检查 Git 与远端策略，按手册完成可执行的合并路径。
技能不可用时直接遵循文档，不为安装技能停工，不自动并行多个任务。
每个任务结束报告：变更、测试结果、提交 SHA、main 合并 SHA、下一任务。
遇到阻塞保留当前任务并说明证据；不得带着未完成任务进入下一任务。
```

## 2. 任务状态与完成条件

状态依次为 `TODO -> IN_PROGRESS -> VERIFIED -> MERGED -> DONE`；异常用 `BLOCKED`。

- VERIFIED：实现、测试、review 完成，尚未合并。
- MERGED：已进入目标 main，尚未完成合并后的必要核验。
- DONE：合并后校验通过，台账记录有效证据；有远端时还必须确认 origin/main 包含该提交。
- 如果分支已合并但后续核验失败，留在 MERGED/BLOCKED，立即修当前问题，不能开始下项。
- 不把“创建 PR”“开启自动合并”“测试已启动”“本地提交完成”当 DONE。

台账不能在提交前写一个不存在的 merge SHA。任务提交记录状态 VERIFIED 和基线，合并后记录真实 SHA；补充台账的小型文档提交属于同一任务的收尾，不是下一功能任务。该补充只需文档校验，不重复完整功能测试。

## 3. Git 流程

本次方案生成时工作区在 main，存在未跟踪 `.claude/`；执行者重新核对，不添加或删除不属于本任务的文件。方案文档未提交时先用单独 docs 分支纳入 main，不能混入第一项功能提交。

当前环境命令须带 `rtk`；其他模型环境没有 RTK 时用等价原命令并记录。以下以 T01 为例，执行者将任务 ID 替换为当前任务。每条命令独立运行并检查退出码，失败即停止依赖步骤。

### 3.1 每项任务开始

```powershell
rtk git status --short --branch
rtk git remote -v
rtk git fetch origin
rtk git switch main
rtk git pull --ff-only origin main
rtk git rev-parse HEAD
rtk git switch -c feat/cui-t01-view-capabilities
```

没有 origin 时跳过 fetch/pull/push，记录 LOCAL_ONLY 并在本地 main 完成合并；不要凭空设置远端。存在远端而网络不可用时属于阻塞，不能声称远端完成。

若用户修改阻碍切换：保留原目录，使用项目内 `work/worktrees/cui-t01` 的隔离 worktree，并在主工作区 `.git/info/exclude` 排除 `/work/worktrees/`。创建前检查路径未被占用、分支不存在；不能自动 stash 或 reset 用户内容。worktree 不含 node_modules 时执行 npm ci。main 被其他 worktree 使用时在拥有 main 的工作区做最终整合，不能强制抢占。

### 3.2 实现与提交

```powershell
rtk git diff --check
rtk git diff --stat
```

按任务列出的文件逐个 `git add <实际文件路径>`，禁止 `git add .` 把用户文件、运行数据和截图缓存全部纳入。提交命名示例：`feat(cui-t05): render management blueprint`。一个任务允许多个 fix/test 提交，但合并边界只能覆盖该任务。

review 至少逐项检查：行为是否满足测试、旧页面是否兼容、数据是否进入模板、锁是否绕过、错误是否保留原页、视觉是否经过浏览器检查。模型自审可以执行，不要求额外代理或人工审批。

### 3.3 合并路径 A：允许直接推送 main

先 fetch 最新 origin/main，将其合入任务分支；若产生代码变更或冲突，重新运行相关测试和完整门禁。完成后：

```powershell
rtk git switch main
rtk git pull --ff-only origin main
rtk git merge --no-ff feat/cui-t01-view-capabilities -m "merge(cui-t01): preserve composed CRUD views"
rtk git rev-parse HEAD
```

在这个合并后的 main 上运行完整公共门禁及当前任务专项测试，全部通过后再执行 `rtk git push origin main`。记录 merge SHA，补台账并提交、推送；fetch 后以 `git merge-base --is-ancestor <mergeSHA> origin/main` 退出码 0 确认祖先关系。

若推送因远端推进失败，不 force push；fetch、整合远端变更、重新验证后再推。推送失败不开始下个任务。

### 3.4 合并路径 B：main 受保护、要求 PR

推送任务分支，使用环境已授权的 Git 平台 CLI 创建 PR；描述包含问题、最终行为、测试证据和回退方式。多行描述写文件并用 `--body-file`，不要拼接 shell 字符串。

等待必需 CI 与仓库审批规则满足，再通过正常 PR merge；不 bypass、不关闭保护。同步本地 main，在合并结果上跑当前专项、contract:check、build，并检查合并提交对应 CI 成功；若 CI 没有覆盖全部公共门禁，本地补跑缺项。

如果需要其他人审批或没有合并权限，当前任务记 BLOCKED，提供 PR 链接/缺少条件并停止后续功能。用户的“逐项合并”要求不等于绕过仓库权限。不要只开启 auto-merge 就继续。

### 3.5 失败与回退

- 合并前测试失败：留在当前分支修复。
- 已合并但未推送 main 测试失败：在当前任务范围修复提交，禁止 reset 已有用户提交。
- 已推送的缺陷：新建当前任务修复分支并走同样门禁；必须回退时用 git revert，保留历史。
- 不以改快照、删除断言、提高超时或关闭 ESLint/安全检查掩盖问题。

## 4. 公共测试门禁 G

每个功能任务合并前全部运行；直接合并路径在 main 上再运行一次。命令来自当前仓库 CI，未来 CI 新增要求同样执行。

```powershell
rtk npm run contract:check
rtk npm run format:check
rtk npm run lint
rtk npm run build
rtk npm test
rtk npm run test:ui
rtk npm run evaluate
rtk proxy cargo fmt --manifest-path src-tauri/Cargo.toml --check
rtk proxy cargo test --manifest-path src-tauri/Cargo.toml --lib
rtk proxy cargo check --manifest-path src-tauri/Cargo.toml --features updater
rtk npm audit --audit-level=high
```

T00 若发现已有失败，先在 T00 修复最小阻塞，不把失败当可无限继承的“历史问题”。网络服务不可用、系统工具链缺失应记录为 BLOCKED，不伪造通过。高风险依赖问题需定位实际依赖链，不能全量盲升或使用 force。

按文件跑定向测试（替换为任务实际测试文件，勿将占位名称照抄）：

```powershell
rtk proxy node --loader ./scripts/typescript-test-loader.mjs --test tests/presentationContract.test.ts
rtk npm run test:ui -- tests/ui/managementBlueprint.test.tsx
```

功能任务采用：写行为断言 -> 观察预期失败 -> 实现 -> 定向通过 -> G -> review -> commit/merge。测试失败必须是未实现行为导致，而非 import 拼错或环境未启动。

## 5. UI、E2E 与真实桌面验证

T00 建立浏览器 harness；T05 起所有可见 UI 任务增加对应场景。沿用 playwright-core，使用已安装浏览器或显式配置的浏览器路径，不假定 playwright-core 会下载浏览器。

计划新增命令：`npm run test:visual -- --case management`、`npm run test:e2e -- --case persistence`。这些命令目前不存在，由 T00 建立；在建立前不得宣称它们已通过。case 不存在、浏览器未找到、截图缺失必须非零退出，不能静默跳过。

- CI 截图比较使用固定操作系统/浏览器/字体；关闭动画并固定时区、时间和 fixture 数据。
- 关键区域像素差阈值默认 0.5%；超出需检查真实图片。基线不能由测试运行自动覆盖。
- 同时做 DOM 几何断言：页面无横向溢出、主要按钮可见、浮层不被裁切；可访问名称和键盘交互用行为断言。
- 第一套视觉基线要人工或执行模型实际查看截图并记录判定，不能只证明“生成了 PNG”。
- Web harness 用 mock Tauri 验证前端；存储、重启、宿主鉴权还必须有真实 Rust/SQLite 测试以及 T11/T14 的桌面 smoke。浏览器 mock 通过不等于 Tauri 通过。
- 测试使用隔离数据库和本地 HTTP fixture，不连接真实业务写接口、不修改同级 test-backend。

## 6. 交接要求

中断时写清任务 ID、分支、基线、最后通过的命令、失败输出摘要、下一具体动作。新模型先验证记录对应的提交仍存在，再继续；不要依靠聊天记忆推断完成情况。

文档性收尾仅运行 Markdown 格式、链接、git diff --check；不能把文档校验报告成应用测试。此次方案交付不要求运行全部 G，因为没有应用实现变更。
