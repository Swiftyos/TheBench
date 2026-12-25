// Shop tools: the shop branches the shared toolbox hands to models and the page.
// Every answer carries the same findings and data as the cost study itself; nothing here is worked out twice.
import type { Finding } from "../lab/finding";
import { applyCostChange, costKnobsView, recordQuote, shopCost, type CostKnobView, type CostResult, type QuoteLine } from "../lab/shop/cost";
import { applySafetyChange, isSafetyChangeKey, safetyKnobLines, shopSafety } from "../lab/shop/safety";
import { safetyPack } from "./safety-pack";
import type { Said } from "../tools/tool";
import { isShop, type ShopPlan } from "./plan";
import { shopStudies, shopStudy } from "./studies";
import { referenceShop } from "./reference";
import { ledger, ledgerLines } from "./ledger";
import { applyShopChange, applyShopEdits } from "./change";
import { KNOBS, readLayout } from "./layout";
import { readRoom, readSite, readSupply, SUPPLY_TYPES } from "./site";
import { t6Shop } from "./t6";
import { layoutPack } from "./layout-pack";
import { powerPack } from "./pack";
import { runPack } from "./run-pack";
import { runShop, type RunResult } from "../lab/shop/run";
import { applyRunChange } from "./run";
import { shopPower } from "../lab/shop/power";
import { shopAir } from "../lab/shop/air";

const no = (say: string): Said => ({ say, failed: true });
const plural = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;
const usd = (v: number) => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const f3 = (v: number) => (Number.isFinite(v) ? v.toFixed(3) + "×" : "not set");
const mark = (f: Finding) => (f.ok ? "OK" : f.advice ? "DO FIRST" : "FAILS");
const line = (k: CostKnobView) => {
  const space = k.unit ? ` ${k.unit}` : "",
    now = k.now === null ? "unset" : `${k.now}${space}`;
  const allowed = k.values ? k.values.join(" | ") : k.min !== undefined && k.max !== undefined ? `${k.min} to ${k.max}${space}` : k.min !== undefined ? `${k.min} or more${space}` : "any";
  return `${k.key} = ${now}: ${k.name}. ${allowed}${k.note ? `. ${k.note}` : ""}`;
};
const findingLines = (findings: Finding[], details: boolean) =>
  findings.map((f) => {
    const extra = details ? `${f.how ? `\n  How: ${f.how}.` : ""}${f.limits ? `\n  Not counted: ${f.limits}` : ""}${f.fixes?.length ? `\n  Would help: ${f.fixes.map((x) => x.says).join("; ")}` : ""}` : "";
    return `${mark(f)}. ${f.name}: ${f.says}${extra}`;
  });
const summary = (r: CostResult): string => {
  const out: string[] = [];
  if (r.totals) {
    const t = r.totals;
    out.push(`Build total: ${usd(t.total.low)} low, ${usd(t.total.expected)} expected, ${usd(t.total.high)} high (${t.contingency.pct}% contingency; subtotal ${usd(t.subtotal.expected)} expected).`);
    if (r.ceiling) out.push(`Ceiling ${usd(r.ceiling.usd)}: expected margin ${f3(r.ceiling.expectedMargin)}, high margin ${f3(r.ceiling.highMargin)}.`);
  } else {
    out.push("No build total yet: " + (r.findings.find((f) => f.id === "shop-cost.unpriced-lines")?.says ?? "the cost study needs priced lines."));
  }
  if (r.operating) out.push(`One run costs ${usd(r.operating.costPerRun)}; average per kit ${usd(r.operating.costPerKit)}.`);
  out.push(r.unpriced.length ? `Still unpriced (${r.unpriced.length}): ${r.unpriced.join(", ")}.` : "Every line has a price.");
  return out.join("\n");
};
const resultData = (r: CostResult) => ({
  totals: r.totals ? r.totals.total : null,
  subtotal: r.totals ? r.totals.subtotal : null,
  contingency: r.totals ? r.totals.contingency : null,
  ceiling: r.ceiling,
  unpriced: r.unpriced,
  findings: r.findings,
});

/** The shop plan kept under an id, or null when the id belongs to another kind of design or to nothing. */
export function shopIn(store: { read(id: string): unknown }, id: unknown): ShopPlan | null {
  const p = store.read(String(id));
  return p && isShop(p) ? p : null;
}

