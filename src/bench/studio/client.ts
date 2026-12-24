// The page's side of the workers. One keeps the design going and others take on studies, so a wind tunnel never holds up a question. One more only cuts shapes, so the picture never waits for any of them.
import type { Shape } from "../geometry";
import { learn } from "../machine/solid";
import { renew } from "../newer";
import type { Mind } from "./studio";
import type { Cut, FromWorker, ToWorker } from "./worker";
import type { ChipEvent } from "./chips";
import type { RadioEvent } from "./radios";
import { grownIn, shelf } from "./grown";
import { sameBuild } from "./keep";
import { oddsOf } from "./odds";
import type { Plan } from "./plan";
import type { Person } from "./quiz";
import type { Provider } from "../../lib/openAICompatible";
import { drawsFor, type Draws } from "./drawers";
import { trusted } from "./trust";
import { needCore } from "../core/kept";
import { needMix } from "../things/any/mix-idea";
import type { Answer, Bare, ChipWork, Early, Paper, PaperWork, RadioWork, Tried, Work } from "./work";

type Job = { id: number; ok: (a: Answer) => void; no: (x: Error) => void; on?: (e: any) => void; tell?: (share: number, says: string) => void; mind?: Mind; person?: Person; signal?: AbortSignal };
type On<W extends Work> = W extends ChipWork ? ChipEvent : W extends RadioWork ? RadioEvent : W extends PaperWork ? Paper : W extends { do: "check" } ? Early : W extends { do: "stuffs" } ? Tried : Bare;
const stopped = () => new DOMException("Stopped", "AbortError");
/** There's no worker to be had, which is another matter than one that has looked and says no. */
const gone = (says: string) => Object.assign(new Error(says), { name: "Lost" });
class Hand { private w = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" }); job: Job | null = null; /** The machine it worked on last, which it still has built. */ about = ""; /** The one whose every setting it has tried, for the card of a part. */ tried = ""; /** Shapes and shaped parts it has already. */ private has = new Set<string>();
  /** `lost` is for one that broke down or never came up, so nothing more is given to it. */
  constructor(private free: () => void, lost: (h: Hand) => void) { this.w.onmessage = (m: MessageEvent<FromWorker>) => this.hear(m.data); this.w.onerror = (x) => { lost(this); this.quit(); /* Without a word it's the file that's missing, which is what happens to a page that's older than its server. */ if (!x.message) void renew(); this.end(gone(x.message || "The background worker couldn't load.")); }; }
  private async hear(d: FromWorker) {
    /* Neither a mixture nor a design that was worked out can be shown without the part that knows how, so that comes first. */ const p = "event" in d ? (d.event as { plan?: Plan }).plan : "done" in d ? (d.done as { plan?: Plan | null }).plan : null; if (p?.mix) try { await needMix(); } catch { return this.end(gone("What mixtures are worked out from couldn't load.")); } if (p?.core) try { await needCore(); } catch { return this.end(gone("The part that shows what was worked out couldn't load.")); }
    if (d.cut) { learn(d.cut); for (const [k] of d.cut) this.has.add(k); }
    const j = this.job; if (!j || d.id !== j.id) return; if ("done" in d) { this.job = null; j.ok(d.done); this.free(); } else if ("failed" in d) this.end(new Error(d.failed)); else if (j.signal?.aborted && !("n" in d)) return; else if ("event" in d) j.on?.(d.event); else if ("tell" in d) j.tell?.(...d.tell);
    else { const say = (x: Partial<{ answer: Record<string, unknown>; error: string }>) => this.w.postMessage({ id: d.id, n: d.n, ...x } as ToWorker); try { if ("quiz" in d) return say({ answer: { reply: j.person ? await j.person(d.quiz) : null } }); if (!j.mind) throw new Error("No model is connected."); say({ answer: "odds" in d ? await oddsOf(j.mind)(d.odds, j.signal) : await j.mind.ask(d.question, j.signal) }); } catch (x) { say({ error: x instanceof Error ? x.message : String(x) }); } }
  }
  /** Shapes that have been cut and parts that have been shaped to their loads go along with the job, so no worker has to do that again. */
  start(j: Job, work: Work, known: Cut = [], /** Who could draw it. */ draws?: Draws) { this.job = j; const cut = /chip|radio/.test(work.do) ? [] : known.filter(([k]) => !this.has.has(k) && !!this.has.add(k)), kinds = "plan" in work && !/chip|radio/.test(work.do) ? Object.keys(grownIn(work.plan as Plan)) : [], grown = kinds.length ? [...shelf.values()].filter((g) => kinds.includes(g.kind) && !this.has.has(g.key)) : []; for (const g of grown) this.has.add(g.key); this.w.postMessage({ id: j.id, work, by: j.mind?.name ?? "", ...(j.person ? { person: true } : {}), ...(draws ? { draws } : {}), ...(grown.length ? { grown } : {}), ...(cut.length ? { cut } : {}) } as ToWorker); }
  say(word: string) { if (this.job) this.w.postMessage({ id: this.job.id, word } as ToWorker); }
  end(x: Error) { const j = this.job; this.job = null; j?.no(x); this.free(); }
  quit() { this.w.terminate(); }
}
/** Work that's soon over, so nobody has to throw a worker away to be rid of it. */
const SHORT = new Set<Work["do"]>(["check", "fixes", "cure", "fix", "checkchip", "papers", "beds", "picture", "reins", "tried", "hear", "things", "thing", "part"]);
/** Somebody has just pressed something and is looking at the space where the answer goes, so these don't wait behind the studies. */
const SOON = new Set<Work["do"]>(["part", "hear", "picture", "change", "settle", "check"]);
export class Studio {
  /** Who's connected. A bigger model on the same server may be able to draw, so the server is asked which it has. Nothing gets loaded by asking. */
  who: () => Provider | null = () => null; private asked: { p: Provider; at: number; d: Promise<Draws | undefined> } | null = null;
  draws(): Promise<Draws | undefined> | undefined { const p = this.who(), now = performance.now(); if (!p) return undefined; if (this.asked?.p !== p || now - this.asked.at > 30000) this.asked = { p, at: now, d: drawsFor(p).then((d) => trusted(p, d), () => undefined) }; return this.asked.d; }
  /** Its server has just been told to load another one, so what it said before no longer holds. */
  forget() { this.asked = null; }
  private hands: Hand[] = []; private n = 0; private queue: (() => void)[] = [];
  constructor(private most = Math.min(4, Math.max(2, Math.floor((navigator.hardwareConcurrency || 4) / 2) - 1))) {}
  private hire() { const h = new Hand(() => this.queue.shift()?.(), (h) => { this.hands = this.hands.filter((x) => x !== h); }); this.hands.push(h); return h; }
  /** What the last two designs on the page are made of. */
  private used: { plan: Plan; cut: Cut }[] = [];
  /** The page has put this one together. What it took goes along with the next jobs, so nothing is cut twice. */
  knows(plan: Plan, by: Map<string, Shape>) { this.used = [{ plan, cut: [...by] }, ...this.used.filter((u) => !sameBuild(u.plan, plan))].slice(0, 2); }
  private cutter: Hand | null = null; private since = 0; private next: ((mine: boolean) => void) | null = null;
  /** Has everything a design needs cut by a worker and handed to the page. One design at a time, and after that only the newest: whoever's hand is on a slider has no use for the ones in between. */
  async cut(plan: Plan, signal: AbortSignal, all = false): Promise<void> {
    const busy = this.cutter; if (busy?.job) { /* Nobody waits for ever behind one that's stuck. */ const t = setTimeout(() => { if (this.cutter === busy) this.cutter = null; busy.quit(); busy.end(stopped()); }, Math.max(0, 20000 - (performance.now() - this.since))); const mine = await new Promise<boolean>((go) => { this.next?.(false); this.next = go; }); clearTimeout(t); if (!mine || signal.aborted) throw stopped(); }
    const hand = (this.cutter ??= new Hand(() => { const go = this.next; this.next = null; go?.(true); }, (h) => { if (this.cutter === h) this.cutter = null; })); this.since = performance.now();
    await new Promise<Answer>((ok, no) => hand.start({ id: ++this.n, ok, no }, { do: "shapes", plan, ...(all ? { all } : {}) }, this.used.flatMap((u) => u.cut)));
  }
  /** Loads the first worker early, so the first design starts at once. */
  warm() { if (!this.hands.length) this.hire(); }
  /** `line`, if given, gets a way to say things to the job while it's going. */
  async run<T extends Answer, W extends Work = Work>(work: W, o: { on?: (e: On<W>) => void; tell?: (share: number, says: string) => void; mind?: Mind; /** Who answers what only the person can say. */ person?: Person; signal?: AbortSignal; line?: { say?: (word: string) => void } } = {}): Promise<T> {
    /* Asked before anybody's taken on, so no worker is held up by it. */ const draws = work.do === "design" || work.do === "change" ? await this.draws() : undefined;
    // Whoever built this machine last still has it, which saves a second or two.
    const about = "plan" in work ? JSON.stringify(work.plan) : "", take = () => { const l = this.hands.filter((x) => !x.job); return (work.do === "part" ? l.find((x) => x.tried === about) : undefined) ?? l.find((x) => x.about === about) ?? l[0] ?? (this.hands.length < this.most ? this.hire() : undefined); }; let h: Hand | undefined;
    for (;;) { if (o.signal?.aborted) { this.queue.shift()?.(); throw stopped(); } if ((h = take())) break; await new Promise<void>((go) => { const gone = () => { this.queue = this.queue.filter((x) => x !== woken); go(); }, woken = () => { o.signal?.removeEventListener("abort", gone); go(); }; if (SOON.has(work.do)) this.queue.unshift(woken); else this.queue.push(woken); o.signal?.addEventListener("abort", gone, { once: true }); }); }
    const hand = h; hand.about = about; if (work.do === "part") hand.tried = about; let stop = () => {}; if (o.line) o.line.say = (word) => hand.say(word);
    // Work in a worker can't be interrupted, so stopping something long throws that worker away, and the next one takes a moment to start.
    try { return await new Promise<Answer>((ok, no) => { stop = () => { if (SHORT.has(work.do)) hand.say("stop"); else { hand.quit(); this.hands = this.hands.filter((x) => x !== hand); hand.end(stopped()); } no(stopped()); }; o.signal?.addEventListener("abort", stop); hand.start({ id: ++this.n, ok, no, ...o }, work, this.used.flatMap((u) => u.cut), draws); }) as T; } finally { o.signal?.removeEventListener("abort", stop); if (o.line) o.line.say = undefined; }
  }
  /** Sends them all home, and tells whoever was waiting for one. */
  quit() { const l = [...this.hands, ...(this.cutter ? [this.cutter] : [])]; this.hands = []; this.cutter = null; for (const h of l) { h.quit(); h.end(stopped()); } }
}
