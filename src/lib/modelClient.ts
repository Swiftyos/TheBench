import { LocalModelClient, type ModelKey } from "./localModel";

/** One shared model client for the whole app. */
export const client = new LocalModelClient();

const MODEL_KEY = "palware.model";
const readyKey = (m: ModelKey) => `palware.model-ready.${m}`;

export function savedModel(): ModelKey {
  try {
    const key = localStorage.getItem(MODEL_KEY);
    return key === "2" || key === "api" ? key : "0";
  } catch { return "0"; }
}
export function saveModel(m: ModelKey) {
  try { localStorage.setItem(MODEL_KEY, m); } catch { /* private mode */ }
}
export function wasDownloaded(m: ModelKey): boolean {
  try { return localStorage.getItem(readyKey(m)) === "1"; } catch { return false; }
}
export function markDownloaded(m: ModelKey) {
  try { localStorage.setItem(readyKey(m), "1"); } catch { /* ignore */ }
}
/** Resolve a file from public/ against the deployment base ("." on sub-path hosting). */
export function asset(path: string): string {
  return import.meta.env.BASE_URL + path.replace(/^\//, "");
}