/** What read_design hands back for a shop. */
export type ReadShopData = {
  id: string;
  name: string;
  kind: "shop";
  asked: string;
  room: ReturnType<typeof readRoom>;
  supply: ReturnType<typeof readSupply>;
  doors: ReturnType<typeof readSite>["doors"];
  windows: ReturnType<typeof readSite>["windows"];
  sockets: ReturnType<typeof readSite>["sockets"];
  modules: Record<string, unknown>[];
  layoutSettings: { key: string; name: string; now: number; unit: string; min: number; max: number }[];
  utilities: ShopPlan["utilities"];
  settings: CostKnobView[];
  safetySettings: string[];
  studies: { id: string; name: string; says: string }[];
};

/** read_design for a shop: modules, site limits, the costing knobs with their allowed ranges, and the study list. */
export function readShopDesign(id: string, p: ShopPlan): Said & { data: ReadShopData } {
  const views = costKnobsView(p),
    prices = Array.isArray((p.costing as { prices?: unknown } | undefined)?.prices) ? (p.costing as { prices: unknown[] }).prices.length : 0,
    room = readRoom(p),
    site = readSite(p),
    supply = readSupply(p, site),
    L = readLayout(p),
    layoutRows = (Object.keys(KNOBS) as (keyof typeof KNOBS)[]).map((key) => ({
      key,
      name: KNOBS[key].says,
      now: L[key],
      unit: KNOBS[key].unit,
      min: KNOBS[key].min,
      max: KNOBS[key].max,
    })),
    modLines = p.modules.map((m) => {
      const x = m as unknown as Record<string, unknown>;
      const size = ["w", "d", "h"].every((k) => typeof x[k] === "number") ? ` ${x.w}×${x.d}×${x.h} m` : "";
      const mass = typeof x.kg === "number" ? `, ${x.kg} kg` : "";
      const bay = x.bay !== undefined ? `, bay ${Array.isArray(x.bay) ? x.bay.join("+") : x.bay}` : ", no bay";
      const type = x.type !== undefined ? `, ${x.type}` : "";
      const kw = typeof x.connectedKw === "number" ? `, ${x.connectedKw} kW` : "";
      return `- ${m.id}: ${m.name || m.id}${type}${bay}${size}${mass}${kw}`;
    }),
    doorLines = site.doors.map((d) => `- ${d.id}: ${d.name}, ${d.wall} wall, at ${d.at} m, ${d.width} wide × ${d.height} high m`),
    windowLines = site.windows.map((w) => `- ${w.id}: ${w.name}, ${w.wall} wall, at ${w.at} m, ${w.width} × ${w.height} m, sill ${w.sill} m`),
    socketLines = site.sockets.map((s) => `- ${s.id}: ${s.name}, ${s.wall} wall, at ${s.at} m, ${s.kind}, ${s.amps} A, ${s.phase}`),
    studies = shopStudies(p)
      .map((s) => `${s.id} (${s.name.toLowerCase()})`)
      .join(", "),
    safetyLines = safetyKnobLines(p);
  const say = `${p.name} (id: ${id}).
Asked for: "${p.ask}"

Room: ${room.length} long × ${room.width} wide × ${room.height} high m
Supply: ${supply.type}, ${supply.volts} V, ${supply.amps} A, ${supply.phases} phase(s)
Doors (${site.doors.length}):
${doorLines.join("\n") || "- none"}
Windows (${site.windows.length}):
${windowLines.join("\n") || "- none"}
Sockets (${site.sockets.length}):
${socketLines.join("\n") || "- none"}

Modules (${p.modules.length}):
${modLines.join("\n") || "- none"}

Room and rack settings (change_design with set, or room for the three room sizes)
${layoutRows.map((k) => `- ${k.key}: ${k.name} (${k.now} ${k.unit}, ${k.min} to ${k.max})`).join("\n")}

To block in or change a machine, send change_design with modules: [{id, name, type, bay, w, d, h, kg, connectedKw, diversifiedKw, phase, starter, cableMm2, lengthM}]. Walls are north, east, south and west; socket kinds are ${readSocketKinds()}. Supply types are ${SUPPLY_TYPES.map((x) => x.id).join(", ")}.
Priced lines: ${prices}

Cost settings
${views.map((k) => `- ${line(k)}`).join("\n")}

Safety settings
${safetyLines.map((k) => `- ${k}`).join("\n")}

Studies: ${studies}`;
  return {
    say,
    data: {
      id,
      name: p.name,
      kind: "shop",
      asked: p.ask,
      room,
      supply,
      doors: site.doors,
      windows: site.windows,
      sockets: site.sockets,
      modules: p.modules.map((m) => ({ ...(m as unknown as Record<string, unknown>) })),
      layoutSettings: layoutRows,
      utilities: p.utilities,
      settings: views.map((k) => ({ ...k })),
      safetySettings: safetyLines,
      studies: shopStudies(p).map((s) => ({ id: s.id, name: s.name, says: s.says })),
    },
  };
}

