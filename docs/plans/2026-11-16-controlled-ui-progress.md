# 可控生成式 UI 执行台账

日期：2026-11-16。当前状态：方案已编写，功能实施尚未开始。
研究基线：`50a3e2938be7d9ff9b4a2408ea3dea4dada7f5b1`。
入口：[任务计划](2026-11-16-controlled-ui-implementation.md)、[执行手册](2026-11-16-controlled-ui-runbook.md)、[UI 设计](2026-11-16-controlled-ui-design.md)。

当前任务：T00（MERGED，等待推送 origin/main）。方案文档已在 main（`fb8248d`）中，无需另建 docs 分支。
当前环境观察：main 跟踪 origin/main；`.claude/` 为既有未跟踪目录，不属于本次交付。
本表中的 TODO 不代表失败，仅代表尚未开始；未记录测试通过数量或功能完成声明。

| 任务 | 状态   | 分支                   | 基线 SHA  | 实现提交 SHA | main 合并 SHA | 验证记录                    |
| ---- | ------ | ---------------------- | --------- | ------------ | ------------- | --------------------------- |
| T00  | MERGED | chore/cui-t00-baseline | `fb8248d` | `3affe4b`    | `e18e690`     | 见下方 T00 记录；未推送远端 |
| T01  | TODO   | 待创建                 | —         | —            | —             | —                           |
| T02  | TODO   | 待创建                 | —         | —            | —             | —                           |
| T03  | TODO   | 待创建                 | —         | —            | —             | —                           |
| T04  | TODO   | 待创建                 | —         | —            | —             | —                           |
| T05  | TODO   | 待创建                 | —         | —            | —             | —                           |
| T06  | TODO   | 待创建                 | —         | —            | —             | —                           |
| T07  | TODO   | 待创建                 | —         | —            | —             | —                           |
| T08  | TODO   | 待创建                 | —         | —            | —             | —                           |
| T09  | TODO   | 待创建                 | —         | —            | —             | —                           |
| T10  | TODO   | 待创建                 | —         | —            | —             | —                           |
| T11  | TODO   | 待创建                 | —         | —            | —             | —                           |
| T12  | TODO   | 待创建                 | —         | —            | —             | —                           |
| T13  | TODO   | 待创建                 | —         | —            | —             | —                           |
| T14  | TODO   | 待创建                 | —         | —            | —             | —                           |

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
合并模式：直接合并本地 main；推送 origin/main 被执行环境拦截，等待用户推送或授权。
main 合并 SHA：e18e6908699d607a5abe15aff6c94075517fd177
合并后校验 / origin/main 祖先关系验证：本地 main 已验证；origin/main 尚未包含该提交。
偏离原计划的理由与影响：未修改 CI（视觉基线依赖本机字体/浏览器，CI 未固定镜像）；npm audit fix
  仅改 lockfile。
剩余问题 / 回退方法：git revert -m 1 e18e690。
最终状态：MERGED（未 DONE，缺远端推送）
下一任务或阻塞解除条件：推送 main 并确认 origin/main 包含 e18e690 后标记 DONE，再开始 T01。
```

## 方案文档校验记录

2026-11-16：4 份文档已使用仓库现有 Prettier 格式化；本地 Markdown 链接检查无失效目标。仅新增方案文档，未修改应用代码、未运行应用测试、未执行功能提交或合并。实施从 T00 开始；此记录不是应用测试或功能验收。
