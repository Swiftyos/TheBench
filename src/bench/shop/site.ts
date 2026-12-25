// The workshop shell: its inside size, where the doors, windows and power sockets are, and the supply it runs on.
// The layout study reads the room size and door from the layout knobs; the site model keeps the rest of the room in the plan.
import type { Layout, Knob } from "./layout";
import { readLayout, setKnobs } from "./layout";
import type { ShopPlan, Utilities } from "./plan";

export type Wall = "north" | "east" | "south" | "west";
export const WALLS: [Wall, string][] = [
  ["north", "North wall"],
  ["east", "East end"],
  ["south", "South wall"],
  ["west", "West end"],
];
export const WALL_NAMES: Record<Wall, string> = { north: "North wall", east: "East end", south: "South wall", west: "West end" };

/** A door in a wall. `at` is the centre, in metres from the west end on the long walls, or from the north end on the ends. */
export type SiteDoor = { id: string; name: string; wall: Wall; at: number; width: number; height: number };
/** A window in a wall, the same measure as a door, with its sill above the floor. */
export type SiteWindow = { id: string; name: string; wall: Wall; at: number; width: number; height: number; sill: number };
export type SocketKind = "single" | "commando16" | "commando32" | "commando63";
export const SOCKET_KINDS: { id: SocketKind; label: string; amps: number; phase: "L1" | "L2" | "L3" | "3ph" }[] = [
  { id: "single", label: "Single-phase socket", amps: 16, phase: "L1" },
  { id: "commando16", label: "16 A three-phase", amps: 16, phase: "3ph" },
  { id: "commando32", label: "32 A three-phase", amps: 32, phase: "3ph" },
  { id: "commando63", label: "63 A three-phase", amps: 63, phase: "3ph" },
];
export type SiteSocket = { id: string; name: string; wall: Wall; at: number; kind: SocketKind; amps: number; phase: "L1" | "L2" | "L3" | "3ph" };
export type SupplyType = "3ph-400" | "3ph-230" | "custom";
export const SUPPLY_TYPES: { id: SupplyType; label: string; volts: number }[] = [
  { id: "3ph-400", label: "Three-phase, 400 V (star)", volts: 400 },
  { id: "3ph-230", label: "Three-phase, 230 V (delta)", volts: 230 },
  { id: "custom", label: "Three-phase, other voltage", volts: 400 },
];
export type Site = { doors: SiteDoor[]; windows: SiteWindow[]; sockets: SiteSocket[]; supply_type: SupplyType };

const WALL_SET = new Set<string>(["north", "east", "south", "west"]);
const SOCKET_SET = new Set<string>(SOCKET_KINDS.map((k) => k.id));
const isWall = (v: unknown): v is Wall => typeof v === "string" && WALL_SET.has(v);
const isSocketKind = (v: unknown): v is SocketKind => typeof v === "string" && SOCKET_SET.has(v);
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const str = (v: unknown, fallback: string) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 60) : fallback);

/** Length of a wall in metres. */
export const wallLength = (room: { innerL: number; innerW: number }, wall: Wall) => (wall === "north" || wall === "south" ? room.innerL : room.innerW);
/** A position made safe for its wall: never outside the wall. */
export const clampAt = (at: number, room: { innerL: number; innerW: number }, wall: Wall) => Math.min(wallLength(room, wall), Math.max(0, finite(at) ? at : 0));

