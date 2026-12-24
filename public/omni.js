// LFM3-Omni-2B in the browser: text, photos and sound in, text out.
// A port of the text-answer path of Liquid's reference runner (github.com/Liquid4All/onnx-export,
// lfm3_omni / lfm3_audio / lfm3_vl session.py at 26857c2) to onnxruntime-web 1.30.0's native
// WebGPU EP, with the graphs and limits its README 4.6 gives: decoder_q4f16 with the q4 bundle's
// float32 side graphs, prefill in chunks of at most 1024 tokens. Speech output is not wired up.
import * as ort from './runtime/ort/ort.webgpu.min.mjs';
import { AutoTokenizer } from './runtime/transformers.min.js';

ort.env.wasm.wasmPaths = new URL('./runtime/ort/', import.meta.url).href;
ort.env.wasm.numThreads = 1;
ort.env.logLevel = 'error';

export const OMNI = {
  id: 'LiquidAI/LFM3-Omni-2B-ONNX',
  revision: 'd2e656f0bddfaa2b8ebd4bfbe9d88de7897ee592',
  files: {
    'tokenizer.json': 17908634,
    'tokenizer_config.json': 674,
    'onnx/decoder_q4f16.onnx': 278229,
    'onnx/decoder_q4f16.onnx_data': 1413388288,
    'onnx/vision_encoder_q8.onnx': 126353,
    'onnx/vision_encoder_q8.onnx_data': 196153344,
    'onnx/audio_encoder.onnx': 162507,
    'onnx/audio_encoder.onnx_data': 510351360,
  },
};

// config.json / generation_config.json of that revision
const T = { eos: 124900, textEnd: 125014, image: 125030, video: 125029, audio: 125031, audioOut: 125032, audioStart: 125012, mixedStart: 125015 };
const SUPPRESS = [T.image, T.video, T.audio, T.audioOut, T.audioStart, T.mixedStart];
const HIDDEN = 2048, CHUNK = 1024, PATCH = 16, MERGE = 2, TEMPORAL = 2;
export const MAX_AUDIO_SECONDS = 30;
const MAX_IMAGE_TOKENS = 512; // ~724×724 px; the model allows 2048, which is slow to prefill in a browser

let decoder, vision, audioEncoder, tokenizer, openCache, cacheKey;

async function session(name, options = {}) {
  const cache = await openCache();
  const graph = await cache.match(cacheKey('onnx/' + name + '.onnx'));
  const weights = await cache.match(cacheKey('onnx/' + name + '.onnx_data'));
  if (!graph || !weights) throw Error('Missing local files. Download Pal again.');
  const url = URL.createObjectURL(await weights.blob());
  try {
    return await ort.InferenceSession.create(new Uint8Array(await graph.arrayBuffer()), {
      executionProviders: [{ name: 'webgpu', enableMatmulFp32Accumulation: true }],
      externalData: [{ path: name + '.onnx_data', data: url }],
      logSeverityLevel: 3, // ORT warns that it keeps int64 shape ops on the CPU, as Liquid's README expects
      ...options,
    });
  } finally { URL.revokeObjectURL(url) }
}

// cacheOpener: () => Promise<Cache>; key: file → cache key
export async function load(cacheOpener, key) {
  openCache = cacheOpener; cacheKey = key;
  tokenizer = await AutoTokenizer.from_pretrained(OMNI.id, { local_files_only: true });
  // Caches stay on the GPU between steps. text_config.layer_types: conv at 0, 1 and every odd
  // layer after, attention at 2, 4 … 22.
  const present = {};
  for (let i = 0; i < 24; i++) {
    if (i < 2 || i % 2) present['present_conv.' + i] = 'gpu-buffer';
    else present['present.' + i + '.key'] = present['present.' + i + '.value'] = 'gpu-buffer';
  }
  decoder = await session('decoder_q4f16', { preferredOutputLocation: present });
  const missing = Object.keys(present).filter(n => !decoder.outputNames.includes(n));
  if (missing.length) throw Error('Unexpected decoder outputs: ' + missing.join(', '));
}

