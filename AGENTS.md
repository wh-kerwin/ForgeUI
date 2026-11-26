# Forge UI 项目执行规则

本文件是本仓库内代码模型的通用入口，适用于 Codex、GPT、Claude 及其他执行工具。使用标准文件名 `AGENTS.md`，不维护另一份 `Agent.md`。用户当前指令优先；不得将历史计划当作当前已完成事实。

## 开始工作

1. 阅读适用的上级规则、本文件和 [CONTEXT.md](CONTEXT.md)。
2. 运行 Git 状态检查，保留已有修改和未跟踪文件；不得自动 reset、stash 或删除用户内容。
3. 执行可控 UI 工作时，依次阅读以下四份文档，并从台账中第一个未完成任务继续：
   - [UI 与架构规范](docs/plans/2026-11-16-controlled-ui-design.md)
   - [详细执行计划](docs/plans/2026-11-16-controlled-ui-implementation.md)
   - [跨模型执行手册](docs/plans/2026-11-16-controlled-ui-runbook.md)
   - [执行台账](docs/plans/2026-11-16-controlled-ui-progress.md)
4. 本项目已有 `.codegraph/`。理解或定位代码时，先使用 `codegraph explore` 或可用的 CodeGraph MCP，再按需搜索和读取。没有索引的环境不要自动建立索引。
5. 当前 Windows 环境遵循 `C:\Users\goodk\.codex\RTK.md`：shell 命令带 `rtk`，不支持的子命令用 `rtk proxy`。其他执行环境没有 RTK 时使用等价命令并记录，不因工具包装器缺失停工。

这是既有项目，不运行 `/new-project` 或 scaffold。新增工程资料留在本仓库内，不修改同级 `test-backend`。

## UI 和架构约束

- 沿用 React 19、TypeScript、Ant Design 6、Recharts 3、Zustand 5、Tauri 2、Rust、SQLite。不擅自引入第二套 UI、表格、表单、鉴权或业务状态系统。
- 可控 UI 本轮正式骨架仅为标准管理页 `management-v1` 与数据看板 `dashboard-v1`；具体字体、间距、颜色、断点和交互按设计文档实现。
- 复用现有组件、运行时、候选差异、模板和 API 执行器；新增能力前先核验是否已存在。
- 页面定义是结构数据。禁止模型生成可执行代码、任意 HTML/CSS、网络调用或动态组件加载路径。
- v2 契约源为 `contracts/page-definition-v2.schema.json`；生成产物通过 `npm run contract:generate` 更新，不手改生成文件。Schema、Rust DTO、引用校验、投影及保存链路同步维护。
- 保持旧 v1/v2 页面可读；不把尚未接通的 v2 生成路径描述为已完成。不静默丢弃不支持的布局或属性。
- Operation Binding 身份包含 API Document、method、path、operation ID。最终授权和业务写入仍由宿主负责。
- 真实响应、凭证、选中记录、表单草稿不进入模型上下文、模板或结构历史。统计明确区分当前页与全量。
- 项目主题、编辑锁和结构修订由宿主掌控；模型不能解除锁或提升权限。候选完整校验通过后再原子应用，失败保留原页。
- A2UI 1.0 为后续受限适配试点，默认关闭；固定兼容 SDK 版本，不混用旧协议示例，不声称完整协议兼容。

## 每项任务必须闭环

当前可控 UI 计划采用严格串行流程：

**同步 main → 单任务分支 → 行为测试先失败 → 实现 → 专项测试与公共门禁 → review → 提交 → 合并 main → 合并后验证 → 更新台账 → 下一任务。**

- 用户已要求功能完成后提交合并 main。进入实施阶段后按手册执行，不重复询问常规提交/合并许可；遵守实际仓库权限和保护规则。
- 一个任务可有多个提交，但未合并并核验前不能开始下个任务。PR 已创建或 auto-merge 已开启不等于完成。
- 只暂存当前任务文件，不使用 `git add .` 混入用户修改、运行数据或凭证。
- 有远端时确认 origin/main 包含合并提交；无远端时记录 LOCAL_ONLY。网络、权限或必需审批阻塞时记录 BLOCKED，不绕过保护、不 force push。
- Git 冲突解决后重新执行受影响测试及门禁。回退已共享提交使用 revert，保留历史。
- 台账记录真实实现 SHA、合并 SHA、测试命令/退出码和剩余问题，不预填结果。具体 Git 操作以执行手册为准。

## 测试要求

每个功能任务都有行为测试，覆盖正常、失败和状态保持。使用 Node test runner 验证领域逻辑，Vitest/React Testing Library 验证组件行为，浏览器检查真实布局，Rust/隔离数据库验证宿主边界。mock IPC 通过不代表真实 Tauri 路径通过。

公共门禁与当前 CI 对齐：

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

- UI 变更需检查相关浏览器截图、溢出、浮层、键盘操作及响应式，不能只断言 DOM 存在。
- `test:visual`、`test:e2e` 是 T00 计划新增命令；实施前先核对是否已建立，不伪造执行结果。
- 不用删测试、降低断言、自动覆盖快照或关闭检查绕过失败。未运行、失败、阻塞与通过分别记录。
- 不调用付费模型或真实业务写接口进行测试，除非用户另有明确授权。默认用固定模型响应、本地 HTTP fixture 和隔离数据库。
- 纯文档变更仅做格式、链接与差异检查，不要求无关应用测试；不可把文档检查报告成应用验收。

## 交接与文档维护

- `AGENTS.md`：稳定执行规则；`CLAUDE.md`：Claude 读取入口；`CONTEXT.md`：领域词汇、现状与方案索引。
- 任务状态和证据只以执行台账为准，不在多个文件复制完整状态表。
- 阶段完成或架构事实变化后更新 CONTEXT.md；计划目标与已实现能力明确区分。
- 中断前记录当前任务、分支、最后通过命令、失败摘要和下一具体动作，使其他模型可恢复工作。
