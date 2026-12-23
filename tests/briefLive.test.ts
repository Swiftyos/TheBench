import { it, expect } from 'vitest';
import { LocalModelClient } from '../src/lib/localModel';
import { writeFileSync } from 'node:fs';
import { localQwen } from '../src/lib/openAICompatible';
import { evaluateBriefs } from './briefCases';

it.skipIf(!process.env.QWEN_RESULTS)('benchmarks Qwen4 via Studio against local llama-server', async () => {
  const client = new LocalModelClient();
  await client.load('api', false, {}, { ...localQwen, nativeBrief: process.env.QWEN_NATIVE === '1' });
  const results = await evaluateBriefs(client, { model: localQwen.model, onResult: r => console.log(r.name, r.seconds, r.error ?? r.failures.length) });
  client.stop();
  writeFileSync(process.env.QWEN_RESULTS!, JSON.stringify(results, null, 2) + '\n');
  expect(results.filter(r => r.error || !r.text).map(r => r.name)).toEqual([]);
}, 1800000);

it.skipIf(!process.env.LFM_PORT)('evaluates design briefs against a running local llama-server', async () => {
  const client = { async stream(_type: string, messages: { role: string; content: string }[], opts: { maxNewTokens: number }) {
    const prompt = '<|startoftext|>' + messages.map(m => '<|im_start|>' + m.role + '\n' + m.content + '<|im_end|>\n').join('') + '<|im_start|>assistant\n<think></think>';
    const response = await fetch('http://127.0.0.1:' + Number(process.env.LFM_PORT) + '/completion', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt, stop: ['<|im_end|>'], temperature: 0, n_predict: opts.maxNewTokens }),
    });
    if (!response.ok) throw Error(await response.text());
    return (await response.json()).content;
  }} as unknown as LocalModelClient;
  const results = await evaluateBriefs(client, { model: process.env.LFM_MODEL ?? 'Local GGUF' });
  console.log(JSON.stringify(results, null, 2));
  expect(results.flatMap(r => r.failures)).toEqual([]);
}, 300000);
