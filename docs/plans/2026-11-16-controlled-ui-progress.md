# 可控生成式 UI 执行台账

日期：2026-11-16。当前状态：实施中，T00–T02 已 DONE。
研究基线：`50a3e2938be7d9ff9b4a2408ea3dea4dada7f5b1`。
入口：[任务计划](2026-11-16-controlled-ui-implementation.md)、[执行手册](2026-11-16-controlled-ui-runbook.md)、[UI 设计](2026-11-16-controlled-ui-design.md)。

当前任务：T03。T00–T02 已 DONE。方案文档已在 main（`fb8248d`）中，无需另建 docs 分支。
当前环境观察：main 跟踪 origin/main；`.claude/` 为既有未跟踪目录，不属于本次交付。
本表中的 TODO 不代表失败，仅代表尚未开始；未记录测试通过数量或功能完成声明。

| 任务 | 状态 | 分支                               | 基线 SHA  | 实现提交 SHA | main 合并 SHA | 验证记录        |
| ---- | ---- | ---------------------------------- | --------- | ------------ | ------------- | --------------- |
| T00  | DONE | chore/cui-t00-baseline             | `fb8248d` | `3affe4b`    | `e18e690`     | 见下方 T00 记录 |
| T01  | DONE | fix/cui-t01-view-capabilities      | `0f9b367` | `000c842`    | `3aa0f52`     | 见下方 T01 记录 |
| T02  | DONE | feat/cui-t02-presentation-contract | `c44f0b6` | `530cdfb`    | `b5090e5`     | 见下方 T02 记录 |
| T03  | TODO | 待创建                             | —         | —            | —             | —               |
| T04  | TODO | 待创建                             | —         | —            | —             | —               |
| T05  | TODO | 待创建                             | —         | —            | —             | —               |
| T06  | TODO | 待创建                             | —         | —            | —             | —               |
| T07  | TODO | 待创建                             | —         | —            | —             | —               |
| T08  | TODO | 待创建                             | —         | —            | —             | —               |
| T09  | TODO | 待创建                             | —         | —            | —             | —               |
| T10  | TODO | 待创建                             | —         | —            | —             | —               |
| T11  | TODO | 待创建                             | —         | —            | —             | —               |
| T12  | TODO | 待创建                             | —         | —            | —             | —               |
| T13  | TODO | 待创建                             | —         | —            | —             | —               |
| T14  | TODO | 待创建                             | —         | —            | —             | —               |

## 每任务执行记录模板

复制到下方，每完成一项填写一次。合并前记录 VERIFIED，合并后补真实 SHA 与 main 验证，不预填不存在的提交。

```text
任务 ID / 日期 / 执行模型：
开始 main SHA / 分支：
实际修改文件：
功能行为：
测试先失败证据（具体断言及原因）：
定向测试命令 / 退出码 / 结果：
公共 G 各项命令 / 退出码 / 结果：
UI case / 截图路径 / 视觉判定（如适用）：
Rust/真实 Tauri 验证（如适用）：
review 发现与修复：
实现提交 SHA：
合并模式（直接/PR/LOCAL_ONLY）与 PR 链接（如有）：
main 合并 SHA：
合并后校验 / origin/main 祖先关系验证：
偏离原计划的理由与影响：
剩余问题 / 回退方法：
最终状态（DONE/BLOCKED）：
下一任务或阻塞解除条件：
```

## T00 执行记录

