// The wind tunnel on the graphics chip, where the browser has WebGPU. engine/src/chip.rs writes the sums and lays out the numbers; this hands them over, keeps the chip busy and reads the answers back.
// If anything goes wrong here the whole run is done again in WebAssembly, so nothing in this file tries to mend anything.
import type { Push } from "../lab/wind";
import type { Cubes, Engine, Vec } from "./engine";
type Edge = "open" | "wrap" | "road";
const EDGE = { open: 0, wrap: 1, road: 2 };
const JOBS = ["fill", "bounce", "feel", "blow", "collide", "clear", "look"] as const,
  LINKS = 2,
  SPOTS = 3,
  NOTES = 5,
  SEEN = 6;
/** How long a piece of work should hold the chip, in milliseconds. The same chip draws the screen, so it has to get a turn. */
const PIECE = 8;
/** Who did the last run that was meant for the chip, and why if it wasn't the chip. */
export const lately: { how: "" | "chip" | "engine"; why: string } = { how: "", why: "" };
/** Gives up on an answer that never comes. */
const soon = <T>(p: Promise<T>, ms = 20000) => {
  let t: ReturnType<typeof setTimeout>;
  return Promise.race([
    p,
    new Promise<never>((_, no) => {
      t = setTimeout(() => no(new Error("The graphics chip stopped answering.")), ms);
    }),
  ]).finally(() => clearTimeout(t));
};