function readSocketKinds(): string {
  return "single, commando16, commando32, commando63";
}

function readKnobValue(view: CostKnobView, raw: unknown): { value?: number | string | null; wrong?: string } {
  if (view.values) {
    if (typeof raw !== "string" || !view.values.includes(raw)) return { wrong: `${view.key} can be one of: ${view.values.join(", ")}.` };
    return { value: raw };
  }
  if (raw === null) {
    if (view.key === "buildCeilingUsd" || view.key === "runCostTargetUsd" || view.key === "kitCostTargetUsd") return { value: null };
    return { wrong: `${view.key} needs a number; only the ceiling and targets can be unset.` };
  }
  const n = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() !== "" ? Number(raw) : Number.NaN;
  if (!Number.isFinite(n)) return { wrong: `${view.key} needs a finite number; got ${JSON.stringify(raw)}.` };
  if (view.min !== undefined && n < view.min) return { wrong: `${view.key} must be ${view.min} or more; got ${n}.` };
  if (view.max !== undefined && n > view.max) return { wrong: `${view.key} must be ${view.max} or less; got ${n}.` };
  return { value: n };
}

/** change_design for a shop: applies costing knobs or price-book line fields and re-runs the cost roll-up. Never saves; the caller writes the returned plan. */
export function changeShop(id: string, p: ShopPlan, args: { set?: unknown; name?: unknown; room?: unknown; supply?: unknown; doors?: unknown; windows?: unknown; sockets?: unknown; modules?: unknown; remove_modules?: unknown }): { plan?: ShopPlan; said: Said } {
  const rawSet = args.set;
  const hasSet = rawSet !== undefined && rawSet !== null;
  if (hasSet && (typeof rawSet !== "object" || Array.isArray(rawSet))) return { said: no('Send settings for a shop in set, as an object such as {"buildCeilingUsd": 600000}. read_design lists them.') };
  const set = hasSet ? (rawSet as Record<string, unknown>) : {};
  const name = typeof args.name === "string" && args.name.trim() ? args.name.trim().slice(0, 80) : undefined;
  const edits = { room: args.room, supply: args.supply, doors: args.doors, windows: args.windows, sockets: args.sockets, modules: args.modules, remove_modules: args.remove_modules };
  const hasEdits = Object.values(edits).some((v) => v !== undefined);
  if (!Object.keys(set).length && !name && !hasEdits) return { said: no(`Send the settings to change in set, such as {"maturity": "L2"} or {"buildCeilingUsd": 600000}, or change the room, supply, doors, windows, sockets or modules. read_design lists the settings for ${p.name}.`) };
  const views = new Map(costKnobsView(p).map((k) => [k.key as string, k]));
  const changes: Record<string, number | string | null> = {},
    safetyChanges: Record<string, unknown> = {},
    studyChanges: Record<string, number | string | boolean | null> = {},
    did: string[] = [],
    wrong: string[] = [];
  const priceIds = new Set((Array.isArray((p.costing as { prices?: { lineId?: unknown; id?: unknown }[] } | undefined)?.prices) ? (p.costing as { prices: { lineId?: unknown; id?: unknown }[] }).prices : []).map((x) => String(x?.lineId ?? x?.id ?? "")).filter(Boolean));
  for (const [rawKey, rawValue] of Object.entries(set)) {
    const key = rawKey.startsWith("costing.") ? rawKey.slice(8) : rawKey;
    const view = views.get(key);
    if (view) {
      const got = readKnobValue(view, rawValue);
      if (got.wrong) {
        wrong.push(got.wrong);
        continue;
      }
      changes[key] = got.value as number | string | null;
      did.push(`${key} = ${JSON.stringify(got.value)}`);
      continue;
    }
    // Safety knobs: §4 settings, per-module fields and per-function architecture fields. Evidence cannot be written here.
    if (isSafetyChangeKey(p, rawKey)) {
      safetyChanges[rawKey] = rawValue;
      did.push(`${rawKey} = ${JSON.stringify(rawValue)}`);
      continue;
    }
    // Price-book fields such as "core.cobot.qty" are changed by the same helper that quotes use; it validates them by line id.
    if (key.includes(".") && priceIds.has(key.slice(0, key.lastIndexOf(".")))) {
      changes[key] = rawValue as number | string | null;
      did.push(`${key} = ${JSON.stringify(rawValue)}`);
      continue;
    }
    // Anything else a shop study suggested in its fixes: layout, power, air or run knobs.
    try {
      applyShopChange(p, { [rawKey]: rawValue as number | string | boolean | null });
      studyChanges[rawKey] = rawValue as number | string | boolean | null;
      did.push(`${rawKey} = ${JSON.stringify(rawValue)}`);
      continue;
    } catch {
      wrong.push(`There is no shop setting called "${rawKey}".`);
    }
  }
  if (wrong.length) return { said: no(`${wrong.join("\n")}\nNothing was changed.`) };
  let next: ShopPlan;
  try {
    next = hasEdits ? applyShopEdits(p, edits) : p;
    if (Object.keys(studyChanges).length) next = applyShopChange(next, studyChanges);
    if (Object.keys(changes).length) next = applyCostChange(next, changes);
    if (Object.keys(safetyChanges).length) {
      next = applySafetyChange(next, safetyChanges as Record<string, number | string>);
      // Check the safety rules again straight away so a bad or relaxed value fails before anything is saved.
      shopSafety(next);
    }
  } catch (e) {
    return { said: no(`${(e as Error).message} Nothing was changed.`) };
  }
  if (hasEdits) {
    const site = readSite(next),
      room = readRoom(next),
      sup = readSupply(next, site);
    if (edits.room !== undefined) did.push(`room = ${room.length} × ${room.width} × ${room.height} m`);
    if (edits.supply !== undefined) did.push(`supply = ${sup.type}, ${sup.volts} V, ${sup.amps} A`);
    if (edits.doors !== undefined) did.push(`doors = ${site.doors.length}`);
    if (edits.windows !== undefined) did.push(`windows = ${site.windows.length}`);
    if (edits.sockets !== undefined) did.push(`sockets = ${site.sockets.length}`);
    if (edits.modules !== undefined) did.push(`modules changed or added: ${(edits.modules as { id?: unknown }[]).map((m) => String(m?.id ?? "?")).join(", ")}`);
    if (edits.remove_modules !== undefined) did.push(`modules removed: ${(edits.remove_modules as unknown[]).map(String).join(", ")}`);
  }
  if (name && name !== p.name) {
    next = { ...next, name };
    did.push(`name = ${JSON.stringify(name)}`);
  }
  if (!did.length) return { said: no("Nothing changed: it already is that way, or no change was given.") };
  let r: CostResult | null = null,
    safety: ReturnType<typeof shopSafety> | null = null,
    costNote = "";
  try {
    r = shopCost(next);
    safety = Object.keys(safetyChanges).length ? shopSafety(next) : null;
  } catch (e) {
    // A study fix may land on a plan whose other studies cannot run yet. Keep the change; say what could not be rolled up.
    if (!Object.keys(studyChanges).length && !hasEdits) return { said: no(`${(e as Error).message} Nothing was changed.`) };
    costNote = `The cost roll-up could not run after this change: ${(e as Error).message}`;
  }
  if (Object.keys(studyChanges).length) {
    try {
      shopPower(next);
    } catch {
      // The power study's own failure is reported by check_design.
    }
  }
  const heading = `Changed ${p.name}. ${did.join(". ")}.`;
  return {
    plan: next,
    said: {
      say: `${heading}\n\n${r ? `${summary(r)}\n\n${findingLines(r.findings, false).join("\n")}` : costNote}${safety ? `\n\nSafety case after change:\n${findingLines(safety.findings, false).join("\n")}` : ""}`,
      data: {
        id,
        name: next.name,
        changed: { ...changes, ...safetyChanges, ...studyChanges },
        ...(hasEdits ? { edited: Object.keys(edits).filter((k) => (edits as Record<string, unknown>)[k] !== undefined) } : {}),
        ...(hasEdits ? { room: readRoom(next), supply: readSupply(next) } : {}),
        ...(r ? { ...resultData(r), complete: r.complete } : {}),
        ...(safety ? { safetyFindings: safety.findings } : {}),
      },
    },
  };
}