function cleanDoors(raw: unknown, room: { innerL: number; innerW: number }): SiteDoor[] | null {
  if (!Array.isArray(raw)) return null;
  const out: SiteDoor[] = [];
  for (const [i, d] of raw.entries()) {
    if (!d || typeof d !== "object") continue;
    const x = d as Record<string, unknown>;
    if (!isWall(x.wall) || !finite(x.at) || !finite(x.width) || !finite(x.height)) continue;
    if (!(x.width > 0) || !(x.height > 0)) continue;
    out.push({ id: str(x.id, "door-" + i), name: str(x.name, "Door " + (i + 1)), wall: x.wall, at: clampAt(x.at, room, x.wall), width: Math.min(20, x.width), height: Math.min(10, x.height) });
  }
  return out;
}
function cleanWindows(raw: unknown, room: { innerL: number; innerW: number }): SiteWindow[] | null {
  if (!Array.isArray(raw)) return null;
  const out: SiteWindow[] = [];
  for (const [i, d] of raw.entries()) {
    if (!d || typeof d !== "object") continue;
    const x = d as Record<string, unknown>;
    if (!isWall(x.wall) || !finite(x.at) || !finite(x.width) || !finite(x.height) || !finite(x.sill)) continue;
    if (!(x.width > 0) || !(x.height > 0) || x.sill < 0) continue;
    out.push({ id: str(x.id, "window-" + i), name: str(x.name, "Window " + (i + 1)), wall: x.wall, at: clampAt(x.at, room, x.wall), width: Math.min(20, x.width), height: Math.min(10, x.height), sill: Math.min(10, x.sill) });
  }
  return out;
}
function cleanSockets(raw: unknown, room: { innerL: number; innerW: number }): SiteSocket[] | null {
  if (!Array.isArray(raw)) return null;
  const out: SiteSocket[] = [];
  for (const [i, d] of raw.entries()) {
    if (!d || typeof d !== "object") continue;
    const x = d as Record<string, unknown>;
    if (!isWall(x.wall) || !finite(x.at) || !isSocketKind(x.kind) || !finite(x.amps)) continue;
    if (!(x.amps > 0)) continue;
    const phase = x.phase === "L1" || x.phase === "L2" || x.phase === "L3" || x.phase === "3ph" ? x.phase : "L1";
    out.push({ id: str(x.id, "socket-" + i), name: str(x.name, "Socket " + (i + 1)), wall: x.wall, at: clampAt(x.at, room, x.wall), kind: x.kind, amps: Math.min(200, x.amps), phase });
  }
  return out;
}
/** A saved site made safe, or null when it isn't one. */
export function sanitizeSite(raw: unknown, room: { innerL: number; innerW: number }): Site | null {
  if (!raw || typeof raw !== "object") return null;
  const x = raw as Record<string, unknown>,
    doors = cleanDoors(x.doors, room),
    windows = cleanWindows(x.windows, room),
    sockets = cleanSockets(x.sockets, room);
  const supply_type: SupplyType = x.supply_type === "3ph-230" || x.supply_type === "custom" ? x.supply_type : "3ph-400";
  return { doors: doors ?? [], windows: windows ?? [], sockets: sockets ?? [], supply_type };
}

/** The site a plan describes. A plan with no saved site gets the container's end door from the layout knobs. */
export function readSite(plan: ShopPlan, layout?: Layout): Site {
  const L = layout ?? readLayout(plan),
    room = { innerL: L.innerL, innerW: L.innerW };
  const saved = sanitizeSite(plan.site, room);
  const u = plan.utilities ?? {};
  const volts = finite(u.service_volts) ? u.service_volts : 400;
  const supply_type: SupplyType = saved?.supply_type ?? (volts === 230 ? "3ph-230" : volts === 400 ? "3ph-400" : "custom");
  const doors: SiteDoor[] = saved?.doors ?? [{ id: "main", name: "Main door", wall: "west", at: L.innerW / 2, width: L.doorW, height: L.doorH }];
  return { doors, windows: saved?.windows ?? [], sockets: saved?.sockets ?? [], supply_type };
}

/** Supply settings as the site reads them. The power study assumes a three-phase service. */
export type Supply = { type: SupplyType; volts: number; amps: number; phases: number };
export function readSupply(plan: ShopPlan, site?: Site): Supply {
  const u = plan.utilities ?? {},
    s = site ?? readSite(plan);
  return {
    type: s.supply_type,
    volts: finite(u.service_volts) ? u.service_volts : 400,
    amps: finite(u.service_amps) ? u.service_amps : 125,
    phases: finite(u.service_phases) ? u.service_phases : 3,
  };
}

