// A question the model has for the person: tap an answer, type one, or leave it to the Bench.
import { useState } from "react";
import type { Quiz, Reply } from "../studio/quiz";
import { Card, cap } from "./bits";

export function Asks({ q, answer }: { q: Quiz; answer: (r: Reply) => void }) {
  const [on, setOn] = useState<string[]>([]),
    [own, setOwn] = useState(""),
    typed = own.trim(),
    send = () => answer({ picks: on, ...(typed ? { own: typed } : {}) });
  return (
    <Card title={q.says} line={q.many ? "Pick any that fit." : q.list.length > 1 ? "Pick one." : undefined} label="A question for you">
      <div className="u-quiz" role="group" aria-label={q.says}>
        {q.list.map((x) => (
          <button key={x.id} type="button" aria-pressed={q.many ? on.includes(x.id) : undefined} onClick={() => (q.many ? setOn((l) => (l.includes(x.id) ? l.filter((y) => y !== x.id) : [...l, x.id])) : answer({ picks: [x.id] }))}>
            {cap(x.says)}
          </button>
        ))}
        <input
          aria-label={q.own}
          /* The box is narrow, so there it's only what an answer looks like. */ placeholder={q.own.replace(/^.*?\blike: /, "Or your own: ")}
          value={own}
          maxLength={300}
          onChange={(e) => setOwn(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.nativeEvent.isComposing && typed) send();
          }}
        />
      </div>
      {(typed || on.length > 0) && (
        <button type="button" className="u-go" onClick={send}>
          Go on
        </button>
      )}
      <button type="button" className="u-quiet" onClick={() => answer(null)}>
        {q.skip ?? "You decide"}
      </button>
    </Card>
  );
}
