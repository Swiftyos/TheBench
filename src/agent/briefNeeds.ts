// Only a maker statement can become an outcome. The model proposes how
// to check it, not the requirement itself or an invented threshold.
export async function makerNeeds(facts: string[], demo: string, failure: string, exchanges: string[], mission: string,
  priorChecks: string[], propose: (action: string, basis: string) => Promise<string>) {
  const needs = [];
  const seen = new Set<string>();
  for (const fact of facts) {
    if (fact === demo || failure.includes(fact) || /^(?:i want to |we want to |not sure|unsure|skip|unknown|tbd)/i.test(fact)) continue;
    const exchange = exchanges.find(e => e.split('**Maker** — ')[1]?.split(/(?<=[.!?])\s+/).includes(fact));
    if (!exchange && !/\b(?:must|shall|required|needs? to|minimum|maximum|at least|no more than|within|without|never|cannot|budget|only)\b|^no\s|\d+\s*(?:mm|cm|kg|minutes?|hours?|seconds?)\b/i.test(fact)) continue;
    const key = fact.toLowerCase().replace(/[.!]+$/, '');
    if (seen.has(key)) continue;
    seen.add(key);
    const check = await propose('Write a proposed check for the final maker constraint. Start with Inspect, Measure, Compare or Record and include a failure condition.',
      mission + '\n' + (exchange?.split('  \n')[0] ?? '') + '\nMaker constraint: ' + fact);
    const usable = !priorChecks.includes(check) && /^(inspect|measure|compare|record|check|observe)\b/i.test(check) && /fail|reject|whether/i.test(check);
    if (usable) priorChecks.push(check);
    needs.push({ Outcome: fact, Priority: 'Maker note', Measure: 'Stated constraint · pass/fail', Target: 'TBD', Limit: 'TBD',
      Check: usable ? check : 'Record the observation and flag any conflict with the maker statement: ' + fact });
  }
  return needs;
}
