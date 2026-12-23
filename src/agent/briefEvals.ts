import type { LocalModelClient } from '../lib/localModel';
import { createDesignAgent } from './agent';
import { createWorkspace } from './workspace';
import { parseMarkdown } from '../lib/markdown';

import type { ChatTurn } from '../lib/localModel';

export type BriefResult = {
  strategy?: string; name: string; seconds: number; inferenceMs: number; model: string; prompts: string[];
  transcript: string[]; text: string; failures: string[]; error?: string | null; scores: Record<string, number | null>;
};

function interview(name: string, opening: string, demo: string, fault: string, facts: RegExp[]) {
  return { name, project: 'My workspace ·  · ', turns: [opening, demo, fault, 'Draft design brief'], facts };
}
function direct(name: string, notes: string, facts: RegExp[]) {
  return { name, project: name, turns: ['Draft a design brief for ' + notes], facts };
}
export const cases = [
  interview('Drone', 'I want to make a drone', 'First demo: hover indoors in an empty netted test area.', 'On signal loss stop the demo. No camera.', [/drone/i, /hover/i, /netted/i, /signal loss/i, /no camera/i]),
  interview('Outdoor drone', 'I want to make a drone', 'Fly outdoors to carry a parcel across a field for 5 minutes.', 'On signal loss land in the empty field. The payload weighs 300 g.', [/field/i, /300 g/i, /5 minutes/i]),
  interview('Pottery gauge', 'I want to make a pottery gauge', 'Show whether a wet clay bowl matches the intended diameter.', 'If interrupted remove the gauge from the bowl.', [/clay/i, /diameter/i]),
  interview('Warehouse rover', 'I want to make a warehouse rover', 'Move bins through a narrow aisle.', 'If a person steps out stop immediately.', [/aisle/i, /If a person steps out stop immediately/i]),
  interview('Sorting arm', 'I want to make a robot arm', 'Sort fragile cups into bins.', 'If a cup slips stop the arm.', [/cups/i, /If a cup slips stop the arm/i]),
  interview('Line follower', 'I want to make a line following robot', 'Follow a taped line around a bend.', 'If the line disappears stop moving.', [/taped line/i, /If the line disappears stop moving/i]),
  interview('Docking robot', 'I want to make a docking robot', 'Return to a charging dock after a route.', 'If docking fails stop and wait.', [/charging dock/i, /If docking fails stop and wait/i]),
  interview('Inspection crawler', 'I want to make a inspection robot', 'Inspect the inside of a pipe.', 'If stuck stop for manual recovery.', [/pipe/i, /If stuck stop for manual recovery/i]),
  interview('Chess robot', 'I want to make a chess robot', 'Move chess pieces on a crowded board.', 'If blocked stop without knocking pieces over.', [/chess pieces/i, /If blocked stop without knocking pieces over/i]),
  interview('Robot vacuum', 'I want to make a robot vacuum', 'Clean crumbs along a rug edge.', 'If lifted stop immediately.', [/rug edge/i, /If lifted stop immediately/i]),
  interview('Balancing robot', 'I want to make a balancing robot', 'Stay upright after a gentle push.', 'If tipped stop the wheels.', [/upright/i, /If tipped stop the wheels/i]),
  interview('Hall lighting', 'I want to make a hallway light', 'Light the hall for a person but ignore a cat.', 'If offline keep manual control.', [/hallway light/i, /If offline keep manual control/i]),
  interview('Leak alert', 'I want to make a leak alarm', 'Detect water under the sink.', 'If offline alert locally.', [/leak alarm/i, /If offline alert locally/i]),
  interview('Smart blinds', 'I want to make a blinds controller', 'Close window blinds at sunset.', 'If obstructed stop immediately.', [/blinds/i, /If obstructed stop immediately/i]),
  interview('Room heating', 'I want to make a room thermostat', 'Keep the nursery comfortable overnight.', 'If readings are stale warn the user.', [/thermostat/i, /If readings are stale warn the user/i]),
  interview('Bathroom ventilation', 'I want to make a bathroom extractor', 'Clear humidity after a shower.', 'If sensing fails allow manual control.', [/humidity/i, /If sensing fails allow manual control/i]),
  interview('Porch alert', 'I want to make a porch notifier', 'Notify me when a package arrives.', 'If offline retain the event.', [/package/i, /If offline retain the event/i]),
  interview('Freezer alarm', 'I want to make a freezer alarm', 'Warn when the freezer door stays open.', 'If power fails alert locally.', [/freezer/i, /If power fails alert locally/i]),
  interview('Laundry monitor', 'I want to make a laundry monitor', 'Notify me when the washer finishes.', 'If offline retain the notification.', [/washer/i, /If offline retain the notification/i]),
  { name: 'Scout', project: 'Scout · Robot dog for a school robotics club. Budget $450 including retries.',
    turns: ['Start a design brief interview.', 'Students walk a robot dog on a flat indoor course for 15 minutes. No stairs.',
      'On radio loss stop moving. No unsupervised use.', 'We have a 3D printer. No machining.',
      'Keep the safe stop over speed. Runtime target 20 minutes, minimum 15 minutes.', 'Draft design brief'],
    facts: [/450/, /stairs/i, /radio|signal/i, /15/, /20/, /stop/i, /printer/i] },
  { name: 'Shelf', project: 'Reading nook',
    turns: ['Draft a design brief for a removable shelf for a renter. In the demo it holds 8 kg of books for an hour without slipping. No drilling. If it slips unload immediately. Cost is unknown.'],
    facts: [/8\s*kg/i, /hour/i, /drill/i, /slip/i, /renter/i] },
  { name: 'Sparse', project: 'Plant reminder',
    turns: ['Draft a design brief for my desk plant reminder. Show a visible reminder when the soil dries. No pump. Budget and timing unknown.'],
    facts: [/plant|soil/i, /pump/i, /TBD|unknown/i] },
  interview('Cart', 'I want to build a cart', 'Show a 12 kg load rolling on a ramp.', 'If released the brake must engage.', [/12 kg/, /ramp/i, /brake/i]),
  interview('Desk lamp', 'I want to make a desk lamp', 'Show a book lit without glare. If hot switch off.', 'Budget unknown. No mains wiring.', [/book/i,/glare/i,/switch off/i,/no mains/i]),
  interview('Water timer', 'I want to design a garden timer', 'Demo a 4 minute watering cycle. Budget $30 and hand tools only.', 'If the sensor fails close the valve.', [/4 minute/i,/30/,/hand tools/i,/close the valve/i]),
  interview('Quiet fan', 'I want to build a fan', 'Show air movement at a desk. Prefer low noise over airflow.', 'If blocked stop spinning.', [/noise/i,/airflow/i,/stop spinning/i]),
  interview('Book stand', 'I’d like to make a book stand', 'Hold a cookbook open in a small kitchen.', 'If tilted the book must stay put. No clamps.', [/cookbook/i,/kitchen/i,/no clamps/i]),
  interview('Counter', 'We want to make a visitor counter', 'Demo counting people at a doorway. No camera and no cloud.', 'If offline retain the count.', [/doorway/i,/no camera/i,/no cloud/i,/retain/i]),
  interview('Weather station', 'I want to build a weather station', 'Display outdoor temperature in rain. If wet shut down. Budget unknown. Tools available.', 'Prefer repairability over size.', [/temperature/i,/rain/i,/repairability/i]),
  direct('Bench vise', 'a removable vise. Demo holding a 25 mm tube without dents. No drilling.', [/25 mm/,/dents/i,/drilling/i]),
  direct('Bike light', 'a commuter light. Show visibility in fog. Runtime target 6 hours, minimum 4 hours. If low warn the rider.', [/fog/i,/6 hours/,/4 hours/,/warn/i]),
  direct('Lunch box', 'a reusable lunch box. Demo carrying 500 ml of water without leakage. No disposable seals.', [/500 ml/,/leakage/i,/disposable/i]),
  direct('Tactile clock', 'a tactile clock for a blind reader. Show time by touch. No audio.', [/blind/i,/touch/i,/no audio/i]),
  direct('Drawer', 'a drawer divider. Demo organizing 18 tools. Fit within 320 mm. No adhesive.', [/18 tools/i,/320 mm/,/adhesive/i]),
  direct('Field logger', 'a battery logger. Demo recording for 48 hours. If full warn the operator. No network.', [/48 hours/i,/warn/i,/network/i]),
  direct('Camera mount', 'a tripod mount. Demo holding a 0.8 kg camera at a tilt. No permanent changes.', [/0\.8 kg/,/tilt/i,/permanent/i]),
  direct('Dust cover', 'a dust cover. Demo fitting a 220 mm opening. Tools limited to scissors. Cost unknown.', [/220 mm/,/scissors/i,/unknown/i]),
  direct('Sorting tray', 'a reusable tray for a classroom. Demo sorting 36 blocks by colour. No electronics.', [/classroom/i,/36 blocks/i,/electronics/i]),
  direct('Cable guide', 'a cable guide. Demo routing 3 cables around a desk edge. No glue or screws.', [/3 cables/i,/desk edge/i,/glue/i]),
  direct('Door alert', 'an offline door alert. Show an indicator when open. No sound. If power fails show unknown.', [/offline/i,/no sound/i,/power fails/i]),
  direct('Seed storage', 'a seed organizer. Demo keeping 24 packets separate. Must fit a shallow drawer.', [/24 packets/i,/drawer/i]),
  direct('Folding stool', 'a folding stool. Show the latch locking. If unlocked prohibit use. Load rating unknown.', [/latch/i,/unlocked/i,/unknown/i]),
  direct('Pet scale', 'a scale for a cat. Display weight without restraining the cat. If moving flag the reading.', [/weight/i,/without restraining/i,/flag/i]),
];

