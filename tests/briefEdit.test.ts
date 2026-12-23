import { describe, expect, it, vi } from 'vitest';
import { createDesignAgent } from '../src/agent/agent';
import { applyBriefEdits, extractMentions, formatBriefItems, isEditFeedback, parseBrief, parseEditResponse } from '../src/agent/briefEdit';
import { createWorkspace } from '../src/agent/workspace';
import type { LocalModelClient } from '../src/lib/localModel';

const SAMPLE_BRIEF = [
  '# Hallway Rover',
  '**DESIGN BRIEF · DRAFT**   /   Rev A   /   2026-12-01',
  '> Deliver letters in the hallway without bumping into people.',
  '**Review requested** — Confirm the demo, trade-off and hard limits before PRD research.',
  '## 01   Scope',
  '**First demo** — Deliver one envelope down a 10 m hallway.',
  '## 02   Operating scenarios',
  '### SC-001 · First demonstration',
  'Deliver one envelope down a 10 m hallway.',
  '**Success** — The stated outcome is observable during the demo.',
  '## 03   Design boundaries',
  '**Resources** — Budget $300.',
  '**Stated constraints** — Must fit through a 60 cm doorway.',
  '**Risk to review** — Could the robot block the hallway?',
  '## 04   Candidate requirements',
  'Proposals for review, not verified results.',
  [
    '| Need | Scenario | Outcome | Priority / basis |',
    '| --- | --- | --- | --- |',
    '| NEED-001 | SC-001 | Deliver one envelope down a 10 m hallway. | Maker demo |',
    '| NEED-002 | SC-001 | Budget $300. | Maker note |',
  ].join('\n'),
  [
    '| Need | Measure |',
    '| --- | --- |',
    '| NEED-001 | Demonstrated as stated · pass/fail |',
    '| NEED-002 | Total build cost · pass/fail |',
  ].join('\n'),
  '**NEED-001 · Proposed check** — Record the hallway run and fail if the envelope drops.',
  '**NEED-002 · Proposed check** — Sum itemized costs and fail if over $300.',
  '## 05   Open decisions',
  '**Maker blocker** — Which limits are mandatory?',
  '**002-eng-prd · Research** — How should hallway obstacle clearance be measured?',
].join('\n\n');

describe('extractMentions & isEditFeedback', () => {
  it('extracts existing @files and flags missing @filenames separately', () => {
    const res = extractMentions('@brief.md change budget to $450 and compare with @missing.md', ['brief.md', 'notes.md']);
    expect(res.files).toEqual(['brief.md']);
    expect(res.missing).toEqual(['missing.md']);
    expect(res.feedback).toBe('change budget to $450 and compare with');
  });

  it('distinguishes edit feedback from read-only questions', () => {
    expect(isEditFeedback('raise the budget to $450')).toBe(true);
    expect(isEditFeedback('no stairs, indoors only')).toBe(true);
    expect(isEditFeedback('What is the current budget?')).toBe(false);
    expect(isEditFeedback('Summarize the open decisions?')).toBe(false);
  });
});

describe('parseBrief & applyBriefEdits', () => {
  it('parses a brief into numbered items and applies surgical edits while bumping Rev A -> Rev B', () => {
    const parsed = parseBrief(SAMPLE_BRIEF);
    const listing = formatBriefItems(parsed);
    expect(listing).toContain('[1] Title: Hallway Rover');
    expect(listing).toContain('NEED-001 (SC-001)');
    expect(listing).toContain('Resources: Budget $300.');

    const resourcesItem = parsed.items.find(it => it.label.endsWith('Resources'))!;
    const need2Item = parsed.items.find(it => it.needId === 'NEED-002')!;

    const applied = applyBriefEdits(
      SAMPLE_BRIEF,
      [
        { op: 'replace', id: resourcesItem.id, text: 'Budget $450.' },
        { op: 'replace', id: need2Item.id, outcome: 'Budget $450.', limit: '$450', check: 'Sum itemized costs and fail if over $450.' },
        { op: 'add', section: 'scope', label: 'Out of scope', text: 'No outdoor use or stairs.' },
      ],
      'Increase budget to $450 and exclude outdoor use or stairs.',
      '2026-12-21',
    );

    expect(applied.revision).toBe('Rev B');
    expect(applied.markdown).toContain('Rev B   /   2026-12-21');
    expect(applied.markdown).toContain('**Resources** — Budget $450.');
    expect(applied.markdown).toContain('**Out of scope** — No outdoor use or stairs.');
    expect(applied.markdown).toContain('| NEED-002 | Total build cost · pass/fail | $450 |');
    expect(applied.markdown).toContain('**NEED-002 · Proposed check** — Sum itemized costs and fail if over $450.');
    expect(applied.markdown).toContain('**Stated constraints** — Must fit through a 60 cm doorway.');
    expect(applied.markdown).toContain('| NEED-001 | SC-001 | Deliver one envelope down a 10 m hallway. | Maker demo |');
  });

  it('rejects invented numbers and unverified approval claims', () => {
    const parsed = parseBrief(SAMPLE_BRIEF);
    const resourcesItem = parsed.items.find(it => it.label.endsWith('Resources'))!;
    const bad = applyBriefEdits(
      SAMPLE_BRIEF,
      [
        { op: 'replace', id: resourcesItem.id, text: 'Budget $999 and certified safe.' },
      ],
      'Keep the budget tight.',
    );
    expect(bad.applied).toEqual([]);
    expect(bad.markdown).toBe(SAMPLE_BRIEF);
  });

  it('parses both JSON and line-command fallbacks from tiny models', () => {
    expect(parseEditResponse('```json\n{"summary":"Updated budget","edits":[{"op":"replace","id":5,"text":"Budget $450."}]}\n```')).toEqual({
      summary: 'Updated budget',
      edits: [{ op: 'replace', id: 5, text: 'Budget $450.' }],
    });
    expect(parseEditResponse('REPLACE 5: Budget $450.\nADD scope | Out of scope: No stairs.\nDELETE 7')).toEqual({
      edits: [
        { op: 'replace', id: 5, text: 'Budget $450.' },
        { op: 'add', section: 'scope', label: 'Out of scope', text: 'No stairs.' },
        { op: 'delete', id: 7 },
      ],
    });
  });
});

