export type ViewportName = "desktop" | "laptop" | "mobile";
export type BrowserCase = {
  fixture: string;
  description: string;
  viewports: ViewportName[];
  e2e?: (context: { page: unknown }) => Promise<void>;
};
export const viewports: Record<ViewportName, { width: number; height: number }>;
export const cases: Record<string, BrowserCase>;
