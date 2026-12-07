// Browser case definitions for scripts/test-controlled-ui.mjs.
// Each case names a fixture in tests/browser/fixtures.ts, the viewports used for visual
// checks, and an e2e scenario. Later tasks add their own cases here.
import assert from "node:assert/strict";

export const viewports = {
  desktop: { width: 1440, height: 900 },
  laptop: { width: 1024, height: 768 },
  mobile: { width: 390, height: 844 },
};

async function events(page) {
  return page.evaluate(() => window.__cuiEvents ?? []);
}

export const cases = {
  baseline: {
    fixture: "baseline",
    description: "Existing GeneratedPage list with filters and CRUD entry points.",
    viewports: ["desktop", "mobile"],
    async e2e({ page }) {
      await page.getByRole("heading", { name: "订单管理" }).waitFor();
      await page.getByText("华东贸易").waitFor();
      const before = (await events(page)).filter((event) => event.type === "query").length;
      await page.getByPlaceholder("请输入keyword").fill("北辰");
      await page.getByRole("button", { name: "查询" }).click();
      await page.waitForFunction(
        (count) => (window.__cuiEvents ?? []).filter((e) => e.type === "query").length > count,
        before,
      );
      const last = (await events(page)).filter((event) => event.type === "query").at(-1);
      assert.equal(last.filters.keyword, "北辰", "query must carry the typed keyword");
      await page.getByText("北辰科技").waitFor();
      assert.equal(await page.getByText("华东贸易").count(), 0, "filtered row must disappear");
      // Delete must ask for confirmation before any delete reaches the host handler.
      await page.getByRole("button", { name: "删除" }).first().click();
      await page.getByText("确认删除").first().waitFor();
      assert.equal((await events(page)).filter((event) => event.type === "delete").length, 0);
    },
  },
};
