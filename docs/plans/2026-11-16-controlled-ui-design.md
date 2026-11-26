# Forge 可控生成式 UI 设计规范与架构决策

日期：2026-11-16。状态：待实施设计，不代表功能已经完成。
代码研究基线：`50a3e2938be7d9ff9b4a2408ea3dea4dada7f5b1`。

配套文档：[执行任务](2026-11-16-controlled-ui-implementation.md)、[跨模型执行手册](2026-11-16-controlled-ui-runbook.md)、[进度台账](2026-11-16-controlled-ui-progress.md)。

## 1. 目标、范围与事实基线

目标：用户控制页面骨架、主题和修改边界；模型在已实现的业务组件内选择字段、绑定和配置。生成、局部修改、保存、重开、撤销后的页面保持一致。

本轮交付两个正式骨架：标准管理页、数据看板；接入受控 A2UI 1.0 试点。主从详情页、独立业务看板骨架、自由拖拽画布、多数据源任意编排暂不交付。现有 kanban/tabs/split 继续支持旧页面，不删除。

已确认的现状：

- `GeneratedPage.tsx` 根据 CRUD 操作存在与否强制选择列表并隐藏统计，导致页面意图被覆盖。
- `PageViewRenderer.tsx` 已有 list/chart/kanban/tabs/split；不需要重写全部视图。
- `themePresets.ts` 已有主题；`GeneratedPage.tsx` 会向 document 根元素写主题变量，需隔离。
- `PromptComposer.ts` 当前按 3,900 字符总预算、1,200 字符模板预算处理，不能直接塞入完整组件目录。
- `pageRefinement.ts`、`PageDefinitionDiff.tsx` 已有候选差异流程，但视图比较涉及标题和位置，不能直接作为稳定组件身份。
- `contracts/page-definition-v2.schema.json` 已有严格 v2 契约、TS/Rust 校验及生成代码。生成请求仍有明确 v1 路径，不能假定 v2 全链路已经切换。
- 原有测试与 CI 已存在。本文未执行应用测试，执行者必须在 T00 建立新基线。

## 2. UI 技术选择（执行者不得自行替换）

| 范围       | 指定实现                               | 约束                                                                |
| ---------- | -------------------------------------- | ------------------------------------------------------------------- |
| 页面与状态 | React 19、TypeScript、Zustand 5        | 复用当前 store/runtime；不新建第二套业务数据 store                  |
| 基础 UI    | 现有 Ant Design 6                      | 保留 lockfile；不引入 MUI、shadcn、Element Plus 或另一套表格/表单库 |
| 图表       | 现有 Recharts 3                        | 复用 ChartPageView；只开放 bar/line/pie                             |
| 图标       | lucide-react                           | 每种操作固定图标；图标按钮有可访问名称                              |
| 样式       | scoped CSS + AntD ConfigProvider token | 禁止模型生成 CSS、className、style、JSX、HTML                       |
| 桌面宿主   | Tauri 2、Rust、SQLite                  | 鉴权、请求、写入确认、持久化仍走现有宿主                            |
| 协议试点   | A2UI 1.0 + Forge 自定义 Catalog        | T12 核验并锁定 SDK 精确版本；不把 main 文档当已验证 npm API         |

视觉方向：清晰、紧凑、信息层级明确的企业业务后台。新项目默认使用 `enterprise-blue`；已有项目未选择规范前保持原主题，不能因升级自动换肤。现有应用导航和工作台品牌外壳不重做。

### 2.1 视觉数值与组件规范

| 项目     | 默认规范                                                                                          |
| -------- | ------------------------------------------------------------------------------------------------- |
| 字体     | 系统字体栈：Inter（本地存在时）、Segoe UI、PingFang SC、Microsoft YaHei、sans-serif；不联网拉字体 |
| 字号     | 页标题 24/32px；区块标题 16/24px；正文 14/22px；说明 12/20px；指标值 28/36px                      |
| 间距     | 4/8/12/16/24/32px；页面内边距桌面 24px、窄屏 16px；区块间距 16px                                  |
| 圆角     | 控件 6px、卡片 8px；不开放模型任意像素值                                                          |
| 默认配色 | 主色 #1677FF，页面 #F5F7FA，卡片 #FFFFFF，正文 #1F2329，次级文字 #59636E，边框 #D9DEE7            |
| 控件     | 默认高度 32px；舒适模式 40px；表格紧凑行最小 40px、舒适行最小 48px，允许多行内容自然增高          |
| 操作     | 每个业务区最多一个主要按钮；删除为 danger 次要操作；超过 3 个行操作收进 Dropdown                  |
| 表格     | 金额右对齐并保留币种；日期格式统一；状态 Tag 语义一致；禁止用颜色作为唯一状态提示                 |
| 图表     | 默认高 280px；固定语义色板、明确单位/图例；无数据展示 Empty，不绘制虚假趋势                       |
| 浮层     | 编辑默认 Drawer，桌面宽 560px；危险操作 Modal 二次确认；移动端 Drawer 不超视口                    |
| 动效     | 仅 120–180ms 控件过渡；尊重 prefers-reduced-motion；生成时不做闪烁重排                            |

