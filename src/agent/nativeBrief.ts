import type { LocalModelClient } from '../lib/localModel';

const fields = ['scene', 'outcome', 'measure', 'check', 'faultScene', 'faultMeasure', 'faultCheck', 'trade', 'risk', 'research', 'blocker'] as const;
type Review = Record<typeof fields[number], string>;

export async function nativeReview(client: LocalModelClient, notes: string, exchanges: string[], signal?: AbortSignal) {
  const response = await client.stream('generate', [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: JSON.stringify({ makerNotes: notes, context: exchanges }) },
  ], { nativeBrief: true, maxNewTokens: 2048, signal });
  signal?.throwIfAborted();
  const json = response.split('</think>').at(-1)!.trim().replace(/^```(?:json)?\s*|\s*```$/gi, '');
  let review: Review;
  try { review = JSON.parse(json); }
  catch { throw Error('Incomplete engineering review. Retry to draft the brief.'); }
  const numbers: string[] = notes.match(/\d+(?:[.,]\d+)*/g) ?? [];
  for (const key of fields) {
    const value = review?.[key];
    if (typeof value !== 'string' || !value.trim() || value.length > 420 || /[<>|\r\n]|\b(approved|certified|verified|passed)\b/i.test(value) ||
        value.match(/\d+(?:[.,]\d+)*/g)?.some(n => !numbers.includes(n))) {
      throw Error('Invalid or unsupported engineering proposal: ' + key + '. Please retry.');
    }
  }
  return review;
}

const systemPrompt =
  'Engineering brief: act as a systems engineer reviewing a maker proposal before choosing parts. Prioritize physical fit, loads, power and exposure over software features. Infer the hardest hardware trade and design observable tests, not architecture. Only maker statements are facts, not interviewer suggestions. Preserve all prohibitions. Never invent numbers, thresholds, features, approvals or test results. Leave unknowns open. Return only a JSON object with these string fields, one short sentence each:\n' +
  'scene: concrete first demo sequence and conditions; outcome: observable success; measure: metric with units and direction or qualitative pass criterion; check: Record the project-specific observation under stated conditions and fail if a concrete failure occurs; faultScene: worst credible interruption framed as a simulation; faultMeasure: how to observe the required response; faultCheck: safe simulated test with Fail if condition or Define a safe response with maker if unspecified; trade: proposed trade-off as an unresolved choice; risk: specific safety question about this project; research: precise engineering question about what evidence to collect for the next phase; blocker: most important decision for the maker as a question.';
