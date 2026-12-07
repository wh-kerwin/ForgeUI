import React from "react";
import { createRoot } from "react-dom/client";
import { ConfigProvider } from "antd";
import { Workbench } from "./features/workbench/Workbench";
import { LanguageProvider } from "./i18n/LanguageProvider";
import { appTheme } from "./appTheme";
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ConfigProvider theme={appTheme}>
      <LanguageProvider>
        <Workbench />
      </LanguageProvider>
    </ConfigProvider>
  </React.StrictMode>,
);
