# Controlled Generative UI Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.
> 跨模型补充：无此技能时直接按本文和执行手册执行；不需要安装专有技能。Claude、GPT 和其他模型使用同一测试与合并门禁。

**Goal:** 交付可锁定主题与布局、使用业务组件目录生成、支持局部修改和撤销的业务 UI，并完成 A2UI 1.0 受控适配试点。

**Architecture:** 扩展既有 PageDefinition v2 的可选 presentation，复用现有运行数据、鉴权、模板与候选差异流程。固定页面骨架和组件目录由客户端实现；主题、锁和修订号由宿主维护。A2UI 通过受限 adapter 进入同一候选校验/保存链路。

**Tech Stack:** React 19、TypeScript、Ant Design 6、Recharts 3、Zustand 5、Vite 7、Tauri 2、Rust、SQLite、Node test runner、Vitest/RTL、playwright-core。

---

## 0. 必须先读

1. [设计与 UI 规范](2026-11-16-controlled-ui-design.md)：指定组件、外观、数据结构、权限边界。
2. [执行手册](2026-11-16-controlled-ui-runbook.md)：逐任务分支、测试门禁 G、合并和故障流程。
3. [任务台账](2026-11-16-controlled-ui-progress.md)：确定当前任务。

基线 `50a3e2938be7d9ff9b4a2408ea3dea4dada7f5b1`。新增路径是实施目标，尚不存在；已有路径已核对。执行时若路径变化，先定位真实入口并记入台账，不机械新建重复实现。

每项任务都必须完成“测试 -> 实现 -> G -> review -> 提交 -> main 合并核验 -> 台账 DONE”。不得把所有任务做完才统一测试或合并。除任务内独立检查可并发运行外，功能任务严格串行。

本文不提供未经运行的整套实现代码；给出固定契约、具体修改路径、操作步骤和行为断言，执行者在当前代码上实现并用测试证明。

## 1. 任务顺序与里程碑

| ID  | 交付                         | 前置            | 建议分支                           | 完成后可见结果             |
| --- | ---------------------------- | --------------- | ---------------------------------- | -------------------------- |
| T00 | 基线与浏览器验证设施         | 文档已纳入 main | chore/cui-t00-baseline             | 后续任务有可重复测试入口   |
| T01 | 修正 CRUD 对页面视图的覆盖   | T00 DONE        | fix/cui-t01-view-capabilities      | 列表、图表、指标可共存     |
| T02 | presentation 契约与兼容读取  | T01 DONE        | feat/cui-t02-presentation-contract | 新旧定义可验证、迁移、保存 |
| T03 | 项目主题规范与隔离           | T02 DONE        | feat/cui-t03-design-policy         | 主题稳定、不串色、可持久化 |
| T04 | 业务 Catalog 与插槽校验      | T03 DONE        | feat/cui-t04-business-catalog      | 模型能力与渲染能力一致     |
| T05 | 标准管理页骨架               | T04 DONE        | feat/cui-t05-management            | 第一个可用受控业务页面     |
| T06 | 数据看板骨架                 | T05 DONE        | feat/cui-t06-dashboard             | 图表、指标、可编辑明细共存 |
| T07 | 生成请求与预算改造           | T06 DONE        | feat/cui-t07-generation            | 自然语言生成两个受控骨架   |
| T08 | 组件选择与人工属性编辑       | T07 DONE        | feat/cui-t08-inspector             | 用户可直接调整页面         |
| T09 | 锁与修订校验引擎             | T08 DONE        | feat/cui-t09-edit-policy           | 模型不能越界修改           |
| T10 | 局部生成、完整差异、撤销重做 | T09 DONE        | feat/cui-t10-refinement            | 修改局部并保留运行状态     |
| T11 | 模板、历史、重开闭环         | T10 DONE        | feat/cui-t11-persistence           | 设计结果可复用与恢复       |
| T12 | A2UI SDK 核验和协议适配      | T11 DONE        | feat/cui-t12-a2ui-adapter          | 受控消息可转换为同一候选   |
| T13 | A2UI React 试点与流式更新    | T12 DONE        | feat/cui-t13-a2ui-preview          | 开关内可演示协议渲染       |
| T14 | 完整回归与验收材料           | T13 DONE        | test/cui-t14-acceptance            | 验收矩阵及最终交接齐全     |

