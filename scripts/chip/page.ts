// The page round worker.ts. It passes on what the worker says, and times how long the page itself and the screen are held up meanwhile.
const w = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
let said: Promise<unknown> = Promise.resolve();
let sent = 0;
/** Sends one thing at a time. Sent all at once, the word that it's done can get there before the last results, and a bad one among them would be missed. */
const tell = (m: object) => {
  if ("row" in m || "same" in m || "time" in m) sent++;
  // The last word says how many results there should be, so check.mjs can tell if one got lost on the way.
  const body = JSON.stringify("done" in m ? { ...m, sent } : m);
  const go = () => fetch("/say", { method: "POST", body });
  return (said = said.then(go, go));
};
let on = "",
  frames: number[] = [],
  ticks: number[] = [],
  was = 0,
  tick = 0;
const frame = (t: number) => {
  if (on && was) frames.push(t - was);
  was = t;
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);
setInterval(() => {
  const t = performance.now();
  if (on && tick) ticks.push(t - tick);
  tick = t;
}, 10);
const sum = (l: number[]) => {
  const s = [...l].sort((a, b) => a - b);
  return { count: s.length, middle: s[s.length >> 1] ?? 0, most: s[s.length - 1] ?? 0, late: s.filter((x) => x > 34).length };
};
const watch = (name: string) => {
  if (on) void tell({ held: { name: on, frames: sum(frames), page: sum(ticks) } });
  on = name;
  frames = [];
  ticks = [];
  was = tick = 0;
};
w.onerror = (x) => {
  void tell({ note: `the worker broke: ${x.message}` });
  void tell({ done: true });
};
w.onmessage = (m) => {
  if ("watch" in m.data) watch(m.data.watch);
  else void tell(m.data);
};
watch("nothing going on");
setTimeout(() => {
  watch("");
  w.postMessage({ jobs: (new URLSearchParams(location.search).get("jobs") ?? "card").split(",") });
}, 2000);
