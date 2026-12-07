# Forge UI Domain

Forge UI turns authorized API descriptions into locally stored, runnable business pages. Projects keep unrelated API catalogs and generated artifacts isolated.

## Agent entry points

通用执行规则见 [AGENTS.md](AGENTS.md)，Claude 入口见 [CLAUDE.md](CLAUDE.md)。本文件维护领域词汇、架构现状和工作索引，不替代任务台账。

## Current work: controlled generative UI

上下文更新：2026-11-16。研究代码基线：`50a3e2938be7d9ff9b4a2408ea3dea4dada7f5b1`。

当前已交付详细方案，尚未开始本轮功能实施。任务进度与验证结果以[执行台账](docs/plans/2026-11-16-controlled-ui-progress.md)为准；每次接手必须重新核对 Git 和当前代码，不把研究基线当作最新 HEAD。

| 文档                                                              | 用途                                             |
| ----------------------------------------------------------------- | ------------------------------------------------ |
| [设计规范](docs/plans/2026-11-16-controlled-ui-design.md)         | UI 选型、视觉参数、骨架、Catalog、契约、架构决策 |
| [执行计划](docs/plans/2026-11-16-controlled-ui-implementation.md) | T00–T14 串行任务、文件路径、实现步骤和测试验收   |
| [执行手册](docs/plans/2026-11-16-controlled-ui-runbook.md)        | 跨模型启动指令、测试门禁、Git/PR/main 合并流程   |
| [执行台账](docs/plans/2026-11-16-controlled-ui-progress.md)       | 当前任务、测试证据、实现提交与 main 合并 SHA     |

本轮目标：固定页面骨架与业务组件目录、项目主题控制、人工属性编辑、宿主锁定、局部生成与撤销、模板持久化，以及默认关闭的 A2UI 1.0 试点。正式新增骨架只有标准管理页和数据看板。

用户要求：每项功能完成后测试、提交并合并 main，验证完成后再继续下一任务。方案文档本身不是功能交付，未执行的测试不能记录为通过。

## Architecture facts at the research baseline

- 前端：React 19、TypeScript、Vite 7、Zustand 5；UI 使用 Ant Design 6、Recharts 3、lucide-react。
- 宿主：Tauri 2、Rust、SQLite；业务请求、最终授权和持久化在宿主边界处理。
- 页面渲染：`src/features/pages/GeneratedPage.tsx` 编排页面；`PageViewRenderer.tsx` 已支持 list/chart/kanban/tabs/split。
- 页面契约：现有 PageSpec v1 和 `contracts/page-definition-v2.schema.json` 共存，v2 有 TS/Rust 校验和生成产物。生成提示词仍存在 v1 路径，不能假定所有链路已经迁到 v2。
- 数据与结构：已有 runtime selectors、响应绑定、记录身份与结构投影；真实业务响应不能存入模板。
- 页面修改：`pageRefinement.ts`、`PageDefinitionDiff.tsx`、`PageRefineBox.tsx` 已提供候选修改/差异预览基础，应扩展而非另建一套。
- 主题：`themePresets.ts` 已有预设。研究时生成页面向 document 根元素设置主题变量，本轮计划改为页面作用域隔离。
- CRUD 与视图：T01 起 CRUD 操作只决定可用操作，不再强制列表或隐藏统计；行内编辑/删除只在已绑定对应操作且视图注册了该能力（`viewSupports`）时出现，图表不提供写操作。
- A2UI：研究参考上游 v1.0 文档；SDK 安装、版本兼容及适配尚未实施，不是当前生产依赖。

## Planned concepts (not implemented yet)

以下为本轮计划术语，落地情况查看台账：

- **Blueprint**：客户端实现的固定页面骨架。`management-v1` 与 `dashboard-v1` 决定插槽、数量限制和响应式规则。
- **Business Catalog**：模型和渲染器共享的业务组件能力目录；声明属性、插槽、数据引用和动作能力，不允许任意代码。
- **Presentation**：v2 页面定义的可选展示扩展，包含骨架、组件稳定 ID、插槽和属性；不包含真实 records。T02 起契约、TS/Rust 校验和 Rust DTO 已支持（共享 fixture 在 `contracts/fixtures/presentation/`）；渲染、生成和 v2 持久化尚未接通，宿主保存带 presentation 的 v2 会被拒绝。
- **Project Design Policy**：宿主维护的项目主题与密度；新项目默认 enterprise-blue，旧项目保持原主题直到用户显式选择。
- **Page Edit Policy**：宿主维护的布局、主题、字段、操作和组件锁，模型不可解除。
- **Page Revision**：结构提交的并发校验编号；候选必须基于当前修订，失败不产生部分写入。
- **A2UI Adapter**：将受支持协议消息接到同一候选与 v2 保存链路的适配层，不是第二套持久化页面系统。

## Language

**Project**:
A workspace that owns API Documents, Generated Pages, Templates, and Generation Sessions. An artifact belongs to exactly one Project.
_Avoid_: Folder, group, tenant

**API Document**:
One imported Swagger or OpenAPI specification together with its service address, authorization allow-list, and credential reference. A Project can own multiple API Documents.
_Avoid_: Global business connection, API file

**Generation Selection**:
The enabled API Documents a user explicitly chooses for one generation request. The most recent selection is remembered per Project.
_Avoid_: Automatic API discovery

**Operation Binding**:
A Generated Page reference to one authorized operation in one API Document. Its identity includes the API Document, method, path, and operation ID.
_Avoid_: Operation ID alone

**Generated Page**:
A PageSpec produced in a Project and bound only to API Documents from that Project.
_Avoid_: Cross-project page

**Template**:
A saved, versioned Generated Page that belongs to one Project.
_Avoid_: Global template