里程碑 M1=T06（高质量本地骨架）；M2=T11（生成、编辑、保存闭环）；M3=T14（协议试点及完整验收）。本轮只交付两个新骨架，不在任务中夹带自由画布或新增业务后台。

## T00. 建立真实基线与浏览器验证设施

**修改：** `package.json`、必要时 `.github/workflows/ci.yml`、`.gitignore`。
**新增：** `scripts/test-controlled-ui.mjs`、`tests/browser/controlledUiHarness.tsx`、`tests/browser/fixtures.ts`、`tests/browser/controlledUi.spec.mjs`、`docs/optimization/controlled-ui-baseline.md`。
**复用：** `vitest.config.ts`、`tests/ui/setup.ts`、`scripts/smoke-query-cancellation.mjs` 的隔离进程思路。

步骤：

1. 检查 Git 状态、工具链、CI、包锁和实际运行入口；执行 G 并记录每项退出码。原有失败在当前任务最小修复，不能先做 T01。
2. 核查现有脚本是否已有可复用浏览器 harness，优先扩展。建立仅测试使用的入口，不让测试页进入正式生产路由。
3. 以 fixture 驱动 GeneratedPage，模拟查询和动作，禁止触发真实服务；浏览器脚本自动启动/关闭 Vite，端口冲突明确失败。
4. 加入 `test:visual` 和 `test:e2e` scripts，明确支持的 case 列表。建立 baseline case；后续 case 在对应任务加入。
5. 写失败退出测试：不存在 case、缺浏览器、页面启动失败均非零退出；失败截图和日志保存到 `artifacts/controlled-ui/<task>/`。
6. 核对基线截图与测试结果，记录 Node/npm/Rust/浏览器版本；完成本任务 Git 闭环。

**专项测试：** `rtk npm run test:visual -- --case baseline`；`rtk npm run test:e2e -- --case baseline`。另验证 unknown case 返回非零。截图核验后才能建立初始基线。
**验收：** G 通过；脚本不静默 skip；测试进程退出后无占用端口或残留后台进程。
**提交：** `test(cui-t00): establish controlled UI baseline and browser harness`。

## T01. 去除 CRUD 对视图与指标的隐式覆盖

**修改：** `src/features/pages/GeneratedPage.tsx`、`PageViewRenderer.tsx`、`pageRendererRegistry.ts`、`viewCapabilities.ts`。
**测试：** 新增 `tests/ui/composedCrudViews.test.tsx`；扩展 `tests/ui/businessCrud.test.tsx`、`tests/ui/metricPanel.test.tsx`、`tests/previewCapabilities.test.ts`。

步骤：

1. 写失败用例：同时提供 list/chart、合法 metric 与 update operation，图表切换和指标仍应可见；当前强制列表逻辑应使该用例失败。
2. 删除 isCrudPage 对 renderedViews/showStats 的全页决定权，保留布局样式与操作授权各自职责。
3. 按当前 view 的能力交付事件；chart 不显示编辑行按钮，list 可编辑；tabs/split 子树分别校验能力。
4. 未支持操作显示明确状态；不得为了显示按钮而扩大 allowedOperations。
5. 校验 streaming、unbound、stale 仍禁写；运行专项、G，review 后合并。

**断言：** update 存在不使 chart 消失；metric 范围标识存在；删除仍确认；chart 不触发 mutation；嵌套 view 的 unsupported action 不泄漏。
**专项：** `rtk npm run test:ui -- tests/ui/composedCrudViews.test.tsx tests/ui/businessCrud.test.tsx tests/ui/metricPanel.test.tsx`。
**提交：** `fix(cui-t01): preserve composed views alongside CRUD actions`。

## T02. 扩展 v2 presentation 并闭合兼容边界