/** study_design for a shop: runs one named shop study, or the quick ones when none is named. Overrides are temporary and never saved. */
export function studyShop(e: unknown, p: ShopPlan, which: string | undefined, rawArgs: Record<string, unknown>, ctx: { signal?: AbortSignal; progress?: (share: number, says: string) => void }): Said {
  const all = shopStudies(p),
    one = which ? all.find((x) => x.id === which) : undefined;
  if (which && !one) return no(`There's no study called "${which}" for this shop. There are: ${all.map((x) => `${x.id} (${x.name.toLowerCase()})`).join(", ")}.`);
  const go = one ? [one] : all.filter((x) => x.takes <= 5);
  const args: Record<string, unknown> = {};
  for (const key of ["maturity", "buildCeilingUsd", "serviceAmps", "season", "jobs", "trays", "runHours", "transferSec", "changeoverSwap", "copy", "modules", "transfers", "run"]) {
    if (rawArgs[key] !== undefined) args[key] = rawArgs[key];
  }
  if (args.maturity !== undefined && !["L1", "L2", "L3"].includes(String(args.maturity))) return no(`maturity must be L1, L2 or L3; got ${JSON.stringify(args.maturity)}.`);
  if (args.buildCeilingUsd !== undefined && args.buildCeilingUsd !== null && (typeof args.buildCeilingUsd !== "number" || !Number.isFinite(args.buildCeilingUsd) || args.buildCeilingUsd < 0)) return no(`buildCeilingUsd must be 0 or more, or null to unset it; got ${JSON.stringify(args.buildCeilingUsd)}.`);
  const text: string[] = [],
    findings: Finding[] = [],
    studiesOut: { id: string; findings: Finding[]; error?: string }[] = [];
  let data: Record<string, unknown> | null = null,
    failed = 0,
    todo = 0;
  for (const [i, x] of go.entries()) {
    ctx.progress?.(i / go.length, x.name);
    if (ctx.signal?.aborted) return no("Stopped.");
    try {
      const r = shopStudy(p, e, x.id, args as never);
      findings.push(...r.findings);
      studiesOut.push({ id: x.id, findings: r.findings });
      for (const f of r.findings)
        if (!f.ok) {
          if (x.advice || f.advice) todo++;
          else failed++;
        }
      if (one) {
        text.push(...findingLines(r.findings, true));
        if (x.id === "shop-cost") {
          const c = r as unknown as CostResult;
          text.unshift(summary(c));
          const breakdown = c.groups
            .filter((g) => g.lines > 0)
            .map((g) => `${g.group}: ${usd(g.subtotal.expected)}`)
            .join(", ");
          if (breakdown) text.push(`Groups (expected): ${breakdown}.`);
        }
        data = { ...(r as { data?: Record<string, unknown> }).data, findings: r.findings };
      } else {
        text.push(
          ...findingLines(
            r.findings.filter((f) => !f.ok),
            false,
          ),
        );
      }
    } catch (err) {
      const msg = (err as Error).message;
      studiesOut.push({ id: x.id, findings: [], error: msg });
      text.push(`Couldn't do ${x.name.toLowerCase()}: ${msg}`);
      if (one) data = { findings: [] };
    }
  }
  const slow = one ? [] : all.filter((x) => x.takes > 5);
  const say = one
    ? `${one.says}\n\n${text.join("\n") || "This shop has nothing to analyse yet."}`
    : `${p.name}: ${findings.length} answers, ${failed ? `${failed} below what's needed` : "nothing gives way"}${todo ? `, and ${plural(todo, "thing")} to do before using it` : ""}.\n\n${text.join("\n") || "This shop has nothing to analyse yet."}${slow.length ? `\n\nSlower ones, run by name: ${slow.map((x) => x.id).join(", ")}.` : ""}`;
  return {
    say,
    data: { findings, ...(data ?? { studies: studiesOut }), ...(one ? {} : { studies: studiesOut }) },
  };
}

