// Browsers hide exact RAM and GPU model, so the user can correct the guess.
export type MachineType = "apple" | "nvidia" | "other";
type Saved = { type?: MachineType; amount?: number | string };

const key = "palware.machine.1";
const names: Record<MachineType, string> = { apple: "Apple Silicon Mac", nvidia: "NVIDIA GPU", other: "PC without a supported GPU" };
let saved: Saved = {};
try { saved = JSON.parse(localStorage.getItem(key) || "{}") || {}; } catch { saved = {}; }
const found: { type: MachineType; gpu: string } = { type: "other", gpu: "" };
const ready: Promise<void> = (async () => {
  try {
    const nav = navigator as Navigator & { gpu?: { requestAdapter(o?: { powerPreference?: string }): Promise<{ info?: { vendor?: string } } | null> } };
    const info = (await nav.gpu?.requestAdapter({ powerPreference: "high-performance" }))?.info;
    found.gpu = info?.vendor || "";
    if (found.gpu === "apple" && /Mac/.test(navigator.userAgent)) found.type = "apple";
    else if (found.gpu === "nvidia") found.type = "nvidia";
  } catch { /* no GPU info */ }
})();

export const machine = {
  ready,
  type: (): MachineType => (saved.type && names[saved.type] ? saved.type : found.type),
  amount: (): number => Number(saved.amount) || 0,
  describe(): string {
    const t = this.type(), n = this.amount();
    let memory = n ? n + " GB " + (t === "nvidia" ? "VRAM" : "memory") : "memory size not set";
    const dm = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
    if (!n && dm) memory += " (browser reports at least " + dm + " GB)";
    return names[t] + ", " + memory + (navigator.hardwareConcurrency ? ", " + navigator.hardwareConcurrency + " CPU threads" : "");
  },
  set(value: Saved) { saved = { ...value }; try { localStorage.setItem(key, JSON.stringify(saved)); } catch { /* private mode */ } },
};