**修改：** `contracts/page-definition-v2.schema.json`、`scripts/generate-page-contract.mjs`（仅生成能力不足时）、`src/features/pages/contracts/pageDefinition.ts`、`migrateV1.ts`、`pageProjections.ts`、`src-tauri/src/domain/page_definition_v2.rs`、`page_definition_v2_types.rs`、`artifact_projection.rs`、`page_document.rs`。
**按真实入口补齐：** `src/lib/tauri/storage.ts`、`src-tauri/src/repositories/storage.rs`；所有生成产物运行 generator 更新，不手改。
**新增：** `tests/presentationContract.test.ts`、`contracts/fixtures/presentation/manifest.json` 及合法/非法 fixtures。

步骤：

1. 写合法 presentation、未知类型、重复 ID、错误 slot、超 16 节点、错误 viewKey 类型、未知字段、旧 v2 缺省字段的 fixtures。
2. 增加设计文档指定的 discriminated union；节点 props 按类型封闭；同步 TS/Rust 结构和引用检查。
3. 运行 `rtk npm run contract:generate`；验证前后端对同一 fixtures 接受/拒绝一致，diagnostic 不含业务值。
4. 保存/读取/投影保留 presentation；仍排除 runtime 数据。为 v1 迁移保留已有语义；新 ID 仅在迁移/创建时分配一次。
5. 明确旧页默认路径与扩展格式导出能力；不能把未知字段当成有效 presentation 丢弃。
6. 保持新入口默认不启用，完成专项、G、合并。

**断言：** v1/v2 原 fixtures 全通过；新定义往返 presentation 相同；v2 重开不重分配 ID；非法引用 TS/Rust 一致拒绝；模型/模板投影不携带 records。
**专项：** `rtk proxy node --loader ./scripts/typescript-test-loader.mjs --test tests/presentationContract.test.ts tests/pageDefinitionV2Contract.test.ts tests/pageMigration.test.ts tests/pageProjections.test.ts`；Rust lib tests。
**提交：** `feat(cui-t02): add validated presentation extension to page definitions`。

## T03. 项目设计规范、主题隔离与持久化

**新增：** `src/features/pages/design/projectDesignPolicy.ts`、`GeneratedThemeProvider.tsx`、`DesignPolicyControls.tsx`、`tests/projectDesignPolicy.test.ts`、`tests/ui/generatedThemeIsolation.test.tsx`。
**修改：** `themePresets.ts`、`GeneratedPage.tsx`、`src/generated.css`、`src/features/projects/useProjectWorkspace.ts`、`src/lib/tauri/storage.ts`、`src-tauri/src/repositories/migrations.rs`、`projects.rs`、`src-tauri/src/app.rs`。

步骤：

1. 先写双实例主题隔离用例：切换 A 的主题不改变 B 或 document 根样式，卸载 A 不回滚 B。
2. 建立项目策略解析与优先级纯函数；实现新项目默认、旧项目继承、用户显式修改。
3. 主题变量绑定页面容器；AntD ConfigProvider 与 portal 容器匹配，Dropdown/Select/Drawer/Modal 继承正确主题且不被 overflow 裁切。
4. 加入主题/密度 UI，满足指定数值与键盘访问；此任务仅人工修改，不让模型改策略。
5. 使用增量数据库迁移保存 project policy，按项目隔离；旧数据库升级不重置既有用户数据。
6. 加入 theme-isolation 浏览器 case，检查 2 个主题及浮层；专项、G、合并。

**断言：** 优先级正确；旧主题不被自动替换；同页刷新策略一致；跨项目无泄漏；对比度和浮层位置满足规范。
**专项：** 对新增 Node/UI 文件定向执行；`rtk npm run test:visual -- --case theme-isolation`；Rust 数据库迁移测试。
**提交：** `feat(cui-t03): persist scoped project design policies`。

## T04. 实现业务组件 Catalog 与插槽规则