/** check_design for a shop: runs every shop study it can and reports failures and advice first. */
export function checkShop(e: unknown, p: ShopPlan, ctx?: { progress?: (share: number, says: string) => void }): Said {
  const led = ledger(p, e),
    all = shopStudies(p),
    findings: Finding[] = [],
    rows: { id: string; name: string; findings: Finding[]; error?: string }[] = [];
  for (const [i, x] of all.entries()) {
    ctx?.progress?.(i / all.length, x.name);
    try {
      const r = shopStudy(p, e, x.id);
      findings.push(...r.findings);
      rows.push({ id: x.id, name: x.name, findings: r.findings });
    } catch (err) {
      rows.push({ id: x.id, name: x.name, findings: [], error: (err as Error).message });
    }
  }
  const bad = findings.filter((f) => !f.ok && !f.advice),
    advice = findings.filter((f) => !f.ok && f.advice),
    ok = findings.filter((f) => f.ok && !f.advice);
  const errors = rows.filter((r) => r.error);
  const lines = [...bad.map((f) => `- ${mark(f)}. ${f.name}: ${f.says}`), ...advice.map((f) => `- ${mark(f)}. ${f.name}: ${f.says}`), ...errors.map((r) => `- Couldn't do ${r.name}: ${r.error}`)];
  const head = bad.length ? `${p.name}: ${bad.length} ${bad.length === 1 ? "check needs" : "checks need"} work` : `${p.name}: all blocking shop checks passed`;
  return {
    say: `${head}${advice.length ? `, ${plural(advice.length, "thing")} to do first` : ""}${ok.length ? `, ${ok.length} OK` : ""}.${lines.length ? `\n${lines.join("\n")}` : ""}\n\nLedger\n${ledgerLines(led).join("\n")}`,
    data: { ledger: led, findings, blocking: bad.map((f) => f.id), advice: advice.map((f) => f.id), studies: rows },
  };
}