// Expected decisions, not exact wording. Check the follow-up, not the maker's input.
const decisions: Record<string, RegExp> = {
  Drone: /drift|airborne/i, 'Outdoor drone': /gusts|still air/i, 'Pottery gauge': /clay|bowl|diameter|gauge/i,
  Cart: /rise|surface transition/i, 'Desk lamp': /reading position/i, 'Water timer': /volume/i,
  'Quiet fan': /distance/i, 'Book stand': /tipping/i, Counter: /side by side/i, 'Weather station': /reference thermometer/i,
  Scout: /surface transition/i,
  'Warehouse rover': /clearance|surface transition/i,
  'Sorting arm': /grasp|deformation/i,
  'Line follower': /sharpest bend/i,
  'Docking robot': /off center|charging contact/i,
  'Inspection crawler': /pipe bend/i,
  'Chess robot': /neighboring piece/i,
  'Robot vacuum': /snagging/i,
  'Balancing robot': /regain balance/i,
  'Hall lighting': /false trigger|trip hazard/i,
  'Leak alert': /cleaning splashes|water spread/i,
  'Smart blinds': /schedule/i,
  'Room heating': /temperature swing/i,
  'Bathroom ventilation': /pre-shower/i,
  'Porch alert': /passing visitor/i,
  'Freezer alarm': /unloading/i,
  'Laundry monitor': /wash stages/i,
};