**新增：** `src/features/pages/catalog/businessCatalog.ts`、`catalogValidation.ts`、`catalogPrompt.ts`、`tests/businessCatalog.test.ts`、`tests/catalogPrompt.test.ts`。
**修改：** `pageRendererRegistry.ts`、`capabilities/businessCapabilityCatalog.ts`、T02 的 presentation 校验。

步骤：

1. 按设计文档注册 8 个业务组件；元信息包括 schema/props、slots、数量限制、动作能力和提示说明。
2. 写错误组合先失败：图表放 overlay、重复 header、未知组件、错误 view 类型、操作引用不存在。
3. 把目录描述作为唯一元数据源；静态 React 映射完整性通过类型/测试约束，禁用动态 import 模型路径。
4. 目录投影按骨架/任务裁剪；提示词中只出现已实现、已授权能力。
5. 定义蓝图完整性规则：管理页需要表格；看板在不满足数据能力时给出可解释诊断。
6. 专项、G、合并；此时不改变默认生成入口。

**断言：** 每个声明组件有实现映射；未知 key 拒绝；目录提示与校验支持集合一致；节点数/插槽数/引用错误有稳定路径和错误码。
**专项：** 新增两个 Node 测试文件及 `tests/businessCapabilities.test.ts`。
**提交：** `feat(cui-t04): define a shared business component catalog`。

## T05. 标准管理页骨架

**新增：** `src/features/pages/blueprints/ManagementBlueprint.tsx`、`BlueprintRenderer.tsx`、`blueprintRegistry.ts`、`tests/ui/managementBlueprint.test.tsx`。
**修改：** `GeneratedPage.tsx`、`FilterBar.tsx`、`DataTableView.tsx`、`MutationPanel.tsx`、`src/generated.css`；必要时薄包装 `catalog/BusinessTable.tsx`。

步骤：

1. 写 fixture 渲染测试，按设计文档断言标题/指标/筛选/表格/分页的顺序和操作入口。
2. 新 presentation 走 BlueprintRenderer，旧页面继续现有渲染；复用现有回调、身份和 runtime selectors。
3. 实现筛选折叠、列展示、密度和移动端容器滚动；不要增加新的 API 请求实现。
4. 编辑默认 Drawer，详情与删除沿用授权逻辑；只支持已有 body schema 字段，不猜造请求体。
5. 加入 management 浏览器 case，覆盖 loading/empty/error/stale/unbound/ready；检查桌面与窄屏。
6. 专项、G、合并，交付可人工配置的标准管理页。

**断言：** 查询使用真实绑定参数；编辑成功后刷新；失败保留表单；窄屏无整页横向滚动；统计不因 CRUD 消失。
**专项：** `rtk npm run test:ui -- tests/ui/managementBlueprint.test.tsx tests/ui/businessCrud.test.tsx`；`rtk npm run test:visual -- --case management`。
**提交：** `feat(cui-t05): render the controlled management blueprint`。

## T06. 数据看板骨架

**新增：** `src/features/pages/blueprints/DashboardBlueprint.tsx`、`tests/ui/dashboardBlueprint.test.tsx`。
**修改：** `blueprintRegistry.ts`、`StatsPanel.tsx`、`ChartPageView.tsx`、`metrics/metricScope.ts`（仅缺失行为）、`src/generated.css`。

步骤：

1. fixture 包含已绑定服务端统计、当前页图表及可编辑明细；先断言它们同时存在。
2. 实现指定插槽、图表 280px 高度、响应式 4/2/1 指标列和 2/1 图表列。
3. 图表数据来自现有 selectors；无法转换的数值显示诊断，不能强制变成 0。
4. metric 加载失败局部展示 error，不清空成功的表格；当前页和全量标签必须独立正确。
5. 添加 dashboard visual case，并检查 tooltip、legend、长标题和深色模式。
6. 专项、G、合并。

**断言：** missing metric 不显示虚构值；图表与可写列表共存；当前页聚合不冒充 total；重试只触发对应合法请求。
**专项：** `rtk npm run test:ui -- tests/ui/dashboardBlueprint.test.tsx tests/ui/metricPanel.test.tsx`；`rtk npm run test:visual -- --case dashboard`；`tests/metricScope.test.ts`。
**提交：** `feat(cui-t06): add a controlled analytics dashboard blueprint`。

