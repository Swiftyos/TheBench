import type { LocalModelClient } from '../lib/localModel';
import { parseBrief } from './briefEdit';
import type { searchWeb } from './research';

type Source = Awaited<ReturnType<typeof searchWeb>>[number];
const documentTerms = /\b(?:datasheets?|data sheets?|technical drawings?|mechanical drawings?|specifications?|manuals?|manufacturer|official|reference design)\b/i;
const ignore = /^(?:a|an|the|of|to|for|in|and|or|is|what|how|on|with|from|model|site|pdf|search|find|please|tbd|mm|cm)$/;
function terms(text: string) {
  return [...new Set(text.toLowerCase().replace(new RegExp(documentTerms, 'gi'), ' ').match(/[\p{L}\p{N}]+/gu)
    ?.filter(t => !ignore.test(t)).map(t => t.length > 4 ? t.replace(/s$/, '') : t))];
}

// Retrieval triage, not verification. Neither a matching domain nor a PDF proves authorship.
export function screenSources(query: string, hits: Source[], property?: string) {
  const keywords = terms(query);
  const technical = documentTerms.test(query);
  const required = property ? terms(property) : [];
  const identity = keywords.filter(t => !required.includes(t));
  const seen = new Set<string>();
  return hits.flatMap(hit => {
    const url = new URL(hit.url);
    const key = url.origin + url.pathname + url.search;
    const title = hit.title.split(' · Marginalia')[0];
    if (seen.has(key)) return [];
    const words = new Set(terms(title + ' ' + hit.snippet));
    const matches = keywords.filter(t => words.has(t));
    const doc = documentTerms.test(title + ' ' + hit.snippet) || /\.pdf$/i.test(url.pathname);
    if (keywords.length && matches.length < Math.ceil(keywords.length * 0.5)) return [];
    if (required.some(t => !words.has(t))) return [];
    if (property && (!identity.length || identity.filter(t => words.has(t)).length < Math.ceil(identity.length * 0.75))) return [];
    if (technical && (!doc || keywords.some(t => /\d/.test(t) && !words.has(t)))) return [];
    seen.add(key);
    const branded = matches.some(t => t.length >= 4 && url.hostname.split('.').includes(t));
    return [{ hit, score: matches.length + Number(doc) * 3 + Number(branded && doc) * 5 }];
  }).sort((a, b) => b.score - a.score).slice(0, 4).map(x => x.hit);
}

export function reviewRequested(feedback: string) {
  return /\b(?:TBDs?|unknowns?|missing values?|open questions?|placeholders?)\b/i.test(feedback)
    && !/\d|\b(?:remove|delete|hide|replace with)\b/i.test(feedback);
}

export function openItems(markdown: string) {
  const items = parseBrief(markdown).items;
  const gaps = items.filter(i => /\b(?:tbd|unknown|to be determined)\b/i.test(i.text));
  return gaps.length ? gaps : items.filter(i => i.section === 'decisions' && /\?|blocker|research/i.test(i.label + i.text));
}

// One constrained public lookup. The model can propose keywords, never tools or edits.
export async function planLookup(client: LocalModelClient, markdown: string, gap: string, signal?: AbortSignal) {
  const context = parseBrief(markdown).items.filter(i => ['title', 'quote'].includes(i.kind) || i.section === 'scope')
    .map(i => i.text).join(' ').slice(0, 600);
  const property = gap.replace(/^[a-z]+ \/ /i, '').replace(/\b(?:TBD|unknown|to be determined)\b/gi, '').replace(/[:—–\s-]+$/, '').trim();
  if (!context || !/^[\p{L}\p{N} .()+_-]{3,64}$/u.test(property) ||
      /\b(?:budget|preference|target|deadline|maker|trade.off|goal|priority)\b/i.test(property)) return;
  const raw = await client.stream('generate', [
    { role: 'system', content: 'Extract the name of the product, material or standard from the notes for a reference lookup. Copy its full name and model or version exactly. Exclude project descriptors. Output only the name, no commentary. If none is named output ASK.' },
    { role: 'user', content: 'Notes: ' + context + '\nMissing property: ' + property },
  ], { signal, maxNewTokens: 40 });
  signal?.throwIfAborted();
  const subject = raw.trim().replace(/^['"]|['".]$/g, '');
  if (!/^[\p{L}\p{N} .+_-]{3,76}$/u.test(subject) || !context.toLowerCase().includes(subject.toLowerCase()) ||
      /\b(?:ask|private|secret|password|token|key)\b/i.test(subject + ' ' + property)) return;
  return { query: subject + ' ' + property + ' specifications', property };
}

export function reviewSummary(path: string, gaps: string[], sources: Source[], attempted: boolean) {
  const intro = 'No changes to ' + path + '. ';
  if (!gaps.length) return intro + 'I found no explicit TBDs or open questions. Which section should I check?';
  const status = sources.length ? 'Candidate excerpts for review, not verified specifications:\n' +
    sources.slice(0, 2).map((s, i) => '[' + (i + 1) + '] ' + (s.snippet || s.title)).join('\n')
    : attempted ? 'I couldn’t verify the first item from the search. No further searches ran.' : 'I need a maker decision or a more specific subject or source.';
  return intro + gaps.length + (gaps.length === 1 ? ' open item:' : ' open items:') + '\n' + gaps.slice(0, 5).map((gap, i) => (i + 1) + '. ' + gap).join('\n') +
    '\n\n' + status + '\n\nFor item 1, what value or constraint should I use? To update the brief, reply with @' + path + ' and the field and value. For a specification, include the units, source and revision.';
}
