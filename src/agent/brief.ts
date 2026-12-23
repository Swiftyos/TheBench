import { makerNeeds } from './briefNeeds';
import { nativeReview } from './nativeBrief';
import skill from '../../.agents/skills/001-eng-brief/SKILL.md?raw';
import type { LocalModelClient } from '../lib/localModel';

import { activeInterview } from './briefInterview';
const testRule = skill.match(/^5\. (Propose candidate requirements[^.]+\.)/m)?.[1] ?? 'Propose observable tests.';


export function briefIntent(request: string, last: string) {
  const active = activeInterview(last);
  if (active && /^cancel brief[.!]?$/i.test(request)) return 'cancel';
  if (/^(?:please )?(?:start|begin) (?:a |the )?design brief(?: interview)?\b/i.test(request)) return 'start';
  if (/^(?:please )?(?:draft|write|save|generate|create) (?:a |the |my )?(?:markdown )?(?:design brief|001-eng-brief)\b/i.test(request)) return 'draft';
  if (active) return 'answer';
  if (idea(request)) return 'start';
}

function idea(text: string) {
  const match = text.trim().match(/^(?:i want to|i(?:'|’)d like to|we want to|let['’]s) (?:make|build|design|create) (?:an? |my own |our own )?([^!?\n]+?)[.!]?$/i);
  if (!match) return;
  // Classify the thing being made, not what it displays or interacts with.
  const subject = match[1].split(/\b(?:that|which)\b/i, 1)[0].trim();
  if (!subject || /\b(page|website|html|file|document|report|table|list|brief|app|image|code|script|presentation)\b/i.test(subject)) return;
  return match[1];
}

