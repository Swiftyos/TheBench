// Sorts a scene's triangles away from the page, so nothing stutters while it's done.
import { plant, type Lump } from "./tree";
const w = self as unknown as { onmessage: ((e: MessageEvent<{ id: number; lumps: Lump[] }>) => void) | null; postMessage(m: unknown, move?: Transferable[]): void };
w.onmessage = ({ data }) => { try { const tree = plant(data.lumps); w.postMessage({ id: data.id, tree }, [tree.nodes.buffer, tree.tris.buffer]); } catch (x) { w.postMessage({ id: data.id, failed: String(x) }); } };