## T07. 生成链路接入骨架、目录和可配置预算

**修改：** `src/features/workbench/PromptGenerator.tsx`、`PromptComposer.ts`、`modelRequest.ts`、`generationCandidate.ts`、`Workbench.tsx`、`GeneratedWorkbenchView.tsx`、`src-tauri/src/services/model_provider.rs`、`src-tauri/src/app.rs`，以及实际模型响应 IPC 类型。
**新增：** `src/features/workbench/generationPolicy.ts`、`tests/controlledGeneration.test.ts`、`tests/fixtures/controlled-ui/generation/`。
**扩展测试：** `tests/promptComposer.test.ts`、`tests/generationCandidate.test.ts`、`tests/ui/workbenchGeneration.test.tsx`。

步骤：

1. 为“管理页+统计”“看板+明细编辑”“不具备统计接口”建立固定模型输出 fixtures。
2. 新增骨架选择和密度控制；用户显式选择优先，自动推荐只能选择已发布骨架。
3. 将 prompt 编译为任务相关 Catalog、完整操作元信息和用户意图；预算参数可配置、有最大限制并记录估算单位，不能把字符数称为 token。
4. 接通 v2 生成/解析/候选链路；不得把 presentation 降回 v1 丢掉。保留旧生成/旧页读取路径。
5. JSON Schema/jsonObject/prompt 三种 provider 路径统一校验；仅可重试可修复的结构错误，最多 1 次，失败保留旧页。
6. 模型不能写项目主题；输出 theme/styleTokens 与锁冲突时拒绝候选或结构化修复，不能静默接受。
7. 记录使用的模型/契约/Catalog/骨架版本和非敏感诊断；专项、G、合并。

**断言：** 明确骨架不被模型改写；预算不足提示错误而非截断；三 provider 模式返回相同合法定义；超时/取消不覆盖旧页；无模型伪造 rows/stats 进入 runtime。
**专项：** 上述 Node/UI 文件；Rust model_provider fixtures；`rtk npm run test:e2e -- --case generation`（本任务新增 case）。
**提交：** `feat(cui-t07): generate pages against blueprint and catalog contracts`。

## T08. 组件选择和人工属性编辑

**新增：** `src/features/pages/editor/ComponentSelection.tsx`、`ComponentInspector.tsx`、`editorState.ts`、`tests/ui/componentInspector.test.tsx`。
**修改：** `GeneratedWorkbenchView.tsx`、`BlueprintRenderer.tsx`、`PageDefinitionDiff.tsx`、`src/generated.css`。

步骤：

1. 写运行模式不拦截业务点击、调整模式可键盘选择组件的失败测试。
2. 用稳定组件 ID 选择区块；右侧 320px 属性面板/窄屏 Drawer 由目录生成可编辑字段。
3. 本轮开放标题、密度、表格列顺序/可见性、图表允许类型、详情/编辑展示方式；不做拖拽画布。
4. 编辑仅写本地候选，显示预览；保存走同一完整校验及保存入口；取消恢复原值。
5. 校验必需主键隐藏仅影响显示、不改变写操作身份；非法图表字段不能保存。
6. 加入 inspector 浏览器 case；专项、G、合并。

**断言：** 选择行为不误触发删除；键盘可以完成操作；字段编辑不能改变授权元组；取消不污染 live；页面变窄仍符合断点规范。
**专项：** `rtk npm run test:ui -- tests/ui/componentInspector.test.tsx`；`rtk npm run test:visual -- --case inspector`。
**提交：** `feat(cui-t08): add a schema-driven component inspector`。

## T09. 宿主锁定策略与结构修订校验

**新增：** `src/features/pages/editor/editPolicy.ts`、`src/features/pages/editor/revisionGuard.ts`、`tests/editPolicy.test.ts`、`tests/revisionGuard.test.ts`。
**修改：** `ComponentInspector.tsx`、`generationCandidate.ts`、`src/lib/tauri/storage.ts`、`src-tauri/src/repositories/migrations.rs`、`storage.rs`、`src-tauri/src/app.rs`；按需新增 `src-tauri/src/domain/page_edit_policy.rs` 并注册模块。