这些是默认设计规范。深色主题用现有 darkAlgorithm 与对应 token，必须实测正文对比度至少 4.5:1、控件/焦点至少 3:1。不得只改页面背景而保留浅色图表、浮层或状态文字。

### 2.2 响应式与状态

- 宽度 >=1200px：指标最多 4 列；看板图表双列；筛选默认最多 4 项一行。
- 768–1199px：指标 2 列；图表单列；筛选最多 2 项一行。
- <768px：指标与筛选单列，操作折行；表格只在自身容器横向滚动，整页不得横向溢出。
- 用生成页面容器的实际宽度做断点，不能只依赖 window 宽度；右侧属性面板打开时仍成立。
- 每个业务区必须覆盖 loading、empty、error、unbound、stale、ready；明确区分“没有数据”与“尚未绑定”。
- 刷新失败可保留上次数据，但显示过期提示并按现有规则禁写；统计注明“当前页”或“全量”。
- 普通输入、筛选、排序不触发模型调用。编辑模式的选择框不能阻挡运行模式按钮、表格或输入。

## 3. 两个正式页面骨架

### 3.1 management-v1 标准管理页

```text
标题 + 描述                          [刷新] [主要业务操作]
可选：指标区（0–4 个）
筛选区（首屏 3 项，其余展开）         [查询] [重置]
列表工具栏（结果说明、批量操作、列设置）
业务表格（服务端排序/分页按接口能力启用）
分页与数据范围说明
编辑/详情 Drawer；删除确认 Modal
```

列表为唯一必需主体。统计存在不改变 CRUD 能力；CRUD 存在不隐藏统计。筛选的控件类型来自字段元数据。保存成功刷新当前查询，删除当前页最后一条时按既有规则回退分页。

### 3.2 dashboard-v1 数据看板

```text
标题 + 描述                          [刷新] [导出]
公共筛选区
指标区（1–4 个已绑定指标；无统计能力时明确显示绑定状态）
图表区（1–2 个，桌面双列/窄屏单列）
可选明细表格（可带已有授权的行操作）
```

本轮同一页面仍使用现有 primary 数据源；服务端指标沿用现有独立 metric operationRef。图表使用当前页数据时必须显示范围说明，不能把分页样本宣称为全量分析。没有合适数据时不强造指标或图表。

### 3.3 生成与编辑控件

- 生成前：骨架 Select（自动推荐/管理页/看板）、主题预览、密度 Segmented、锁定主题 Switch。默认主题锁定。
- 生成后：顶部“运行 / 调整”切换；调整模式显示区块边界与选择状态。
- 属性面板：桌面右侧 320px，窄屏 Drawer；仅显示该组件目录声明的属性；显式保存或取消。
- 锁定项：布局、主题、字段、操作；可锁定单个组件。模型不得更改锁规则。
- 自然语言修改：显示“仅修改：订单表格”等目标；候选区域有差异预览、应用、放弃；支持撤销/重做。
- 保存模板包含布局与展示配置，不包含真实响应、凭证、表单草稿或选中行。

## 4. 组件目录与契约

### 4.1 Forge Catalog 1