/** find_fixes for a shop: collects fixes from all six studies, tries each change on a temporary plan and reports the new ledger. */
export function findShopFixes(id: string, p: ShopPlan, e?: unknown): Said {
  const raw: Finding[] = [];
  for (const s of shopStudies(p)) {
    try {
      raw.push(...shopStudy(p, e, s.id).findings);
    } catch {
      // A study that cannot run has no fixes to give.
    }
  }
  const rows: { says: string; cures: boolean; change: Record<string, unknown>; margin: number; finding: string; quote?: string }[] = [];
  for (const f of raw) {
    for (const fix of f.fixes ?? []) {
      const quote = Object.hasOwn(fix.change, "quote") ? String(fix.change.quote) : undefined;
      if (!quote) {
        try {
          applyShopChange(p, fix.change);
        } catch {
          continue; // not a change the shop can take
        }
      }
      rows.push({
        says: fix.says,
        cures: fix.margin >= 1,
        change: quote ? { id, quote } : { id, set: fix.change },
        margin: fix.margin,
        finding: f.id,
        ...(quote ? { quote } : {}),
      });
    }
  }
  if (!rows.length) {
    const blockers = raw.filter((f) => !f.ok && !f.advice);
    return {
      say: blockers.length ? `No fix was found for: ${blockers.map((f) => `${f.name}: ${f.says}`).join("; ")}` : `Every check on ${p.name} is met or only advice, so there's nothing to fix.`,
      data: { fixes: [] },
    };
  }
  const text = rows.map((row, i) => {
    const next = row.quote ? `Record a real supplier quote for line "${row.quote}" with record_quote (lineId, low, expected, high, source).` : `change_design ${JSON.stringify(row.change)}`;
    return `${i + 1}. ${row.says} New margin ${f3(row.margin)}.${row.cures ? "" : " It helps but may not cure the failure."}\n   ${next}`;
  });
  return {
    say: `${rows.length === 1 ? "One change helps. It was tried on a temporary copy:" : "Changes that help. Each was tried on a temporary copy:"}\n${text.join("\n")}`,
    data: { fixes: rows },
  };
}

