// One toolbox, three doors: the buttons on the page, the small model that runs on this machine, and any other LLM that connects over MCP. A tool is described once, here.
export type Schema = { type: "object"; properties: Record<string, unknown>; required?: string[]; additionalProperties: false };
export type Piece = { type: "text"; text: string } | { type: "image"; data: string; mimeType: "image/png" } | { type: "link"; uri: string; name: string; mimeType?: string };
/** What a tool hands back. `data` is for programs, `say` is for readers: people and models get the same plain words. */
export type Said = { say: string; data?: unknown; pieces?: Piece[]; /** It didn't work, and `say` tells you what to do about it. */ failed?: boolean };
export type Ctx = { signal?: AbortSignal; /** 0 to 1, with a few words about what is happening. */ progress?: (share: number, says: string) => void };
export type Tool = {
  name: string; title: string; /** What it does and when to use it, written so a 3B model picks the right one. */ description: string; input: Schema;
  /** Looks but doesn't touch. */ reads?: boolean; /** Writes files outside the page. */ writes?: boolean;
  run(args: Record<string, unknown>, ctx: Ctx): Promise<Said> | Said;
};
/** A no-argument tool's input. */
export const NONE: Schema = { type: "object", properties: {}, additionalProperties: false };