describe('agent @brief.md editing flow', () => {
  it('edits an @-referenced brief in place via write_file and reports the revision', async () => {
    const workspace = createWorkspace();
    await workspace.write('brief.md', SAMPLE_BRIEF);
    const parsed = parseBrief(SAMPLE_BRIEF);
    const resourcesId = parsed.items.find(it => it.label.endsWith('Resources'))!.id;

    const stream = vi.fn(async () => JSON.stringify({
      summary: 'Raised the budget to $450.',
      edits: [{ op: 'replace', id: resourcesId, text: 'Budget $450.' }],
    }));
    const { agent, beginPrompt } = createDesignAgent({ stream } as unknown as LocalModelClient, workspace, 'Hallway Rover');
    beginPrompt();
    await agent.prompt('@brief.md increase the budget to $450');

    const updated = (await workspace.read('brief.md'))?.content ?? '';
    expect(updated).toContain('**Resources** — Budget $450.');
    expect(updated).toContain('Rev B');
    expect(updated).toContain('Must fit through a 60 cm doorway.');
    const lastMsg = agent.state.messages.at(-1);
    const text = lastMsg && 'content' in lastMsg && Array.isArray(lastMsg.content)
      ? lastMsg.content.map(b => ('text' in b ? b.text : '')).join('')
      : '';
    expect(text).toContain('Updated brief.md (Rev B)');
    expect(text).toContain('Raised the budget to $450.');
  });

  it('asks a clarifying question without modifying the brief when feedback is ambiguous', async () => {
    const workspace = createWorkspace();
    await workspace.write('brief.md', SAMPLE_BRIEF);
    const stream = vi.fn(async () => JSON.stringify({ question: 'Which budget limit should replace $300?' }));
    const { agent, beginPrompt } = createDesignAgent({ stream } as unknown as LocalModelClient, workspace, 'Hallway Rover');
    beginPrompt();
    await agent.prompt('@brief.md change the budget');

    expect((await workspace.read('brief.md'))?.content).toBe(SAMPLE_BRIEF);
    const lastMsg = agent.state.messages.at(-1);
    const text = lastMsg && 'content' in lastMsg && Array.isArray(lastMsg.content)
      ? lastMsg.content.map(b => ('text' in b ? b.text : '')).join('')
      : '';
    expect(text).toBe('Which budget limit should replace $300?');
  });

  it('answers read-only questions about @brief.md without overwriting the file', async () => {
    const workspace = createWorkspace();
    await workspace.write('brief.md', SAMPLE_BRIEF);
    const stream = vi.fn(async (_type: string, turns: { role: string; content: string }[]) => {
      void turns;
      return 'The current budget in brief.md is $300.';
    });
    const { agent, beginPrompt } = createDesignAgent({ stream } as unknown as LocalModelClient, workspace, 'Hallway Rover');
    beginPrompt();
    await agent.prompt('@brief.md what is the current budget?');

    expect((await workspace.read('brief.md'))?.content).toBe(SAMPLE_BRIEF);
    const promptTurns = stream.mock.calls[0][1];
    expect(promptTurns.at(-1)?.content).toContain('<referenced_file path="brief.md">');
  });

  it('reports missing @filenames without calling the model', async () => {
    const workspace = createWorkspace();
    const stream = vi.fn(async () => 'should not run');
    const { agent, beginPrompt } = createDesignAgent({ stream } as unknown as LocalModelClient, workspace, 'Hallway Rover');
    beginPrompt();
    await agent.prompt('@missing.md update the budget to $500');

    expect(stream).not.toHaveBeenCalled();
    const lastMsg = agent.state.messages.at(-1);
    const text = lastMsg && 'content' in lastMsg && Array.isArray(lastMsg.content)
      ? lastMsg.content.map(b => ('text' in b ? b.text : '')).join('')
      : '';
    expect(text).toContain('@missing.md');
  });
});
