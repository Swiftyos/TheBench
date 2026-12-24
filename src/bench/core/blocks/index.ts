// Every block there is. The designer looks them up by what they do, never by name.
import type { Block } from "../types";
import { arm } from "./arm";
import { feet } from "./feet";
import { pin } from "./pin";

export const BLOCKS: Record<string, Block> = Object.fromEntries([arm, pin, feet].map((b) => [b.id, b]));
/** The blocks that do this. */
export const doing = (does: string): Block[] => Object.values(BLOCKS).filter((b) => b.does.includes(does));
