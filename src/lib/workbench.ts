export const WORKBENCH_URL = "http://127.0.0.1:9932";
const TOKEN_KEY = "palware.workbench.token.1";

export type WorkbenchTool = {
  id: string;
  name: string;
  category: string;
  symbolName?: string;
  installed: boolean;
  version?: string;
  path?: string;
  appPath?: string;
  installHint: string;
  installUrl: string;
};

export type WorkbenchHealth = {
  ok: boolean;
  name: string;
  version: string;
  port: number;
  installedCount: number;
  totalCount: number;
};

export type WorkbenchRunArtifact = {
  name: string;
  content: string;
  encoding: "utf8" | "base64";
};

export type WorkbenchRunResult = {
  ok: boolean;
  exitCode: number;
  stdout: string;
  stderr: string;
  artifacts: WorkbenchRunArtifact[];
  error?: string;
};

export function loadWorkbenchToken(): string {
  try {
    return localStorage.getItem(TOKEN_KEY) || "";
  } catch {
    return "";
  }
}

export function saveWorkbenchToken(token: string) {
  const clean = token.trim();
  try {
    if (clean) localStorage.setItem(TOKEN_KEY, clean);
    else localStorage.removeItem(TOKEN_KEY);
  } catch { /* private mode */ }
}

export async function fetchWorkbenchHealth(signal?: AbortSignal): Promise<WorkbenchHealth | null> {
  try {
    const res = await fetch(WORKBENCH_URL + "/health", {
      method: "GET",
      signal,
      cache: "no-store",
      credentials: "omit",
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.ok) return null;
    return data as WorkbenchHealth;
  } catch {
    return null;
  }
}

export async function fetchWorkbenchTools(token = loadWorkbenchToken(), signal?: AbortSignal): Promise<{ ok: true; tools: WorkbenchTool[] } | { ok: false; unauthorized?: boolean; error: string }> {
  if (!token.trim()) return { ok: false, unauthorized: true, error: "Enter the pairing token from the Engineering Workbench menu bar icon." };
  try {
    const res = await fetch(WORKBENCH_URL + "/tools", {
      method: "GET",
      headers: { Authorization: "Bearer " + token.trim() },
      signal,
      cache: "no-store",
      credentials: "omit",
    });
    if (res.status === 401) return { ok: false, unauthorized: true, error: "Pairing token rejected. Copy the token from the menu bar icon." };
    if (!res.ok) return { ok: false, error: "Workbench HTTP " + res.status };
    const data = await res.json();
    return { ok: true, tools: Array.isArray(data?.tools) ? data.tools : [] };
  } catch {
    return { ok: false, error: "Engineering Workbench is not running on 127.0.0.1:9932." };
  }
}

export async function rescanWorkbenchTools(token = loadWorkbenchToken(), signal?: AbortSignal): Promise<{ ok: true; tools: WorkbenchTool[] } | { ok: false; unauthorized?: boolean; error: string }> {
  if (!token.trim()) return { ok: false, unauthorized: true, error: "Enter the pairing token first." };
  try {
    const res = await fetch(WORKBENCH_URL + "/tools/rescan", {
      method: "POST",
      headers: { Authorization: "Bearer " + token.trim() },
      signal,
      cache: "no-store",
      credentials: "omit",
    });
    if (res.status === 401) return { ok: false, unauthorized: true, error: "Pairing token rejected." };
    if (!res.ok) return { ok: false, error: "Workbench HTTP " + res.status };
    const data = await res.json();
    return { ok: true, tools: Array.isArray(data?.tools) ? data.tools : [] };
  } catch {
    return { ok: false, error: "Engineering Workbench is not running on 127.0.0.1:9932." };
  }
}

export async function runWorkbenchTool(
  input: { tool: string; args: string[]; files?: { name: string; content: string }[]; timeoutMs?: number },
  token = loadWorkbenchToken(),
  signal?: AbortSignal,
): Promise<WorkbenchRunResult> {
  if (!token.trim()) {
    return { ok: false, exitCode: -1, stdout: "", stderr: "", artifacts: [], error: "Engineering Workbench is not paired. Open the Workbench dialog in the toolbar and paste the pairing token." };
  }
  try {
    const res = await fetch(WORKBENCH_URL + "/run", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + token.trim(),
        "Content-Type": "application/json",
      },
      body: JSON.stringify(input),
      signal,
      cache: "no-store",
      credentials: "omit",
    });
    if (res.status === 401) {
      return { ok: false, exitCode: -1, stdout: "", stderr: "", artifacts: [], error: "Engineering Workbench pairing token was rejected. Update it in the Workbench dialog." };
    }
    const data = await res.json();
    if (!res.ok) {
      return { ok: false, exitCode: -1, stdout: "", stderr: "", artifacts: [], error: data?.error || ("Workbench HTTP " + res.status) };
    }
    return data as WorkbenchRunResult;
  } catch {
    return { ok: false, exitCode: -1, stdout: "", stderr: "", artifacts: [], error: "Cannot reach Engineering Workbench on 127.0.0.1:9932. Launch the app from your Applications folder." };
  }
}
