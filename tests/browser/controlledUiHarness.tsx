// Test-only entry for browser checks. It is served by scripts/test-controlled-ui.mjs and is
// never imported by the production app, so it does not add a production route.
import { StrictMode, useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { ConfigProvider } from "antd";
import { GeneratedPage } from "../../src/features/pages/GeneratedPage";
import { operationKey, type RuntimeOperation } from "../../src/features/pages/pageOperations";
import {
  applyQueryResult,
  createPageRuntimeState,
} from "../../src/features/pages/runtime/pageRuntimeState";
import { LanguageProvider } from "../../src/i18n/LanguageProvider";
import type { MutationOutcome } from "../../src/features/pages/mutationOutcome";
import { appTheme } from "../../src/appTheme";
import { harnessFixtures, type HarnessFixture } from "./fixtures";
import "../../src/styles.css";
import "../../src/generated.css";
import "../../src/route.css";
import "../../src/wide-layout.css";

type HarnessEvent =
  | { type: "query"; filters: Record<string, string>; operation?: string }
  | { type: "mutation"; operation: string; body: string }
  | { type: "delete"; operation: string; id: string; confirmed?: boolean }
  | { type: "detail"; operation: string; id: string };

type HarnessWindow = Window & {
  __cuiEvents?: HarnessEvent[];
  __cuiReady?: boolean;
  __cuiError?: string;
};

const target = window as HarnessWindow;
target.__cuiEvents = [];
const record = (event: HarnessEvent) => target.__cuiEvents!.push(event);

function runtimeOperations(fixture: HarnessFixture): RuntimeOperation[] {
  return (fixture.page.operations ?? []).map((operation) => ({
    key: operationKey(operation.method, operation.path, operation.operation_id),
    method: operation.method,
    path: operation.path,
    operationId: operation.operation_id,
    apiDocumentId: "harness-document",
    queryParameters:
      operation.role === "list" ? [...fixture.page.filters, "page", "limit", "sort"] : undefined,
  }));
}

function matches(row: Record<string, unknown>, filters: Record<string, string>) {
  return Object.entries(filters).every(
    ([, value]) =>
      !value ||
      Object.values(row).some((cell) => String(cell).toLowerCase().includes(value.toLowerCase())),
  );
}

// Test entry only; fast refresh is disabled for the harness server.
// eslint-disable-next-line react-refresh/only-export-components
function Harness({ caseId, fixture }: { caseId: string; fixture: HarnessFixture }) {
  const operations = useMemo(() => runtimeOperations(fixture), [fixture]);
  const [runtime, setRuntime] = useState(() =>
    applyQueryResult(createPageRuntimeState(`harness-${caseId}`), {
      records: fixture.records,
      columns: fixture.columns,
      total: fixture.total,
    }),
  );
  useEffect(() => {
    target.__cuiReady = true;
  }, []);
  return (
    <GeneratedPage
      page={fixture.page}
      projectId="harness-project"
      apiDocumentIds={["harness-document"]}
      isStreaming={false}
      operations={operations}
      detail={null}
      onDetail={(operation, id) => record({ type: "detail", operation: operation.key, id })}
      onSaved={() => {}}
      onQuery={(filters, operation) => {
        record({ type: "query", filters: { ...filters }, operation: operation?.key });
        const rows = fixture.records.filter((row) => matches(row, filters));
        setRuntime((current) =>
          applyQueryResult(current, {
            records: rows,
            columns: fixture.columns,
            total: rows.length,
          }),
        );
      }}
      onMutation={async (operation, body): Promise<MutationOutcome> => {
        record({ type: "mutation", operation: operation.key, body });
        return "success";
      }}
      onDelete={async (operation, id, confirmed): Promise<MutationOutcome> => {
        record({ type: "delete", operation: operation.key, id, confirmed });
        return "success";
      }}
      querying={false}
      queryMeta={{ status: "success" }}
      runtime={runtime}
    />
  );
}

const caseId = new URLSearchParams(window.location.search).get("case") ?? "";
const factory = Object.prototype.hasOwnProperty.call(harnessFixtures, caseId)
  ? harnessFixtures[caseId]
  : undefined;
const root = createRoot(document.getElementById("root")!);
if (!factory) {
  target.__cuiError = `Unknown harness case: ${caseId || "(empty)"}`;
  root.render(<p role="alert">{target.__cuiError}</p>);
} else {
  root.render(
    <StrictMode>
      <ConfigProvider theme={appTheme}>
        <LanguageProvider>
          <main className="cui-harness">
            <Harness caseId={caseId} fixture={factory()} />
          </main>
        </LanguageProvider>
      </ConfigProvider>
    </StrictMode>,
  );
}