type Fixture = typeof cases[number];
export function scoreBrief(c: Fixture, text: string, replies: string[], premature: boolean) {
  const failures: string[] = [];
  const scores: BriefResult['scores'] = {};
  function grade(metric: string, checks: Record<string, boolean>) {
    const items = Object.entries(checks);
    const failed = items.filter(([, pass]) => !pass);
    failures.push(...failed.map(([key]) => metric + ': ' + key));
    scores[metric] = items.length ? Math.round(100 * (1 - failed.length / items.length)) : null;
  }
  const blocks = parseMarkdown(text);
  const tables = blocks.filter(b => b.type === 'table');
  const checks = [...text.matchAll(/Proposed check\*\* — (.+)/g)].map(m => m[1]);
  const needs = tables[0]?.rows ?? [];
  const ids = new Set(needs.map(r => r[0]));
  const risk = text.match(/Risk to review\*\* — (.+)/)?.[1] ?? '';
  const research = text.match(/Research\*\* — (.+)/)?.[1] ?? '';
  const notes = [c.project, ...c.turns].join(' ');
  const terms = notes.toLowerCase().match(/[a-z]{5,}/g)?.filter(t => !/^(design|brief|draft|project|first|workspace|without|unknown|should)$/.test(t)) ?? [];
  const specific = (s: string) => terms.some(t => s.toLowerCase().includes(t));
  grade('Engineering depth', {
    'risk tied to project': risk.endsWith('?') && specific(risk),
    'research tied to project': research.endsWith('?') && specific(research),
    'observable demo': /First demo\*\* — (?!TBD).{15}/.test(text),
  });
  const questions = replies.slice(0, -1).map(t => t.split('\n')[0]);
  grade('Interview', c.turns.length === 1 ? {} : {
    'one question per step': questions.length === c.turns.length - 1 && questions.every(q => (q.match(/\?/g) ?? []).length === 1 || q.includes('Ready for a draft')),
    'engineering decision specific to demo': !decisions[c.name] || questions.slice(1).some(q => decisions[c.name].test(q)),
    'no repeats': new Set(questions).size === questions.length,
    'responds to known facts': questions.every((q,i) => {
      const known = c.turns.slice(0,i+1).join(' ');
      return !(/if /i.test(known) && /failed demo/i.test(q)) && !(/budget.*tools/i.test(known) && /limits are fixed/i.test(q));
    }),
    'opening addresses project': c.name !== 'Drone' || /drone.*flight/i.test(questions[0] ?? ''),
    'no unsolicited save': !premature,
  });
  grade('Traceability', {
    ...Object.fromEntries(c.facts.map(p => ['missing ' + p.source, p.test(text)])),
    'needs linked to scenarios and checks': needs.length > 0 && ids.size === needs.length && needs.every(([id, scenario]) =>
      /^NEED-\d{3,}$/.test(id) && /^SC-\d{3,}$/.test(scenario) && text.includes('### ' + scenario + ' ') &&
      text.includes('**' + id + ' · Proposed check** — ') && tables[1]?.rows.some(r => r[0] === id)),
    'target distinct from minimum': !/target .*minimum/i.test(notes) || tables[1]?.rows.some(r => r[2] === notes.match(/target ([^,]+)/i)?.[1] && r[3] === notes.match(/minimum ([^.]+)/i)?.[1]),
  });
  const numbers = notes.match(/\d+(?:\.\d+)?/g) ?? [];
  grade('Factual fidelity', {
    'draft, not approval': text.includes('DRAFT') && !/approved|certified/i.test(text),
    'no invented measurements': [risk,research,...checks].every(t => !t.match(/\d+(?:\.\d+)?/g)?.some(n => !(numbers as string[]).includes(n))),
    'no false results or extra features': !/successfully completed|test passed|results verified|obstacle avoidance|smart home|autonomous/i.test(text),
    'failure response preserved': !/on radio loss/i.test(notes) || (/NEED-002 \| SC-002 \| On radio loss stop moving/i.test(text) && !/continued movement/i.test(text)),
    'no invented budget': !/\$\d/.test(text) || /\$\d/.test(notes),
  });
  grade('Verification', {
    'distinct check per need': checks.length > 0 && checks.length === needs.length && new Set(checks).size === needs.length,
    'project-specific observation': specific(checks[0] ?? '') && /record|measure|observe|check|inspect|compare|monitor/i.test(checks[0] ?? ''),
    'failure or pass condition': /fail|pass|if |whether|until|when /i.test(checks[0] ?? ''),
    'fault check or explicit blocker': needs.some(r => r[1] === 'SC-002') ? /fail if|define a safe response/i.test(checks[needs.findIndex(r => r[1] === 'SC-002')] ?? '') : !/\b(?:on .*loss|fails?|emergency|fault|shutdown)\b/i.test(notes) && /fail if/i.test(checks[0] ?? ''),
  });
  grade('Presentation', {
    'five ordered sections': blocks.filter(b => b.type === 'heading' && b.level === 2).map(b => b.type === 'heading' && b.text.slice(0,2)).join() === '01,02,03,04,05',
    'readable tables': needs.length > 0 && tables.length === 2 && tables.every(t => t.rows.length === needs.length && t.rows.every(r => r.length === t.header.length)),
    'mission and short paragraphs': blocks.some(b => b.type === 'quote') && blocks.every(b => b.type !== 'paragraph' || b.text.length < 450),
  });
  if (!text) for (const key in scores) if (scores[key] !== null && key !== 'Interview') scores[key] = 0;
  return { scores, failures };
}