```text
任务 ID / 日期 / 执行模型：T00 / 2026-12-04 至 2026-12-07 / Kiro（Claude）
开始 main SHA / 分支：fb8248de14acf9181207c8b897215eb5b9324bcb / chore/cui-t00-baseline
实际修改文件：.gitignore、package.json、package-lock.json、src/appTheme.ts、src/main.tsx、
  scripts/test-controlled-ui.mjs、tests/browser/{index.html,controlledUiHarness.tsx,fixtures.ts,
  tauriMock.ts,controlledUi.spec.mjs,controlledUi.spec.d.mts,baselines/*.png}、
  tests/controlledUiRunner.test.ts、docs/optimization/controlled-ui-baseline.md
功能行为：新增 test:visual / test:e2e 浏览器验证（隔离 Vite、mock IPC、禁外部请求）与 baseline case；
  主题配置抽到 src/appTheme.ts 供 app 与 harness 共用，界面不变。
测试先失败证据：起点 G 中 npm audit 退出 1（ws high、cross-spawn critical）；e2e 反向验证故意改错
  keyword 断言后 runner 退出 1 并保存失败截图。
定向测试：tests/controlledUiRunner.test.ts 通过（未知 case、缺浏览器、端口占用、非法参数均退出 2）；
  test:e2e --case baseline 退出 0；test:visual --case baseline 退出 0，两次重跑差异 0.000%。
公共 G（分支）：11 项退出 0；npm test 416/416，test:ui 57/57。第一次 test:ui 与 cargo 并行时停滞
  超过 25 分钟，单独重跑 479s 通过。
公共 G（合并后 main e18e690）：与分支树一致（git diff 为空）。11 项及 e2e/visual 均退出 0；
  format:check 首次因合并检出把新文件写成 CRLF（core.autocrlf=true）失败，恢复 LF 后通过，内容无差异。
UI case / 截图路径 / 视觉判定：tests/browser/baselines/baseline-{desktop,mobile}.png，已人工查看；
  判定记录在 docs/optimization/controlled-ui-baseline.md。
Rust/真实 Tauri 验证：cargo fmt/test/check 通过；本任务不涉及桌面路径，未运行 Tauri smoke。
review 发现与修复：harness 的 handler 返回类型、fast-refresh lint 警告、Windows PowerShell 下 npm.ps1
  吞掉 -- 参数（文档注明使用 rtk npm 或 npm.cmd）。
实现提交 SHA：3affe4b4de4dde662eb15c34de36f3a4b0440526
合并模式：直接合并 main，经用户授权推送 origin/main（fb8248d..cbb5b33）。
main 合并 SHA：e18e6908699d607a5abe15aff6c94075517fd177
合并后校验 / origin/main 祖先关系验证：git merge-base --is-ancestor e18e690 origin/main 退出 0。
偏离原计划的理由与影响：未修改 CI（视觉基线依赖本机字体/浏览器，CI 未固定镜像）；npm audit fix
  仅改 lockfile。
剩余问题 / 回退方法：git revert -m 1 e18e690。
最终状态：DONE
下一任务或阻塞解除条件：T01。
```

## T01 执行记录

```text
任务 ID / 日期 / 执行模型：T01 / 2026-12-07 / Kiro（Claude）
开始 main SHA / 分支：0f9b3679edc8f9628d47b367d3edc2be40b84c04 / fix/cui-t01-view-capabilities
实际修改文件：src/features/pages/{GeneratedPage.tsx,PageViewRenderer.tsx,DataTableView.tsx,
  viewCapabilities.ts}、src/wide-layout.css、CONTEXT.md、tests/ui/composedCrudViews.test.tsx（新增）、
  tests/ui/pageReliability.test.tsx、tests/previewCapabilities.test.ts、tests/browser/{fixtures.ts,
  controlledUi.spec.mjs,baselines/composed-crud-*.png}
功能行为：删除 isCrudPage 对视图和统计的决定权，CRUD 页按定义显示全部视图与指标；
  行内编辑/删除仅在已绑定对应操作且视图注册该能力（viewSupports）时出现，图表无写操作，
  tabs/split 子视图各自判断；页面侧栏固定单列，修复窄屏下 app 侧栏的 aside 网格挤压指标。
  pageRendererRegistry.ts 无需修改（已声明 chart 仅 read/export）。
测试先失败证据：composedCrudViews 5 项中 4 项失败（找不到“订单数”、找不到“金额分布”tab、
  嵌套 tabs 不存在、未绑定 update 仍显示编辑）；修改后 5/5 通过。
定向测试：composedCrudViews + businessCrud + metricPanel 14/14；previewCapabilities 2/2。
公共 G（分支）：11 项退出 0；test:ui 62/62。首次 test:ui 1 项失败：pageReliability 预览用例点击
  “编辑”按钮，而 fixture 未绑定 update，T01 后该按钮不再出现；改为断言编辑不存在并点击删除，
  仍验证预览下无任何写入。
公共 G（合并后 main 3aa0f52）：与分支树一致；11 项及 e2e/visual 均退出 0
  （format:check 再次因 CRLF 检出失败，恢复 LF 后通过，内容无差异）。
UI case / 截图路径 / 视觉判定：新增 composed-crud（desktop/mobile）。首版 390px 截图显示指标被挤到
  筛选右侧窄列，定位为 route.css 中无作用域的 aside 规则，修复后重新生成并人工查看：筛选、指标、
  图表依次单列排列，无整页横向溢出。baseline 截图差异 0.000%。
Rust/真实 Tauri 验证：cargo fmt/test/check 通过；本任务无宿主改动。
review 发现与修复：见上（侧栏网格、预览用例）。
实现提交 SHA：000c842bfe740c50b2e3d9bfb020d74947b8a14a
合并模式：直接合并 main 并推送（0f9b367..3aa0f52）。
main 合并 SHA：3aa0f52e2ceaa33e53a1aeec18f718a19b9ad021
合并后校验 / origin/main 祖先关系验证：git merge-base --is-ancestor 3aa0f52 origin/main 退出 0。
偏离原计划的理由与影响：未单独扩展 businessCrud/metricPanel 测试，相关断言（指标范围、删除确认、
  图表不写入、stale 禁写）集中在 composedCrudViews，原两个文件作为回归复用。
剩余问题 / 回退方法：本机 core.autocrlf=true 使每次合并检出产生 CRLF；建议加 .gitattributes
  （`* text=auto eol=lf`）。回退：git revert -m 1 3aa0f52。
最终状态：DONE
下一任务：T02。
```

