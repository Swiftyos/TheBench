import { expect, it, vi } from 'vitest';
import { generateBrief } from '../src/agent/brief';
import { interviewTurn, questionText } from '../src/agent/briefInterview';
import type { LocalModelClient } from '../src/lib/localModel';

const review = {
  scene: 'Drive a loaded cart over a ramp.', outcome: 'Reach the top without rollback.',
  measure: 'Rollback distance in mm, lower is better.', check: 'Record travel and fail if the cart rolls back.',
  faultScene: 'Simulate releasing the handle.', faultMeasure: 'Brake engagement observed.',
  faultCheck: 'Simulate release and fail if the brake does not engage.',
  trade: 'Should easy release take priority over grip?', risk: 'Could a runaway cart strike someone?',
  research: 'How does ramp slope affect rollback?', blocker: 'Which ramp is the worst case?',
};
const notes = 'Cart\nRoll 12 kg up a ramp. If released the brake must engage. No motor.';

it('uses model questions and a single full-context review while retaining maker limits', async () => {
  const stream = vi.fn().mockResolvedValueOnce('Who will use the cart on the ramp?').mockResolvedValueOnce('{}').mockResolvedValueOnce(JSON.stringify(review)).mockResolvedValueOnce('Inspect the cart and fail if a motor is installed.');
  const client = { nativeBrief: true, stream } as unknown as LocalModelClient;
  const q = questionText(await interviewTurn(client, 'Cart', ['Build a cart', 'Ramp'], ['Where?']));
  expect(q).toBe('Who will use the cart on the ramp?');
  expect(stream.mock.calls[0][1].at(-2).content).toBe('Where?');
  const text = await generateBrief(client, notes, undefined, [q]);
  expect(stream).toHaveBeenCalledTimes(4);
  expect(stream.mock.calls[2][1][1].content).toContain(q);
  for (const value of [...Object.values(review), '12 kg', 'No motor.', 'DRAFT']) expect(text).toContain(value);
});

it('rejects malformed native answers rather than silently scoring guided replacements', async () => {
  const stream = vi.fn();
  const client = { nativeBrief: true, stream } as unknown as LocalModelClient;
  stream.mockResolvedValue('What? Where?');
  await expect(interviewTurn(client, 'Cart', ['Build a cart'], [])).resolves.toContain('couldn’t generate');
  for (const response of ['{', '{}', JSON.stringify({ ...review, check: 'Hold for 60 seconds.' })]) {
    stream.mockResolvedValue(response);
    await expect(generateBrief(client, notes)).rejects.toThrow();
  }
});
