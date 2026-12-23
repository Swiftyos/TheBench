import type { LocalModelClient } from '../lib/localModel';

export type MentionResult = {
  files: string[];
  missing: string[];
  feedback: string;
};

const FILE_EXT = /\.(?:md|markdown|html?|csv|json|svg|txt|scad)$/i;

/** Find @filename references in a user prompt against existing workspace files. */
export function extractMentions(request: string, workspacePaths: string[]): MentionResult {
  const byLower = new Map(workspacePaths.map(p => [p.toLowerCase(), p]));
  const files: string[] = [];
  const missing: string[] = [];
  const seen = new Set<string>();
  const pattern = /(^|\s)@([\w./-]+?)(?=[,.;:!?)]*(?:\s|$))/g;
  const cleaned = request.replace(pattern, (full, lead: string, raw: string) => {
    const exact = byLower.get(raw.toLowerCase());
    if (exact) {
      if (!seen.has(exact)) { seen.add(exact); files.push(exact); }
      return lead;
    }
    if (FILE_EXT.test(raw)) {
      if (!seen.has(raw.toLowerCase())) { seen.add(raw.toLowerCase()); missing.push(raw); }
      return lead;
    }
    return full;
  });
  const feedback = cleaned.replace(/^[,.:;\s-]+/, '').replace(/\s+/g, ' ').trim();
  return { files, missing, feedback };
}