function nextId(list: { id: string }[], prefix: string): string {
  let n = list.length + 1;
  const taken = new Set(list.map((x) => x.id));
  while (taken.has(prefix + "-" + n)) n++;
  return prefix + "-" + n;
}
const positive = (v: unknown, says: string): number => {
  if (!finite(v) || !(v > 0)) throw new Error(says + " must be more than 0.");
  return v;
};
const nonNegative = (v: unknown, says: string): number => {
  if (!finite(v) || v < 0) throw new Error(says + " must be 0 or more.");
  return v;
};

function saveSite(plan: ShopPlan, site: Site, layout?: Layout): ShopPlan {
  const L = layout ?? readLayout(plan),
    room = { innerL: L.innerL, innerW: L.innerW };
  const clean = sanitizeSite(site, room) ?? site;
  let next: ShopPlan = { ...plan, site: clean };
  // The layout door check uses the widest door in the workshop.
  if (clean.doors.length) {
    const doorW = Math.max(...clean.doors.map((d) => d.width)),
      doorH = Math.max(...clean.doors.map((d) => d.height));
    next = { ...next, layout: { ...(plan.layout ?? {}), doorW, doorH } };
  }
  return next;
}

/** The room, door and layout knobs that describe the workshop box. */
export type Room = { length: number; width: number; height: number };
export function readRoom(plan: ShopPlan, layout?: Layout): Room {
  const L = layout ?? readLayout(plan);
  return { length: L.innerL, width: L.innerW, height: L.innerH };
}
/** Sets the inside size of the workshop. Throws a plain sentence when it cannot hold the layout. */
export function setRoom(plan: ShopPlan, room: Room): ShopPlan {
  const L = readLayout(plan);
  const changes: Partial<Record<Knob, number>> = {
    innerL: positive(room.length, "The length"),
    innerW: positive(room.width, "The width"),
    innerH: positive(room.height, "The height"),
  };
  const next = setKnobs(plan, changes as Record<string, number>);
  const NL = readLayout(next);
  const site = readSite(plan, L);
  return saveSite(next, { ...site, doors: site.doors.map((d) => ({ ...d, at: clampAt(d.at, NL, d.wall) })), windows: site.windows.map((w) => ({ ...w, at: clampAt(w.at, NL, w.wall) })), sockets: site.sockets.map((s) => ({ ...s, at: clampAt(s.at, NL, s.wall) })) }, NL);
}

/** Sets the type, voltage and current of the supply. The power study assumes three phases. */
export function setSupply(plan: ShopPlan, supply: { type: SupplyType; volts: number; amps: number }): ShopPlan {
  const preset = SUPPLY_TYPES.find((s) => s.id === supply.type);
  if (!preset) throw new Error("Unknown supply type.");
  const volts = supply.type === "custom" ? positive(supply.volts, "The supply voltage") : preset.volts;
  const amps = positive(supply.amps, "The supply current");
  const utilities: Utilities = { ...(plan.utilities ?? {}), service_amps: amps, service_volts: volts, service_phases: 3 };
  const L = readLayout(plan),
    site = readSite(plan, L);
  return saveSite({ ...plan, utilities }, { ...site, supply_type: supply.type }, L);
}