// The model proposes checks and questions. IDs, formatting, status and
// links belong to the workbench, never to the model's tool parser.
export async function generateBrief(client: LocalModelClient, notes: string, signal?: AbortSignal, exchanges: string[] = []) {
  if (notes.length > 5000) throw Error('Please condense the brief notes to 5,000 characters so no constraint gets dropped.');
  // Preserve the maker's actual words. Do not ask a small model to reconstruct
  // limits, prohibitions or priorities from memory while it proposes test ideas.
  const [project, ...turns] = notes.split('\n');
  const facts = [...project.split(' · ').slice(2), ...turns, project.split(' · ')[1] ?? '']
    .map(line => line.replace(/^(?:please )?(?:start|begin|draft|write|save|generate|create) (?:a |my |the )?(?:markdown )?(?:design brief|001-eng-brief)(?: interview)?(?: in [\w-]+\.md)?(?: for )?[. :]*\s*/i, ''))
    .flatMap(line => line.split(/(?<=[.!?])\s+/)).map(line => line.trim().replace(/[<>|]/g, '/')).filter(Boolean);
  const find = (pattern: RegExp) => facts.filter(f => pattern.test(f)).join(' ') || 'TBD';
  const opening = exchanges.length && !/^(?:please )?(?:start|begin)\b/i.test(turns[0] ?? '')
    ? facts.find(f => turns[0]?.replace(/[<>|]/g, '/').trim().startsWith(f)) : undefined;
  const demo = facts.find(f => !idea(f) && /\b(demo|demonstrate|show)\b/i.test(f)) ?? opening ?? facts.find(f => !idea(f) && !/^(?:not sure|skip|unsure)/i.test(f)) ?? facts[0];
  if (!demo) throw Error('Describe the user and the first demo before saving a brief.');
  const mission = facts.find(f => idea(f)) ?? facts.find(f => f !== demo && /\b(for |user|renter|club|reminder|student)/i.test(f) && !/\b(budget|cost)\b/i.test(f)) ?? demo;
  const failure = find(/\b(if |on .*loss|fails?|emergency|fault|shutdown|when .*lost)/i);
  const scope = {
    Project: (project.split(' · ')[0] === 'My workspace' ? idea(mission)?.replace(/^./, c => c.toUpperCase()) : project.split(' · ')[0])?.replace(/[<>|]/g, '/') || 'Design brief',
    Mission: mission === demo ? demo : mission.replace(/[.]$/, '') + ' — ' + demo, Demo: demo, Today: find(/\b(currently|today|workaround|instead of)\b/i),
    Later: find(/\b(later|eventually|future|next version)\b/i),
    Exclusions: find(/\b(no |never|without |exclude|forbidden|out of scope)/i),
  };
  const target = facts.join(' ').match(/\btarget(?: of| is)?\s+([^,;.]+)/i)?.[1];
  const minimum = facts.join(' ').match(/\bminimum(?: of| is)?\s+([^,;.]+)/i)?.[1];
  const trade = find(/\b(over |prioriti[sz]e|more important|prefer|rather than|drop )/i);
  const limits = {
    Resources: find(/\$|\b(budget|cost|tools?|printer|skills?|available|deadline|machining)\b/i),
    Limits: find(/\d+\s*(?:kg|minutes?|hours?|mm|cm|seconds?|m)\b|\b(must|only|never|cannot|maximum|minimum)\b/i), Trade: trade,
  };
  async function propose(action: string, basis: string, question = false) {
    const response = await client.stream('generate', [
      { role: 'system', content: 'Review physical hardware. Prioritize the hardest real fit, load, power or environmental constraint over software and display content. ' + testRule + '. Reply with ONE short sentence. No labels. No new numbers, parts or features.' },
      { role: 'user', content: 'Maker statement: ' + basis + '\n' + action },
    ], { maxNewTokens: 96, signal });
    signal?.throwIfAborted();
    const value = response.split('</think>').at(-1)!.trim().split(/\n|(?<=[.!?])\s+/)[0];
    const numbers: string[] = basis.match(/\d+(?:[.,]\d+)*/g) ?? [];
    if (/\b(completed|passed|achieved|successfully|confirmed|demonstrated|verified|specific hazard or failure mode)\b/i.test(value) || value.length < 12 || value.length > 320 || /[<>|]|\b(approved|certified|TBD)\b/i.test(value) ||
      !/[.!?]$/.test(value) || (question && !value.endsWith('?')) ||
      value.match(/\d+(?:[.,]\d+)*/g)?.some(n => !numbers.includes(n))) return 'TBD';
    return value;
  }
  const native = client.nativeBrief ? await nativeReview(client, notes, exchanges, signal) : undefined;
  const reviewBasis = scope.Mission + '\nMaker notes: ' + facts.filter(f => f !== demo && f !== mission).join(' ');
  const check = native?.check ?? await propose('Write a test instruction for a future observer. Use this sentence pattern: Record [observable behavior] and fail if [specific failure condition].', reviewBasis);
  let risk = native?.risk ?? await propose('What could go wrong in this situation? Ask the maker one concrete safety question about the object in the statement.', reviewBasis, true);
  if (!native && risk === 'TBD') risk = await propose('Write only one question starting with What if about a missed or incorrect outcome.', mission + ' ' + demo, true);
  let research = native?.research ?? await propose('Ask one specific engineering research question about how to measure this outcome. Do not ask about new features.', reviewBasis, true);
  if ([check, risk, research].every(value => value === 'TBD')) throw Error('No brief saved. The model returned no usable review suggestions. Please retry.');
  const a = {
    Scene: demo, Outcome: demo, Measure: target && minimum ? 'At least · ' + minimum : 'Demonstrated as stated · pass/fail',
    Target: target ?? 'TBD', Limit: minimum ?? 'TBD', Priority: trade === 'TBD' ? 'Maker demo' : trade,
    Check: check === 'TBD' ? 'Record the first demo and compare the observed behavior with the maker’s stated outcome.' : check,
  };
  const b = {
    Scene: failure === 'TBD' ? 'Consider an interruption during the first demonstration.' : failure,
    Outcome: failure === 'TBD' ? 'Agree on a safe response before testing' : failure, Measure: 'Required response observed · pass/fail', Target: 'TBD', Limit: failure,
    Priority: failure === 'TBD' ? 'Maker decision needed' : 'Maker failure condition',
    Check: failure === 'TBD' ? 'Define a safe response with the maker before specifying a fault test.' :
      'Review a simulated interruption. Fail if the following response is absent: ' + failure,
  };
  if (native) {
    a.Scene = native.scene;
    a.Outcome = native.outcome;
    a.Measure = native.measure;
    b.Scene = native.faultScene;
    b.Measure = native.faultMeasure;
    b.Check = native.faultCheck;
  }
  const details: string[] = [];
  if (!native && client.detailedBrief) {
    const basis = reviewBasis;
    const comparison = await propose('Propose one comparison trial for this product, starting with Compare. State what to observe.', basis);
    if (/^compare /i.test(comparison)) details.push('**Comparison trial** — ' + comparison);
    if (trade === 'TBD') {
      const proposed = await propose('Ask one practical question about competing maker priorities for this product.', basis, true);
      if (proposed !== 'TBD') details.push('**Proposed trade-off** — ' + proposed);
    }
    const context = basis;
    const confound = await propose('Ask one question starting with Could about a concrete way this test could look successful but miss a problem. No new specifications.', context, true);
    if (confound !== 'TBD' && !/\d/.test(confound) && confound !== risk) details.push('**Possible false pass** — ' + confound);
    const control = await propose('Ask one question starting with How about keeping a specific condition constant between trials for a fair comparison.', context, true);
    if (control !== 'TBD' && !/\d/.test(control) && control !== research) details.push('**Repeatability** — ' + control);
    if (failure !== 'TBD') {
      b.Scene = 'Replay the interruption in a simulation, not on live equipment. Compare the normal sequence with the same sequence interrupted just before completion.';
      b.Measure = 'Time from interruption to required response (s), final state and any unintended restart';
      b.Check = 'Mark the fault and response on the same timeline. Fail if the stated behavior is absent: ' + failure + ' Record what changes when the fault clears; do not assume automatic recovery.';
    }
  }
  const faultScenario = failure !== 'TBD' || !!native;
  const additional = await makerNeeds(facts, demo, failure, exchanges, scope.Mission, [a.Check, b.Check], propose);
  const cases = [a, ...(faultScenario ? [b] : []), ...additional];
  const need = (i: number) => 'NEED-' + String(i + 1).padStart(3, '0');
  const field = (label: string, value: string) => value === 'TBD' ? [] : ['**' + label + '** — ' + value];
  const columns = ['Target', 'Limit'] as const;
  const visible = columns.filter(key => cases.some(c => c[key] !== 'TBD' && c[key] !== c.Outcome));
  const row = (cells: string[]) => '| ' + cells.join(' | ') + ' |';
  const classified = [mission, demo, failure, ...Object.values(scope), ...Object.values(limits)];
  const extra = facts.filter(f => !classified.some(line => line.includes(f)));
  return [
    '# ' + scope.Project,
    '**DESIGN BRIEF · DRAFT**   /   Rev A   /   ' + new Date().toISOString().slice(0, 10),
    '> ' + scope.Mission,
    '**Review requested** — Confirm the demo, trade-off and hard limits before PRD research.',
    '## 01   Scope',
    ...field('Today', scope.Today), '**First demo** — ' + scope.Demo,
    ...field('Later', scope.Later), ...field('Out of scope', scope.Exclusions),
    '## 02   Operating scenarios',
    '### SC-001 · First demonstration', a.Scene, '**Success** — ' + (target ? 'Target ' + target + (minimum ? ' · Minimum ' + minimum : '') : 'The stated outcome is observable during the demo.'),
    ...(faultScenario ? ['### SC-002 · Interrupted operation', b.Scene, ...field('Safe response', failure === 'TBD' ? failure : 'Confirm the response before testing under supervision.')] : []),
    '## 03   Design boundaries',
    ...field('Resources', limits.Resources), ...field('Stated constraints', limits.Limits),
    ...(extra.length ? ['**Additional maker notes** — ' + extra.join(' ')] : []),
    ...exchanges, ...details,
    ...field('Trade-off', limits.Trade), ...(native ? ['**Proposed trade-off** — ' + native.trade] : []), '**Risk to review** — ' + (risk === 'TBD' ? 'What could cause harm during the demo?' : risk),
    '## 04   Candidate requirements',
    'Proposals for review, not verified results.',
    ['| Need | Scenario | Outcome | Priority / basis |', '| --- | --- | --- | --- |',
      ...cases.map((c,i) => '| ' + need(i) + ' | ' + (faultScenario && i === 1 ? 'SC-002' : 'SC-001') + ' | ' + c.Outcome + ' | ' + c.Priority + ' |')].join('\n'),
    [row(['Need', 'Measure', ...visible]), row(Array(2 + visible.length).fill('---')),
      ...cases.map((c,i) => row([need(i), c.Measure, ...visible.map(key => c[key] === 'TBD' ? '—' : c[key])]))].join('\n'),
    ...cases.map((c,i) => '**' + need(i) + ' · Proposed check** — ' + c.Check),
    '## 05   Open decisions', '**Maker blocker** — ' + (native?.blocker ?? 'Which limits are mandatory? Confirm the pass criteria before selecting a concept.'), '**002-eng-prd · Research** — ' + (research === 'TBD' ? 'What evidence would demonstrate the required performance under the stated conditions?' : research),
  ].join('\n\n');
}