步骤：

1. 测试布局/主题/字段/操作四类锁和 lockedComponentIds；模型尝试解除锁或删除被锁父区域都失败。
2. 宿主持有 edit policy，模型只能读取当前约束；人工解锁走显式用户控件，不通过生成 JSON。
3. 候选携带 baseRevision；Rust 在事务中执行 compare-and-swap，校验成功才同步保存定义与 revision+1。
4. 首次新页 revision=1，旧页按迁移规则初始化；取消、失败和预览不增加 revision。
5. 项目切换、页面切换、异步旧响应不能通过前端检查后绕过宿主；跨页策略 ID 拒绝。
6. 加入锁 UI、原因提示；专项、G、合并。

**断言：** 两个同 baseRevision 候选只有第一个可提交；删除/重命名绕过锁失败；服务端校验失败数据库无部分写入；重启后锁仍存在。
**专项：** 两个 Node 文件、Rust SQLite 并发/事务测试、`tests/ui/componentInspector.test.tsx`。
**提交：** `feat(cui-t09): enforce host-owned edit locks and page revisions`。

## T10. 局部生成、语义差异与撤销重做

**修改：** `src/features/pages/PageRefineBox.tsx`、`pageRefinement.ts`、`PageDefinitionDiff.tsx`、`src/features/workbench/Workbench.tsx`、`GeneratedWorkbenchView.tsx`、`src/features/pages/runtime/pageRuntimeState.ts`、`src/store/workbenchStore.ts`。
**新增：** `src/features/pages/editor/pageHistory.ts`、`tests/scopedRefinement.test.ts`、`tests/pageHistory.test.ts`。
**扩展：** `tests/pageDefinitionDiff.test.ts`、`tests/ui/pageRefine.test.tsx`。

步骤：

1. 先补真实差异漏检测试：相同标题的图表更换 x/y 字段、同名 operation 来自不同文档、字符串前 120 字相同但后面不同，都产生差异。
2. 从当前组件选择生成允许修改范围；要求模型返回局部候选，再重建完整定义校验。非目标组件不可变。
3. 使用稳定 ID、完整属性值和 API 文档身份计算语义 diff，显示时才截断文字。
4. 复用已有“应用/放弃”，接入 T09 修订事务；视觉变更只刷新展示，不重建整个 runtime 或所有 React key。
5. 对绑定/字段身份变化显示数据影响；有未保存表单时明确确认，放弃则保持原页。
6. 实现最多 20 次结构 undo/redo，新编辑清空 redo；恢复旧定义仍重新校验并产生新 revision。
7. 添加 refinement E2E case；专项、G、合并。

**断言：** 改图表标题时表格页码/筛选/选择/表单不变且查询次数不增；改数据源时旧请求失效并重新查询；过期响应拒绝；撤销不重放业务写操作；撤销越权绑定失败。
**专项：** 上述 Node/UI 文件；`rtk npm run test:e2e -- --case refinement`。
**提交：** `feat(cui-t10): apply scoped page refinements with reversible history`。

## T11. 模板、版本历史与桌面重开闭环

**修改：** `src/features/pages/contracts/pageProjections.ts`、`src/features/templates/TemplateLibrary.tsx`、`templateBinding.ts`、`src/features/workbench/useWorkbenchPersistence.ts`、`src/features/sessions/GenerationHistory.tsx`、`src/lib/tauri/storage.ts`、`src-tauri/src/repositories/storage.rs`、`src-tauri/src/domain/artifact_projection.rs`。
**新增：** `tests/controlledTemplateRoundtrip.test.ts`、`scripts/smoke-controlled-ui-persistence.mjs`。

步骤：

