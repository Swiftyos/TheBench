import { afterEach, expect, it, vi } from 'vitest';
import { LocalModelClient } from '../src/lib/localModel';
import { localQwen } from '../src/lib/openAICompatible';

const turns = [{ role: 'user' as const, content: 'Build a rover' }];
function server(id = localQwen.model) {
  const fetch = vi.fn().mockResolvedValueOnce(Response.json({ data: [{ id }] }));
  vi.stubGlobal('fetch', fetch);
  return fetch;
}
afterEach(() => vi.unstubAllGlobals());

it('rejects the wrong model before sending any prompts', async () => {
  const fetch = server('other');
  const client = new LocalModelClient();
  await expect(client.load('api', false, {}, localQwen)).rejects.toThrow('Model ID');
  expect(client.ready).toBe(false);
  expect(fetch).toHaveBeenCalledTimes(1);
});

it('streams only answer text across arbitrary SSE boundaries with the requested budget', async () => {
  const fetch = server();
  const client = new LocalModelClient();
  await client.load('api', false, {}, localQwen);
  const body = new ReadableStream({ start(controller) {
    for (const part of ['data: {"choices":[{"delta":{"reasoning_content":"hidden"}}]}\r\n\r\nda',
      'ta: {"choices":[{"delta":{"content":"A"}}]}\n\ndata: {"choices":[{"delta":{"content":"B"}}]}\n\ndata: [DONE]']) {
      controller.enqueue(new TextEncoder().encode(part));
    }
    controller.close();
  }});
  fetch.mockResolvedValueOnce(new Response(body));
  const chunks: string[] = [];
  expect(await client.stream('generate', turns, { maxNewTokens: 8, onChunk: d => chunks.push(d) })).toBe('AB');
  expect(chunks).toEqual(['A', 'B']);
  const [url, options] = fetch.mock.calls[1];
  expect(url).toBe('http://127.0.0.1:9931/v1/chat/completions');
  expect(JSON.parse(options.body)).toMatchObject({ messages: turns, model: localQwen.model, max_tokens: 8,
    temperature: 0, stream: true, chat_template_kwargs: { enable_thinking: false } });
});

it('answers one question more freely when it asks for that, and no other', async () => {
  const fetch = server();
  const client = new LocalModelClient();
  await client.load('api', false, {}, localQwen);
  const reply = () => new Response('data: {"choices":[{"delta":{"content":"A"}}]}\n\ndata: [DONE]\n\n', { headers: { 'content-type': 'text/event-stream' } });
  fetch.mockResolvedValueOnce(reply()).mockResolvedValueOnce(reply());
  await client.stream('generate', turns, { maxNewTokens: 8, temperature: 1 });
  await client.stream('generate', turns, { maxNewTokens: 8 });
  expect(fetch.mock.calls.slice(1).map(([, o]) => JSON.parse(o.body).temperature)).toEqual([1, 0]);
});

it('rejects interrupted streams and cancels pending requests on disconnect', async () => {
  const fetch = server();
  const client = new LocalModelClient();
  await client.load('api', false, {}, localQwen);
  fetch.mockResolvedValueOnce(new Response('data: {"choices":[{"delta":{"content":"partial"}}]}\n'));
  await expect(client.stream('chat', turns)).rejects.toThrow('interrupted');
  fetch.mockImplementationOnce((_, { signal }) => new Promise((_, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason));
  }));
  const pending = client.stream('chat', turns);
  client.stop();
  await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
  expect(client.ready).toBe(false);
});

it('uses custom API paths and bearer headers without llama-specific parameters', async () => {
  const fetch = vi.fn().mockResolvedValueOnce(new Response(null, { status: 404 }))
    .mockResolvedValueOnce(Response.json({ choices: [{ message: { content: 'Hello' } }] }));
  vi.stubGlobal('fetch', fetch);
  const client = new LocalModelClient();
  await client.load('api', false, {}, { baseUrl: 'https://openrouter.ai/api/v1/', model: 'vendor/model', apiKey: 'test-only' });
  expect(client.modelName).toBe('vendor/model');
  expect(await client.stream('chat', turns)).toBe('Hello');
  const [url, options] = fetch.mock.calls[1];
  expect(url).toBe('https://openrouter.ai/api/v1/chat/completions');
  expect(options.headers.get('Authorization')).toBe('Bearer test-only');
  expect(options.redirect).toBe('error');
  expect(options.body).not.toContain('test-only');
  expect(JSON.parse(options.body)).not.toHaveProperty('chat_template_kwargs');
  client.stop();
  expect(client.modelName).toBe('');
});

it.each(['http://example.com/v1', 'https://example.com/v1?key=value', 'https://user@example.com/v1'])('rejects unsafe URL %s before contacting provider', async baseUrl => {
  const fetch = server();
  const client = new LocalModelClient();
  await expect(client.load('api', false, {}, { baseUrl, model: 'test' })).rejects.toThrow();
  expect(fetch).not.toHaveBeenCalled();
});

it('enables bounded thinking only for native Qwen brief requests, not ordinary chat or generic APIs', async () => {
  for (const provider of [localQwen, { model: localQwen.model, baseUrl: 'https://example.org/v1' }]) {
    const fetch = server();
    const client = new LocalModelClient();
    await client.load('api', false, {}, { ...provider, nativeBrief: true });
    for (const nativeBrief of [true, false]) {
      fetch.mockResolvedValueOnce(Response.json({ choices: [{ message: { content: 'OK' } }] }));
      await client.stream('generate', turns, { nativeBrief });
      const body = JSON.parse(fetch.mock.calls.at(-1)![1].body);
      expect(body.chat_template_kwargs).toEqual(provider === localQwen ? { enable_thinking: nativeBrief } : undefined);
      expect(body.reasoning_budget_tokens).toBe(provider === localQwen && nativeBrief ? 128 : undefined);
    }
    client.stop();
  }
});
