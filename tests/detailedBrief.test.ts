import { expect, it, vi } from 'vitest';
import { generateBrief } from '../src/agent/brief';
import { scoreBrief } from '../src/agent/briefEvals';
import type { LocalModelClient } from '../src/lib/localModel';

it('grounds proposed evidence in the demo, preserving maker units and rejecting invented thresholds', async () => {
  const replies = ['Record walking and fail if assistance is needed.', 'Could the dog slip?', 'How should runtime be measured?', 'Could the dog fall after 15 meters?', 'How can we keep the surface consistent?'];
  const stream = vi.fn(async () => replies.shift() ?? '');
  const client = { detailedBrief: true, stream } as unknown as LocalModelClient;
  const text = await generateBrief(client, 'Scout\nWalk a robot dog for 15 minutes. Runtime target 20 minutes, minimum 15 minutes. On radio loss stop moving.');
  expect(text).toContain('| 20 minutes | 15 minutes |');
  expect(text).not.toContain('15 meters');
  expect(text).toContain('keep the surface consistent');
  expect(text).toContain('On radio loss stop moving.');
  expect(text).toContain('simulation, not on live equipment');
});

it('uses model comparison proposals for previously unseen products', async () => {
  const replies = ['Record the sample and fail if it slips.', 'Could the sample crack?', 'How can we measure retention?', 'Compare retention with wet and dry samples.'];
  const client = { detailedBrief: true, stream: async () => replies.shift() ?? '' } as unknown as LocalModelClient;
  expect(await generateBrief(client, 'Glaze carousel\nShow the ceramic samples.')).toContain('Compare retention with wet and dry samples.');
});

it('links multiple fit checks to one enclosure scenario without inventing an interruption', async () => {
  const client = { stream: async () => 'Record the Raspberry Pi fit and fail if the lid presses on it.' } as unknown as LocalModelClient;
  const turns = ['I want to make a Raspberry Pi case', 'Raspberry Pi 5', 'USB, Ethernet', 'Heatsink', 'On a desk', 'Draft design brief'];
  const text = await generateBrief(client, ['My workspace', ...turns].join('\n'), undefined,
    turns.slice(1,-1).map(t => '**Asked** — What matters?  \n**Maker** — ' + t));
  const simple = await generateBrief(client, 'My workspace\nI want to make a Raspberry Pi case\nRaspberry Pi 5');
  expect(simple).not.toContain('NEED-002');
  expect(text).not.toMatch(/TBD|interruption|SC-002/i);
  expect(text).toContain('NEED-004 | SC-001');
  expect(text).toContain('NEED-004 · Proposed check');
  const result = scoreBrief({ name: 'Pi case', project: 'My workspace', turns, facts: [/Heatsink/] }, text, [], false);
  expect(result.scores.Traceability).toBe(100);
  expect(result.scores.Verification).toBe(100);
  expect(result.scores.Presentation).toBe(100);
});