1. 先写定义保存/模板导出/重开/重绑定 roundtrip fixtures；包含 presentation、锁、主题策略与历史 v1/v2。
2. 保证模板保留组件 ID 与布局，但剔除运行数据、选中状态、输入草稿和凭证；跨项目重新绑定操作。
3. 同页重开恢复策略/修订；跨项目导入使用目标主题，页面锁重新初始化并在 UI 说明。
4. 版本迁移与 SQLite 事务失败保持旧数据可用；新格式降级导出显示丢失项而非静默转换。
5. 用隔离数据库启动真实 Tauri smoke：保存 -> 退出 -> 重启 -> 查询状态。参考现有 cancellation smoke，启动过程无可见辅助窗口。
6. 专项、G、合并；不得用 mock IPC 代替此任务持久化验收。

**断言：** roundtrip 定义结构等价；新旧页面都可读；跨项目无旧授权；存储文本不含 fixture 的真实 records 标记；中断事务后原版本可读。
**专项：** 新增 Node 测试、`tests/templateBinding.test.ts`、Rust storage tests；`rtk proxy node scripts/smoke-controlled-ui-persistence.mjs`；`rtk npm run test:e2e -- --case persistence`。
**提交：** `feat(cui-t11): preserve controlled layouts across templates and restarts`。

## T12. 核验 A2UI 1.0 SDK 并实现受限适配层

**新增：** `docs/research/a2ui-1.0-compatibility.md`、`src/features/pages/a2ui/a2uiAdapter.ts`、`forgeCatalog.ts`、`supportedMessages.ts`、`tests/a2uiAdapter.test.ts`、`tests/fixtures/a2ui/`。
**修改：** `package.json`、`package-lock.json`（仅添加核验过的精确 SDK 版本），按需增加 feature flag 定义。

步骤：

1. 从上游实际 release/package 元数据核验 React 19、TS、Vite 兼容性以及 1.0 的导出 API；记录 upstream commit、协议版本、SDK 版本、许可证与最小可运行示例。
2. 选择精确 `@a2ui/web_core` / `@a2ui/react` 版本，不使用 latest/caret，不按旧 0.8/0.9 示例编造 1.0 接口。若发布包不兼容则任务 BLOCKED，给出证据，不写假 API 或跳过 T12。
3. 注册与 T04 同源的 Forge Catalog，限制组件/props/函数能力；不开放任意 SDK 函数集合。
4. 对四类支持消息实现解析、会话 surface 归属、ID 引用及组件候选转换；缺引用仅草稿占位，最终完整性校验必须通过。
5. dataModel 区分可信宿主数据与模型可写的临时路径；所有业务操作回调桥接既有执行器。
6. 未知版本、catalog、消息类型、theme 字段、越界路径、超限组件返回诊断且不改 live 状态。
7. 使用官方合法结构构造消息 fixtures，通过上游 schema 与项目子集双重校验；专项、G、合并。

**断言：** create 前 update 拒绝；重复 surface 拒绝；同 ID 更新不新增节点；delete 仅删当前会话拥有 surface；越权 dataModel 拒绝；导出为 v2 后语义不丢失。
**专项：** `rtk proxy node --loader ./scripts/typescript-test-loader.mjs --test tests/a2uiAdapter.test.ts`；SDK 最小编译用例、build、npm audit。
**提交：** `feat(cui-t12): adapt supported A2UI 1.0 messages to Forge candidates`。

## T13. A2UI React 预览、局部流式更新与降级

**新增：** `src/features/pages/a2ui/A2uiPreview.tsx`、`surfaceSession.ts`、`tests/ui/a2uiPreview.test.tsx`、`tests/a2uiSurfaceSession.test.ts`。
**修改：** `GeneratedWorkbenchView.tsx`、测试 harness、功能开关配置。

步骤：