| 组件          | 可配置内容                       | 数据/操作来源                      | 允许位置           |
| ------------- | -------------------------------- | ---------------------------------- | ------------------ |
| PageHeader    | 标题、说明                       | 页面定义                           | header，最多 1 个  |
| FilterBar     | filterKeys、折叠阈值             | 已定义 filters                     | filters，最多 1 个 |
| MetricGroup   | metricKeys，最多 4 个            | 已定义 metrics                     | summary，最多 1 个 |
| BusinessTable | viewKey、密度、可见列、列顺序    | list view + primary + 已授权操作   | content，最多 1 个 |
| TrendChart    | viewKey                          | chart view + primary               | charts，最多 2 个  |
| DetailPanel   | 字段分组、展示方式               | 已有 detail action                 | overlay，最多 1 个 |
| MutationForm  | operationRef、字段分组、展示方式 | 已授权 create/update + body schema | overlay，最多 2 个 |
| ActionBar     | operationRefs、主要操作          | 已定义操作                         | actions，最多 1 个 |

组件属性、说明、允许位置与校验必须来自同一份目录描述。React 实现通过类型映射注册；prompt 文档由目录投影生成，不维护第二份手写枚举。现有 pageRendererRegistry 的操作能力可以复用，但不能假装其已经是完整 Catalog。

本轮不开放任意 Row/Column 深度嵌套。布局由骨架插槽负责；这是比通用 A2UI 更窄的产品支持范围。

### 4.2 v2 可选 presentation 扩展

在现有 v2 Schema 增加可选 `presentation`。旧 v2 不含它时走旧渲染；v1 通过已有迁移入口生成 v2 后，才可启用新编辑能力。保持旧字段含义，不把 presentation 塞进 v1 后静默丢弃。

目标字段示例（仅 presentation 片段，不是完整合法 PageDefinition）：

```json
{
  "presentation": {
    "version": 1,
    "catalogId": "forge-business-v1",
    "blueprintId": "management-v1",
    "components": [
      { "id": "header", "type": "PageHeader", "slot": "header", "props": {} },
      { "id": "filters", "type": "FilterBar", "slot": "filters", "props": { "filterKeys": [] } },
      {
        "id": "ordersTable",
        "type": "BusinessTable",
        "slot": "content",
        "props": { "viewKey": "ordersList", "density": "compact" }
      }
    ]
  }
}
```

约束：最多 16 个组件；ID 使用 1–64 位字母开头的字母/数字/下划线/短横线，全页唯一；引用必须存在且类型匹配；未知字段拒绝；同一 slot 的数量限制来自目录；组件 ID 不随标题、顺序、刷新变化。组件自身不存真实业务数据。

扩展现有源 Schema 后由生成器更新 TS/Rust schema 产物；Rust DTO、领域引用校验、白名单投影、导入导出、模板/会话/版本保存必须同步支持。旧客户端可能拒绝扩展文档：导出显示所需能力；显式导出旧格式时提供丢失清单，由用户选择，禁止静默降级。

### 4.3 宿主控制状态

以下属于宿主状态，不能由模型的页面定义写入：

- `ProjectDesignPolicy`：projectId、主题、密度、规范版本；新项目默认 enterprise-blue，旧项目按原设置初始化。
- `PageEditPolicy`：页面 ID、布局/主题/字段/操作锁、lockedComponentIds。
- `PageRevision`：页面结构修订号；每次成功结构提交递增。
- 临时运行态：筛选、分页、选中行、表单草稿；沿用现有 runtime。

项目策略、页面锁和修订号经 Rust/SQLite 持久化；凭据不进入这些对象。跨项目模板导入采用目标项目主题，锁默认重新初始化；同页重新打开保留锁。

合并优先级：宿主强制规范 > 用户显式选择 > 骨架默认值 > 模型建议。旧 `theme/styleTokens` 仍可读取，主题锁开启时不能覆盖项目规范。自定义颜色只允许用户在客户端设置。

## 5. 生成、差异与局部更新

```text
用户需求 + 当前授权接口 + 骨架/锁定选择
  -> 场景匹配与按任务裁剪 Catalog
  -> 模型输出结构候选
  -> Schema + 引用 + 插槽 + 绑定 + 锁定校验
  -> 草稿预览（禁业务写操作）
  -> 用户应用
  -> 原子保存定义/修订号 -> 受控渲染器 + 独立 runtime
```

模型输出协议保持 provider 适配：支持 JSON Schema 的用结构化输出，不支持的仍使用 JSON + 同一套本地/宿主校验。预算按模型能力配置并保留硬上限；必须优先保证当前任务的完整操作、目录和锁规则，超限明确失败，不截断结构或默默丢掉授权绑定。