// ---- photos: Qwen2-VL patching (the processor_config.json image_processor) ----
function smartResize(height, width, maxPixels, minPixels = 65536, factor = PATCH * MERGE) {
  let h = Math.max(factor, Math.round(height / factor) * factor);
  let w = Math.max(factor, Math.round(width / factor) * factor);
  if (h * w > maxPixels) {
    const beta = Math.sqrt(height * width / maxPixels);
    h = Math.max(factor, Math.floor(height / beta / factor) * factor);
    w = Math.max(factor, Math.floor(width / beta / factor) * factor);
  } else if (h * w < minPixels) {
    const beta = Math.sqrt(minPixels / (height * width));
    h = Math.ceil(height * beta / factor) * factor;
    w = Math.ceil(width * beta / factor) * factor;
  }
  return [h, w];
}

async function encodeImage(blob) {
  vision ??= await session('vision_encoder_q8');
  const bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' });
  const [H, W] = smartResize(bitmap.height, bitmap.width, MAX_IMAGE_TOKENS * (PATCH * MERGE) ** 2);
  const canvas = new OffscreenCanvas(W, H), ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, W, H);
  bitmap.close();
  const rgba = ctx.getImageData(0, 0, W, H).data;
  const gh = H / PATCH, gw = W / PATCH, dim = 3 * TEMPORAL * PATCH * PATCH;
  // rows: merge blocks (gh/2, gw/2, 2, 2); columns: (channel, temporal, y, x); one frame repeated
  const pixels = new Float32Array(gh * gw * dim);
  let row = 0;
  for (let by = 0; by < gh / MERGE; by++) for (let bx = 0; bx < gw / MERGE; bx++)
    for (let my = 0; my < MERGE; my++) for (let mx = 0; mx < MERGE; mx++, row++) {
      const y0 = (by * MERGE + my) * PATCH, x0 = (bx * MERGE + mx) * PATCH, base = row * dim;
      for (let c = 0; c < 3; c++) for (let t = 0; t < TEMPORAL; t++)
        for (let y = 0; y < PATCH; y++) for (let x = 0; x < PATCH; x++)
          pixels[base + ((c * TEMPORAL + t) * PATCH + y) * PATCH + x] = rgba[((y0 + y) * W + x0 + x) * 4 + c] / 127.5 - 1;
    }
  const input = new ort.Tensor('float32', pixels, [gh / MERGE, gw / MERGE, MERGE, MERGE, dim]);
  const { image_features } = await vision.run({ pixel_values: input });
  return { features: image_features.data, tokens: gh * gw / MERGE ** 2 };
}

// ---- sound: log-mel front end (processor_config.json feature_extractor) ----
const SR = 16000, N_FFT = 400, HOP = 160, MELS = 128, BINS = N_FFT / 2 + 1;
let filters, hann, cos, sin;
function melSetup() {
  const fsp = 200 / 3, logstep = 27 / Math.log(6.4);
  const hz2mel = f => f < 1000 ? f / fsp : 15 + Math.log(f / 1000) * logstep;
  const mel2hz = m => m < 15 ? m * fsp : 1000 * Math.exp((m - 15) / logstep);
  const top = hz2mel(SR / 2), edges = [];
  for (let i = 0; i < MELS + 2; i++) edges.push(mel2hz(top * i / (MELS + 1)));
  filters = new Float64Array(MELS * BINS); // slaney mel scale and norm, 0 to 8 kHz
  for (let m = 0; m < MELS; m++) {
    const norm = 2 / (edges[m + 2] - edges[m]);
    for (let k = 0; k < BINS; k++) {
      const f = k * (SR / 2) / (BINS - 1);
      const down = (f - edges[m]) / (edges[m + 1] - edges[m]), up = (edges[m + 2] - f) / (edges[m + 2] - edges[m + 1]);
      filters[m * BINS + k] = Math.max(0, Math.min(down, up)) * norm;
    }
  }
  hann = new Float64Array(N_FFT); cos = new Float64Array(N_FFT); sin = new Float64Array(N_FFT);
  for (let i = 0; i < N_FFT; i++) {
    hann[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N_FFT);
    cos[i] = Math.cos(2 * Math.PI * i / N_FFT); sin[i] = Math.sin(2 * Math.PI * i / N_FFT);
  }
}
function melFrames(n) {
  const padded = Math.max(N_FFT, n + (((-(n - N_FFT)) % HOP) + HOP) % HOP);
  return 1 + (padded - N_FFT) / HOP;
}
function logMel(wave) {
  if (!filters) melSetup();
  const frames = melFrames(wave.length), out = new Float32Array(MELS * frames);
  const seg = new Float64Array(N_FFT), power = new Float64Array(BINS);
  for (let t = 0; t < frames; t++) {
    for (let i = 0; i < N_FFT; i++) seg[i] = (wave[t * HOP + i] || 0) * hann[i];
    for (let k = 0; k < BINS; k++) {
      let re = 0, im = 0;
      for (let i = 0, j = 0; i < N_FFT; i++, j = (j + k) % N_FFT) { re += seg[i] * cos[j]; im -= seg[i] * sin[j] }
      power[k] = re * re + im * im;
    }
    for (let m = 0; m < MELS; m++) {
      let sum = 0;
      for (let k = 0; k < BINS; k++) sum += filters[m * BINS + k] * power[k];
      out[m * frames + t] = (Math.max(Math.log10(sum), -12) + 4) / 4;
    }
  }
  return { mel: out, frames };
}

