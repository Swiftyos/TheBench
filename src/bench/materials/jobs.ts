// What a piece has to do, read from the few words somebody wrote about it. It's a list of jobs, not of things: a shelf, a drone arm and a dog's bed all "hold something up".
import { IDS, MATERIALS, type GroupId, type MaterialId } from "./index";
import type { Shape } from "../things/pieces";

/** Each job, the words that give it away, and how we say it back. */
export const JOBS = {
  person: [/\b(you|people|person|some(?:body|one)|players?|kids?|child(?:ren)?|riders?|adults?|visitors?|guests?|climbers?)\b[^.]{0,30}\b(stands?|steps?|sits?|climbs?|lies?|lie|kneels?|rides?)\b(?! back)|\b(to|for) (stand|sit|step|climb|lie|kneel)(ing)? on\b|^(?:\w+ ){0,2}(seat|stool|ladder|rung|stair|tread|saddle|footrest)s?\b/, "Somebody puts their weight on it."],
  animals: [/\b(birds?|hens?|chickens?|rabbits?|hamsters?|guinea pigs?|hedgehogs?|bees?|insects?|bugs?|frogs?|fish(es)?|turtles?|cats?|dogs?|pupp(y|ies)|kittens?|pets?|animals?|nest(s|ing|lings?)?|chicks?)\b/, "An animal lives with it, so nothing treated against rot."],
  chewed: [/\b(chew(s|ed|ing)?|teeth(ing)?|teethers?|bab(y|ies)|toddlers?|pupp(y|ies)|dog'?s? (ball|toy)|(ball|toy)s? for (a |the |your )?(dog|cat|puppy|baby)s?)\b/, "It gets chewed."],
  pulls: [/\b(hangs?|hung|hanging|suspend(s|ed)|dangl\w+|pulls?|pulled|ties|tied|tie|tension|tow(s|ing)?|leash|leads? the dog|straps?|holds? \w+ down|holds? it down|guy line|stretche[ds] between)\b/, "It gets pulled."],
  arm: [/\b(arms?(?! ends?)|sticks? out|juts? out|cantilever|brackets?|pegs?|levers?|cranks?|reach(es)? out)\b/, "It sticks out and carries at its end."],
  flies: [/\b(fl(y|ies|ying|ight)|wings?(?! ?nuts?)|propellers?|glid(er?s?|es|ing)|airframe|fuselage|kites?|rudder|elevator|ailerons?|airfoil|aero ?planes?|air ?planes?|drones?|rockets?)\b/, "It flies, so weight matters most."],
  light: [/\b(swings?|carried|portable|worn|wears?|arms? (moves?|swings?)|walks?|lifts? and lowers?|raises? and lowers?|moves?|moving|lifts? off|folds? away|travels?)\b/, "It moves or gets carried, so lighter is better."],
  slides: [/\b(slid(es?|ing)|turns?|turning|spins?|spinning|rotat\w+|swivels?|rolls?(?! up)|rollers?|axles?|shafts?|spindles?|bearings?|bush(es|ings?)?|gears?|cogs?|pinions?|pulleys?|pivots?|hinge pins?|runners?|guide rails?)\b/, "It slides or turns against something."],
  grips: [/\b(grips?|grippy|non-?slip|anti-?slip|traction|tyres?|tires?|foot pads?|rubber (foot|feet|pads?)|stops? \w+ (slipping|sliding))\b/, "It has to grip."],
  cushions: [/\b(cushions?|pads?|padding|padded|comfort\w*|absorbs?|shock|quiet\w*|soft(ens?|ening)? (contact|knocks?|blows?|landings?)|(doesn'?t|does not|without|no) (mark|scratch)\w*|protects? [^.]{0,30}(scratch|mark|knock|bump|crash)\w*)\b/, "It takes the knocks for something else."],
  seals: [/\b(gaskets?|o-?rings?|washers?|watertight|airtight|seals?)\b/, "It keeps something in or out."],
  springs: [/\b(springs?|springy|snaps? (on|onto|into|shut|back|in)|clips?|latch(es)?|flex(es|ing|ible)?|bends? and|bounc\w+|living hinge|pushes \w+ back|squeezes? (on|onto|around))\b/, "It bends and comes back."],
  clear: [/\b(see[- ]?through|transparent|crystal[- ]clear|clear (cover|lid|panel|window|front|plastic|top|dome|tube|box|walls?|sides?|disc|screen)|window ?panes?|lens(es)?|visors?|(see|look|peep|peer)s? (\w+ )?(through|inside|into|in))\b/, "You look through it."],
  glows: [/\b(diffus\w+|soften(s|ed)? the (light|glow)|lamp ?shades?|glow(s|ing|y)?|lets? (the )?light (through|out)|lit from (inside|behind)|light shines|backlit)\b/, "Light comes through it."],
  liquid: [/\b(water|liquids?|drinks?|coffee(?!-shop| shop| table)|tea(?![ -]?lights?|[ -]?towels?)|juice|soup|milk|beer|wine|aquatic|aquarium|vase|pours?(?! light)|rain|wet|damp|soapy|bath|shower|(?<!heat ?)sink|leaks?|fish ?tank)\b/, "Water gets at it."],
  food: [/\b(food|eats?|eating|bread(?!board)|fruit|salad|cheese|cake|cookies?|biscuits?|dough|cooking|serv(es|ing)|snacks?|coffee(?!-shop| shop| table)|tea(?![ -]?lights?|[ -]?towels?)|drinks?|soup|milk|meals?|sandwich(es)?|drinking|chopping)\b/, "It touches food or drink."],
  soil: [/\b(soil|compost|roots?|plants?|planted|planters?|moss|mud|buried|in the ground)\b/, "Earth or plants sit against it."],
  keeps: [/\b(insulat\w+|keeps? [^.]{0,20}\b(warm|hot|cold|cool)\b|heat ?proof|trivets?|pot stands?|hot (pans?|pots?|dish(es)?)|heat shield|protects? [^.]{0,25}heat)\b/, "It keeps heat where it belongs."],
  spreads: [/\b(heat ?sinks?|spreads? (the )?heat|draws? heat|conducts? heat|radiat\w+|griddle|hot ?plate|carries heat|gets? rid of heat|cools the)\b/, "Heat has to run through it."],
  conducts: [/\b(conducts?(?! heat)( electricity)?|electrical contacts?|terminals?|electrodes?|antennas?|aerials?|carries (the )?current|bus ?bars?)\b/, "It carries electricity."],
  blocks: [/\b(insulates? [^.]{0,20}(wires?|mains|electric\w*|current)|mains (wiring|voltage|parts)|live parts)\b/, "It keeps electricity in."],
  fire: [/\b(fires?(?!-| ?places?| ?works?| ?fl(y|ies)| ?fighters?)|flames?|(?<!-)burn(s|ing)?(?! the candle)|embers?|coals?|charcoal|kindling|stoves?|grates?|chimneys?|forges?|barbecues?|furnaces?|combustion|weld(s|ing)?)\b/, "It's in or next to a fire."],
  candle: [/\b(candles?|wicks?|tea ?lights?|incense)\b/, "There's a small flame by it."],
  hits: [/\b(hammers?|strikes?|pounds?|hits|chisels?|anvils?|punch(es)?|crush(es)?|scrapes?|pry|pries|chops?)\b/, "It hits something or gets hit."],
  cuts: [/\b(blades?|knife|knives|cutting edge|cutters?|cuts (the|through|bread|wood|paper|dough|cloth)|shears|axe)\b/, "It has to hold a cutting edge."],
  clamps: [/\b(clamps?|clamping|jaws?|tightens?|vices?|vises?|press(es)? (the|onto|against|down))\b/, "It squeezes hard."],
  magnet: [/\b(magnets? (sticks?|holds?|grabs?)|sticks? to (a |the )?magnets?|magnetic)\b/, "A magnet has to stick to it."],
  heavy: [/\b(weigh(s|t|ed|ted)? (it |\w+ )?down|ballast|counterweights?|anchors? (the|it)|heavy (base|bottom|foot|block)|(stops?|keeps?) [^.]{0,24}(tipping|falling over|toppling|blowing away|steady|stable)|holds? [^.]{0,24}steady)\b/, "Its weight keeps something steady."],
  grounded: [/\b(ground|floor|base ?plate|foundation|sits on|stands on the|plinth|coasters?|(?:floor|table|door|place|play|cutting) ?mats?)\b|^(?:\w+ ){0,2}base\b/, "It rests on something flat all over."],
  floats: [/\b(floats?|floating|buoy\w*|hulls?|rafts?)\b/, "It floats."],
  folds: [/\b(fold(s|ed|ing)?(?! away)|creases?|origami|pop-?up|cut-and-fold|stencils?|envelopes?|greeting|cards?(?! ?board)|nets?)\b/, "It gets cut out and folded."],
  worn: [/\b(worn|wears?|collars?|sleeves?|hood|gloves?|masks?|wrist|around the (neck|waist|head|leg)|on (the|your|its) (head|back|body)|costume|garment|clothes|clothing)\b/, "Somebody wears it."],
  play: [/\b(toys?|child(ren)?|kids?|bab(y|ies)|toddlers?|throw[ns]?|dropp(ed|ing)|bang(s|ed)?|crash(es)?|knocked)\b/, "It gets knocked about."],
  looks: [/\b(decorat\w+|ornaments?|accents?|emblem|badge|signs?|labels?|name ?plate|names? the|identif(y|ies)|symbols?|looks? like|pretty|silhouettes?|expression|motif|eyes?|sculpture|figures?|figurines?|picture|smile|grin|stripes?|tails?|ears?)\b/, "It's mostly there to look at."],
  holds: [/\b(holds?|holding|carr(y|ies)|supports?|bears?|props?|shel(f|ves)|raises?|cradles?|platform|steps?|legs?|posts?|beams?|stands?|rests?|base|frame|joins?|connects?|mounts?)\b/, "It holds something up."],
} as const satisfies Record<string, readonly [RegExp, string]>;
export type Job = keyof typeof JOBS;

/** Its name: what's before the colon, or the first few words up to "that", "which", "holds" and the like. */
export const nameOf = (t: string) => (t.includes(":") ? t.split(":")[0] : t.split(/\b(?:that|which|to|for|on|of|in|from|with|where|holds?|keeps?|lets?|goes)\b|[,.(]/)[0]).trim().replace(/\s+(?:\d+|[a-z])$/, "") || t.trim();
/** The word that says what it is: "bulb holder" is a holder, not a bulb. */
export const lastOf = (name: string) => /([a-z-]+)$/.exec(name)?.[1] ?? "";

const by = (f: (id: MaterialId) => boolean) => IDS.filter(f), group = (...g: GroupId[]) => by((id) => g.includes(MATERIALS[id].in)), list = (t: string) => t.split(" ") as MaterialId[];
/** Words that name what it's made of. The first in a line is what people mean by the plain word. */
const STUFFS: readonly (readonly [string, readonly MaterialId[]])[] = [
  ["wood(?:en)?|timber", [...group("timber"), ...by((id) => MATERIALS[id].in === "board" && id !== "cork")]], ["metal", group("metal", "softmetal")], ["plastic", group("print", "plastic")], ["(?:3d[- ])?print(?:ed)?", group("print")], ["cloth|fabric", group("cloth")], ["foam", group("foam")], ["rubber", [...group("rubber"), ...list("tpu tpusoft resinflex")]], ["plywood", list("ply marineply softply laserply")],
  ["oak", list("oak")], ["walnut", list("walnut")], ["pine", list("pine")], ["beech", list("beech")], ["ash", list("ash")], ["maple", list("maple")], ["birch", list("ply laserply")], ["balsa", list("balsa")], ["cedar", list("cedar")], ["larch", list("larch")], ["bamboo", list("bamboo bambooboard")], ["mdf", list("mdf mdfmr")], ["osb", list("osb")], ["cork", list("cork")],
  ["steel", list("steel boxsteel galv stainless stainless316 springsteel silversteel pianowire tinplate")], ["stainless", list("stainless stainless316")], ["alumini?um", list("al extrusion al5083 al1050 al7075")], ["copper", list("copper coppertube")], ["brass", list("brass brassrod")], ["bronze", list("bronze bearingbronze")], ["pewter", list("pewter")], ["tin", list("tinplate")], ["titanium", list("titanium")], ["carbon(?: fib(?:re|er))?", list("carbon carbontube")],
  ["acrylic|perspex|plexiglass?", list("acrylic acrylicx")], ["polycarbonate", list("poly")], ["pvc", list("pvc pvcsheet pvcfoam")], ["nylon", list("nylon pa pa6bar nylonskirt nylonrope")], ["acetal|delrin", list("pom")], ["teflon|ptfe", list("ptfe")], ["resin|epoxy", list("resin lamepoxy resinstd resintough")], ["silicone", list("siliconesheet silicone")], ["latex", list("latex")], ["neoprene", list("neoprene")],
  ["canvas", list("canvas")], ["cotton", list("cotton canvas cottoncord")], ["denim", list("denim")], ["linen", list("linen")], ["fleece", list("fleece")], ["felt", list("felt craftfelt")], ["wool", list("yarn felt")], ["leather", list("leather chromeleather")], ["webbing", list("webbing")], ["paracord", list("paracord")], ["rope", list("rope nylonrope pesrope pprope dyneema cottoncord")], ["string|twine", list("cottoncord waxthread")],
  ["cardboard", list("cardboard doublecard")], ["card ?stock|card", list("card mountcard greycard")], ["paper", list("paper kraftpaper washipaper card")], ["clay|ceramic|pottery|stoneware", list("clay earthenware porcelain airclay")], ["porcelain", list("porcelain")], ["terracotta|earthenware", list("earthenware")], ["glass", list("glass toughglass")], ["mirror", list("mirror")], ["concrete|cement", list("concrete")], ["plaster", list("plaster hardplaster")], ["stone", list("stone granite marble slate")], ["granite", list("granite")], ["marble", list("marble")], ["slate", list("slate")], ["brick", list("brick firebrick insulbrick")], ["wax", list("wax beeswax soywax")], ["soap", list("soap")],
];
/** A "glass holder" holds glasses and a "paper tray" holds paper, so there the word says what's in it. */
const FOR = "(?! (?:holders?|racks?|stands?|cutters?|dispensers?|rollers?|feeders?|guides?|slots?|clamps?|mounts?|bins?|stores?|saws?|press(?:es)?|trays?|feed|path|stack|punch|supply|weights?|screws?|stamps?|clips?))";
/** What it's said to be made of, if the words say so outright: "oak shelf", "leather strap: goes round the neck", "made of brass". "Holds the glass" doesn't make it glass. */
export function named(t: string): { said: string; ids: readonly MaterialId[] } | null {
  const made = /\b(?:made (?:of|from|out of)|cut from|out of) ((?:\w+ ){0,2}\w+)/.exec(t)?.[1] ?? "", head = nameOf(t); let best: { said: string; ids: readonly MaterialId[]; at: number } | null = null;
  for (const [word, ids] of STUFFS) for (const part of [made, head]) { const m = new RegExp(`\\b(${word})\\b${part === head ? FOR : ""}`).exec(part); if (m && (!best || ids.length < best.ids.length)) best = { said: m[1], ids, at: m.index }; }
  return best && { said: best.said, ids: best.ids };
}

/** Things nobody makes out of a sheet or a bar, going by the last word of the name: a "drive motor" is one, a "motor mount" isn't. */
const READY = /^(motors?|servos?|batter(y|ies)|bulbs?|leds?|switch(es)?|sensors?|speakers?|buzzers?|chargers?|usb|pcbs?|circuits?|arduinos?|cameras?|magnets?|screws?|bolts?|nuts?|nails?|bearings?|hinges?|castors?|casters?|zips?|chains?|sockets?|plugs?|adapters?|displays?|screens? ?|scissors|pliers|hammers?|engines?|pumps?|solenoids?|relays?|resistors?|potentiometers?|transformers?|wires|wiring|cables?|remotes?)$/, PACK = /\b(battery|power|cell) (pack|supply|bank|cell|brick|board)\b|\bcircuit board\b|\bled strip\b|\b(usb|mains|power|electric\w*|charging) (strip|cord|cable|lead|wire)s?\b/;
const COAT = /^(paints?|varnish(es)?|lacquers?|glazes?|glues?|adhesives?|coatings?|stains?|polish|primer|ink|solder|sealants?)$/, FILLS = /^(soil|compost|moss|plants?|flowers?|gravel|sand|water|pebbles|sawdust|fuel|grass|seeds?)$/, OPEN = /^(holes?|openings?|gaps?|notch(es)?|slits?|vents?|cut-?outs?)$/;
/** Why there's no material to pick, when it isn't that sort of piece. */
export function notMade(t: string, shape: Shape): string | null {
  const name = nameOf(t), last = lastOf(name), first = /^([a-z-]+) (?:layer|fill|filling|bed)$/.exec(name)?.[1] ?? "";
  if (shape === "hole" || shape === "slot" || OPEN.test(last)) return "A hole isn't made of anything."; if (shape === "bought" || READY.test(last) || PACK.test(name) || (["cord", "sheet"].includes(shape) && /\bsupplies (electricity|power)\b/.test(t))) return "You buy that ready made.";
  if (COAT.test(last)) return "That goes on at the end. It isn't a piece of its own."; if (FILLS.test(last) || FILLS.test(first)) return "That's what goes in it, not what it's made of."; return null;
}
