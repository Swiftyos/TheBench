// Every paper a machine needs: drawings, circuit, the written half, and the files to make it from. Nothing here knows what kind of machine it is.
// `papersOf` comes back at once. The list of sheets is known straight away, and each sheet, paper and file is made the first time somebody opens it.
import { strToU8, Zip, ZipDeflate, ZipPassThrough, zipSync } from "fflate";
import { csv, type Row } from "../../docs";
import type { Kernel } from "../../geometry";
import type { Finding } from "../../lab/finding";
import { esc, standalone } from "../../sheet";
import type { Engine } from "../../sim/engine";
import { slug, today } from "../../spec";
import type { Built } from "../model";
import { craftFor } from "../xplane";
import { filesOf, folderOf, grounded } from "../xplane/can";
import { arrangement, exploded, listSheets, partsList, pulled } from "./arrange";
import { beds, type Bed } from "./beds";
import { putting, stepPicture, stepSheet, stepTitle, tasks, type Fitting } from "./assembly";
import { checksOf, howOf, page, partRows, plain, toHtml, write, type Decision, type Facts, type Listed } from "./brief";
import { blockPlan, blockSheets, blockTitle, circuitSheets, plates, wirePages, wireSheets } from "./circuits";
import { coats } from "./coat";
import { barPages, barSheet, barTitle, boardPages, boardSheet } from "./cutting";
import { boardCuts, boardFile, partCuts } from "./dxf";
import { cardMd, cardSheets, mixRows, onlyCard, portrait } from "./card";
import { fullSize, sheaf, stencils, whereIs } from "./fullsize";
import { guideOf } from "./guide";
import { harness, lettered } from "./harness";
import { kicad } from "./kicad";
import { inTwo, piecesSheet, sheetFor } from "./made";
import { plan } from "./nest";
import type { Drawing, Head, Setup } from "./page";
import { fileOf, jobOf, stencilOf } from "./part";
import { layCuts, layOf, laySheet, layTitle, patternOf, pieceCuts, pieceSheet, times, toBuy } from "./pattern";
import { onPlate, prints as printing, stl, threeMF } from "./prints";
import { stages } from "./order";
import { lower, sceneOf } from "./scene";
import { stepScript } from "./step";
import { tidied } from "./tidy";

export type Info = {
  kernel: Kernel; engine: Engine; /** What the person typed. */ ask?: string; /** The design log. A machine built from blocks brings its own. */ why?: Decision[];
  /** What the analyses found. Given as a function, it's asked again each time the papers are read, so checks can come in late. */ findings?: Finding[] | (() => Finding[]);
  date?: string; /** Starts every drawing number. */ code?: string; rev?: string; history?: Setup["history"];
  /** A picture of it as a PNG data address, and where to open it again. */ picture?: string; link?: string; /** Anything else for the kit, such as the saved design. */ also?: Record<string, string | Uint8Array>;
};
/** A sheet that's known about, and drawn the first time it's wanted. */
export type Due = Listed & { draw: () => Drawing };
/** A file for the kit, made each time it's asked for. */
export type Thing = { path: string; about: string; make: () => Uint8Array };
export type Docs = { /** One sentence: build it or not, and why. */ decision: string; /** Markdown. `toHtml` turns it into a page. */ brief: string; checks: string; /** Graphs the checks call for, by the path written there. */ pictures: Record<string, string>; /** Tables for spreadsheets, by where they go in the kit. */ registers: Record<string, Row[]> };
export type Papers = {
  name: string; code: string; rev: string; date: string; /** Why there are no drawings and no kit, for a machine that's only ever simulated. */ only?: string;
  /** The main set. */ drawings: () => Due[]; /** How the parts lie on the boards and bars you buy. */ cutting: () => Due[]; circuit: () => Due[];
  /** The printer beds and the boards, with what lies on each. */ beds: () => Bed[]; docs: () => Docs; /** The build guide in Markdown, with its pictures. */ guide: () => { md: string; pictures: Record<string, string>; /** What each step fits, for the 3D build view. Empty for a recipe card. */ steps: Fitting[] }; /** Every step that fits a part, for the 3D build view, worked out without drawing or writing anything. */ fittings: () => Fitting[]; files: () => Thing[];
};
const once = <T,>(f: () => T) => { let v: { is: T } | undefined; return () => (v ??= { is: f() }).is; };
/** Where each table goes. The rest go in docs. */
const PLACE: Record<string, string> = { wiring: "circuit/wires.csv", nets: "circuit/netlist.csv", pins: "circuit/pins.csv", cuts: "cut/cut-list.csv", prints: "print/prints.csv", materials: "materials.csv" };
type Bare = Omit<Head, "id" | "title" | "type" | "about">;