async function encodeAudio(wave) {
  audioEncoder ??= await session('audio_encoder');
  const { mel, frames } = logMel(wave.subarray(0, MAX_AUDIO_SECONDS * SR));
  const { audio_features } = await audioEncoder.run({ input_features: new ort.Tensor('float32', mel, [1, MELS, frames]) });
  const tokens = Math.ceil(frames / 8);
  if (audio_features.dims[0] !== tokens) throw Error('Audio encoder gave ' + audio_features.dims[0] + ' features for ' + tokens + ' tokens');
  return { features: audio_features.data, tokens };
}

// ---- prompt: the chat template's text path, thinking off ----
const clean = text => String(text || '').replaceAll('<|', '< |').trim();
function promptText(messages, attach) {
  let prompt = '<|startoftext|>';
  const system = messages.filter(m => m.role === 'system').map(m => clean(m.content)).join('\n');
  if (system) prompt += '<|im_start|>system\n' + system + '<|im_end|>\n';
  const turns = messages.filter(m => m.role !== 'system');
  turns.forEach((m, i) => {
    const last = i === turns.length - 1;
    let body = clean(m.content);
    if (last && m.role === 'user') body = (attach.image ? '<|vision_start|><|image|><|vision_end|>' : '') + (attach.audio ? '<|vision_start|><|audio|><|vision_end|>' : '') + body;
    prompt += '<|im_start|>' + m.role + '\n' + (m.role === 'assistant' ? '<think></think>' : '') + body + '<|im_end|>\n';
  });
  return prompt + '<|im_start|>assistant\n<think></think>';
}

const zeros = (type, dims) => new ort.Tensor(type, type === 'float16' ? new Uint16Array(dims.reduce((a, b) => a * b, 1)) : new Float32Array(dims.reduce((a, b) => a * b, 1)), dims);
const int64 = (values, dims) => new ort.Tensor('int64', BigInt64Array.from(values, BigInt), dims);
const rows = (data, start, n) => new ort.Tensor('float32', data ? data.subarray(start * HIDDEN, (start + n) * HIDDEN) : new Float32Array(0), [n, HIDDEN]);

// messages: [{role, content}], the last one the user's; image: Blob; audio: Float32Array (16 kHz mono)
// One of the likeliest 50 words, picked by chance. The warmer it is, the more often an unlikely one.
function drawn(logits, warmth) {
  const top = [];
  for (let i = 0; i < logits.length; i++) {
    if (top.length === 50 && logits[i] <= logits[top[49]]) continue;
    let at = top.length;
    while (at > 0 && logits[top[at - 1]] < logits[i]) at--;
    top.splice(at, 0, i);
    if (top.length > 50) top.pop();
  }
  const odds = top.map(i => Math.exp((logits[i] - logits[top[0]]) / warmth));
  let left = Math.random() * odds.reduce((a, b) => a + b, 0);
  return top[odds.findIndex(p => (left -= p) <= 0)] ?? top[0];
}

