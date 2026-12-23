// Log only explicit diagnostic fields, never agent messages, tool arguments or provider configuration.
export function redact(value: string, limit = 500) {
  return value.replace(/https?:\/\/\S+/gi, '[URL]')
    .replace(/\bBearer\s+\S+|\bsk-[\w-]+/gi, '[credential]')
    .replace(/(api[ _-]?key|token|password|secret|authorization|cookie)["']?\s*[:=]\s*["']?[^\s,"']+/gi, '$1=[redacted]')
    .slice(0, limit);
}

type Fields = Record<string, string | number | boolean | undefined>;
export type Diagnostic = { time: string; level: 'info' | 'warn' | 'error'; event: string; details: Fields };
const listeners = new Set<(entry: Diagnostic) => void>();

export function captureDiagnostics(entries: Diagnostic[], persist?: () => void) {
  const record = (entry: Diagnostic) => {
    const details = Object.fromEntries(Object.entries(entry.details).map(([k, v]) => [k, typeof v === 'string' ? redact(v, 2000) : v]));
    entries.push({ ...entry, details });
    if (entries.length > 200) entries.shift();
    persist?.();
  };
  listeners.add(record);
  return () => { listeners.delete(record); };
}

export function trace(event: string, details: Fields, level: Diagnostic['level'] = 'info') {
  const time = new Date().toISOString();
  listeners.forEach(record => record({ time, level, event, details }));
}

export function diagnostic(level: 'warn' | 'error', event: string, fields: Fields, error?: unknown) {
  const info = error instanceof Error ? {
    name: error.name, message: redact(error.message),
    stack: error.stack?.split('\n').filter(line => /^\s*at |@https?:/.test(line)).slice(0, 8)
      .map(line => line.replace(/https?:\/\/[^/]+\//g, '/').replace(/\?[^:) ]+/g, '')).join('\n'),
  } : error == null ? {} : { message: redact(String(error)) };
  trace(event, { ...fields, ...info }, level);
  console[level]('[Pal] ' + event, { ...fields, ...info });
}