1. 写按组件 ID 更新时输入状态不丢失、更新数据不替换结构的失败用例。
2. 开关 `a2uiPreview` 默认 false；启用后使用 T12 核验过的 React SDK 与 Forge 组件实现。
3. 完整流结束前只读预览，校验通过后才能提交为 v2 页面；失败保留上一个有效版本并提示原因。
4. 合帧提交 UI 状态；取消、切换页面、组件卸载立即清理订阅/定时器，迟到消息被会话标识拒绝。
5. 输入/焦点状态通过稳定 ID 保留；删除正在编辑的组件执行既有影响确认，不无声丢稿。
6. 添加 a2ui 浏览器重放 case，比较同一 fixture 在原生骨架和 A2UI 试点的关键业务行为与设计规范。
7. 专项、G、合并，仍保持默认关闭；不把子集试点宣称为完整 A2UI 兼容。

**断言：** 1,000 次小消息合帧处理且最终值正确；缺引用/断流不开放写操作；取消后消息不更新页面；焦点保留；失败可回到旧页面；真实 records 不被模型覆盖。
**专项：** 新增 Node/UI 文件；`rtk npm run test:e2e -- --case a2ui`；`rtk npm run test:visual -- --case a2ui`。
**提交：** `feat(cui-t13): preview A2UI surfaces with stable incremental rendering`。

## T14. 全量验收与最终交接

**新增：** `docs/optimization/controlled-ui-acceptance.md`、`tests/controlledUiAcceptance.test.ts`。
**修改：** `scripts/evaluate-business-generation.mjs`、`tests/browser/controlledUi.spec.mjs`、`README.md`、`README.en.md`、任务台账；必要缺陷修复限定为本轮范围。

步骤：

1. 将管理/看板、锁定、修订冲突、绑定切换、局部修改、撤销、模板重开、A2UI 断流加入可重放验收矩阵。
2. 两骨架 × 浅/深色 × 1440/1024/390px 共 12 场景截图检查；运行表单、弹层、筛选与长内容交互。
3. 20 次确定性 fixture 重放验证结构/锁稳定；报告清晰标记为模拟输出，不冒充真实模型实测。
4. 完整 G、全部 browser cases、真实桌面 smoke；记录基线与最终结果、浏览器/工具链版本、已知限制。
5. 写明生产默认入口、旧页兼容、A2UI 试点开关、备份/回退办法；文档只描述实际实现。
6. review 整个差异与任务完成证据；按手册合并 T14、核验 main、完成台账。

**验收：** 设计文档第 8 节全部有测试 ID/命令/证据；不存在以 skip 代替通过的关键项；所有 T00–T14 均 DONE。
**专项：** `rtk npm run test:e2e -- --case all`；`rtk npm run test:visual -- --case all`；桌面 smoke；G。
**提交：** `test(cui-t14): verify controlled UI delivery and document acceptance`。

## 2. 测试覆盖映射

| 需求       | 必须证明的行为                        | 首次任务 |
| ---------- | ------------------------------------- | -------- |
| 组合布局   | CRUD 不覆盖图表和指标                 | T01      |
| 契约可靠   | TS/Rust 一致，投影和 roundtrip 无丢失 | T02      |
| 视觉控制   | 项目主题优先、双实例/浮层隔离         | T03      |
| 能力边界   | 目录与实现一致、非法组合拒绝          | T04      |
| 管理体验   | 筛选/分页/编辑/失败状态               | T05      |
| 看板可信   | 统计范围、图表数据、局部失败          | T06      |
| 生成可预测 | 骨架优先、预算完整、provider 一致     | T07      |
| 人工可控   | 选择/属性/预览/放弃、键盘访问         | T08      |
| 锁不能绕过 | 宿主原子修订和跨页隔离                | T09      |
| 局部修改   | 完整 diff、保留状态、撤销不重放业务   | T10      |
| 持久复用   | 模板/重开/迁移/跨项目重新绑定         | T11      |
| 协议适配   | 固定版本、允许子集、数据可信边界      | T12      |
| 流式可靠   | 稳定 ID、合帧、取消、失败回退         | T13      |
| 总体验收   | 12 场景 + 确定性重放 + 桌面真实路径   | T14      |

## 3. 完成后交付内容

提交与合并记录、对应测试结果、关键截图与视觉判定、演示页面 fixtures、协议兼容记录、迁移/备份/回退说明。未执行真实模型评测时明确写“未执行”，不得推测任何模型的生成成功率。
