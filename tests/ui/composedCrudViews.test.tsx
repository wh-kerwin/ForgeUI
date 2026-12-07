import { type ComponentProps } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { GeneratedPage } from "../../src/features/pages/GeneratedPage";
import { LanguageProvider } from "../../src/i18n/LanguageProvider";
import type { OperationBinding, PageSpec, PageView } from "../../src/types/domain";
import {
  applyQueryFailure,
  applyQueryResult,
  createPageRuntimeState,
} from "../../src/features/pages/runtime/pageRuntimeState";
// Only the desktop IPC boundary is mocked; AntD, the form and the runtime are real.
vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn().mockResolvedValue(null) }));

const list: OperationBinding = {
  operation_id: "listOrders",
  method: "GET",
  path: "/orders",
  role: "list",
};
const update: OperationBinding = {
  operation_id: "updateOrder",
  method: "PATCH",
  path: "/orders/{id}",
  role: "update",
  bodySchema: [{ name: "customer", type: "string", required: true }],
};
const remove: OperationBinding = {
  operation_id: "deleteOrder",
  method: "DELETE",
  path: "/orders/{id}",
  role: "delete",
};
const chart: PageView = {
  type: "chart",
  title: "金额分布",
  chartType: "bar",
  xAxisColumn: "customer",
  yAxisColumn: "amount",
};

function fixture(overrides: Partial<PageSpec> = {}): PageSpec {
  return {
    title: "订单",
    description: "T01 fixture",
    filters: [],
    stats: [],
    columns: ["id", "customer", "amount"],
    rows: [],
    interaction: { update: "inline", delete: "inline", detail: "inline" },
    operations: [list, update, remove],
    metrics: [{ key: "orders", label: "订单数", scope: "currentPage", aggregation: "count" }],
    views: [{ type: "list", title: "订单列表" }, chart],
    ...overrides,
  };
}

function props(page: PageSpec): ComponentProps<typeof GeneratedPage> {
  return {
    page,
    projectId: "project",
    apiDocumentIds: ["document"],
    isStreaming: false,
    operations: page.operations!.map((operation) => ({
      key: `${operation.method} ${operation.path} · ${operation.operation_id}`,
      method: operation.method,
      path: operation.path,
      operationId: operation.operation_id,
    })),
    detail: null,
    onDetail: vi.fn(),
    onSaved: vi.fn(),
    onQuery: vi.fn(),
    onMutation: vi.fn(),
    onDelete: vi.fn(),
    querying: false,
    queryMeta: { status: "success" },
    runtime: applyQueryResult(createPageRuntimeState("t01"), {
      records: [
        { id: "1", customer: "华东", amount: 12 },
        { id: "2", customer: "北辰", amount: 30 },
      ],
      columns: ["id", "customer", "amount"],
    }),
  };
}

const renderPage = (base: ComponentProps<typeof GeneratedPage>) =>
  render(<GeneratedPage {...base} />, { wrapper: LanguageProvider });
const uiTest = (name: string, body: () => Promise<void> | void) => it(name, body, 60_000);

describe("T01 composed views alongside CRUD actions", () => {
  uiTest("an update operation keeps the chart view and the metric with its scope", () => {
    const base = props(fixture());
    const { container } = renderPage(base);
    expect(screen.getByText("订单数")).toBeTruthy();
    expect(container.querySelector('.stat-card[data-scope="currentPage"]')).not.toBeNull();
    expect(screen.getByText("仅当前页")).toBeTruthy();
    // The list is the first view and keeps its row actions.
    expect(screen.getAllByRole("button", { name: "编辑" }).length).toBe(2);
    fireEvent.click(screen.getByRole("tab", { name: "金额分布" }));
    const chartView = container.querySelector('section.page-chart-view[aria-label="金额分布"]');
    expect(chartView).not.toBeNull();
    // A chart has no row actions and never reaches a write handler.
    expect(screen.queryByRole("button", { name: "编辑" })).toBeNull();
    expect(screen.queryByRole("button", { name: "删除" })).toBeNull();
    fireEvent.click(chartView!);
    expect(base.onMutation).not.toHaveBeenCalled();
    expect(base.onDelete).not.toHaveBeenCalled();
    // Metrics stay visible while the chart is active.
    expect(screen.getByText("订单数")).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "订单列表" }));
    expect(screen.getAllByRole("button", { name: "编辑" }).length).toBe(2);
  });

  uiTest("nested tabs keep each child's own actions on a CRUD page", () => {
    const base = props(
      fixture({
        views: [
          {
            type: "tabs",
            items: [
              { key: "chart", label: "图表", view: chart },
              { key: "list", label: "明细", view: { type: "list" } },
            ],
          },
        ],
      }),
    );
    const { container } = renderPage(base);
    const tabs = container.querySelector(".nested-view-tablist");
    expect(tabs).not.toBeNull();
    expect(container.querySelector("section.page-chart-view")).not.toBeNull();
    expect(screen.queryByRole("button", { name: "编辑" })).toBeNull();
    fireEvent.click(within(tabs as HTMLElement).getByRole("tab", { name: "明细" }));
    expect(screen.getAllByRole("button", { name: "删除" }).length).toBe(2);
  });

  uiTest("a row action without a bound operation is not offered", () => {
    const base = props(fixture({ operations: [list, remove], views: [{ type: "list" }] }));
    renderPage(base);
    expect(screen.queryByRole("button", { name: "编辑" })).toBeNull();
    expect(screen.getAllByRole("button", { name: "删除" }).length).toBe(2);
  });

  uiTest("delete still asks for confirmation before reaching the host", () => {
    const base = props(fixture());
    renderPage(base);
    fireEvent.click(screen.getAllByRole("button", { name: "删除" })[0]);
    expect(screen.getAllByText("确认删除").length).toBeGreaterThan(0);
    expect(base.onDelete).not.toHaveBeenCalled();
  });

  uiTest("stale data keeps writes disabled on a composed CRUD page", () => {
    const loaded = props(fixture()).runtime!;
    const stale = applyQueryFailure(loaded, { code: "network", message: "网络中断" });
    const base = { ...props(fixture()), runtime: stale };
    renderPage(base);
    expect(screen.getByText(/写入已禁用/)).toBeTruthy();
    expect(screen.getByRole("tab", { name: "金额分布" })).toBeTruthy();
    const edit = screen.queryAllByRole("button", { name: "编辑" })[0];
    if (edit) fireEvent.click(edit);
    expect(screen.queryByRole("button", { name: "保存编辑" })).toBeNull();
    expect(base.onMutation).not.toHaveBeenCalled();
  });
});
