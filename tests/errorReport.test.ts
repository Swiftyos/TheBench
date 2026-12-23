import { expect, it } from 'vitest';
import { captureDiagnostics, trace, type Diagnostic } from '../src/agent/diagnostics';
import { reportHistory } from '../src/lib/errorReport';

it('limits debug history and excludes successful file bodies and credentials', () => {
  const events: Diagnostic[] = [];
  const detach = captureDiagnostics(events);
  for (let i = 0; i < 205; i++) trace('turn', { i, message: 'Bearer dummy-private' });
  detach();
  trace('different chat', {});
  const report = reportHistory(Array.from({ length: 33 }, () => ({
    id: 'id', role: 'user', text: 'try again api_key=dummy-private', streaming: false,
    tools: [{ id: 'a', name: 'read_file', summary: 'brief.md', state: 'done', output: 'private workspace contents' }],
  })), events);
  expect(report.messages).toHaveLength(32);
  expect(report.earlierMessagesOmitted).toBe(1);
  expect(report.events).toHaveLength(200);
  expect(report.events[0].details.i).toBe(5);
  expect(JSON.stringify(report)).not.toMatch(/private|different chat/);
});