## T02 执行记录

```text
任务 ID / 日期 / 执行模型：T02 / 2026-12-07 / Kiro（Claude）
开始 main SHA / 分支：c44f0b6（含 .gitattributes 小改动）/ feat/cui-t02-presentation-contract
实际修改文件：contracts/page-definition-v2.schema.json、contracts/fixtures/presentation/（22 个 fixture +
  manifest）、src/types/generated/*（contract:generate 生成）、src/features/pages/contracts/pageDefinition.ts、
  src-tauri/src/domain/{page_definition_v2.rs,page_definition_v2_types.rs,page_document.rs}、
  src-tauri/src/repositories/storage.rs（仅测试）、eslint.config.mjs、CONTEXT.md、
  tests/presentationContract.test.ts（新增）
功能行为：v2 增加可选 presentation（version 1、catalogId forge-business-v1、blueprintId
  management-v1/dashboard-v1、1–16 个组件）。8 种组件按 type 固定 slot、props 封闭；未知类型/
  字段、错误 slot、非法 ID、超数量由 Schema 拒绝。领域校验（TS 与 Rust 同规则）：组件 ID 唯一、
  每类数量上限、filterKeys/metricKeys/viewKey/columnKeys/operationRef/fieldKeys/operationRefs
  引用存在且类型匹配（表格→list、图表→chart、详情→detail、表单→create/update 且字段取自
  bodySchema）、primaryOperationRef 必须在 operationRefs 中。诊断只含错误码与路径。
  Rust 新增 typed DTO，往返无损。旧 v2 不含 presentation 时行为不变。
测试先失败证据：presentationContract 26 项中 15 项失败（合法 presentation 被拒、缺领域错误码、
  模板 envelope 往返失败）；Rust 测试因 DTO 缺 presentation 字段编译失败。
定向测试：TS 契约/迁移/投影/生成/一致性 6 个文件 188/188；Rust domain:: + storage 53/53。
公共 G（分支）：首次 lint 1 个错误——生成文件中 PageHeader 空 props 生成为 `{}` 触发
  no-empty-object-type；只对 src/types/generated/** 关闭该规则（生成文件不可手改），之后 11 项通过。
公共 G（合并后 main b5090e5）：与分支树一致；11 项及 e2e/visual 退出 0；npm test 443/443。
  合并检出无 CRLF 文件（.gitattributes 生效）。
UI case：本任务无界面变化，沿用 baseline/composed-crud 回归通过。
Rust/真实 Tauri 验证：cargo fmt/test/check 通过。未运行桌面 smoke（无宿主 IPC 改动）。
review 发现与修复：删除未使用的 PresentationComponent::id()（dead_code 警告）。
实现提交 SHA：530cdfbbe205cf3f0b64a73015ab3c356013259c
合并模式：直接合并 main 并推送（c44f0b6..b5090e5）。
main 合并 SHA：b5090e57fafe668d1f7a44dd03b503a4a6ffb04c
合并后校验 / origin/main 祖先关系验证：git merge-base --is-ancestor b5090e5 origin/main 退出 0。
偏离原计划的理由与影响：
  1. v2 持久化尚未存在（V2_WRITE_ENABLED=false，宿主保存/导入/导出均拒绝 v2），因此本任务不接通
     presentation 的保存/重开；新增测试锁定"带 presentation 的 v2 保存被拒绝而非裁剪为 v1"。
     v2 持久化与模板闭环留给 T11。v1 模板/模型投影不会带出 presentation 或 records（有测试）。
  2. DetailPanel/MutationForm 的"字段分组"本轮简化为 fieldKeys 列表；分组可在 T08 需要时扩展。
  3. 组件数量上限暂以常量放在 TS/Rust 校验器内，T04 迁移到共享 Catalog。
  4. 导出"所需能力/丢失清单"未实现：当前不存在 v2→v1 导出路径，留到 T11。
  5. 现有 v2 生成路径（contract_version=2）把完整 Schema 发给模型，模型现在可以输出 presentation，
     输出仍须通过同一校验；默认生成仍为 v1，T07 才正式接入骨架生成。
剩余问题 / 回退方法：git revert -m 1 b5090e5。
最终状态：DONE
下一任务：T03。
```

## 方案文档校验记录

2026-11-16：4 份文档已使用仓库现有 Prettier 格式化；本地 Markdown 链接检查无失效目标。仅新增方案文档，未修改应用代码、未运行应用测试、未执行功能提交或合并。实施从 T00 开始；此记录不是应用测试或功能验收。
