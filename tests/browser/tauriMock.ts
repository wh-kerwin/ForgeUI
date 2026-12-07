// Browser harness stand-in for the desktop IPC boundary. It never performs real work;
// calls are recorded so a test can assert that nothing reached the host unexpectedly.
type HarnessWindow = Window & { __cuiInvokes?: { command: string; args: unknown }[] };

export async function invoke(command: string, args?: unknown): Promise<never> {
  const target = window as HarnessWindow;
  (target.__cuiInvokes ??= []).push({ command, args });
  throw new Error(`Tauri IPC is unavailable in the browser harness: ${command}`);
}

export async function listen(): Promise<() => void> {
  return () => {};
}

export async function emit(): Promise<void> {}
