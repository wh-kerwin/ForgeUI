import { theme, type ThemeConfig } from "antd";

// Shared by the app entry and the browser test harness so both render the same shell theme.
export const appTheme: ThemeConfig = {
  algorithm: theme.darkAlgorithm,
  token: {
    colorPrimary: "#d5fa61",
    colorInfo: "#d5fa61",
    colorBgBase: "#0b0e13",
    colorBgContainer: "#121923",
    colorBgElevated: "#171f2a",
    colorBorder: "#303b4b",
    colorText: "#e9edf5",
    colorTextSecondary: "#8491a3",
    colorError: "#ff7f86",
    borderRadius: 7,
    controlHeight: 34,
    fontFamily: "var(--font-ui)",
    zIndexPopupBase: 1050,
  },
};