export class ChipTunnel {
  steps = 0;
  readonly n: Vec; /** Steps in one piece of work. */
  per = 2;
  private lost = "";
  private side = 0;
  private constructor(
    readonly dev: GPUDevice,
    readonly c: Cubes,
    readonly speed: number,
    private jobs: Record<string, GPUComputePipeline>,
    private air: GPUBindGroup[],
    private bufs: GPUBuffer[],
    private groups: Record<string, number[]>,
    private log: number,
    /** There's something in the wind. */ private any: boolean,
    private clears: boolean,
  ) {
    this.n = [Math.ceil(c.n[0] / 4) * 4, c.n[1], c.n[2]];
    void dev.lost.then((x) => {
      this.lost ||= x.message || "The graphics chip was taken away.";
    });
    dev.addEventListener("uncapturederror", (x) => {
      this.lost ||= x.error.message;
    });
  }
  /** Takes what `Tunnel` takes. It fails if there's no chip to be had, or not enough room on it. */
  static async on(e: Engine, c: Cubes, speed = 0.08, thick = 1e-5, eddy = 0.12, sides: "open" | "wrap" = "open", floor: Edge = "open"): Promise<ChipTunnel> {
    /* The Mac app has a way of its own: see desk/tunnel.ts. */ if (globalThis.location?.protocol === "app:") throw new Error("The app does this itself.");
    if (!globalThis.navigator?.gpu) throw new Error("This browser has no WebGPU.");
    if (!e.x.chip_new) throw new Error("The engine is older than this page.");
    const card = await soon(navigator.gpu.requestAdapter({ powerPreference: "high-performance" }));
    if (!card) throw new Error("There's no graphics chip to use.");
    if (card.info?.isFallbackAdapter) throw new Error("There's only a pretend graphics chip, which is slower.");
    const p = e.lend([c.on], (at) => e.guard(() => e.x.chip_new(c.n[0], c.n[1], c.n[2], at, speed, thick, eddy, EDGE[sides], EDGE[floor]) as number));
    let dev: GPUDevice | undefined;
    try {
      const v = [...e.out(e.x.chip_numbers(p))],
        bytes = v.slice(0, 7),
        groups = Object.fromEntries([...JOBS, "clearAll"].map((k, i) => [k, v.slice(7 + i * 3, 10 + i * 3)])),
        [long, log, any, clears] = v.slice(31),
        big = Math.max(...bytes),
        room = card.limits;
      if (big > room.maxBufferSize || big > room.maxStorageBufferBindingSize || Math.max(...Object.values(groups).flat()) > room.maxComputeWorkgroupsPerDimension) throw new Error("This tunnel is too big for the graphics chip.");
      const d = (dev = await soon(card.requestDevice({ requiredLimits: { maxBufferSize: Math.max(big, 2 ** 28), maxStorageBufferBindingSize: Math.max(big, 2 ** 27) } }))),
        S = GPUBufferUsage;
      d.pushErrorScope("validation");
      d.pushErrorScope("out-of-memory");
      const bufs = bytes.map((size) => d.createBuffer({ size, usage: S.STORAGE | S.COPY_SRC | S.COPY_DST })),
        lent = (what: number, size: number) => new Uint8Array(e.x.memory.buffer as ArrayBuffer, e.x.chip_at(p, what), size);
      [LINKS, SPOTS, NOTES].forEach((b, what) => d.queue.writeBuffer(bufs[b], 0, lent(what, b === NOTES ? 16 : bytes[b])));
      const module = d.createShaderModule({ code: new TextDecoder().decode(lent(3, long)) }),
        layout = d.createBindGroupLayout({ entries: bytes.map((_, binding) => ({ binding, visibility: GPUShaderStage.COMPUTE, buffer: { type: binding === LINKS || binding === SPOTS ? "read-only-storage" : "storage" } })) }),
        whole = d.createPipelineLayout({ bindGroupLayouts: [layout] });
      const made = await soon(Promise.all(JOBS.map((entryPoint) => d.createComputePipelineAsync({ layout: whole, compute: { module, entryPoint } })))),
        air = [
          [0, 1],
          [1, 0],
        ].map((two) => d.createBindGroup({ layout, entries: bufs.map((b, binding) => ({ binding, resource: { buffer: binding < 2 ? bufs[two[binding]] : b } })) }));
      const t = new ChipTunnel(d, c, speed, Object.fromEntries(JOBS.map((k, i) => [k, made[i]])), air, bufs, groups, log, any > 0, clears > 0);
      t.send((go) => go("fill"));
      const bad = (await soon(d.popErrorScope())) ?? (await soon(d.popErrorScope()));
      if (bad) throw new Error(bad.message);
      return t;
    } catch (x) {
      dev?.destroy();
      throw x;
    } finally {
      e.x.chip_free(p);
    }
  }
  /** Sends one piece of work. */
  private send(put: (go: (job: string, groups?: string) => void) => void) {
    const list = this.dev.createCommandEncoder(),
      pass = list.beginComputePass();
    put((job, groups = job) => {
      const [x, y, z] = this.groups[groups];
      if (!x) return;
      pass.setPipeline(this.jobs[job]);
      pass.setBindGroup(0, this.air[this.side]);
      pass.dispatchWorkgroups(x, y, z);
    });
    pass.end();
    this.dev.queue.submit([list.finish()]);
  }
  private well() {
    if (this.lost) throw new Error(this.lost);
  }
  private async read(from: number, size: number) {
    this.well();
    const to = this.dev.createBuffer({ size, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST }),
      list = this.dev.createCommandEncoder();
    list.copyBufferToBuffer(this.bufs[from], 0, to, 0, size);
    this.dev.queue.submit([list.finish()]);
    await soon(to.mapAsync(GPUMapMode.READ));
    this.well();
    const out = new Float32Array(to.getMappedRange().slice(0));
    to.destroy();
    return out;
  }
  /** The push at each of the next steps, in tunnel units: three numbers a step. */
  async push(steps: number): Promise<Float64Array> {
    const out = new Float64Array(steps * 3);
    let was = 0;
    for (let put = 0; put < steps; ) {
      const lot = Math.min(this.log, steps - put),
        first = this.steps,
        going: Promise<void>[] = [];
      for (let left = lot; left > 0; ) {
        const k = Math.min(this.per, left),
          sent = performance.now();
        left -= k;
        this.send((go) => {
          for (let i = 0; i < k; i++, this.steps++, this.side ^= 1) {
            go("bounce");
            go("feel");
            if (this.any && this.steps % 16 === 0) go("blow");
            go("collide");
            if (this.clears) go("clear");
          }
        });
        // Two pieces wait at a time, so the chip is never idle. How long one took says how big the next should be.
        going.push(
          soon(this.dev.queue.onSubmittedWorkDone()).then(() => {
            const now = performance.now(),
              took = Math.max(0.1, now - Math.max(was, sent));
            was = now;
            this.per = Math.max(1, Math.min(256, Math.round(k * Math.min(2, Math.max(0.5, PIECE / took)))));
          }),
        );
        if (going.length > 1) await going.shift();
        this.well();
      }
      await Promise.all(going);
      const notes = await this.read(NOTES, (1 + this.log) * 16);
      for (let i = 0; i < lot; i++, put++) for (let a = 0; a < 3; a++) out[put * 3 + a] = notes[(1 + ((first + i) % this.log)) * 4 + a];
    }
    return out;
  }
  /** Average force over the next steps, just as `Tunnel` gives it. */
  async run(steps: number, front: number): Promise<Push> {
    const p = await this.push(steps),
      k = 1 / (0.5 * this.speed ** 2 * front),
      sum = [0, 0, 0],
      squares = [0, 0, 0];
    for (let i = 0; i < p.length; i++) {
      sum[i % 3] += p[i];
      squares[i % 3] += p[i] * p[i];
    }
    const [x, y, z] = sum.map((v) => v / steps),
      strays = (a: number, mean: number) => Math.max(0, squares[a] / steps - mean * mean);
    return { drag: x * k, side: y * k, lift: z * k, shake: Math.sqrt(strays(1, y) + strays(2, z)) * k };
  }
  /** Four numbers for every cell: the wind, as a share of the wind far off, then the pressure, as a share of the wind's own. */
  async look(): Promise<Float32Array> {
    this.send((go) => {
      go("clear", "clearAll");
      go("look");
    });
    return this.read(SEEN, this.n[0] * this.n[1] * this.n[2] * 16);
  }
  async wind(): Promise<Float32Array> {
    const a = await this.look(),
      o = new Float32Array((a.length / 4) * 3);
    for (let i = 0, k = 0; i < a.length; i += 4) {
      o[k++] = a[i];
      o[k++] = a[i + 1];
      o[k++] = a[i + 2];
    }
    return o;
  }
  free() {
    this.dev.destroy();
  }
}
