# 可控 UI 基线（T00）

日期：2026-12-04。起点 main：`fb8248de14acf9181207c8b897215eb5b9324bcb`。分支：`chore/cui-t00-baseline`。

## 工具链

| 工具         | 版本                                                        |
| ------------ | ----------------------------------------------------------- |
| Node / npm   | v23.11.0 / 10.9.2（CI 使用 Node 22）                        |
| Rust / Cargo | rustc 1.97.1 / cargo 1.97.1                                 |
| 浏览器       | Microsoft Edge 158.0.4370.45（本机已安装，playwright-core） |
| playwright   | playwright-core 1.64.1，不下载浏览器                        |

playwright-core 注册的 chromium-1248 在本机不存在，runner 按顺序回退到系统 Edge/Chrome。

## 公共门禁 G（起点）

在 main 起点上运行，全部 11 项退出码 0，只有 `npm audit --audit-level=high` 退出 1：

- `ws` 8.22.0（high，经 jsdom 引入）和 `cross-spawn` 7.0.6（critical，经 eslint 引入）都是开发依赖。
- 处理：`npm audit fix`（不加 `--force`），只改 `package-lock.json`。升级 ws→8.23.1、cross-spawn→7.1.2、typescript-eslint 8.72.1→8.74.0、minimatch 10.2.6→11.0.10（经 typescript-estree）。`package.json` 依赖范围未改。修复后 0 个漏洞，lint 与 test:ui（57/57）通过。

## 浏览器验证设施

- 入口：`tests/browser/controlledUiHarness.tsx`，只由 `scripts/test-controlled-ui.mjs` 启动的独立 Vite 服务加载，不进入生产构建或路由。
- `@tauri-apps/api/core` 与 `event` 在 harness 中替换为 `tests/browser/tauriMock.ts`，任何 IPC 调用都会被记录并让 e2e 失败。
- 页面只能访问本地 harness 源；其他请求被中止并判为失败。
- 固定条件：deviceScaleFactor 1、zh-CN、Asia/Shanghai、固定时间 2026-11-16T10:00+08:00、reduced motion，关闭动画和光标。
- 命令：`npm run test:visual -- --case <id|all>`、`npm run test:e2e -- --case <id|all>`；可选 `--task`、`--browser`、`--port`、`--threshold`（默认 0.005）、`--update-baseline`（仅 visual，需人工查看截图）。
- 退出码：0 通过，1 检查失败，2 用法或环境错误（未知 case、找不到浏览器、端口占用、harness 启动失败）。这些情况不会静默跳过，由 `tests/controlledUiRunner.test.ts` 断言。
- 失败截图、差异图、`run.log`、`results.json` 写入 `artifacts/controlled-ui/<task>/<mode>/`，该目录已加入 `.gitignore`。
- 视觉检查除像素比较外，还检查整页横向溢出和表格外按钮是否超出视口。
- PowerShell 下 `npm.ps1` 会吞掉 `--` 后的参数；请用 `rtk npm run ...` 或 `npm.cmd run ...`。

## baseline case

现有 `GeneratedPage` 渲染的订单列表（筛选、表格、查看/编辑/删除、新增与删除表单），fixture 位于 `tests/browser/fixtures.ts`。

- e2e：输入 keyword 后查询，查询事件携带该值，结果被过滤；点删除后出现“确认删除”，确认前没有删除事件到达宿主处理函数。另做过一次反向验证：故意改错断言后 runner 退出 1，并生成失败截图。
- visual：`desktop` 1440×900 与 `mobile` 390×844 两张基线位于 `tests/browser/baselines/`，连续两次重跑差异均为 0.000%。

截图人工判定：两种宽度都没有整页横向溢出，主要按钮可见；移动端表格在自身容器内横向滚动，操作列固定在右侧。现有页面的以下情况属于旧渲染，留给后续任务，不在 T00 修改：

- 标题约 16px，低于设计规范的 24/32px。
- 新增表单显示为原始 JSON 文本框。
- 空的统计区在筛选与表格之间留出一段空白。
- 移动端头部按钮折成多行。

## 范围说明

- 基线截图在 Windows + Edge 上生成。CI（windows/macos）未加入视觉比较，因为字体和浏览器不固定；需要时应在固定镜像上另建基线。
- 本任务没有运行真实 Tauri 桌面路径，也没有调用模型。
