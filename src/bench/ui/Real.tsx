// Says what the test is really running: the design's own program, real physics with the Bench in control, only how it moves, or nothing at all. It's always on show, and opens for the rest.
import type { Honest } from "../machine/honest";

/** How full the ring is goes with how much of the real thing is running. */
const Mark = ({ runs }: { runs: Honest["runs"] }) => <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><circle cx="8" cy="8" r="6.2" strokeDasharray={runs === "show" ? "2.4 2.5" : undefined} />{runs === "program" ? <circle cx="8" cy="8" r="3.4" fill="currentColor" stroke="none" /> : runs === "standin" ? <path d="M8 4.6a3.4 3.4 0 0 0 0 6.8z" fill="currentColor" stroke="none" /> : null}</svg>;
export function Real({ h }: { h: Honest }) {
  const top = <><Mark runs={h.runs} /><span><strong>{h.title}</strong>{h.says}</span></>;
  return h.rows.length ? <details className="u-real"><summary>{top}</summary><dl>{h.rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></details> : <p className="u-real">{top}</p>;
}
