// Copies main.py onto a Pico running MicroPython, straight from the browser (Web Serial, Chrome and Edge only).
export type SerialPortLike = { open(o: { baudRate: number }): Promise<void>; close(): Promise<void>; readable: ReadableStream<Uint8Array> | null; writable: WritableStream<Uint8Array> | null };
type SerialNav = Navigator & { serial?: { requestPort(o?: object): Promise<SerialPortLike> } };
export const canSend = () => typeof navigator !== "undefined" && !!(navigator as SerialNav).serial;
/** Must be called from a click: the browser shows its own device picker. 0x2E8A is Raspberry Pi. */
export const pickPico = () => (navigator as SerialNav).serial!.requestPort({ filters: [{ usbVendorId: 0x2e8a }] });

export async function sendToPico(port: SerialPortLike, code: string, onStatus: (s: string) => void = () => {}, timeout = 5000) {
  await port.open({ baudRate: 115200 });
  const reader = port.readable!.getReader(), writer = port.writable!.getWriter();
  const enc = new TextEncoder();
  let seen = "";
  const until = async (mark: string) => {
    const end = Date.now() + timeout;
    while (!seen.includes(mark)) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const late = new Promise<never>((_, no) => { timer = setTimeout(() => no(new Error("The Pico didn't answer. Is MicroPython installed on it, and is any other serial app closed?")), Math.max(0, end - Date.now())); });
      const { value, done } = await Promise.race([reader.read(), late]).finally(() => clearTimeout(timer));
      if (done) throw new Error("The Pico disconnected.");
      seen += String.fromCharCode(...value!); // bytes, so multi-byte text can't split badly
    }
    const at = seen.indexOf(mark) + mark.length, got = seen.slice(0, at);
    seen = seen.slice(at);
    return got;
  };
  const write = (s: string) => writer.write(enc.encode(s));
  const run = async (line: string) => {
    await write(line + "\x04");
    await until("OK"); await until("\x04");
    const error = (await until("\x04")).slice(0, -1);
    await until(">");
    if (error) throw new Error("The Pico reported: " + error.trim().split("\n").pop());
  };
  try {
    onStatus("Waking the Pico…");
    await write("\r\x03\x03"); // stop whatever is running
    await write("\r\x01"); // raw REPL
    await until("raw REPL; CTRL-B to exit\r\n>");
    const hex = [...enc.encode(code)].map((b) => b.toString(16).padStart(2, "0")).join("");
    // Write to a spare file first, so a pulled cable can't leave half a program behind.
    await run("import os, ubinascii\nf = open('new.py', 'wb')");
    for (let i = 0; i < hex.length; i += 512) {
      await run(`f.write(ubinascii.unhexlify('${hex.slice(i, i + 512)}'))`);
      onStatus(`Copying ${Math.min(100, Math.round(((i + 512) / hex.length) * 100))}%`);
    }
    await run("f.close()\nos.rename('new.py', 'main.py')");
    await write("\x02\x04"); // leave raw mode, restart into main.py
    onStatus("Done. It's running.");
  } finally {
    await reader.cancel().catch(() => {}); reader.releaseLock();
    await writer.close().catch(() => {}); writer.releaseLock();
    await port.close().catch(() => {});
  }
}