// ---- doors ----
export function addDoor(plan: ShopPlan, init: Partial<SiteDoor> = {}): ShopPlan {
  const L = readLayout(plan),
    site = readSite(plan, L),
    wall = isWall(init.wall) ? init.wall : "south";
  const door: SiteDoor = {
    id: nextId(site.doors, "door"),
    name: str(init.name, "Door " + (site.doors.length + 1)),
    wall,
    at: clampAt(init.at ?? wallLength(L, wall) / 2, L, wall),
    width: positive(init.width ?? 1.0, "The door width"),
    height: positive(init.height ?? 2.0, "The door height"),
  };
  return saveSite(plan, { ...site, doors: [...site.doors, door] }, L);
}
export function editDoor(plan: ShopPlan, id: string, patch: Partial<SiteDoor>): ShopPlan {
  const L = readLayout(plan),
    site = readSite(plan, L);
  if (!site.doors.some((d) => d.id === id)) throw new Error("There is no such door.");
  const doors = site.doors.map((d) => {
    if (d.id !== id) return d;
    const wall = patch.wall !== undefined ? (isWall(patch.wall) ? patch.wall : d.wall) : d.wall;
    return {
      ...d,
      ...(patch.name !== undefined ? { name: str(patch.name, d.name) } : {}),
      wall,
      at: clampAt(patch.at ?? d.at, L, wall),
      width: patch.width !== undefined ? positive(patch.width, "The door width") : d.width,
      height: patch.height !== undefined ? positive(patch.height, "The door height") : d.height,
    };
  });
  return saveSite(plan, { ...site, doors }, L);
}
export function dropDoor(plan: ShopPlan, id: string): ShopPlan {
  const L = readLayout(plan),
    site = readSite(plan, L);
  return saveSite(plan, { ...site, doors: site.doors.filter((d) => d.id !== id) }, L);
}

/** Replaces the doors, windows or sockets with the lists given. Each list given is the whole list for that kind; leave it out to keep what is there. Throws a plain sentence if an entry is not valid. */
export function replaceSite(plan: ShopPlan, patch: { doors?: unknown; windows?: unknown; sockets?: unknown }): ShopPlan {
  const L = readLayout(plan),
    site = readSite(plan, L),
    room = { innerL: L.innerL, innerW: L.innerW },
    next: Site = { ...site };
  if (patch.doors !== undefined) {
    if (!Array.isArray(patch.doors)) throw new Error("doors must be a list, each with wall, at, width and height.");
    const clean = cleanDoors(patch.doors, room);
    if (!clean || clean.length !== patch.doors.length) throw new Error("Every door needs a wall (north, east, south or west), a position at along it, and a width and height above 0.");
    next.doors = clean;
  }
  if (patch.windows !== undefined) {
    if (!Array.isArray(patch.windows)) throw new Error("windows must be a list, each with wall, at, width, height and sill.");
    const filled = patch.windows.map((w) => (w && typeof w === "object" && !Array.isArray(w) ? { sill: 1, ...(w as Record<string, unknown>) } : w));
    const clean = cleanWindows(filled, room);
    if (!clean || clean.length !== patch.windows.length) throw new Error("Every window needs a wall (north, east, south or west), a position at along it, a width and height above 0, and a sill height of 0 or more.");
    next.windows = clean;
  }
  if (patch.sockets !== undefined) {
    if (!Array.isArray(patch.sockets)) throw new Error("sockets must be a list, each with wall, at, kind, amps and phase.");
    const filled = patch.sockets.map((k) => {
      if (!k || typeof k !== "object" || Array.isArray(k)) return k;
      const x = k as Record<string, unknown>;
      const preset = SOCKET_KINDS.find((p) => p.id === x.kind);
      return { amps: preset?.amps, phase: preset?.phase, ...x };
    });
    const clean = cleanSockets(filled, room);
    if (!clean || clean.length !== patch.sockets.length) throw new Error(`Every socket needs a wall (north, east, south or west), a position at along it, a kind (${SOCKET_KINDS.map((k) => k.id).join(", ")}), amps above 0, and phase L1, L2, L3 or 3ph.`);
    next.sockets = clean;
  }
  return saveSite(plan, next, L);
}

