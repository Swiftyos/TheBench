// The tools the Mac app offers. This is the one place that says which, and it has to match scripts/bench-mcp.ts.
import { disk, save, shed } from "../mcp/disk";
import { kit } from "../mcp/kit";
import { toolbox } from "../studio/tools";
import { native } from "./world";
/** Shared links open the page on the web if the build was told where that is, and otherwise the one in this app. */
const web = import.meta.env.VITE_SHARE_BASE as string | undefined;
/** The file Python scripts use is packed into the app. */
export const tools = toolbox(async () => { const python = native("script") as string; return { ...(await kit()), store: disk(), tools: shed(), site: web?.startsWith("https:") ? web : native("site"), save, ...(python ? { python } : {}) }; });