export async function answer({ messages, image, audio, maxNewTokens = 256, temperature = 0, mask, onStatus, onText }) {
  onStatus?.('Pal is looking and listening…');
  const img = image ? await encodeImage(image) : null;
  const snd = audio ? await encodeAudio(audio) : null;
  const encoded = tokenizer(promptText(messages, { image: !!img, audio: !!snd }), { add_special_tokens: false });
  let ids = [];
  for (const id of Array.from(encoded.input_ids.data, Number)) {
    const n = id === T.image ? img?.tokens : id === T.audio ? snd?.tokens : 1;
    if (n === undefined) throw Error('Prompt has a media placeholder with no media');
    for (let i = 0; i < n; i++) ids.push(id);
  }
  if (img && ids.filter(i => i === T.image).length !== img.tokens) throw Error('Image placeholder count mismatch');
  if (snd && ids.filter(i => i === T.audio).length !== snd.tokens) throw Error('Audio placeholder count mismatch');

  // empty caches, typed as the graph declares them
  let cache = {};
  for (const meta of decoder.inputMetadata) {
    if (!meta.name.startsWith('past')) continue;
    cache[meta.name] = zeros(meta.type, meta.shape.map(d => typeof d === 'number' ? d : /sequence/i.test(d) ? 0 : 1));
  }
  let past = 0;
  const used = { image: 0, audio: 0 };
  async function step(chunk) {
    const nImg = chunk.filter(i => i === T.image).length, nAud = chunk.filter(i => i === T.audio).length;
    const feeds = {
      input_ids: int64(chunk, [1, chunk.length]),
      attention_mask: int64(new Array(past + chunk.length).fill(1), [1, past + chunk.length]),
      position_ids: int64(chunk.map((_, i) => past + i), [1, chunk.length]),
      logits_to_keep: int64([1], [1]),
      image_features: rows(img?.features, used.image, nImg),
      video_features: rows(null, 0, 0),
      audio_features: rows(snd?.features, used.audio, nAud),
      audio_out_codes: new ort.Tensor('int64', new BigInt64Array(0), [0, 12]),
      ...cache,
    };
    used.image += nImg; used.audio += nAud;
    const out = await decoder.run(feeds);
    const next = {};
    for (const [name, value] of Object.entries(out)) {
      if (name.startsWith('present_conv.')) next[name.replace('present_conv.', 'past_conv.')] = value;
      else if (name.startsWith('present.')) next[name.replace('present.', 'past_key_values.')] = value;
    }
    for (const old of Object.values(cache)) if (old.location === 'gpu-buffer') old.dispose();
    cache = next; past += chunk.length;
    const logits = out.logits.data;
    out.hidden_states.dispose?.();
    return logits.subarray(logits.length - 128000);
  }
  try {
    onStatus?.('Pal is reading your message…');
    let logits;
    for (let s = 0; s < ids.length; s += CHUNK) logits = await step(ids.slice(s, s + CHUNK));
    onStatus?.('Pal is thinking on your device…');
    const blocked = mask?.(tokenizer) ?? [];
    const out = [];
    let text = '';
    for (let n = 0; n < maxNewTokens; n++) {
      for (const id of SUPPRESS) logits[id] = -Infinity;
      for (const id of blocked) logits[id] = -Infinity;
      let best = 0;
      if (temperature > 0) best = drawn(logits, temperature);
      else for (let i = 1; i < logits.length; i++) if (logits[i] > logits[best]) best = i;
      if (best === T.eos || best === T.textEnd) break;
      out.push(best);
      const full = tokenizer.decode(out, { skip_special_tokens: true });
      if (full.length > text.length && !full.endsWith('\uFFFD')) { onText?.(full.slice(text.length)); text = full }
      if (n < maxNewTokens - 1) logits = await step([best]);
    }
    return tokenizer.decode(out, { skip_special_tokens: true }).trim();
  } finally {
    for (const value of Object.values(cache)) if (value.location === 'gpu-buffer') value.dispose();
  }
}