const EDIT_VERBS = /\b(?:change|update|edit|revise|modify|add|remove|delete|drop|replace|set|make|fix|keep|move|rename|bump|lower|raise|increase|decrease|expand|shorten|simplify|clarify|rewrite|include|exclude|require|limit|cap|switch|use|instead|actually|should be|must be|needs? to|no longer|don['’]t|do not)\b/i;

/** Distinguish edit feedback from a pure read-only question about a referenced file. */
export function isEditFeedback(feedback: string): boolean {
  const trimmed = feedback.trim();
  if (!trimmed) return false;
  if (EDIT_VERBS.test(trimmed)) return true;
  if (trimmed.endsWith('?') && /^(?:what|which|who|where|when|why|how|is|are|does|do|can|could|would|should|list|show|tell|explain|summarize)\b/i.test(trimmed)) {
    return false;
  }
  return true;
}

export type SectionKey = 'scope' | 'scenarios' | 'boundaries' | 'requirements' | 'decisions' | 'other';

function classifySection(heading: string): SectionKey {
  const h = heading.toLowerCase();
  if (/\bscope\b/.test(h)) return 'scope';
  if (/\bscenario/.test(h)) return 'scenarios';
  if (/\b(?:boundar|constraint|limit|design)/.test(h)) return 'boundaries';
  if (/\b(?:requirement|need)/.test(h)) return 'requirements';
  if (/\b(?:decision|open|research|blocker)/.test(h)) return 'decisions';
  return 'other';
}

export function normalizeSection(raw: string | undefined): SectionKey {
  const s = String(raw ?? '').trim().toLowerCase();
  if (/^(?:scope|overview|demo)/.test(s)) return 'scope';
  if (/^(?:scenario|sc-|operation)/.test(s)) return 'scenarios';
  if (/^(?:boundar|constraint|limit|resource|budget|trade|risk)/.test(s)) return 'boundaries';
  if (/^(?:requirement|need|metric|check|test)/.test(s)) return 'requirements';
  if (/^(?:decision|open|blocker|research|question)/.test(s)) return 'decisions';
  return 'boundaries';
}

type NeedRow = {
  id: string;
  scenario: string;
  outcome: string;
  priority: string;
  measure: string;
  target: string;
  limit: string;
  check: string;
};

type Block =
  | { type: 'raw'; text: string; section: SectionKey }
  | { type: 'rev'; prefix: string; rev: string; date: string; section: SectionKey }
  | { type: 'title'; itemId: number; text: string; section: SectionKey }
  | { type: 'quote'; itemId: number; text: string; section: SectionKey }
  | { type: 'field'; itemId: number; label: string; text: string; section: SectionKey; deleted?: boolean }
  | { type: 'qa'; itemId: number; asked: string; maker: string; section: SectionKey; deleted?: boolean }
  | { type: 'paragraph'; itemId: number; label: string; text: string; section: SectionKey; deleted?: boolean }
  | { type: 'needs'; section: SectionKey; columns: ('Target' | 'Limit')[]; rows: (NeedRow & { itemId: number; deleted?: boolean })[] };

export type BriefItem = {
  id: number;
  kind: 'title' | 'quote' | 'field' | 'qa' | 'paragraph' | 'need';
  section: SectionKey;
  label: string;
  text: string;
  needId?: string;
};

export type ParsedBrief = {
  blocks: Block[];
  items: BriefItem[];
};

function parseTable(block: string): string[][] | null {
  const lines = block.trim().split('\n').map(l => l.trim());
  if (lines.length < 2 || !lines[0].startsWith('|') || !/^\|[\s|:-]+\|$/.test(lines[1])) return null;
  const split = (line: string) => line.replace(/^\|\s*|\s*\|$/g, '').split('|').map(c => c.trim());
  return [split(lines[0]), ...lines.slice(2).filter(l => l.startsWith('|')).map(split)];
}

/** Parse a Markdown design brief into numbered editable items while preserving structure. */
export function parseBrief(markdown: string): ParsedBrief {
  const rawBlocks = markdown.replace(/\r\n?/g, '\n').trim().split(/\n{2,}/);
  const blocks: Block[] = [];
  const items: BriefItem[] = [];
  let section: SectionKey = 'scope';
  let scenarioLabel = '';
  let nextId = 1;

  // Pre-scan candidate requirement tables and checks so each NEED-NNN becomes one logical item.
  const needMap = new Map<string, NeedRow>();
  const needOrder: string[] = [];
  const consumed = new Set<number>();
  let needBlockAnchor = -1;
  const extraCols: ('Target' | 'Limit')[] = [];

  for (let i = 0; i < rawBlocks.length; i++) {
    const b = rawBlocks[i].trim();
    const table = parseTable(b);
    if (table) {
      const headers = table[0].map(h => h.toLowerCase());
      if (headers[0] === 'need' && headers.includes('outcome')) {
        if (needBlockAnchor < 0) needBlockAnchor = i;
        consumed.add(i);
        const sIdx = headers.indexOf('scenario');
        const oIdx = headers.indexOf('outcome');
        const pIdx = headers.findIndex(h => h.startsWith('priority'));
        for (const r of table.slice(1)) {
          const id = r[0];
          if (!/^NEED-\d+$/i.test(id)) continue;
          if (!needMap.has(id)) {
            needOrder.push(id);
            needMap.set(id, { id, scenario: 'SC-001', outcome: '', priority: 'Maker note', measure: 'Demonstrated as stated · pass/fail', target: '—', limit: '—', check: '' });
          }
          const row = needMap.get(id)!;
          if (sIdx >= 0 && r[sIdx]) row.scenario = r[sIdx];
          if (oIdx >= 0 && r[oIdx]) row.outcome = r[oIdx];
          if (pIdx >= 0 && r[pIdx]) row.priority = r[pIdx];
        }
        continue;
      }
      if (headers[0] === 'need' && headers.includes('measure')) {
        if (needBlockAnchor < 0) needBlockAnchor = i;
        consumed.add(i);
        const mIdx = headers.indexOf('measure');
        const tIdx = headers.indexOf('target');
        const lIdx = headers.indexOf('limit');
        if (tIdx >= 0 && !extraCols.includes('Target')) extraCols.push('Target');
        if (lIdx >= 0 && !extraCols.includes('Limit')) extraCols.push('Limit');
        for (const r of table.slice(1)) {
          const id = r[0];
          if (!/^NEED-\d+$/i.test(id)) continue;
          if (!needMap.has(id)) {
            needOrder.push(id);
            needMap.set(id, { id, scenario: 'SC-001', outcome: '', priority: 'Maker note', measure: '', target: '—', limit: '—', check: '' });
          }
          const row = needMap.get(id)!;
          if (mIdx >= 0 && r[mIdx]) row.measure = r[mIdx];
          if (tIdx >= 0 && r[tIdx]) row.target = r[tIdx];
          if (lIdx >= 0 && r[lIdx]) row.limit = r[lIdx];
        }
        continue;
      }
    }
    const checkMatch = b.match(/^\*\*(NEED-\d+)\s*·\s*Proposed check\*\*\s*[—–-]\s*([\s\S]+)$/i);
    if (checkMatch && needMap.has(checkMatch[1].toUpperCase())) {
      consumed.add(i);
      needMap.get(checkMatch[1].toUpperCase())!.check = checkMatch[2].trim();
    }
  }

  for (let i = 0; i < rawBlocks.length; i++) {
    if (i === needBlockAnchor && needOrder.length) {
      const rows = needOrder.map(id => {
        const r = needMap.get(id)!;
        const itemId = nextId++;
        const parts = [`Outcome: ${r.outcome}`, `Measure: ${r.measure}`];
        if (r.target && r.target !== '—') parts.push(`Target: ${r.target}`);
        if (r.limit && r.limit !== '—') parts.push(`Limit: ${r.limit}`);
        if (r.check) parts.push(`Check: ${r.check}`);
        items.push({ id: itemId, kind: 'need', section: 'requirements', label: `${r.id} (${r.scenario})`, text: parts.join(' | '), needId: r.id });
        return { ...r, itemId };
      });
      blocks.push({ type: 'needs', section: 'requirements', columns: extraCols, rows });
      continue;
    }
    if (consumed.has(i)) continue;

    const b = rawBlocks[i].trim();
    if (!b) continue;

    const h2 = b.match(/^##\s+(.+)$/);
    if (h2) {
      section = classifySection(h2[1]);
      scenarioLabel = '';
      blocks.push({ type: 'raw', text: b, section });
      continue;
    }
    const h3 = b.match(/^###\s+(.+)$/);
    if (h3) {
      scenarioLabel = h3[1].split('·')[0].trim();
      blocks.push({ type: 'raw', text: b, section });
      continue;
    }
    const rev = b.match(/^(\*\*DESIGN BRIEF\s*·\s*[^*]+\*\*\s*\/\s*Rev\s+)([A-Z]+)(\s*\/\s*)(\d{4}-\d{2}-\d{2})$/);
    if (rev) {
      blocks.push({ type: 'rev', prefix: rev[1], rev: rev[2], date: rev[4], section });
      continue;
    }
    if (/^\*\*Review requested\*\*\s*[—–-]/i.test(b) || /^Proposals for review, not verified results\.?$/i.test(b)) {
      blocks.push({ type: 'raw', text: b, section });
      continue;
    }
    const h1 = b.match(/^#\s+(.+)$/);
    if (h1 && !items.some(it => it.kind === 'title')) {
      const itemId = nextId++;
      items.push({ id: itemId, kind: 'title', section, label: 'Title', text: h1[1].trim() });
      blocks.push({ type: 'title', itemId, text: h1[1].trim(), section });
      continue;
    }
    const quote = b.match(/^>\s*([\s\S]+)$/);
    if (quote && !items.some(it => it.kind === 'quote')) {
      const itemId = nextId++;
      const text = quote[1].replace(/^>\s*/gm, '').trim();
      items.push({ id: itemId, kind: 'quote', section, label: 'Mission', text });
      blocks.push({ type: 'quote', itemId, text, section });
      continue;
    }
    const qa = b.match(/^\*\*Asked\*\*\s*[—–-]\s*(.+?)\s*\n\*\*Maker\*\*\s*[—–-]\s*([\s\S]+)$/);
    if (qa) {
      const itemId = nextId++;
      const asked = qa[1].trim();
      const maker = qa[2].trim();
      items.push({ id: itemId, kind: 'qa', section, label: `Q&A: ${asked.slice(0, 60)}`, text: maker });
      blocks.push({ type: 'qa', itemId, asked, maker, section });
      continue;
    }
    const field = b.match(/^\*\*([^*\n]+)\*\*\s*[—–-]\s*([\s\S]+)$/);
    if (field) {
      const itemId = nextId++;
      const label = field[1].trim();
      const text = field[2].trim();
      const prefix = scenarioLabel ? `${scenarioLabel} / ` : section !== 'other' ? `${section} / ` : '';
      items.push({ id: itemId, kind: 'field', section, label: prefix + label, text });
      blocks.push({ type: 'field', itemId, label, text, section });
      continue;
    }
    // Plain paragraph or bullet list
    const itemId = nextId++;
    const label = scenarioLabel ? `${scenarioLabel} / Scene` : section !== 'other' ? `${section} / Note` : 'Paragraph';
    items.push({ id: itemId, kind: 'paragraph', section, label, text: b });
    blocks.push({ type: 'paragraph', itemId, label, text: b, section });
  }

  return { blocks, items };
}

export function formatBriefItems(parsed: ParsedBrief): string {
  return parsed.items.map(it => `[${it.id}] ${it.label}: ${it.text}`).join('\n');
}

export type BriefEditOp =
  | { op: 'replace'; id: number; text?: string; outcome?: string; measure?: string; target?: string; limit?: string; check?: string; priority?: string }
  | { op: 'add'; section?: string; label?: string; text?: string; outcome?: string; measure?: string; target?: string; limit?: string; check?: string }
  | { op: 'delete'; id: number };

export type ParsedEditResponse = {
  summary?: string;
  edits?: BriefEditOp[];
  question?: string;
};

function cleanModelOutput(raw: string): string {
  return raw.split('</think>').at(-1)!.trim().replace(/^```(?:json)?\s*|\s*```$/gi, '').trim();
}

function normalizeOp(entry: unknown): BriefEditOp | null {
  if (!entry || typeof entry !== 'object') return null;
  const e = entry as Record<string, unknown>;
  const rawOp = typeof e.op === 'string' ? e.op.trim().toLowerCase() : typeof e.action === 'string' ? e.action.trim().toLowerCase() : '';
  const id = typeof e.id === 'number' ? e.id : typeof e.id === 'string' && /^\d+$/.test(e.id.trim()) ? Number(e.id.trim()) : undefined;
  const str = (k: string) => typeof e[k] === 'string' ? (e[k] as string).trim() : undefined;

  if (rawOp === 'delete' || rawOp === 'remove' || (id !== undefined && e.text === '' && !str('outcome') && !str('measure') && !str('check'))) {
    return id !== undefined ? { op: 'delete', id } : null;
  }
  if (rawOp === 'add' || rawOp === 'insert' || rawOp === 'add_need' || (id === undefined && (str('text') || str('outcome')))) {
    const section = rawOp === 'add_need' ? 'requirements' : str('section');
    const text = str('text');
    const outcome = str('outcome');
    if (!text && !outcome) return null;
    return { op: 'add', section, label: str('label'), text, outcome, measure: str('measure'), target: str('target'), limit: str('limit'), check: str('check') };
  }
  if (id !== undefined) {
    const text = str('text') ?? str('value');
    const outcome = str('outcome');
    const measure = str('measure');
    const target = str('target');
    const limit = str('limit');
    const check = str('check');
    const priority = str('priority');
    if (!text && !outcome && !measure && !target && !limit && !check && !priority) return null;
    return { op: 'replace', id, text, outcome, measure, target, limit, check, priority };
  }
  return null;
}

/** Tolerantly parse JSON (or fallback line commands) from a small model. */
export function parseEditResponse(raw: string): ParsedEditResponse | null {
  const cleaned = cleanModelOutput(raw);
  if (!cleaned) return null;

  // Try JSON object or array extraction first.
  const candidates: string[] = [cleaned];
  const objStart = cleaned.indexOf('{');
  const objEnd = cleaned.lastIndexOf('}');
  if (objStart >= 0 && objEnd > objStart) candidates.push(cleaned.slice(objStart, objEnd + 1));
  const arrStart = cleaned.indexOf('[');
  const arrEnd = cleaned.lastIndexOf(']');
  if (arrStart >= 0 && arrEnd > arrStart) candidates.push(cleaned.slice(arrStart, arrEnd + 1));

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate);
      if (Array.isArray(parsed)) {
        const edits = parsed.map(normalizeOp).filter((x): x is BriefEditOp => !!x);
        if (edits.length) return { edits };
      } else if (parsed && typeof parsed === 'object') {
        const obj = parsed as Record<string, unknown>;
        if (typeof obj.question === 'string' && /^[^<>|\n\r]{6,260}\?$/.test(obj.question.trim())) {
          return { question: obj.question.trim() };
        }
        const list = Array.isArray(obj.edits) ? obj.edits : [obj];
        const edits = list.map(normalizeOp).filter((x): x is BriefEditOp => !!x);
        if (edits.length) {
          const summary = typeof obj.summary === 'string' ? obj.summary.trim() : undefined;
          return { summary, edits };
        }
      }
    } catch { /* try next candidate */ }
  }

  // Fallback line-based commands for tiny models that skip JSON.
  const edits: BriefEditOp[] = [];
  for (const line of cleaned.split('\n').map(l => l.trim()).filter(Boolean)) {
    const rep = line.match(/^REPLACE\s+\[?(\d+)\]?\s*[:\-]\s*(.+)$/i);
    if (rep) { edits.push({ op: 'replace', id: Number(rep[1]), text: rep[2].trim() }); continue; }
    const del = line.match(/^(?:DELETE|REMOVE)\s+\[?(\d+)\]?\s*$/i);
    if (del) { edits.push({ op: 'delete', id: Number(del[1]) }); continue; }
    const add = line.match(/^ADD\s+([a-z]+)\s*(?:\|\s*([^:]+?))?\s*[:\-]\s*(.+)$/i);
    if (add) { edits.push({ op: 'add', section: add[1].trim(), label: add[2]?.trim(), text: add[3].trim() }); continue; }
  }
  if (edits.length) return { edits };

  // Single plain clarifying question.
  if (/^[^<>|\n\r]{10,240}\?$/.test(cleaned)) return { question: cleaned };
  return null;
}

function bumpRevision(rev: string): string {
  const letters = rev.toUpperCase();
  if (!/^[A-Z]+$/.test(letters)) return rev;
  const chars = letters.split('');
  for (let i = chars.length - 1; i >= 0; i--) {
    if (chars[i] !== 'Z') {
      chars[i] = String.fromCharCode(chars[i].charCodeAt(0) + 1);
      return chars.join('');
    }
    chars[i] = 'A';
  }
  return 'A' + chars.join('');
}

const FORBIDDEN_CLAIMS = /\b(approved|certified|verified|passed)\b/i;

function sanitizeText(raw: string, allowedNumbers: Set<string>, allowedText: string, tableCell = false): string | null {
  const text = raw.trim().replace(/\r/g, '');
  if (!text || text.length > 600 || /[<>]/.test(text)) return null;
  const nums = text.match(/\d+(?:[.,]\d+)*/g) ?? [];
  if (nums.some(n => !allowedNumbers.has(n))) return null;
  const claim = text.match(FORBIDDEN_CLAIMS);
  if (claim && !new RegExp('\\b' + claim[1] + '\\b', 'i').test(allowedText)) return null;
  return tableCell ? text.replace(/\|/g, '/').replace(/\n+/g, ' ') : text;
}

function stripLeadingLabel(text: string, label: string): string {
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return text.replace(new RegExp('^\\*\\*' + escaped + '\\*\\*\\s*[—–:-]\\s*', 'i'), '')
    .replace(new RegExp('^' + escaped + '\\s*[—–:-]\\s*', 'i'), '')
    .trim();
}

function nextNeedId(rows: { id: string }[]): string {
  const max = rows.reduce((m, r) => Math.max(m, Number(r.id.replace(/\D/g, '')) || 0), 0);
  return 'NEED-' + String(max + 1).padStart(3, '0');
}

function serializeBrief(parsed: ParsedBrief): string {
  const out: string[] = [];
  for (const b of parsed.blocks) {
    if (b.type === 'raw') out.push(b.text);
    else if (b.type === 'rev') out.push(`${b.prefix}${b.rev}   /   ${b.date}`);
    else if (b.type === 'title') out.push('# ' + b.text);
    else if (b.type === 'quote') out.push('> ' + b.text);
    else if (b.type === 'field') { if (!b.deleted) out.push(`**${b.label}** — ${b.text}`); }
    else if (b.type === 'qa') { if (!b.deleted) out.push(`**Asked** — ${b.asked}  \n**Maker** — ${b.maker}`); }
    else if (b.type === 'paragraph') { if (!b.deleted) out.push(b.text); }
    else if (b.type === 'needs') {
      const active = b.rows.filter(r => !r.deleted);
      if (!active.length) continue;
      const cols = (['Target', 'Limit'] as const).filter(c =>
        b.columns.includes(c) || active.some(r => (c === 'Target' ? r.target : r.limit) && (c === 'Target' ? r.target : r.limit) !== '—')
      );
      const row = (cells: string[]) => '| ' + cells.join(' | ') + ' |';
      out.push([
        row(['Need', 'Scenario', 'Outcome', 'Priority / basis']),
        row(['---', '---', '---', '---']),
        ...active.map(r => row([r.id, r.scenario, r.outcome, r.priority])),
      ].join('\n'));
      out.push([
        row(['Need', 'Measure', ...cols]),
        row(Array(2 + cols.length).fill('---')),
        ...active.map(r => row([r.id, r.measure, ...cols.map(c => (c === 'Target' ? r.target : r.limit) || '—')])),
      ].join('\n'));
      for (const r of active) {
        if (r.check) out.push(`**${r.id} · Proposed check** — ${r.check}`);
      }
    }
  }
  return out.join('\n\n');
}

export type ApplyResult = {
  markdown: string;
  applied: string[];
  revision?: string;
};

/** Validate and apply structured edits to a parsed brief, bumping the draft revision if present. */
export function applyBriefEdits(originalMarkdown: string, edits: BriefEditOp[], feedback: string, today = new Date().toISOString().slice(0, 10)): ApplyResult {
  const parsed = parseBrief(originalMarkdown);
  const allowedText = originalMarkdown + '\n' + feedback;
  const allowedNumbers = new Set(allowedText.match(/\d+(?:[.,]\d+)*/g) ?? []);
  const applied: string[] = [];

  for (const edit of edits) {
    if (edit.op === 'delete') {
      for (const b of parsed.blocks) {
        if ((b.type === 'field' || b.type === 'qa' || b.type === 'paragraph') && b.itemId === edit.id && !b.deleted) {
          b.deleted = true;
          applied.push(`Removed ${b.type === 'field' ? b.label : b.type === 'qa' ? 'Q&A' : b.label}`);
          break;
        }
        if (b.type === 'needs') {
          const row = b.rows.find(r => r.itemId === edit.id && !r.deleted);
          if (row) {
            row.deleted = true;
            applied.push(`Removed ${row.id}`);
            break;
          }
        }
      }
      continue;
    }

    if (edit.op === 'replace') {
      for (const b of parsed.blocks) {
        if (b.type === 'title' && b.itemId === edit.id && edit.text) {
          const clean = sanitizeText(edit.text.replace(/^#+\s*/, ''), allowedNumbers, allowedText, true);
          if (clean && clean !== b.text) { b.text = clean; applied.push(`Updated title to "${clean}"`); }
          break;
        }
        if (b.type === 'quote' && b.itemId === edit.id && edit.text) {
          const clean = sanitizeText(edit.text.replace(/^>\s*/, ''), allowedNumbers, allowedText);
          if (clean && clean !== b.text) { b.text = clean; applied.push('Updated mission'); }
          break;
        }
        if (b.type === 'field' && b.itemId === edit.id && edit.text) {
          const clean = sanitizeText(stripLeadingLabel(edit.text, b.label), allowedNumbers, allowedText);
          if (clean && clean !== b.text) { b.text = clean; applied.push(`Updated ${b.label}`); }
          break;
        }
        if (b.type === 'qa' && b.itemId === edit.id && edit.text) {
          const clean = sanitizeText(stripLeadingLabel(edit.text, 'Maker'), allowedNumbers, allowedText);
          if (clean && clean !== b.maker) { b.maker = clean; applied.push('Updated maker answer'); }
          break;
        }
        if (b.type === 'paragraph' && b.itemId === edit.id && edit.text) {
          const clean = sanitizeText(edit.text, allowedNumbers, allowedText);
          if (clean && clean !== b.text) { b.text = clean; applied.push(`Updated ${b.label}`); }
          break;
        }
        if (b.type === 'needs') {
          const row = b.rows.find(r => r.itemId === edit.id && !r.deleted);
          if (!row) continue;
          let changed = false;
          const setField = (key: 'outcome' | 'measure' | 'target' | 'limit' | 'priority', val?: string) => {
            if (!val) return;
            const clean = sanitizeText(val, allowedNumbers, allowedText, true);
            if (clean && clean !== row[key]) { row[key] = clean; changed = true; }
          };
          setField('outcome', edit.outcome ?? edit.text);
          setField('measure', edit.measure);
          setField('target', edit.target);
          setField('limit', edit.limit);
          setField('priority', edit.priority);
          if (edit.check) {
            const clean = sanitizeText(edit.check, allowedNumbers, allowedText);
            if (clean && clean !== row.check) { row.check = clean; changed = true; }
          }
          if (changed) applied.push(`Updated ${row.id}`);
          break;
        }
      }
      continue;
    }

    if (edit.op === 'add') {
      const section = normalizeSection(edit.section);
      if (section === 'requirements') {
        const outcome = sanitizeText(edit.outcome ?? edit.text ?? '', allowedNumbers, allowedText, true);
        if (!outcome) continue;
        const measure = sanitizeText(edit.measure ?? '', allowedNumbers, allowedText, true) ?? 'Demonstrated as stated · pass/fail';
        const target = sanitizeText(edit.target ?? '', allowedNumbers, allowedText, true) ?? '—';
        const limit = sanitizeText(edit.limit ?? '', allowedNumbers, allowedText, true) ?? '—';
        const check = sanitizeText(edit.check ?? '', allowedNumbers, allowedText)
          ?? `Record the observation during the demo. Fail if the stated outcome is absent: ${outcome}`;
        let needsBlock = parsed.blocks.find((b): b is Extract<Block, { type: 'needs' }> => b.type === 'needs');
        if (!needsBlock) {
          needsBlock = { type: 'needs', section: 'requirements', columns: [], rows: [] };
          parsed.blocks.push(needsBlock);
        }
        const id = nextNeedId(needsBlock.rows);
        needsBlock.rows.push({
          id, itemId: -1, scenario: 'SC-001', outcome, priority: 'Maker feedback', measure, target, limit, check,
        });
        applied.push(`Added ${id}`);
      } else {
        const label = sanitizeText(edit.label || (section === 'boundaries' ? 'Stated constraints' : section === 'decisions' ? 'Open question' : 'Note'), allowedNumbers, allowedText, true);
        const text = sanitizeText(edit.text ?? edit.outcome ?? '', allowedNumbers, allowedText);
        if (!label || !text) continue;
        // If a field with the same label already exists in this section, append to it cleanly.
        const existing = parsed.blocks.find(
          (b): b is Extract<Block, { type: 'field' }> => b.type === 'field' && !b.deleted && b.section === section && b.label.toLowerCase() === label.toLowerCase()
        );
        if (existing) {
          if (!existing.text.includes(text)) {
            existing.text = existing.text.replace(/[.]?$/, '.') + ' ' + text;
            applied.push(`Updated ${existing.label}`);
          }
          continue;
        }
        // Insert at the end of the target section.
        let insertAt = -1;
        for (let i = 0; i < parsed.blocks.length; i++) {
          if (parsed.blocks[i].section === section) insertAt = i + 1;
        }
        const block: Block = { type: 'field', itemId: -1, label, text, section };
        if (insertAt >= 0) parsed.blocks.splice(insertAt, 0, block);
        else parsed.blocks.push(block);
        applied.push(`Added ${label}`);
      }
    }
  }

  if (!applied.length) return { markdown: originalMarkdown, applied: [] };

  let revision: string | undefined;
  const revBlock = parsed.blocks.find((b): b is Extract<Block, { type: 'rev' }> => b.type === 'rev');
  if (revBlock) {
    revBlock.rev = bumpRevision(revBlock.rev);
    revBlock.date = today;
    revision = 'Rev ' + revBlock.rev;
  }

  return { markdown: serializeBrief(parsed), applied, revision };
}

const EDIT_SYSTEM_PROMPT = [
  'You edit a numbered engineering design brief using the maker’s feedback.',
  'Only change what the maker asked for. Keep untouched items unchanged. Never invent numbers, parts, approvals or test results.',
  'Return ONLY JSON with no extra text:',
  '{"summary":"short sentence of what changed","edits":[...]}',
  'Allowed edits:',
  '- Update an item: {"op":"replace","id":3,"text":"new text"}',
  '- Update a NEED item: {"op":"replace","id":6,"outcome":"...","measure":"...","target":"...","limit":"...","check":"..."} (only changed fields)',
  '- Add to a section: {"op":"add","section":"scope|scenarios|boundaries|requirements|decisions","label":"Short label","text":"new text"}',
  '- Delete an item: {"op":"delete","id":5}',
  'If the feedback is unclear, return {"question":"one short clarifying question?"}.',
].join('\n');

export type EditBriefResult =
  | { kind: 'edited'; content: string; summary: string; revision?: string }
  | { kind: 'question'; question: string };

export async function editBrief(
  client: LocalModelClient,
  markdown: string,
  feedback: string,
  signal?: AbortSignal,
): Promise<EditBriefResult> {
  const parsed = parseBrief(markdown);
  if (!parsed.items.length) throw Error('This file has no editable brief sections.');
  const numbered = formatBriefItems(parsed);
  const userPrompt = `BRIEF ITEMS:\n${numbered}\n\nMAKER FEEDBACK:\n${feedback}`;
  const settings = { nativeBrief: client.nativeBrief, maxNewTokens: client.nativeBrief ? 768 : 320, signal };

  for (let attempt = 0; attempt < 2; attempt++) {
    const messages = [
      { role: 'system' as const, content: EDIT_SYSTEM_PROMPT },
      {
        role: 'user' as const,
        content: attempt === 0
          ? userPrompt
          : userPrompt + '\n\nReturn ONLY valid JSON like {"summary":"...","edits":[{"op":"replace","id":1,"text":"..."}]}.',
      },
    ];
    const raw = await client.stream('generate', messages, settings);
    signal?.throwIfAborted();
    const response = parseEditResponse(raw);
    if (!response) continue;
    if (response.question) return { kind: 'question', question: response.question };
    if (response.edits?.length) {
      const result = applyBriefEdits(markdown, response.edits, feedback);
      if (result.applied.length && result.markdown !== markdown) {
        const cleanSummary = response.summary && !/[<>]/.test(response.summary) && response.summary.length <= 240
          ? response.summary
          : result.applied.join('; ') + '.';
        return { kind: 'edited', content: result.markdown, summary: cleanSummary, revision: result.revision };
      }
    }
  }

  throw Error('Could not apply those edits to the brief. Try naming the exact section or value to change.');
}