// ---- windows ----
export function addWindow(plan: ShopPlan, init: Partial<SiteWindow> = {}): ShopPlan {
  const L = readLayout(plan),
    site = readSite(plan, L),
    wall = isWall(init.wall) ? init.wall : "north";
  const window: SiteWindow = {
    id: nextId(site.windows, "window"),
    name: str(init.name, "Window " + (site.windows.length + 1)),
    wall,
    at: clampAt(init.at ?? wallLength(L, wall) / 2, L, wall),
    width: positive(init.width ?? 1.2, "The window width"),
    height: positive(init.height ?? 1.0, "The window height"),
    sill: nonNegative(init.sill ?? 1.0, "The sill height"),
  };
  return saveSite(plan, { ...site, windows: [...site.windows, window] }, L);
}
export function editWindow(plan: ShopPlan, id: string, patch: Partial<SiteWindow>): ShopPlan {
  const L = readLayout(plan),
    site = readSite(plan, L);
  if (!site.windows.some((w) => w.id === id)) throw new Error("There is no such window.");
  const windows = site.windows.map((w) => {
    if (w.id !== id) return w;
    const wall = patch.wall !== undefined ? (isWall(patch.wall) ? patch.wall : w.wall) : w.wall;
    return {
      ...w,
      ...(patch.name !== undefined ? { name: str(patch.name, w.name) } : {}),
      wall,
      at: clampAt(patch.at ?? w.at, L, wall),
      width: patch.width !== undefined ? positive(patch.width, "The window width") : w.width,
      height: patch.height !== undefined ? positive(patch.height, "The window height") : w.height,
      sill: patch.sill !== undefined ? nonNegative(patch.sill, "The sill height") : w.sill,
    };
  });
  return saveSite(plan, { ...site, windows }, L);
}
export function dropWindow(plan: ShopPlan, id: string): ShopPlan {
  const L = readLayout(plan),
    site = readSite(plan, L);
  return saveSite(plan, { ...site, windows: site.windows.filter((w) => w.id !== id) }, L);
}

// ---- sockets ----
const socketKind = (k: SocketKind) => SOCKET_KINDS.find((x) => x.id === k) ?? SOCKET_KINDS[0];
export function addSocket(plan: ShopPlan, init: Partial<SiteSocket> = {}): ShopPlan {
  const L = readLayout(plan),
    site = readSite(plan, L),
    wall = isWall(init.wall) ? init.wall : "north",
    kind = isSocketKind(init.kind) ? init.kind : "single",
    preset = socketKind(kind);
  const socket: SiteSocket = {
    id: nextId(site.sockets, "socket"),
    name: str(init.name, "Socket " + (site.sockets.length + 1)),
    wall,
    at: clampAt(init.at ?? wallLength(L, wall) / 2, L, wall),
    kind,
    amps: positive(init.amps ?? preset.amps, "The socket current"),
    phase: init.phase === "L1" || init.phase === "L2" || init.phase === "L3" || init.phase === "3ph" ? init.phase : preset.phase,
  };
  return saveSite(plan, { ...site, sockets: [...site.sockets, socket] }, L);
}
export function editSocket(plan: ShopPlan, id: string, patch: Partial<SiteSocket>): ShopPlan {
  const L = readLayout(plan),
    site = readSite(plan, L);
  if (!site.sockets.some((s) => s.id === id)) throw new Error("There is no such socket.");
  const sockets = site.sockets.map((s) => {
    if (s.id !== id) return s;
    const wall = patch.wall !== undefined ? (isWall(patch.wall) ? patch.wall : s.wall) : s.wall;
    const kind = patch.kind !== undefined && isSocketKind(patch.kind) ? patch.kind : s.kind;
    return {
      ...s,
      ...(patch.name !== undefined ? { name: str(patch.name, s.name) } : {}),
      wall,
      at: clampAt(patch.at ?? s.at, L, wall),
      kind,
      amps: patch.amps !== undefined ? positive(patch.amps, "The socket current") : s.amps,
      phase: patch.phase === "L1" || patch.phase === "L2" || patch.phase === "L3" || patch.phase === "3ph" ? patch.phase : s.phase,
    };
  });
  return saveSite(plan, { ...site, sockets }, L);
}
export function dropSocket(plan: ShopPlan, id: string): ShopPlan {
  const L = readLayout(plan),
    site = readSite(plan, L);
  return saveSite(plan, { ...site, sockets: site.sockets.filter((s) => s.id !== id) }, L);
}
