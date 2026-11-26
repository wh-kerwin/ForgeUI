# Claude 项目入口

@AGENTS.md
@CONTEXT.md

本项目的通用执行规范以 [AGENTS.md](AGENTS.md) 为单一来源。若工具不支持上面的导入语法，手动完整读取两个文件，不跳过。

## 可控生成式 UI 工作

接到实施请求后，先阅读：

1. [UI 与架构规范](docs/plans/2026-11-16-controlled-ui-design.md)
2. [详细执行计划](docs/plans/2026-11-16-controlled-ui-implementation.md)
3. [跨模型执行手册](docs/plans/2026-11-16-controlled-ui-runbook.md)
4. [执行台账](docs/plans/2026-11-16-controlled-ui-progress.md)

根据台账和真实 Git 状态继续第一个未完成任务。不能只凭历史聊天、旧计划或缓存记忆判定功能完成。

每项任务写行为测试、实现、跑门禁、review、提交并合并 main，验证合并结果并记录 SHA 后才开始下一项。不要先完成多个任务再批量测试或合并。受保护 main 按正常 PR 流程处理，不绕过审批。

计划中提到的专有技能不可用时，直接遵循文档，不需要安装技能。默认不启动并行功能任务或子代理；用户另有明确指令时仍需遵守单任务合并边界。

本轮 UI 固定使用现有 Ant Design 6 和 Recharts，复用 v2 契约、运行时、差异预览、模板及宿主鉴权。具体实现与验证要求均见上述文档，不另设与 AGENTS.md 冲突的规则。

回复或交接需提供：当前任务、实际修改、测试结果、提交/合并 SHA、剩余问题及下一步。未实施的功能只能标为计划，不能写为已完成。
