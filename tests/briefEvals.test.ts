import { expect, it, vi } from 'vitest';
import { cases, evaluateBriefs, scoreBrief } from '../src/agent/briefEvals';
import { briefIntent } from '../src/agent/brief';
import { interviewChoices, interviewTurn, questionText } from '../src/agent/briefInterview';
import type { LocalModelClient } from '../src/lib/localModel';

it('asks the model for an unfamiliar project and preserves only valid choices', async () => {
  const idea = 'I want to make a folding kayak cradle';
  expect(briefIntent(idea, '')).toBe('start');
  expect(briefIntent('I want to make a web page', '')).toBeUndefined();
  expect(briefIntent('I want to make a web page that shows the weather', '')).toBeUndefined();
  expect(briefIntent('I want to make a 0.8m wide display which shows a list of appointments from my calendar app next to the front door.', '')).toBe('start');
  const stream = vi.fn().mockResolvedValueOnce('Where will the cradle be used?')
    .mockResolvedValueOnce(JSON.stringify({ options: ['Dock', 'Trailer', 'dock', '<tool>', '100 kg'], multiple: true }))
    .mockResolvedValueOnce('Where will you put your kayak?').mockResolvedValueOnce('invalid');
  const client = { stream } as unknown as LocalModelClient;
  const first = await interviewTurn(client, '', [idea], []);
  expect(interviewChoices(first)).toMatchObject({ options: ['Dock','Trailer'], multiple: true });
  const next = await interviewTurn(client, '', [idea,'hu'], [questionText(first)]);
  expect(stream.mock.calls[2][1][0].content).toContain('Rephrase');
  expect(JSON.stringify(stream.mock.calls[2][1])).not.toContain('Trailer');
  expect(interviewChoices(next).options).toEqual([]);
});

it('does not display repeated questions, invented thresholds or tool markup', async () => {
  for (const bad of ['How large is the tray?', 'Can it carry 55 kg?', '<tool>save</tool>']) {
    const reply = await interviewTurn({stream: async () => bad} as unknown as LocalModelClient, '', ['Make a tray', 'Wood'], ['How large is the tray?']);
    expect(reply).not.toContain(bad);
    expect(interviewChoices(reply).options).toEqual([]);
  }
});

it('records the actual prompts, no premature writes and stops between cases', async () => {
  const controller = new AbortController();
  const stream = vi.fn().mockResolvedValueOnce('What should the drone do on its first flight?').mockResolvedValueOnce('{}')
    .mockResolvedValueOnce('Who will supervise the hover trial?').mockResolvedValueOnce('{}')
    .mockResolvedValueOnce('B').mockResolvedValueOnce('If control is lost, how much drift is acceptable?').mockResolvedValueOnce('{}')
    .mockResolvedValue('What if the drone leaves the netted area?');
  const results = await evaluateBriefs({ stream, model: '2' } as unknown as LocalModelClient, {
    suffix: 'Use plain language.', signal: controller.signal, onResult: () => controller.abort(),
  });
  expect(results).toHaveLength(1);
  const [r] = results;
  expect(r.transcript[2]).toContain('first flight');
  expect(r.prompts.every(p => p.includes('Use plain language.'))).toBe(true);
  expect(r.scores.Interview).toBe(100);
  expect(r.text).toContain('No camera');
  expect(r.text).toContain('**Asked** — Who will supervise');
  expect(r.text).toContain('**Maker** — On signal loss');
  expect(r.text).toContain('hover indoors');
  expect(r.scores['Factual fidelity']).toBe(100);
  const bad = scoreBrief(cases[0], r.text.replaceAll('No camera', 'Camera required') + ' Test passed. $999', [], true);
  expect(bad.scores['Factual fidelity']).toBeLessThan(100);
  expect(bad.scores.Traceability).toBeLessThan(100);
});

it('does not award points for absent artifacts or score interviews on direct drafts', () => {
  expect(new Set(cases.map(c => c.name)).size).toBe(cases.length);
  const { scores } = scoreBrief(cases.find(c => c.turns.length === 1)!, '', [], false);
  expect(scores.Interview).toBeNull();
  expect(scores.Presentation).toBe(0);
  expect(Object.keys(scores)).toHaveLength(6);
});