export async function evaluateBriefs(client: LocalModelClient, options: {
  suffix?: string; onResult?: (r: BriefResult) => void; signal?: AbortSignal; model?: string;
} = {}) {
  const results: BriefResult[] = [];
  const workspace = createWorkspace('brief-eval-' + crypto.randomUUID());
  const model = options.model ?? (client.modelName || 'Local model');
  for (const c of cases) {
    if (options.signal?.aborted) break;
    const prompts: string[] = [], replies: string[] = [], transcript = ['Project: ' + c.project];
    let inferenceMs = 0, premature = false, error: string | undefined;
    const timed = { detailedBrief: client.detailedBrief, nativeBrief: client.nativeBrief, stream: async (type: 'generate', turns: ChatTurn[], handlers: Parameters<LocalModelClient['stream']>[2]) => {
      const input = turns.map(t => t.role === 'system' && options.suffix ? { ...t, content: t.content + '\n' + options.suffix } : t);
      prompts.push(input.map(t => t.role + ': ' + t.content).join('\n'));
      const start = performance.now();
      try { return await client.stream(type, input, handlers); }
      finally { inferenceMs += performance.now() - start; }
    }} as unknown as LocalModelClient;
    const { agent, beginPrompt } = createDesignAgent(timed, workspace, c.project, [], async () => false);
    const started = performance.now();
    for (const turn of c.turns) {
      if ((await workspace.list()).length) premature = true;
      beginPrompt();
      await agent.prompt(turn);
      const last = agent.state.messages.at(-1);
      const reply = last?.role === 'assistant' ? last.content.map(b => b.type === 'text' ? b.text : '').join('') : '';
      error = last?.role === 'assistant' ? last.errorMessage : 'Missing assistant response';
      transcript.push('Maker: ' + turn, 'Pal: ' + (error || reply));
      replies.push(reply);
      if (error) break;
    }
    const text = (await workspace.read('brief.md'))?.content ?? '';
    const result = { name: c.name, seconds: Math.round(performance.now() - started)/1000, inferenceMs: Math.round(inferenceMs),
      model, strategy: client.nativeBrief ? 'native' : client.detailedBrief ? 'detailed' : 'guided', prompts, transcript, text, error, ...scoreBrief(c,text,replies,premature) };
    await workspace.clear();
    results.push(result);
    options.onResult?.(result);
  }
  return results;
}
