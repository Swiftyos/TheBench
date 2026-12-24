// The words people and AI models use, turned into the ones the sums know. A word nobody has heard of is asked about and never guessed at: a "cantilever" taken for a shelf passes with four times to spare when it would really break.

/** What an input takes when it isn't a number or a material: yes and no, any text at all, or one of a few words, each with the other names people have for it. */
export type Takes = "yes" | "text" | Readonly<Record<string, string>>;

/** Only the words that matter: no brackets, no "a" or "the", no dashes. */
const bare = (v: unknown) => ` ${String(v).toLowerCase().replace(/\(.*?\)/g, " ").replace(/[^a-z0-9.]+/g, " ")} `.replace(/ (?:an?|the|its|of|type|kind)(?= )/g, "").replace(/\s+/g, " ").trim();
/** Which of a few words somebody means, or nothing. The whole of what they said has to match: "copper" has "pp" in it, and isn't polypropylene. */
export const known = (list: Readonly<Record<string, string>>, v: unknown): string | undefined => { const s = bare(v); return s ? Object.keys(list).find((k) => bare(k) === s || list[k].split("|").some((w) => bare(w) === s)) : undefined; };
/** Yes, no, or neither. "yes, a bought one" is a yes. "Not sure" is neither, because it would count as the hopeful one. */
export const yesNo = (v: unknown): boolean | undefined => { if (typeof v === "boolean") return v; if (v === 1 || v === 0) return v === 1; if (typeof v !== "string") return undefined; const s = bare(v); return /^(?:yes|true|y|yep|yeah)\b/.test(s) || s === "1" || s === "on" ? true : /^(?:no|not|none|never|false|n|nope)\b(?! (?:sure|idea|clue|certain|known|given|said|specified))/.test(s) || s === "0" || s === "off" ? false : undefined; };
/** Whether something is lined or coated so that nothing soaks in, whatever with. A word that's neither yes nor a lining is asked about, because a card tank with a lining passes and one without doesn't. */
export const lining = (v: unknown): boolean | undefined => { const y = yesNo(v); if (y !== undefined) return y; const s = bare(v); return /^(?:bare|un\w+|raw|nothing)\b/.test(s) ? false : /(?:lin(?:er|ing|ed)|lacquer|varnish|epoxy|paint|resin|plastic|rubber|coat|wax|foil|film|seal|glaz|galvani|enamel|glass|membrane|polythene|pvc|epdm|butyl|silicone|bitumen|bladder|bag|sleeve)/.test(s) ? true : undefined; };
/** Whether somebody does a job themselves or a firm does it. */
export const byFirm = (v: unknown): boolean => { const s = bare(v ?? "me"); if (/\b(?:firm|company|shop|lab|garage|coded|pros?|professional|expert|specialist|welder|somebody else|someone else)\b/.test(s)) return true; if (/^(?:me|my ?self|i|us|we|home|at home|diy|by hand|by me)\b/.test(s)) return false; throw new Error(`by can't be ${String(v).slice(0, 40)}. It's me, or a firm`); };
const unit = (s: string) => s.toLowerCase().replace(/newton[\s-]?met(?:re|er)s?/g, "n·m").replace(/millimet(?:re|er)s?/g, "mm").replace(/newtons?/g, "n").replace(/degrees? (?:c\b|celsius)|deg c\b/g, "°c").replace(/[*.\s](?=m$)/g, "·").replace(/^nm$/, "n·m").replace(/^c$/, "°c");
/** A number, on its own or with the very unit it's asked for: "12", "12 mm". Any other unit is a slip that has to be put right first, so 5 kg never counts as 5 N. */
export const number = (v: unknown, says = ""): number | undefined => { if (typeof v === "number") return v; const t = String(v).trim(); if (t && Number.isFinite(Number(t))) return Number(t); const m = /^([-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)\s*([^\d\s].*)$/i.exec(t); if (!m) return undefined; const u = unit(m[2].trim()), all = says.toLowerCase(); return all.startsWith(u) && !/^[a-z·]/.test(all.slice(u.length)) ? Number(m[1]) : undefined; };

/** How a bar is cut across. A pole may be solid or hollow, so that one is asked about. */
export const SHAPE = {
  bar: "flat bar|flat|square bar|square|solid bar|solid square|solid square bar|solid rectangle|solid rectangular|rectangle|rectangular|rectangular bar|solid rectangular bar|solid|strip|plank|board|batten|lath|slat|plate|sheet|timber|stick",
  rod: "round|round bar|round rod|solid round|solid round bar|solid rod|dowel|circle|circular|solid circle|solid cylinder|cylinder|wire|pin",
  tube: "pipe|round tube|round pipe|hollow round|hollow rod|hollow tube|hollow round bar|hollow round tube|hollow cylinder|hollow circle|hollow circular|circular tube|circular hollow section|chs|round hollow section|conduit|scaffold tube|scaffold pole|tubing|piping",
  box: "square tube|square pipe|square tubing|box section|square box section|box tube|rectangular tube|rectangular pipe|rectangular tubing|hollow square|hollow box|hollow bar|hollow square bar|hollow rectangle|hollow rectangular|square hollow section|rectangular hollow section|shs|rhs|hss",
  ibeam: "i beam|i|i section|i bar|h beam|h|h section|rsj|universal beam|ub|ipe|hea|heb|girder",
  tee: "t|t section|t bar|t beam|tee section|tee bar|t shape",
  slot: "t slot|tslot|t slot extrusion|v slot|vslot|v slot extrusion|slotted extrusion|extrusion|aluminium extrusion|aluminum extrusion",
} as const;
/** How a beam is held. "Clamped" or "built in" alone could mean one end or both, and one end is far weaker, so those are asked about. "Fixed at one end" is taken as the weaker. */
export const HELD = {
  arm: "cantilever|cantilevered|cantilever beam|held at one end|held one end|fixed at one end|fixed one end|one end fixed|one end held|clamped at one end|clamped one end|one end clamped|built in at one end|supported at one end|one end|fixed free|clamped free|sticking out|sticks out|overhang|bracket|wall bracket|diving board",
  shelf: "simply supported|simple supported|simple support|simple supports|simple|simply supported beam|resting on both|resting on both ends|resting at both ends|resting on two|resting on two supports|resting|rests on both|rests on both ends|supported at both ends|supported both ends|both ends supported|held up at both ends|two supports|on two supports|pinned|pinned at both ends|pinned pinned|pin pin|pinned both ends|pins|pinned roller|hinged",
  fixed: "clamped at both|clamped at both ends|clamped both ends|both ends clamped|fixed at both|fixed at both ends|fixed both ends|both ends fixed|fixed fixed|clamped clamped|built in at both ends|encastre beam",
  prop: "propped|propped cantilever|one of each|fixed pinned|clamped pinned|fixed and resting|clamped at one end and resting at other|clamped at one end and resting on other|fixed at one end and resting on other|fixed at one end and supported at other",
} as const;
/** Along the layers or grain, or across them. */
export const LIE = {
  along: "with|with grain|along grain|along layers|with layers|lengthways|lengthwise|parallel|parallel to grain|parallel to layers|in plane|in layers|xy|x|y",
  across: "across grain|across layers|against grain|against layers|against|perpendicular|perpendicular to grain|perpendicular to layers|between layers|through layers|pull them apart|pulls them apart|pulling them apart|pulls layers apart|z|upright|standing up",
} as const;
export const PULLS = { bend: "bending|bent|bends|flex|flexing|flexure", pull: "pulling|pulls|tension|tensile|stretch|stretching|axial|push|pushing|compression|push and pull", twist: "twisting|twists|torsion|torque|shear" } as const;
export const SPOT = { elbow: "bent bracket|bend|bent|l bracket|l shape|corner bracket|angle bracket", wall: "arm|arm growing out of something wide|arm on wall|step|shoulder" } as const;
export const DAMP = { indoors: "inside|indoor|in|dry|heated|home|house|room|heated room", covered: "cover|under cover|shed|garage|porch|roofed|under roof|damp|unheated", outside: "outdoors|outdoor|out|rain|wet|garden|in rain|exposed" } as const;
/** Where a crack sits. A long scratch opens as one at an edge does, which is worse than a round pit in a face. */
export const FLAW = { edge: "at edge|on edge|side|at side|scratch|long scratch|deep scratch|groove|notch", inside: "in middle|middle|internal|inner|centre|center|buried|embedded|in centre|in center", surface: "face|on surface|at surface|on face|outside|skin|pit|dent" } as const;
/** What a screw goes into. "Threaded" could be the plastic or a brass insert. */
export const HOLE = { tapped: "tapped hole|tap|cut thread|threads cut in part|cut with tap", insert: "inserts|heat set|heat set insert|heatset|heatset insert|threaded insert|brass insert|melted in insert|press in insert", self: "self tapping|self tapping screw|self tapper|cuts its own thread|cuts own thread|cuts own|wood screw|woodscrew|plastic screw|screw|pilot hole", nut: "nut pocket|pocket|captive nut|nut in pocket|nut trap|trapped nut|hex nut|hex pocket|nyloc" } as const;
export const SEAMS = { two: "2|both|both sides|two welds|double|pair|two sides", round: "all round|all around|all way round|all way around|4|four|four sides|box|rectangle", u: "3|three|three sides|u shape", one: "1|single|one side|one weld" } as const;
export const PUSH = { out: "out from wall|outwards|outward|away from wall|bending|out plane", side: "sideways|sidewards|along wall|in plane|twisting" } as const;
export const AGAIN = { "on and off": "yes|true|repeats|repeated|repeating|comes and goes|one way|again and again|pulsating", "both ways": "back and forth|reversing|reversed|fully reversed|alternating|push and pull|there and back|both" } as const;
/** Spring wire. Plain "steel" is taken as hard-drawn, the weakest that's sold. */
export const WIRES = { music: "music wire|piano|piano wire|astm a228|a228", oil: "oil tempered|oil tempered wire|a229", hard: "hard drawn|hard drawn wire|steel|carbon steel|mild steel|spring steel|a227", stainless: "stainless steel|stainless wire|302|304|316|a313|inox" } as const;
export const COILS = { plain: "open|plain ends", "plain ground": "plain and ground|open and ground", closed: "squared|closed ends|squared ends", ground: "closed and ground|closed ground|squared and ground|closed and ground ends" } as const;
export const SCREWED = { loose: "free|fixed free|one end|one bearing|held at one end", single: "supported supported|pinned|pinned pinned|one bearing each end|simple|supported at both ends", pair: "fixed supported|fixed pinned|two bearings at one end", both: "fixed fixed|fixed at both ends|two bearings at both ends|two bearings each end" } as const;
export const NUTS = { bronze: "brass|metal", plastic: "pom|delrin|acetal|nylon|petg|pla|abs|igus|printed" } as const;
/** Belts by name. Plain "GT2" is the 2 mm printer belt that nearly everybody means by it, and the narrowest-toothed of its kind. */
export const BELTS = { flat: "flat belt|plain belt|leather belt", mxl: "mxl belt", xl: "xl belt", l: "l belt", h: "h belt", htd3: "htd 3|htd 3m|htd3m|3m|htd 3 mm|htd 3mm", htd5: "htd 5|htd 5m|htd5m|5m|htd 5 mm|htd 5mm", htd8: "htd 8|htd 8m|htd8m|8m|htd 8 mm|htd 8mm", "gt2-2": "gt2|gt2 2mm|gt2 2 mm|2gt|2 mm gt2|2mm gt2|gt2 belt|printer belt|2m gt2", "gt2-3": "gt2 3mm|gt2 3 mm|3gt|3 mm gt2|3mm gt2|gt3|gt3 3mm", "gt2-5": "gt2 5mm|gt2 5 mm|5gt|5 mm gt2|5mm gt2|gt5", "gt2-8": "gt2 8mm|gt2 8 mm|8gt|8 mm gt2|8mm gt2" } as const;
export const GLUES = { epoxy: "epoxy glue|epoxy resin|two part epoxy|araldite", "tough epoxy": "toughened epoxy|structural epoxy", superglue: "super glue|cyanoacrylate|ca|ca glue|crazy glue|instant glue", pva: "wood glue|white glue|carpenters glue|pva glue|titebond", polyurethane: "pu|pu glue|polyurethane glue|gorilla glue", acrylic: "acrylic glue|acrylic adhesive|structural acrylic|mma", "hot glue": "hot melt|hotmelt|hot melt glue|glue gun|glue stick", tape: "double sided tape|foam tape|vhb|vhb tape|mounting tape", threadlocker: "thread locker|threadlock|thread lock|retaining compound" } as const;
/** How a leg's ends are held. "One end fixed" leaves out what the other end does, and a flagpole holds a fifth as much as the other reading. */
export const FEET = { flagpole: "fixed free|clamped free|free at top|clamped at foot|clamped at foot and free at top|cantilever|cantilevered|sways|free standing|freestanding", pins: "pinned|pinned at both ends|pinned both ends|pinned pinned|pin pin|hinged|hinged at both ends|loose|resting", "one clamped": "fixed pinned|clamped pinned|one fixed|one end clamped and other pinned|one end fixed and other pinned|fixed at one end and pinned at other|clamped at one end and pinned at other", clamped: "both clamped|clamped at both|clamped at both ends|clamped both ends|fixed fixed|fixed at both ends|both ends fixed|both fixed" } as const;
/** Classes of bolt. American grades aren't here: a grade 8 is not a class 8.8. */
export const CLASSES = { "4.6": "class 4.6|grade 4.6", "5.8": "class 5.8|grade 5.8", "8.8": "class 8.8|grade 8.8", "9.8": "class 9.8|grade 9.8", "10.9": "class 10.9|grade 10.9", "12.9": "class 12.9|grade 12.9", "A2-70": "a2|a4|a4 70|stainless|stainless steel|stainless a2" } as const;

/** Other names for materials in the library. Where a name covers strong and weak kinds, it's the weak one: "wood" is pine, and "aluminium sheet" is the soft sort. */
export const ALIKE: Readonly<Record<string, string>> = {
  pla: "polylactic acid|pla plus", petg: "pet g", nylon: "pa cf|carbon nylon|carbon fibre nylon|carbon fiber nylon|nylon cf", pa: "nylon print|printed nylon|plain nylon|pa12|pa 12|polyamide", tpu: "flexible filament", pc: "printed polycarbonate|polycarbonate print", poly: "polycarbonate|lexan|makrolon",
  acrylic: "perspex|plexiglass|plexiglas|pmma|lucite|clear acrylic", hdpe: "high density polyethylene|pe hd|hd polyethylene", pp: "polypropylene|polypropene", pom: "acetal|delrin|derlin|polyacetal", pa6bar: "pa6|pa 6|pa66|pa 66|nylon 6|nylon 66|cast nylon", ptfe: "teflon", hips: "polystyrene|high impact polystyrene|styrene sheet", pvc: "upvc|pvc u|unplasticised pvc", fr4: "g10|circuit board", grpsheet: "fiberglass profile|grp profile|pultruded grp",
  al: "aluminium|6082|6082 t6|6061|6061 t6|aluminium 6061|aluminium 6061 t6|aluminium bar", extrusion: "6063|6063 t5|6063 t6|6060|aluminium 6063|aluminium 6060|aluminium profile|aluminium tube|aluminium extrusion|t slot", al1050: "aluminium sheet|soft aluminium|1050", al5083: "5083|marine aluminium|aluminium plate", al7075: "7075|7075 t6|aluminium 7075",
  steel: "mild steel|carbon steel|low carbon steel|structural steel|plain steel|s235|s275|a36|1018|en3|steel bar|steel plate|steel sheet|steel rod", boxsteel: "steel tube|steel pipe|steel box|box steel", galv: "galvanised steel|galvanized steel", stainless: "stainless steel|304|stainless steel 304|inox|ss|a2", stainless316: "316|stainless 316|stainless steel 316|marine stainless|a4", springsteel: "spring steel", silversteel: "silver steel|drill rod", copper: "cu", coppertube: "copper tube|copper pipe", bronze: "phosphor bronze", titanium: "ti|6al4v|grade 5 titanium",
  carbon: "carbon fibre|carbon fiber|cfrp|carbon fibre plate|carbon fiber plate|carbon fibre sheet", carbontube: "carbon fibre tube|carbon fiber tube|carbon fibre rod|carbon fiber rod",
  ply: "plywood|birch ply|baltic birch", softply: "softwood ply|construction ply|cdx", marineply: "marine ply", mdf: "fibreboard|fiberboard|medium density fibreboard", osb: "strand board|oriented strand board", chipboard: "particle board|particleboard|flakeboard", pine: "wood|timber|lumber|softwood timber|spruce|fir|whitewood|redwood", softwood: "treated timber|treated pine|treated wood|pressure treated wood", cedar: "western red cedar", tulipwood: "poplar|tulip wood|yellow poplar", maple: "sugar maple", balsa: "balsa wood", bamboo: "bamboo|cane",
  epp: "epo|foam|epo foam", eppblock: "epp foam", eps: "styrofoam|expanded polystyrene|polystyrene foam|packing foam", xps: "extruded polystyrene|blue foam|pink foam", eva: "eva foam|craft foam", concrete: "cement", brick: "bricks|clay brick", clay: "stoneware|fired clay|ceramic|pottery", glass: "window glass|float glass|plain glass", toughglass: "toughened glass|tempered glass", cardboard: "corrugated card", resin: "epoxy|casting resin", nitrilerubber: "nitrile|nbr", rubber: "rubber sheet",
};
/** What's too loose a name, or isn't in the library at all. Each says what to do, because a near miss here is a wrong answer about strength. */
const MISSING: readonly (readonly [RegExp, string])[] = [
  [/^(?:pe|ldpe|polythene|polyethylene|polyethene)$/, "there are two kinds of polythene. Say hdpe for the hard one, as in chopping boards. The soft kind isn't here"], [/^plastics?$/, "say which plastic, such as pla, petg, abs, acrylic, poly or hdpe"], [/^metals?$/, "say which metal, such as steel, stainless, al, copper or brass"], [/^hardwood$/, "say which wood, such as oak, beech, ash or maple"],
  [/^(?:fe|iron)$/, "say steel. Cast iron is brittle and isn't here"], [/^(?:cast|grey|gray|ductile|wrought) iron$/, "it isn't in the library. Cast iron is brittle, so don't take it for steel"], [/^(?:pb|lead|tin|zinc|solder|magnesium|gold|silver)$/, "it isn't in the library"], [/^(?:fibreglass|fiberglass|grp|glass fibre|glass fiber|glass reinforced plastic)$/, "say grpsheet for a bought profile, or fr4 for circuit board. Laid up by hand it's far weaker, and that isn't here"],
  [/^(?:print|printed|3d print|3d printed|filament)$/, "say which plastic it's printed in, such as pla, petg, asa or tpu"], [/^(?:sheet|plate|tube|pipe|bar|rod|profile|board|strip|wire|block|section)$/, "that's a shape. Say what it's made of"],
];
/** Names that cover a strong sort and a weak one, where the Bench goes by the strong one it draws with. The answer says so, because what's in somebody's hand may be the other. */
const SORTS: readonly (readonly [string, string])[] = [
  ["aluminium|aluminium bar|al bar", "This is for aluminium 6082-T6. Bars, angles and tubes from a hardware shop are often a softer sort with about half its strength, and for that say extrusion."],
  ["plywood|ply board", "This is for birch plywood. Softwood plywood from a builder's yard has under half its strength, and for that say softply."],
  ["nylon", "This is for printed nylon with carbon fibre in it. Plain nylon bends far more. Say pa for a plain print, or pa6bar for a bar."],
  ["titanium|ti", "This is for grade 5. Grade 2, the pure sort, has about a third of its strength."],
];
/** What an answer has to say about a name that could mean a weaker sort. */
export const whichSort = (v: unknown): string | undefined => { const s = bare(plainMetal(v)); return SORTS.find(([names]) => names.split("|").includes(s))?.[1]; };
/** What to say about a material that isn't there, when there's something useful to say. */
export const missing = (v: unknown): string | undefined => { const s = bare(plainMetal(v)); return MISSING.find(([r]) => r.test(s))?.[1]; };
const plainMetal = (v: unknown) => String(v).replace(/aluminum/gi, "aluminium");
/** Which material somebody means, out of those that are there with their names. A part of a name is never enough: "copper" has "pp" in it and isn't polypropylene, and "tube" isn't carbon tube. */
export function stuffIn<K extends string>(v: unknown, all: readonly K[], called: (k: K) => string): K | undefined {
  const s = bare(plainMetal(v)); if (!s || missing(v)) return undefined; const also = known(ALIKE, s);
  return all.find((k) => k === s) ?? all.find((k) => k === also) ?? all.find((k) => bare(called(k)) === s);
}