局部修改请求包含 `baseRevision`、目标组件 ID、允许修改的字段范围；修订号由宿主给定。模型不能指定新的授权范围。响应先构建候选完整定义并执行同样校验；禁止逐字段写入 live 页面后再验证。

差异计算比较完整语义值后再截断显示；不能对截断后的 120 字符文本做相等判断。视图比较必须覆盖 x/y 字段、分组、类型、子视图、列顺序及绑定。操作身份包含 apiDocumentId，不只 operation_id/method/path。

仅视觉变更保留 runtime 与表单；数据源/身份字段/绑定变化清理相关 runtime 并重新查询。目标组件被删除或存在未保存编辑时，应用前显示影响并要求确认，不自动丢弃输入。旧修订请求、切换项目后的迟到响应一律拒绝。

撤销/重做是定义变更：最多保留最近 20 次本地结构记录；恢复旧结构产生新修订号，绝不撤销已执行的后端业务写入。数据绑定改变时同样重新授权和查询。

## 6. A2UI 试点边界

研究参考：

- [仓库 README](https://github.com/a2ui-project/a2ui/blob/main/README.md)
- [v1.0 协议](https://github.com/a2ui-project/a2ui/blob/main/specification/v1_0/docs/a2ui_protocol.md)
- [Catalog 概念](https://github.com/a2ui-project/a2ui/blob/main/docs/site/src/content/docs/concepts/catalogs.mdx)

已核对：v1.0 支持 createSurface、updateComponents、updateDataModel、deleteSurface；组件 ID 引用；目录组合约束；createSurface 不允许 theme。协议也有函数调用能力，但本项目试点不启用任意远程函数。

适配层只接受固定 Forge Catalog 和四种上述消息；其他消息返回明确 unsupported 诊断。第一次 createSurface 的 surfaceId 必须属于当前会话，catalog 必须本地已注册；不根据模型提供的 URL 下载实现。

A2UI 是传输/渲染适配，不成为第二份持久化页面真相。保存仍为验证后的 v2 + presentation。完整流结束并校验通过前只做只读草稿；缺失引用可显示占位，但不能提交。不支持的布局、节点或属性应拒绝并保留原页。

真实业务数据由宿主查询进入 dataModel；模型发来的业务记录不能写入可信查询结果。可允许的 dataModel 路径仅限临时展示/输入命名空间，不能覆盖授权、绑定、项目策略或真实 records。业务按钮仍调用现有宿主 action handler。

采用功能开关 `a2uiPreview`，默认关闭。T12/T13 完成后保留试点入口与测试，不自动切换所有用户生成链路。固定消息重放验收不消耗付费模型；真实模型对比仅在具备用户授权与可用配置时执行，并独立记录。

## 7. 架构决策记录

| 决策       | 选择与理由                             | 代价/替代方案                                  |
| ---------- | -------------------------------------- | ---------------------------------------------- |
| ADR-CUI-01 | 复用 AntD/Recharts，增加业务封装       | 美观由本地组件负责；不靠更换组件库解决协议问题 |
| ADR-CUI-02 | v2 可选 presentation + 受控插槽        | 牺牲自由画布；换取可预测布局与小型校验面       |
| ADR-CUI-03 | 主题/锁/修订属于宿主                   | 增加持久化工作；避免模型自行解除约束           |
| ADR-CUI-04 | A2UI 通过窄适配层试点                  | 暂不完整支持其所有能力；避免替换鉴权和数据层   |
| ADR-CUI-05 | 每任务分支、测试、合并 main 后串行继续 | 合并频繁；每一步可独立验收和回退               |

## 8. 量化验收

- 同一固定输入重放 20 次：骨架/组件 ID/锁定属性一致；不把这称为真实模型稳定性评测。
- 任何锁定越界、跨项目绑定、过期修订候选：拒绝率 100%，live 页面不变。
- CRUD + 指标 + 图表共存，操作仅在支持组件出现。
- 两页不同主题并排、Drawer/Select 浮层打开时互不串色。
- 1440/1024/390px，浅/深两主题、两骨架，共 12 个视觉场景；检查文本、对比度、溢出、遮挡与交互。
- 保存/退出/重开后骨架、顺序、锁定和主题一致；真实 records 不进入模板或模型上下文。
- 修改非数据属性不重复查询、不重置分页、不清空未提交表单；绑定变化显示影响并重新查询。
- 所有原有测试继续通过；每个任务有新增行为测试或明确复用的回归断言。
