import { version } from '../../package.json';
import { redact, type Diagnostic } from '../agent/diagnostics';
import type { UiMessage } from '../hooks/useAgent';
import { client } from './modelClient';
import { downloadBlob } from './download';

export function reportHistory(messages: UiMessage[], events: Diagnostic[]) {
  return {
    earlierMessagesOmitted: Math.max(0, messages.length - 32),
    messages: messages.slice(-32).map(m => ({
      role: m.role, text: redact(m.text, 3000), streaming: m.streaming,
      error: m.error && redact(m.error),
      tools: m.tools.map(t => ({ id: t.id, name: t.name, state: t.state,
        summary: redact(t.summary), error: t.state === 'error' ? redact(t.output) : undefined })),
      sources: m.sources?.map(s => redact(s.title)),
    })),
    events: events.map(e => ({ ...e, details: Object.fromEntries(Object.entries(e.details)
      .map(([k, v]) => [k, typeof v === 'string' ? redact(v, 2000) : v])) })),
  };
}

type SaveWindow = Window & {
  showSaveFilePicker?: (options: { suggestedName: string; startIn: 'downloads' }) => Promise<FileSystemFileHandle>;
};

export async function downloadErrorReport(messages: UiMessage[], events: Diagnostic[], busy: boolean, fullAuto: boolean, awaitingSearch: boolean) {
  const created = new Date().toISOString();
  const report = {
    schema: 1, created, version, mode: import.meta.env.MODE,
    browser: { userAgent: navigator.userAgent, online: navigator.onLine, webGPU: 'gpu' in navigator,
      viewport: [window.innerWidth, window.innerHeight], serviceWorker: !!navigator.serviceWorker?.controller },
    model: { id: client.model, name: redact(client.modelName), device: client.model === 'api' ? 'API' : redact(client.device),
      ready: client.ready, loading: client.loading, nativeBrief: client.nativeBrief, detailedBrief: client.detailedBrief },
    busy, fullAuto, awaitingSearch,
    ...reportHistory(messages, events),
  };
  const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
  const suggestedName = 'pal-error-report-' + created.replace(/[:.]/g, '-') + '.json';
  const browser = window as SaveWindow;
  if (!browser.showSaveFilePicker) return downloadBlob(blob, suggestedName);
  const file = await browser.showSaveFilePicker({ suggestedName, startIn: 'downloads' });
  const stream = await file.createWritable();
  await blob.stream().pipeTo(stream);
}