/** make_files for a shop: writes the whole shop pack only when every study is met, or only advice remains. */
export function makeShopPack(p: ShopPlan, e: unknown, folder: string | undefined, save: (name: string, files: Record<string, Uint8Array>, folder?: string) => string): Said {
  const blockers: Finding[] = [];
  const blockedBy = (name: string, err: unknown): Finding => ({ id: `${name}.blocked`, name, value: 0, limit: 1, unit: "pack", better: "more", ok: false, margin: 0, says: `The ${name} could not run: ${(err as Error).message || "missing inputs"}`, how: "make_files runs every shop study first." });
  let r: CostResult | null = null,
    spack: ReturnType<typeof safetyPack> = { allowed: false, blocking: [], files: {} } as never;
  try {
    r = shopCost(p);
    blockers.push(...r.findings.filter((f) => (!f.ok && !f.advice) || (f.id.startsWith("shop-cost.ceiling-") && !f.ok)));
  } catch (err) {
    blockers.push(blockedBy("Cost study", err));
  }
  try {
    const safety = shopSafety(p);
    spack = safetyPack(safety);
    blockers.push(...safety.findings.filter((f) => !f.ok && !f.advice));
  } catch (err) {
    blockers.push(blockedBy("Safety case", err));
  }
  const files: Record<string, Uint8Array> = {};
  const add = (prefix: string, list: Record<string, string>) => {
    for (const [name, body] of Object.entries(list)) files[prefix ? `${prefix}/${name}` : name] = new TextEncoder().encode(body);
  };
  // Layout, power, air and run packs: each refuses its own failing checks, which are collected here.
  try {
    const lp = layoutPack(p, e as never);
    blockers.push(...lp.blockers);
    if (!lp.blockers.length) add("layout", lp.files);
  } catch (err) {
    blockers.push({ id: "shop-layout.blocked", name: "Layout pack", value: 0, limit: 1, unit: "pack", better: "more", ok: false, margin: 0, says: `The layout pack could not be written: ${(err as Error).message}`, how: "make_files runs the layout study first." });
  }
  const pp = powerPack(p);
  blockers.push(...pp.blockers);
  if (!pp.blockers.length) add("power", pp.files);
  try {
    const ar = shopAir(p, e as never);
    blockers.push(...ar.findings.filter((f) => !f.ok && !f.advice));
    if (!ar.findings.some((f) => !f.ok && !f.advice)) add("air", ar.files);
  } catch (err) {
    blockers.push({ id: "shop-air.blocked", name: "Air pack", value: 0, limit: 1, unit: "pack", better: "more", ok: false, margin: 0, says: `The air pack could not be written: ${(err as Error).message}`, how: "make_files runs the air study first." });
  }
  const rp = runPack(p);
  blockers.push(...rp.blockers);
  if (!rp.blockers.length) add("run", rp.files);
  if (spack.allowed) add("safety", spack.files);
  if (r?.files) add("docs", r.files);
  const unique = [...new Map(blockers.map((f) => [f.id, f])).values()];
  if (unique.length || !spack.allowed || !r || !r.files) {
    return no(
      `No build pack was written for ${p.name}. Fix these checks first:\n${unique.map((f) => `- ${mark(f)}. ${f.name}: ${f.says}`).join("\n") || "- The cost study produced no files."}\nA quote changes prices; it does not clear physical or safety checks, and no setting or automatic fix supplies missing evidence.`,
    );
  }
  let at: string;
  try {
    at = save(p.name, files, folder);
  } catch (err) {
    return no(`The files couldn't be saved. ${(err as Error).message}`);
  }
  const names = Object.keys(files);
  return {
    say: `Saved ${names.length} documents for ${p.name} in ${at}: ${names.join(", ")}. The safety file is a design screen, not a certification — a qualified safety engineer signs the real safety file.`,
    data: { folder: at, files: names },
  };
}

/** start_shop: starts the shared reference chopshop, with any site limits or module and job lists the caller gave. Never saves; the caller writes the returned plan. */
export function startShop(args: Record<string, unknown>): { plan?: ShopPlan; id: string; said: Said } {
  const id = "chopshop";
  const words = typeof args.words === "string" ? args.words.trim() : "";
  if (!words) return { id, said: no("Say what the shop is for in words, such as a 52-bay workshop for drone kits.") };
  const basedOn = args.basedOn === undefined ? "reference" : String(args.basedOn);
  if (basedOn !== "reference" && basedOn !== "t6") return { id, said: no('basedOn can be "reference" (the 37-module power schedule) or "t6" (the dimensioned 51-module workshop with bays, safety types and costing).') };
  let p: ShopPlan = { ...(basedOn === "t6" ? t6Shop() : referenceShop()), ask: words.slice(0, 400) };
  try {
    if (args.modules !== undefined) {
      if (!Array.isArray(args.modules)) return { id, said: no("modules must be a list of machine blocks, each with an id, type, w, d, h and kg.") };
      p = applyShopEdits({ ...p, modules: [] }, { modules: args.modules });
    }
    const edits = { room: args.room, supply: args.supply, doors: args.doors, windows: args.windows, sockets: args.sockets };
    if (Object.values(edits).some((v) => v !== undefined)) p = applyShopEdits(p, edits);
  } catch (err) {
    return { id, said: no(`${(err as Error).message} Nothing was started.`) };
  }
  const set: Record<string, number | string> = {};
  if (args.serviceAmps !== undefined) {
    const n = Number(args.serviceAmps);
    if (!Number.isFinite(n) || n <= 0) return { id, said: no(`serviceAmps must be a number of amps above 0; got ${JSON.stringify(args.serviceAmps)}.`) };
    set.service_amps = n;
  }
  if (args.container !== undefined) {
    const c = String(args.container).trim();
    if (c) set.container = c;
  }
  if (args.jobs !== undefined) {
    if (!Array.isArray(args.jobs)) return { id, said: no("jobs must be a list of jobs in the run study's shape.") };
  }
  try {
    if (Object.keys(set).length) {
      try {
        p = applyShopChange(p, set);
      } catch {
        if (set.service_amps !== undefined) p = applyShopChange(p, { service_amps: set.service_amps });
      }
    }
    if (Array.isArray(args.jobs)) p = applyRunChange(p, { jobs: args.jobs as unknown as string } as never);
  } catch (err) {
    return { id, said: no(`${(err as Error).message} Nothing was started.`) };
  }
  const led = ledger(p, null),
    room = readRoom(p),
    site = readSite(p),
    supply = readSupply(p, site),
    started: Said = {
      say: `Started ${p.name} (id: ${id}) from: "${p.ask}". ${p.modules.length} modules, room ${room.length} long × ${room.width} wide × ${room.height} high m, supply ${supply.type} ${supply.volts} V ${supply.amps} A, ${site.doors.length} ${site.doors.length === 1 ? "door" : "doors"}, ${site.windows.length} ${site.windows.length === 1 ? "window" : "windows"}, ${site.sockets.length} ${site.sockets.length === 1 ? "socket" : "sockets"}.\n\nLedger\n${ledgerLines(led).join("\n")}\n\nNext: read_design lists the room, supply, openings, sockets, modules and settings. change_design can edit them. check_design runs the six studies, including reach when the engine is loaded.`,
      data: { id, name: p.name, kind: "shop", ledger: led, room, supply, doors: site.doors, windows: site.windows, sockets: site.sockets },
    };
  return { plan: p, id, said: started };
}

