import type { LocalModelClient } from '../lib/localModel';

const finish = 'Reply with your answer, “Draft design brief” to save, or “Cancel brief” to exit.';
export const activeInterview = (last: string) => last.endsWith(finish);
const prefix = 'Design brief interview · ';
export const questionText = (reply: string) => reply.split('\n')[0].replace(prefix, '');

export const needsClarification = (text: string) => /^(?:hu+h?|what|what do you mean|i don['’]?t (?:understand|get it)|(?:this |that |the )?(?:question )?(?:makes? no|doesn['’]?t make) (?:sense|snes|sens)|(?:can you )?(?:explain|rephrase)(?: that)?)[.!? ]*$/i.test(text.trim()) || /^\?+$/.test(text.trim());

type Card = { question: string; options: string[]; multiple: boolean };

function parseCard(raw: string): Card | undefined {
  const text = raw.split('</think>').at(-1)!.trim().replace(/^\x60{3}(?:json)?\s*|\s*\x60{3}$/gi, '');
  let value: unknown;
  try { value = JSON.parse(text); } catch { value = { question: text }; }
  if (!value || typeof value !== 'object') return;
  const { question, options, multiple } = value as Partial<Card>;
  if (typeof question !== 'string' || !/^[^?<>|\n\r]{9,280}\?$/.test(question.trim())) return;
  const seen = new Set<string>();
  const clean: string[] = [];
  if (Array.isArray(options)) for (const item of options) {
    if (typeof item !== 'string') continue;
    const label = item.trim();
    if (!/^[^<>|\n\r?]{1,90}$/.test(label) || /^(?:other|unsure|not sure(?: yet)?|(?:please )?(?:start|begin|write|save|generate|create|draft) (?:a |my |the )?(?:markdown )?(?:design brief|001-eng-brief)|cancel brief|write my own)\b/i.test(label)) continue;
    if (!seen.has(label.toLowerCase())) clean.push(label);
    seen.add(label.toLowerCase());
    if (clean.length === 6) break;
  }
  return { question: question.trim(), options: clean.length >= 2 ? clean : [], multiple: multiple === true };
}

// Keep the public question on line one. Persist suggestions alongside the
// message but never pass unselected options back as maker evidence.
export function interviewChoices(reply: string) {
  const card = parseCard(reply.split('\n')[1] ?? '');
  return card?.question === questionText(reply) ? card : { options: [], multiple: false };
}

// Demonstrations only: the same examples go to every project. Never render
// an example as a fallback or treat it as maker history.
const examples = [
  ["I want to make a small vehicle", "What terrain must the vehicle cross on its first run?"],
  ["I want to make a camera housing", "Which camera model are you making the housing for?"],
  ["I want to make a sign that displays train arrivals", "Where will the sign be mounted?"],
  ["I want to make a garden cart", "What will you need the cart to carry on a typical trip?"],
];
const demonstrations = examples.flatMap(([idea, question]) => [
  { role: 'user' as const, content: idea }, { role: 'assistant' as const, content: question },
]);
const instructions = 'Interview a hardware maker. Ask one short question about a real physical constraint, not software, screen content or features. Ask what they need, never what parts to use or how to design it. Do not assume extra features.';

