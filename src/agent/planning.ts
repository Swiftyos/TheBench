import type { ChatTurn } from "../lib/localModel";

// Approximate 4096 tokens minus output and chat framing. Prioritise the actual
// request over tool results (also sent as user turns) and older conversation.
export function budget(turns: ChatTurn[], requestIndex: number, limit = 9400): ChatTurn[] {
  const kept = new Map<number, ChatTurn>();
  function take(i: number, cap: number) {
    if (kept.has(i) || !turns[i] || limit < 80) return;
    const size = Math.min(limit, cap);
    const { role, content } = turns[i];
    const tail = Math.floor(size * (i === 0 ? 0.55 : 0.25));
    const text = content.length <= size ? content : content.slice(0, size - tail - 16) + "\n…[truncated]\n" + content.slice(-tail);
    kept.set(i, { role, content: text });
    limit -= text.length;
  }
  take(0, 5400);
  take(requestIndex, 2100);
  for (let i = turns.length - 1; i > 0; i--) take(i, 2500);
  return [...kept].sort(([a], [b]) => a - b).map(([, turn]) => turn);
}
