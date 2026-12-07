// Fixed, fake business data for the browser harness. Never point these at real services.
import type { PageSpec } from "../../src/types/domain";

export type HarnessFixture = {
  page: PageSpec;
  /** Rows returned by the simulated list query; always local data. */
  records: Record<string, unknown>[];
  columns: string[];
  total?: number;
};

function ordersPage(): PageSpec {
  return {
    title: "订单管理",
    description: "浏览器验证基线：订单列表、筛选与增删改入口。",
    filters: ["keyword", "status"],
    stats: [],
    columns: ["id", "customer", "amount", "status", "createdAt"],
    rows: [],
    interaction: { create: "inline", update: "inline", delete: "inline", detail: "inline" },
    operations: [
      {
        operation_id: "listOrders",
        method: "GET",
        path: "/orders",
        role: "list",
        pagination: { pageParam: "page", sizeParam: "limit", defaultSize: 10 },
      },
      {
        operation_id: "createOrder",
        method: "POST",
        path: "/orders",
        role: "create",
        bodySchema: [
          { name: "customer", type: "string", required: true },
          { name: "amount", type: "number", required: true },
        ],
      },
      {
        operation_id: "updateOrder",
        method: "PATCH",
        path: "/orders/{id}",
        role: "update",
        bodySchema: [{ name: "customer", type: "string", required: true }],
      },
      { operation_id: "deleteOrder", method: "DELETE", path: "/orders/{id}", role: "delete" },
    ],
  };
}

const orderRecords = [
  { id: "SO-1001", customer: "华东贸易", amount: 12800, status: "paid", createdAt: "2026-11-01" },
  { id: "SO-1002", customer: "北辰科技", amount: 3600, status: "pending", createdAt: "2026-11-02" },
  { id: "SO-1003", customer: "远航物流", amount: 980, status: "refunded", createdAt: "2026-11-03" },
];

function composedOrdersPage(): PageSpec {
  return {
    ...ordersPage(),
    title: "订单概览",
    description: "列表、图表与当前页指标同时存在，且保留编辑和删除。",
    metrics: [
      { key: "orders", label: "订单数", scope: "currentPage", aggregation: "count" },
      {
        key: "amount",
        label: "金额合计",
        scope: "currentPage",
        aggregation: "sum",
        fieldKey: "amount",
      },
    ],
    views: [
      { type: "list", title: "订单列表" },
      {
        type: "chart",
        title: "客户金额",
        chartType: "bar",
        xAxisColumn: "customer",
        yAxisColumn: "amount",
      },
    ],
  };
}

const columns = ["id", "customer", "amount", "status", "createdAt"];

export const harnessFixtures: Record<string, () => HarnessFixture> = {
  baseline: () => ({
    page: ordersPage(),
    records: orderRecords.map((record) => ({ ...record })),
    columns,
    total: orderRecords.length,
  }),
  "composed-crud": () => ({
    page: composedOrdersPage(),
    records: orderRecords.map((record) => ({ ...record })),
    columns,
    total: orderRecords.length,
  }),
};