// Classify the current build, not the product category or a future wish list.
// Reassess from maker evidence so later answers can expand or narrow the plan.
async function interviewPlan(client: LocalModelClient, answers: string[], count: number, signal?: AbortSignal) {
  const evidence = answers.join('\n');
  const scalePattern = /\b(?:one[- ]off|just for me|personal use|for myself|single prototype|production run|mass produc\w*|for sale|fleet|\d+ (?:units|copies|sites))\b/i;
  const scaleKnown = scalePattern.test(answers.slice(0, 2).join(' '));
  if (!count) return { fallback: client.nativeBrief ? undefined : 'Where must the first version fit or operate?', focus: 'Scope the first version. Ask about its physical setting, what it must fit or the load it must handle. For a device showing information ask where it must be mounted, never what to show.' };
  if (count === 1 && !scaleKnown) return { scale: true, focus: 'Ask who will use this first version. Contrast a private trial, everyday personal use and deployment to other people.' };
  const label = await client.stream('generate', [
    { role: 'system', content: 'Classify the current engineering scope from maker notes. A = simple physical fit or low-risk build. B = coupled physical constraints such as movement under load, power near moisture, heat in tight spaces, autonomous operation, significant failure consequences or production. Personal builds can be complex. Ignore software complexity. Judge the current version only. Answer A or B only.' },
    { role: 'user', content: 'A desk stand for my own tablet. One for home.' }, { role: 'assistant', content: 'A' },
    { role: 'user', content: 'A single prototype moving heavy loads automatically around people.' }, { role: 'assistant', content: 'B' },
    { role: 'user', content: 'A batch for public use across several sites.' }, { role: 'assistant', content: 'B' },
    { role: 'user', content: 'A personal indicator showing one reading at my desk.' }, { role: 'assistant', content: 'A' },
    { role: 'user', content: evidence },
  ], { binaryChoice: true, maxNewTokens: 1, signal });
  signal?.throwIfAborted();
  const depth = label.trim() === 'A' ? 'limited' : label.trim() === 'B' ? 'extended' : 'standard';
  const topics = [
    { focus: 'Ask what must fit in the space available or what it must physically carry. Do not ask for a maximum unless necessary.', fallback: 'What physical constraint most limits where it can fit or move?' },
    { focus: 'Ask about the toughest physical condition during use. Pick one relevant exposure such as moisture, heat, impact or glare.', fallback: 'What is the harshest condition the build must withstand?' },
    ...(depth === 'extended' ? [
      { focus: 'Ask what should happen if a physical function fails. Name one plausible failure without choosing parts.', fallback: 'What must stay safe if the hardware fails during use?' },
    ] : []),
    ...(depth !== 'limited' ? [{ focus: 'Ask about one real installation or fabrication limit, such as access to power, available tools or allowable weight.', fallback: 'What constraint would rule out an otherwise good design?' }] : []),
    { focus: 'Ask about a concrete physical performance test in the stated environment. What must still work under the hardest real condition?', fallback: 'What would prove the hardware works under the toughest conditions you expect?' },
  ];
  const index = count - 1 - Number(!scaleKnown);
  const topic = topics[index];
  return { done: !topic, fallback: topic?.fallback, focus: 'Interview depth: ' + depth + '. ' + topic?.focus + ' Use the maker’s actual setting. Ask for a need, not a prediction.' };
}

// A physical requirement can mention a screen or app (e.g. viewing distance).
// Reject feature discovery, not the device itself.
function softwareDetail(text: string) {
  if (/\b(?:readable|legible|glare|viewing|lighting|brightness|distance|clearance|mounted|power|weight|fit|wide|tall)\b/i.test(text)) return false;
  return /\b(?:software|cloud server|internet|apps?|apis?|user interface|ui|data source|data format|screen layout|notifications?|updates?|widgets?|dashboard|content|programming language|framework|features?)\b|\bwhat\b.*\b(?:show|display|render|information|data)\b|\bwhich\b.*\b(?:information|data|to display|to show)\b/i.test(text);
}

function repeated(question: string, previous: string[]) {
  const words = (value: string) => new Set(value.toLowerCase().match(/[a-z0-9]+/g)?.filter(w => !/^(the|a|an|what|which|how|your|you|it|would|will|should|do|does|is|to|need|for|of)$/.test(w)));
  const next = words(question);
  return previous.some(asked => {
    if (asked.toLowerCase() === question.toLowerCase()) return true;
    const old = words(asked);
    return next.size >= 2 && [...next].filter(w => old.has(w)).length / Math.max(next.size, old.size) >= 0.8;
  });
}

