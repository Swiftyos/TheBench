import { expect, it, vi } from 'vitest';
import { createDesignAgent } from '../src/agent/agent';
import { createWorkspace } from '../src/agent/workspace';
import type { LocalModelClient } from '../src/lib/localModel';

function setup(replies: string[], routeIdea?: (request: string) => Promise<boolean>) {
  const workspace = createWorkspace();
  const stream = vi.fn(async () => replies.shift() ?? '');
  const { agent, beginPrompt } = createDesignAgent({ stream, routeIdea } as unknown as LocalModelClient, workspace, 'Rover · $300');
  const send = async (text: string) => { beginPrompt(); await agent.prompt(text); };
  return { workspace, stream, send, agent };
}

it('keeps a descriptive maker request and decimal dimensions in the interview without tool calls', async () => {
  const { workspace, stream, send, agent } = setup(['How wide should the mirror be?', 'What kind of display should the mirror screen use?', 'Where will the mirror hang?', '{}']);
  const idea = 'I want to make a mirror screen that shows the weather';
  for (const turn of [idea, '0.8m by 0.6m']) {
    await send(turn);
    expect(agent.state.messages.at(-1)).toMatchObject({ content: [{ type: 'text', text: expect.stringMatching(/^Design brief interview · .*\?/) }] });
    expect(await workspace.list()).toEqual([]);
  }
  expect(JSON.stringify(stream.mock.calls[1])).toContain(idea);
  expect(JSON.stringify(stream.mock.calls[1])).toContain('0.8m by 0.6m');
});

it('interviews before writing, rejects invented costs and preserves the reviewed draft', async () => {
  const { workspace, stream, send } = setup([
    'What will you demonstrate?', '{}', 'Who will use it?', '{}', 'Record the $999 cost.', 'Could the robot block the hallway?', 'How should the delivery be measured?',
  ]);
  await send('Start a design brief interview.');
  await send('Deliver letters in the hallway.');
  expect(await workspace.list()).toEqual([]);
  await send('Draft design brief');
  const content = (await workspace.read('brief.md'))?.content;
  expect(content).toContain('NEED-001 | SC-001');
  expect(content).toContain('$300');
  expect(content).not.toContain('$999');
  expect(content).not.toMatch(/\bTBD\b|\*\*Later\*\*|\| Target \|/);
  expect(content).toContain('Maker blocker');
  expect(JSON.stringify(stream.mock.calls)).toContain('Deliver letters');
  await send('Draft design brief');
  expect(stream).toHaveBeenCalledTimes(7);
  expect((await workspace.read('brief.md'))?.content).toBe(content);
});

it('never dispatches tool markup or saves an incomplete response', async () => {
  const { workspace, send } = setup(['<tool name="write_file" path="bad.md">junk</tool>', '<think>']);
  await send('Draft a design brief for a robot');
  expect(await workspace.list()).toEqual([]);
});

it('retains the context for a terse engineering answer without asserting a target', async () => {
  const { workspace, send } = setup(['What should the drone do?', '{}', 'Who will fly it?', '{}', 'B', 'How far could the drone drift from its mark?', '{}', 'B', 'What duration matters?', '{}', 'Record the hover and fail if it leaves the mark.',
    'Could the drone drift outside the area?', 'How should hover drift be measured?']);
  await send('I want to make a drone');
  await send('Hover indoors. On signal loss land.');
  await send('My team.');
  await send('Within 10 cm.');
  await send('Draft design brief');
  const text = (await workspace.read('brief.md'))?.content;
  expect(text).toMatch(/Asked\*\* — How far could the drone drift[^?]+\?\s+\*\*Maker\*\* — Within 10 cm\./);
  expect(text).not.toContain('Target 10 cm');
});

it('excludes confused replies from the brief and preserves the clarified question', async () => {
  const { send, workspace } = setup(['Which ports matter?', '{}', 'What do you need to connect?', '{}', 'Can you reach the USB sockets with the lid closed?', '{}', 'Where will the case go?', '{}', 'Record the fit and fail if the ports are blocked.', 'Could the case obstruct the board?', 'How should port clearance be measured?']);
  for (const text of ['I want to make a Raspberry Pi 5 case', 'this question makes no snes', 'hu', 'Yes, both USB ports', 'Draft design brief']) await send(text);
  const draft = (await workspace.read('brief.md'))?.content;
  expect(draft).not.toMatch(/snes|\bhu\b/);
  expect(draft).toMatch(/reach the USB sockets[^?]+\?\s+\*\*Maker\*\* — Yes, both USB ports/);
});

it('classifies an unfamiliar opener once and keeps answers and draft commands out of the router', async () => {
  const route = vi.fn().mockResolvedValue(true);
  const { workspace, send } = setup(['How wide should it be?', 'Where will it hang?', '{}', 'Record the weather displayed and compare it with the forecast.', 'Could the displayed weather be outdated?', 'How should forecast freshness be checked?'], route);
  await send('A mirror that shows weather forecasts');
  await send('0.8m by 0.6m');
  expect(await workspace.list()).toEqual([]);
  await send('Draft design brief');
  expect(route).toHaveBeenCalledTimes(1);
  const draft = (await workspace.read('brief.md'))?.content;
  expect(draft).toContain('A mirror that shows weather forecasts');
  expect(draft).toContain('0.8m by 0.6m');
});


it.each(['mirror-brief.md', 'Save as mirror-brief.md', 'Change the name to mirror-brief.md', 'Draft design brief in mirror-brief.md'])('keeps the structured draft and interview on filename retry: %s', async filename => {
  const { workspace, send } = setup(['Where must it be mounted?', '{}', 'Who will use it?', '{}',
    'Record the fit and fail if the frame overhangs.', 'Could the mounting slip?', 'How should clearance be measured?']);
  await workspace.write('brief.md', '# Raspberry Pi case');
  await send('I want to make a mirror that shows the weather');
  await send('Bathroom wall, 0.8m by 0.6m');
  await send('Draft design brief');
  await send(filename);
  const text = (await workspace.read('mirror-brief.md'))?.content;
  expect(text).toContain('**DESIGN BRIEF · DRAFT**');
  expect(text).toContain('## 05   Open decisions');
  expect(text).toContain('NEED-001 | SC-001');
  expect(text).toContain('Bathroom wall, 0.8m by 0.6m');
  expect(text).not.toContain('**First demo** — Bathroom wall');
  expect(text).toContain('Where must it be mounted?');
  expect(text).not.toMatch(/mirror-brief.md|Raspberry Pi/);
  expect((await workspace.read('brief.md'))?.content).toBe('# Raspberry Pi case');
});