/** schedule_run: tries another job list or shift setting on a temporary plan and reports the run study's answer. Never saves. */
export function scheduleShopRun(p: ShopPlan, args: Record<string, unknown>): Said {
  const ov: Record<string, unknown> = {};
  for (const k of ["jobs", "runHours", "transferSec", "trays", "changeoverSwap", "copy"]) if (args[k] !== undefined) ov[k] = args[k];
  if (ov.jobs !== undefined && !Array.isArray(ov.jobs)) return no("jobs must be a list of jobs, each with an id, a product and its steps.");
  let r: RunResult;
  try {
    let next = p;
    if (Object.keys(ov).length) {
      const changes: Record<string, number | string> = {};
      if (ov.jobs !== undefined) changes.jobs = ov.jobs as unknown as string;
      for (const k of ["runHours", "transferSec", "trays"]) if (ov[k] !== undefined) changes[k] = ov[k] as number;
      if (ov.changeoverSwap !== undefined) changes.changeoverSwap = String(ov.changeoverSwap);
      if (ov.copy !== undefined) changes["changeoverMin"] = "" as unknown as string;
      next = Object.keys(changes).length ? applyRunChange(p, changes) : p;
    }
    r = runShop(next, ov as never);
  } catch (err) {
    return no((err as Error).message);
  }
  const bad = r.findings.filter((f) => !f.ok && !f.advice);
  const finish = r.finishMin === null ? "The run never finishes." : `The run finishes in ${r.finishMin.toFixed(0)} minutes (${Math.round(r.finishSec ?? 0)} s).`;
  return {
    say: `${finish} ${bad.length ? `${bad.length} checks need work: ${bad.map((f) => f.says).join(" ")}` : "Every blocking run check passes."}\n${findingLines(r.findings, false).join("\n")}`,
    data: { findings: r.findings, finishMin: r.finishMin, finishSec: r.finishSec, transfers: r.transfers, traysPeak: r.traysPeak, traysAvailable: r.traysAvailable, timeline: r.timeline, plot: r.plot, stations: r.stations, mixes: r.mixes, automatic: r.automatic },
  };
}

/** record_quote for a shop: stores the quoted lines on the plan's price book and re-runs the roll-up. Never saves; the caller writes the returned plan. */
export function recordShopQuote(id: string, p: ShopPlan, lines: unknown): { plan?: ShopPlan; said: Said } {
  if (!Array.isArray(lines)) return { said: no("Send lines as an array of { lineId, low, expected, high, source }.") };
  let next: ShopPlan, r: CostResult;
  try {
    next = recordQuote(p, lines as QuoteLine[]);
    r = shopCost(next);
  } catch (e) {
    return { said: no((e as Error).message) };
  }
  const ids = (lines as QuoteLine[]).map((q) => q.lineId);
  const ceiling = r.ceiling ? `Ceiling ${usd(r.ceiling.usd)}: expected margin ${f3(r.ceiling.expectedMargin)}, high margin ${f3(r.ceiling.highMargin)}.` : (r.findings.find((f) => f.id === "shop-cost.ceiling-expected")?.says ?? "No ceiling comparison is available yet.");
  return {
    plan: next,
    said: {
      say: `Recorded ${plural(ids.length, "quote")} on ${next.name}: ${ids.join(", ")}.\n${summary(r)}\n${ceiling}`,
      data: { id, quoted: ids, ...resultData(r) },
    },
  };
}