export async function interviewTurn(client: LocalModelClient, project: string, answers: string[], previous: string[], signal?: AbortSignal) {
  const clarify = previous.length && needsClarification(answers.at(-1)!);
  const conversation = answers.map((maker, i) => ({ maker, asked: previous[i] }));
  if (project && project !== 'My workspace') conversation[0].maker += '\nProject: ' + project;
  const numbers = new Set(answers.join(' ').match(/\d+(?:[.,]\d+)*/g));
  const grounded = (text: string) => (text.match(/\d+(?:[.,]\d+)*/g) ?? []).every(n => numbers.has(n));
  const settings = { nativeBrief: client.nativeBrief, maxNewTokens: client.nativeBrief ? 768 : 180, signal };
  let fallback: Card | undefined;
  const history = conversation.flatMap(({ maker, asked }) => [
    { role: 'user' as const, content: maker },
    ...(asked ? [{ role: 'assistant' as const, content: asked }] : []),
  ]);
  const plan: { focus: string; scale?: boolean; done?: boolean; fallback?: string } = clarify ? { focus: 'Rephrase the last question more simply. Stay on the same topic.' }
    : await interviewPlan(client, answers, previous.length, signal);
  if (plan.done) return prefix + 'Ready for a draft. Add any final corrections or exclusions.\n\n' + finish;
  let retry = '';
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await client.stream('generate', [
      { role: 'system', content: instructions + ' ' + plan.focus },
      ...(!previous.length ? demonstrations : []),
      ...history.slice(0, -1),
      { role: 'user', content: history.at(-1)!.content + '\nInterviewer task: ' + plan.focus + ' Ask one short question. Do not repeat numbers.' + retry },
    ], settings);
    signal?.throwIfAborted();
    const card = parseCard(response.replace(/^(?:Engineer|Assistant|Maker):\s*/i, ''));
    retry = '\nAsk only about physical fit, loading or the installation environment.';
    if (!card || softwareDetail(card.question) || !grounded(card.question) || repeated(card.question, clarify ? previous.slice(0,-1) : previous) || previous.includes(card.question)) continue;
    if (/\b(?:sensors?|battery capacity|circuitry|safety features|mechanisms?|components?|algorithms?)\b/i.test(card.question) && !/\b(?:sensors?|battery|circuitry|mechanisms?|components?|algorithms?)\b/i.test(answers.join(' '))) continue;
    if (/\b\d/.test(card.question) && !clarify) continue;
    if (/\b(?:replace|replacing)\b/i.test(card.question) && !/replac/i.test(answers.join(' '))) continue;
    if (examples.some(([example]) => {
      const noun = example.split(' that ')[0].split(' ').at(-1)!;
      return card.question.toLowerCase().includes(noun) && !answers.join(' ').toLowerCase().includes(noun);
    })) continue;
    if (!previous.length && /existing .*model/i.test(card.question) && !/existing|model|fit/i.test(answers[0])) continue;
    if (plan.scale && !/\b(?:one[- ]off|who|prototype|personal|regular use|daily use|shared|how often|users|others|production|people|how many (?:units|copies))\b/i.test(card.question)) continue;
    if (/^(?:what|which) materials? should|^(?:what|which) [^?]*\b(?:should|would|will|do)\b[^?]*\b(?:use|choose|select|install)\?$/i.test(card.question)) {
      retry = '\nAsk where I will use it or what conditions it must work in. Do not ask me to pick parts.';
      continue;
    }
    if (examples.some(([,q]) => q === card.question) || /(?:what (?:mechanism|components)|type of battery|which sensors|physical features matter|stated use|what is the power source)/i.test(card.question)) continue;
    if (!attempt && !clarify && previous.length && /\b(?:maximum size|size of the|dimensions of the)\b/i.test(card.question)) {
      retry = '\nAsk what must remain accessible or unobstructed in use.';
      continue;
    }
    if (!attempt && !clarify && /^(?:what|which) (?:size|dimensions) .*?(?:should|do you need|do you want)/i.test(card.question)) {
      retry = '\nAsk me which existing item or model it must fit instead of asking me to design it.';
      continue;
    }
    card.options = card.options.filter(option => !/\d/.test(option) && !softwareDetail(option));
    if (card.options.length < 2) card.options = [];
    fallback = card;
    break;
  }
  const backup = plan.scale ? 'Who will use the first version, and how often?' : plan.fallback;
  if (!fallback && backup && !repeated(backup, previous)) fallback = { question: backup, options: [], multiple: false };
  // Exact identifiers and measurements should come from the maker, not a guessed menu.
  const precise = fallback && /^(?:which|what)\b[^?]*\b(?:model|maximum|minimum|serial number|dimensions)\b|^how (?:many|much|far|long|high|wide|heavy|tall|fast)\b/i.test(fallback.question);
  if (fallback && precise) fallback.options = [];
  if (fallback && !precise && !fallback.options.length) {
    const response = await client.stream('generate', [
      { role: 'system', content: 'Provide 3 to 5 plausible short answers to the user question for a survey. Each option must directly answer the question, not describe it. For WHERE give only locations. Focus on physical use; no software or screen content. No invented measurements, product numbers, questions or explanations. Use multiple true only if several answers can apply together. Return only JSON: {"options":["...","...","..."],"multiple":false}' },
      { role: 'user', content: plan.scale ? 'Question: ' + fallback.question + '\nWrite concise first-person answer choices for these different scales: a one-off trial by me, regular use by me, a shared build for a small group, many units for other users. No occupations or demographics.' : 'Maker project: ' + answers.join(' ') + '\nQuestion: ' + fallback.question },
    ], settings);
    signal?.throwIfAborted();
    try {
      const data = JSON.parse(response.split('</think>').at(-1)!.trim().replace(/^\x60{3}(?:json)?\s*|\s*\x60{3}$/gi, ''));
      const card = parseCard(JSON.stringify({ ...data, question: fallback.question }));
      if (card) {
        const options = card.options.filter(option => grounded(option) && !softwareDetail(option));
        fallback = { ...card, options: options.length >= 2 ? options : [] };
      }
    } catch { /* A usable question can still take a typed answer. */ }
  }
  if (fallback) return prefix + fallback.question + '\n' + JSON.stringify(fallback) + '\n\n' + finish;
  return prefix + 'I couldn’t generate a new question. Add details below or ask me to retry.' + '\n\n' + finish;
}