/** As many whole words as go in 16 letters, for drawing numbers. If some had to be left off it doesn't stop at a small one, as in DESK-LAMP-WITH. */
const SMALL = /^(WITH|WITHOUT|AND|OR|OF|FOR|THE|A|AN|IN|ON|TO|FROM|AT|BY|THAT|ONE|TWO|THREE|FOUR|FIVE|SIX|\d+)$/, short = (t: string) => { const l = t.split("-"), out = [l.shift()!.slice(0, 16)]; while (l.length && [...out, l[0]].join("-").length <= 16) out.push(l.shift()!); while (l.length && out.length > 1 && SMALL.test(out.at(-1)!)) out.pop(); return out.join("-"); };
export function papersOf(built: Built & { kit?: { why?: Decision[] } }, info: Info): Papers {
  const { b, says } = lettered(tidied(built)), { m } = b, { kernel, engine } = info, date = info.date ?? today(), name = plain(m.name), code = short((info.code ?? slug(m.name)).toUpperCase().replace(/[^A-Z0-9]+/g, "-").replace(/^-+|-+$/g, "")), history = info.history ?? [{ rev: info.rev ?? "A", on: date, what: "First draft" }], rev = info.rev ?? history.at(-1)!.rev, set: Setup = { code, name: m.name, date, history }, why = info.why ?? b.kit?.why ?? [], items = m.items.map((i) => i.name);
  // Food and mixtures get a card and nothing else. Parts cut from cloth or card are drawn as pieces, so they have no solid part to draw, print or cut.
  const card = onlyCard(m), cutFrom = new Set((m.flats ?? []).flatMap((f) => (f.type ? [f.type] : []))), bare = m.paper === "pattern" && !!m.flats?.length && m.items.every((i) => i.own || cutFrom.has(i.type));
  let planning = false; const s = once(() => { const q = sceneOf(kernel, b); /* The sheet of a wooden part says how it's glued up, and that's settled for all of them at once. */ q.glued = () => (planning ? null : cut().planks); return q; }), pattern = once(() => (m.flats?.length && !m.only && !card ? patternOf(b, s().parts) : null)), full = once(() => sheaf(pattern()!)), shapes = once(() => stencils(jobs())), jobs = once(() => (m.only || card ? [] : s().parts.filter((q) => q.row && !/^(buy|knit)$/.test(q.row.how) && !cutFrom.has(q.type)).map((q) => jobOf(s(), q, engine)))), cut = once(() => { planning = true; try { return plan(jobs()); } finally { planning = false; } }), print = once(() => printing(jobs())), h = once(() => harness(s(), engine)), coated = once(() => (m.only || card ? [] : coats(s(), built)));
  /** Gives a run of sheets their numbers. */
  const numbered = (letter: string, folder: string, l: (Pick<Listed, "id" | "title" | "about" | "part"> & { draw: (h: Bare) => Drawing })[]): Due[] => l.map(({ draw, ...q }, i) => { const number = `${code}-${letter}${String(i + 1).padStart(letter ? 2 : 3, "0")}`; return { ...q, number, path: `${folder}/${number}-${q.id}.svg`, draw: once(() => draw({ number, at: i + 1, of: l.length })) }; });
  const drawings = once((): Due[] => {
    if (m.only) /* An aircraft that's only a study still has a shape worth drawing. */ return m.powered ? numbered("", "drawings", [{ id: "arrangement", title: "Three views", about: "All of it from three sides, with its main sizes.", draw: (q: Bare) => arrangement(s(), set, q) }]) : []; const seen = found().map(told), cards = m.mix ? cardSheets(s(), set, [], seen) : [], recipe = cards.map((c, i) => ({ id: c.id, title: c.title, about: c.about, draw: (q: Bare) => cardSheets(s(), set, cards.map(() => q), seen)[i] })); if (card) return numbered("", "drawings", recipe);
    const pat = pattern(), pieces = pat?.list ?? [], lists = bare ? 0 : listSheets(s()), first = bare ? 0 : 2 + lists, two = new Set(jobs().filter(inTwo)), by = new Map<number, number>(), where = (no: number) => by.get(no), numberOf = (n: number) => `${code}-${String(n).padStart(3, "0")}`, sheet = (no: number) => { const n = where(no); return n ? numberOf(n) : undefined; }, pages = lists > 1 ? (i: number) => `Parts list, ${i + 1} of ${lists}` : () => "Parts list"; let at = first; for (const q of pieces) { at++; if (q.part && !by.has(q.part.no)) by.set(q.part.no, at); } for (const j of jobs()) { by.set(j.q.no, ++at); if (two.has(j)) at++; }
    return numbered("", "drawings", [
      ...(bare ? [] : [{ id: "arrangement", title: "General arrangement", about: "All of it from three sides, with its main sizes and a number for each part.", draw: (q: Bare) => arrangement(s(), set, q) }, { id: "exploded", ...pulled(s()), draw: (q: Bare) => exploded(s(), set, q, where) }]),
      ...Array.from({ length: lists }, (_, i) => ({ id: `list-${i + 1}`, title: pages(i), about: "Every part, how many, what it's made of and how to come by it.", draw: (q: Bare) => partsList(s(), set, Array.from({ length: lists }, () => q), where)[i] })),
      ...pieces.map((q) => ({ id: `piece-${q.no}`, title: `Piece ${q.no}, ${lower(q.f.name)}`, about: `${times(q)} from ${lower(layOf(pat!, q).name)}.`, ...(q.part ? { part: q.part.type } : {}), draw: (x: Bare) => pieceSheet(q, pat!, s(), set, x, whereIs(q, full())) })),
      ...jobs().flatMap((j) => { const id = `part-${fileOf(j.q)}`, n = where(j.q.no)!; return [{ id, title: j.q.name, part: j.q.type, about: `Make ${j.q.qty}. ${howOf(j.item.how, j.mat.name)}, ${j.mat.name}.`, draw: (q: Bare) => sheetFor(j, set, q, two.has(j) ? numberOf(n + 1) : undefined) }, ...(two.has(j) ? [{ id: `${id}-pieces`, title: `${j.q.name}, pieces`, about: "Every piece of it: what it's cut from, how long, and where it goes.", draw: (q: Bare) => piecesSheet(j, set, q, numberOf(n)) }] : [])]; }), ...tasks(stages(s())).map((t) => ({ id: `step-${t.stage.no}`, title: stepTitle(t.stage), about: t.stage.step.text, draw: (q: Bare) => stepSheet(s(), t, set, q, sheet) })), ...recipe]);
  });
  const cutting = once((): Due[] => { const c = cut(), bars = barPages(c), title = barTitle(c); return numbered("C", "drawings", [...(pattern()?.lays ?? []).map((l, i) => ({ id: `layout-${i + 1}`, title: layTitle(l), about: l.sheets.length ? `How the pieces lie on ${toBuy(l)}.` : "Nothing fits on what the shop sells.", draw: (x: Bare) => laySheet(l, i, set, x) })), ...boardPages(c).map((q, i) => ({ id: `boards-${i + 1}`, title: q.title, about: "How the parts lie on the boards you buy, with room for the cut.", draw: (x: Bare) => boardSheet(q, i, set, x) })), ...Array.from({ length: bars }, (_, i) => ({ id: `bars-${i + 1}`, title: bars > 1 ? `${title}, ${i + 1} of ${bars}` : title, about: "How each length comes out of what you buy.", draw: (x: Bare) => barSheet(c, i, set, x) }))]); });
  // Circuit sheets take a few milliseconds each, so a set is drawn together.
  const circuit = once((): Due[] => {
    if (m.only || !m.comps.length) return []; const w = h(), scheme = blockPlan(w, items), n = [scheme.length, plates(w, items).length, wirePages(w)], heads: Bare[] = [], all = once(() => { const cut_ = (a: number, k: number) => heads.slice(a, a + k); return [...blockSheets(w, scheme, set, cut_(0, n[0])), ...circuitSheets(w, items, set, cut_(n[0], n[1])), ...wireSheets(w, set, cut_(n[0] + n[1], n[2]))]; }), of = (k: number, i: number, t: string) => (n[k] > 1 ? `${t}, ${i + 1} of ${n[k]}` : t);
    const row = (k: number, id: string, title: (i: number) => string, about: string) => Array.from({ length: n[k] }, (_, i) => ({ id: `${id}-${i + 1}`, title: title(i), about })), l = [...row(0, "blocks", (i) => blockTitle(scheme, i), "What powers what, and what talks to what."), ...row(1, "circuit", (i) => of(1, i, "Circuit diagram"), "Every electrical part, every pin it uses and what each one is joined to."), ...row(2, "wires", (i) => of(2, i, "Wire list"), "Every wire: where it goes, its colour, how thick, how long and what goes on its ends.")];
    const out = numbered("E", "circuit", l.map((q, i) => ({ ...q, draw: () => all()[i] }))); heads.push(...out.map((q, i) => ({ number: q.number, at: i + 1, of: out.length }))); return out;
  });
  const sheets = () => [...drawings(), ...cutting(), ...circuit()], models = once(() => new Map(jobs().map((j) => [j.q.type, j.item.how === "print" ? `print/${fileOf(j.q)}.stl` : Object.keys(partCuts(j, fileOf(j.q)))[0] ?? ""]).concat((pattern()?.list ?? []).flatMap((q) => (q.part ? [[q.part.type, `cut/${q.file}.dxf`]] : []))) as [string, string][]));
  const facts = (findings: Finding[]): Facts => ({ s: s(), h: h(), ask: info.ask ?? "", why, findings, date, code, rev, history, sheets: sheets().map(({ draw: _, ...q }) => ({ ...q, ...(q.part ? { model: models().get(q.part) } : {}) })), cutting: cut(), prints: print(), coats: coated(), stencils: jobs().some((j) => stencilOf(j)), ...(shapes() ? { templates: shapes()!.list.map((q) => q.part!.type) } : {}), ...(pattern() ? { pattern: { p: pattern()!, on: (q) => whereIs(q, full()) } } : {}) });
  const steps = once(() => new Map(m.only || card ? [] : tasks(stages(s())).map((t) => [t.stage.no, stepPicture(s(), t.stage)])));
  // Written again only when the checks have changed.
  const found = () => (typeof info.findings === "function" ? info.findings() : (info.findings ?? [])), none: Finding[] = [], told = (f: Finding): Finding => ({ ...f, name: says(f.name), says: says(f.says), how: says(f.how), ...(f.limits ? { limits: says(f.limits) } : {}), ...(f.sums ? { sums: f.sums.map(([a, v]) => [says(a), says(v)] as [string, string]) } : {}), ...(f.fixes ? { fixes: f.fixes.map((x) => ({ ...x, says: says(x.says) })) } : {}) }); let last: { l: Finding[]; f: Facts; docs: Docs; guide: () => ReturnType<typeof guideOf> } | undefined;
  const written = () => { let l = found(); if (!l.length) l = none; if (last?.l === l) return last; const f = facts(l.map(told)), w = write(f), docs: Docs = { decision: w.decision, brief: w.brief, checks: w.checks, pictures: checksOf(f.findings).pictures, registers: Object.fromEntries(Object.entries({ parts: partRows(f), ...w.registers }).map(([k, r]) => [k === "parts" ? "parts.csv" : (PLACE[k] ?? `docs/${k}.csv`), r])) }; if (m.mix) docs.registers[card ? "ingredients.csv" : "docs/ingredients.csv"] = mixRows(m.mix); return (last = { l, f, docs, guide: once(() => guideOf(f, w, print(), { circuit: circuit().length > 0, cad: jobs().length > 0 }, (no) => steps().get(no)?.says ?? "")) }); };
  const plate = once(() => portrait(s())), recipe = () => { const w = written(); return cardMd(s(), { rev, date, ask: info.ask ?? "", findings: w.l.map(told), sheet: drawings()[0]?.number, ...(photo ? {} : { picture: "pictures/finished.svg" }) }); };
  const guide = () => { if (card) return { md: recipe(), pictures: { "pictures/finished.svg": plate() }, steps: [] }; const g = written().guide(); return { md: g.md, pictures: { ...Object.fromEntries([...steps()].map(([no, q]) => [`pictures/step-${no}.svg`, q.svg])), ...g.pictures }, steps: putting(written().f.s) }; };
  const photo = info.picture && /^data:image\/png;base64,[\w+/=]+$/.test(info.picture) ? `<img alt="${esc(name)}" src="${info.picture}">` : "", again = info.link ? `<p><a href="${esc(info.link)}">Open this build again</a></p>` : "";
  const fittings = () => (card ? [] : putting(s()));
  const book = () => { const { docs: d } = written(); return page(`${name} design book`, `<div class="paper cover"><h1>${esc(name)}</h1><p><b>${esc(d.decision)}</b></p>${photo}<p>Design book, revision ${esc(rev)}, ${esc(date)}. DRAFT. Checked by computer, never built or approved.</p></div>\n<div class="paper">${toHtml(d.brief)}</div>\n${d.checks ? `<div class="paper">${toHtml(d.checks, d.pictures)}</div>\n` : ""}${sheets().map((q) => `<section class="sheet">${q.draw().svg}</section>`).join("\n")}`); };
  const files = (): Thing[] => {
    if (m.only && !m.powered) return []; const out: Thing[] = [], put = (path: string, about: string, make: () => string | Uint8Array) => { out.push({ path, about, make: () => { const v = make(); return typeof v === "string" ? strToU8(v) : v; } }); }, more = () => { for (const [n, x] of Object.entries(info.also ?? {})) put(n.replace(/[^\w./-]+/g, "-"), "Added by the workbench.", () => x); return out; }, fly = () => { if (grounded(m)) return; const craft = once(() => craftFor(b, engine)), folder = folderOf(m.name); for (const path of filesOf(folder)) put(`xplane/${folder}/${path}`, "For flying it in X-Plane 11. Copy the folder into Aircraft.", () => craft().files[path]()); };
    if (m.only) { for (const q of sheets()) put(q.path, q.title, () => standalone(q.draw().svg)); fly(); return more(); }
    if (card) {
      const g = guide(); put("START-HERE.html", "The recipe, to read on a screen or print.", () => page(name, `<div class="paper cover">${photo}${toHtml(g.md, g.pictures)}${again}</div>`)); for (const q of drawings()) put(q.path.replace(/^drawings\//, "card/"), `${q.title}, on A4.`, () => standalone(q.draw().svg)); put("card/finished.svg", "What it should look like.", () => standalone(plate())); put("ingredients.csv", "What to weigh out, for one batch, half, double and four times.", () => csv(mixRows(m.mix!))); return more();
    }
    const { docs } = written(), g = guide(), p = print(), c = cut(), { list } = p, pat = pattern();
    put("START-HERE.html", "What to check, buy and make, and how it goes together, with a picture for each step.", () => page(name, `<div class="paper cover">${photo}${toHtml(g.md, g.pictures)}${again}</div>`)); put("design-book.html", "The brief, the checks and every drawing in one file, to print or send.", book);
    put("docs/brief.md", "What was asked for, what was decided, and what isn't proven.", () => docs.brief); if (docs.checks) put("docs/checks.md", "Every check with its sums.", () => docs.checks); put("docs/guide.md", "The build guide as plain text.", () => g.md);
    for (const [path, rows] of Object.entries(docs.registers)) put(path, "A table for a spreadsheet.", () => csv(rows)); for (const [path, svg] of Object.entries({ ...docs.pictures, ...g.pictures })) put(`docs/${path}`, "A picture for the papers.", () => standalone(svg)); for (const q of sheets()) put(q.path, q.title, () => standalone(q.draw().svg));
    if (circuit().length) put(`circuit/${slug(m.name)}.kicad_sch`, "The same circuit for KiCad 8 or later.", () => kicad(h(), { name: m.name, code, date }, items));
    if (pat) { put("pattern/pattern.pdf", "Every piece at full size, on A4 pages to print at 100%.", () => fullSize(pat, name, full())); for (const q of pat.list) for (const path of Object.keys(pieceCuts(q))) put(path, `Piece ${q.no}, ${q.f.name}, full size.`, () => pieceCuts(q)[path]); pat.lays.forEach((l, i) => { for (const path of Object.keys(layCuts(l, i))) put(path, "A whole layout, full size.", () => layCuts(l, i)[path]); }); }
    for (const q of list) { put(`print/${q.file}.stl`, `${q.name}, the way it prints.`, () => stl(q.name, q.shape)); put(`print/${q.file}.3mf`, `${q.name}, the way it prints.`, () => threeMF(q.name, q.mat, [{ p: q, at: [{ x: 0, y: 0, turn: 0 }] }])); } for (const q of p.splits) { const j = jobs().find((x) => x.q === q.part)!; put(`print/${fileOf(q.part)}.stl`, `${q.part.name} in one piece, for a bigger printer.`, () => stl(q.part.name, j.shape)); }
    for (const q of p.plates) put(q.file, "A plate of prints, laid out.", () => threeMF(`${name}, ${q.file.split("/").at(-1)!}`, q.mat, onPlate(q))); for (const j of jobs()) for (const [path] of Object.entries(partCuts(j, fileOf(j.q)))) put(path, `${j.q.name}, full size.`, () => partCuts(j, fileOf(j.q))[path]); c.boards.forEach((q, i) => { for (const x of ["dxf", "svg"]) put(`${boardFile(q, i + 1)}.${x}`, "A whole board, full size.", () => boardCuts(q, i + 1)[`${boardFile(q, i + 1)}.${x}`]); });
    if (shapes()) put("cut/templates.pdf", "Every shaped piece at full size, on A4 pages to print at 100%.", () => fullSize(shapes()!, name));
    if (jobs().length) put("cad/make-step.py", "Run it in FreeCAD to make STEP files of the parts and the whole thing.", () => stepScript(s(), (x) => engine.bulk(x).volume)); for (const [n, text] of Object.entries(m.code)) put(`code/${n.replace(/[^\w.-]+/g, "-")}`, "What goes on its computer.", () => text);
    fly(); return more();
  };
  return { name, code, rev, date, ...(m.only ? { only: m.only } : {}), drawings, cutting, circuit, beds: once(() => (m.only || card ? [] : beds(printing(jobs()), cut(), (type) => m.items.find((i) => i.type === type)?.bits[0]?.c))), docs: () => written().docs, guide, fittings, files };
}

/** The kit as a zip, a piece at a time, so a page can show how far it's got. `of` is 0 until the number of pieces is known. The zip is what it returns at the end. */
export function* kitting(p: Papers): Generator<{ done: number; of: number; what: string }, Uint8Array> {
  if (p.only) throw new Error(`There's no kit for this one. ${p.only}`); for (const [what, f] of [["Laying out the parts", p.drawings], ["Fitting them on boards", p.cutting], ["Working out the wires", p.circuit]] as [string, () => Due[]][]) { yield { done: 0, of: 0, what }; f(); }
  const sheets = [...p.drawings(), ...p.cutting(), ...p.circuit()]; let done = 0; for (const q of sheets) { yield { done: done++, of: sheets.length * 2, what: q.title }; q.draw(); } yield { done, of: sheets.length * 2, what: "Laying out the prints" };
  const l = p.files(), of = sheets.length + l.length, bits: Uint8Array[] = [], zip = new Zip((err, bit) => { if (err) throw err; bits.push(bit); });
  for (const q of l) { yield { done: done++, of, what: q.path }; const f = /\.3mf$/.test(q.path) ? new ZipPassThrough(q.path) : new ZipDeflate(q.path, { level: 6 }); zip.add(f); f.push(q.make(), true); } zip.end();
  const out = new Uint8Array(bits.reduce((a, x) => a + x.length, 0)); let at = 0; for (const x of bits) { out.set(x, at); at += x.length; } return out;
}
/** Files by name as one zip, all at once. */
export const zipped = (files: Record<string, Uint8Array>): Uint8Array => zipSync(files, { level: 6 });
export function kitOf(p: Papers): Uint8Array { const g = kitting(p); for (;;) { const r = g.next(); if (r.done) return r.value; } }
export { page, toHtml };