it('uses examples as demonstrations only and asks for identifiers without guessing a catalog', async () => {
  const stream = vi.fn().mockResolvedValueOnce('Which camera model are you making the housing for?')
    .mockResolvedValueOnce('Which recorder model must the windshield fit?');
  const reply = await interviewTurn({ stream } as unknown as LocalModelClient, '', ['I want a recorder windshield'], []);
  expect(stream.mock.calls[0][1].at(-1).content).toMatch(/^I want a recorder windshield\nInterviewer task:/);
  expect(JSON.stringify(stream.mock.calls[0][1])).toContain('Which camera model');
  expect(questionText(reply)).toContain('recorder model');
  expect(interviewChoices(reply).options).toEqual([]);
  expect(stream).toHaveBeenCalledTimes(2);
});

it('retries a paraphrase instead of asking for an already supplied load', async () => {
  const stream = vi.fn().mockResolvedValueOnce('What load should the lift carry?')
    .mockResolvedValueOnce('Who will use the lift?').mockResolvedValueOnce('{}');
  const reply = await interviewTurn({ stream } as unknown as LocalModelClient, '', ['A lift', 'A box of books'], ['What load does the lift need to carry?']);
  expect(questionText(reply)).toBe('Who will use the lift?');
  expect(stream.mock.calls[1][1].at(-1).content).toContain('A box of books');
});


it('scopes first use before engineering details and reassesses depth when deployment changes', async () => {
  const stream = vi.fn().mockResolvedValueOnce('What must it do on its first outing?').mockResolvedValueOnce('{}')
    .mockResolvedValueOnce('How many readings must it show?').mockResolvedValueOnce('Who will use it?').mockResolvedValueOnce('{}')
    .mockResolvedValueOnce('A').mockResolvedValueOnce('B').mockResolvedValueOnce('What if the reading is wrong?').mockResolvedValueOnce('{}');
  const client = { stream } as unknown as LocalModelClient;
  const notes = ['An indicator', 'Show a reading', 'My own desk', 'Indoors', 'Direct sunlight', 'I can read it'];
  const questions = ['What must it do on its first outing?', 'Who will use it?', 'Where will it go?', 'What lighting must it handle?', 'How will you judge success?'];
  await interviewTurn(client, '', notes.slice(0,1), []);
  expect(stream.mock.calls[0][1][0].content).toContain('Scope the first version');
  expect(questionText(await interviewTurn(client, '', notes.slice(0,2), questions.slice(0,1)))).toBe('Who will use it?');
  expect(await interviewTurn(client, '', notes, questions)).toContain('Ready for a draft');
  expect(stream.mock.calls[5][2]).toMatchObject({ binaryChoice: true, maxNewTokens: 1 });
  notes[5] = 'Actually this will be shared across several buildings';
  expect(await interviewTurn(client, '', notes, questions)).toContain('What if the reading is wrong?');
  expect(stream.mock.calls[6][1].at(-1).content).toContain(notes[5]);
  expect(stream.mock.calls[7][1][0].content).toContain('installation or fabrication');
});


it('rejects feature discovery but allows physical display performance and mounting questions', async () => {
  const stream = vi.fn().mockResolvedValueOnce('What should the display show in the first version?')
    .mockResolvedValueOnce('Where must the mirror be mounted?')
    .mockResolvedValueOnce(JSON.stringify({ options: ['On the wall', 'Weather API', 'On a stand', 'App notifications'] }));
  const client = { stream } as unknown as LocalModelClient;
  const idea = 'A mirror that shows weather forecasts';
  const reply = await interviewTurn(client, '', [idea], []);
  expect(questionText(reply)).toBe('Where must the mirror be mounted?');
  expect(interviewChoices(reply).options).toEqual(['On the wall', 'On a stand']);
  stream.mockResolvedValueOnce('A').mockResolvedValueOnce('What viewing distance must the display be readable from?').mockResolvedValueOnce('{}');
  const next = await interviewTurn(client, '', [idea, 'Bathroom wall', 'For myself', '0.8m by 0.6m'],
    [questionText(reply), 'Who will use it?', 'How much space is available?']);
  expect(questionText(next)).toContain('viewing distance');
  expect(stream.mock.calls[4][1][0].content).toContain('physical condition');
});
