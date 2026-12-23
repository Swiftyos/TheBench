import { diagnostic } from "./diagnostics";
import { workspace as defaultWorkspace } from "./workspace";
import { Agent, type AgentMessage } from "@earendil-works/pi-agent-core";
import type { LocalModelClient } from "../lib/localModel";
import { createLocalStreamFn, LOCAL_MODEL } from "./localStream";
import { buildSystemPrompt } from "./prompt";
import { createTools, type ApproveSearch } from "./tools";

export const MAX_TURNS_PER_PROMPT = 9;

/** A fresh pi Agent wired to the local model and the browser workspace tools. */
export function createDesignAgent(client: LocalModelClient, workspace = defaultWorkspace, project = "", messages: AgentMessage[] = [], approve?: ApproveSearch) {
  let turns = 0;
  const agent = new Agent({
    initialState: {
      systemPrompt: buildSystemPrompt(project),
      messages,
      model: LOCAL_MODEL,
      tools: createTools(workspace, approve),
      thinkingLevel: "off",
    },
    streamFn: createLocalStreamFn(client, 768, workspace, project),
    toolExecution: "sequential",
    // Small local models can loop on tool calls; stop after a bounded number of turns.
    finishTurn: async () => {
      if (++turns <= MAX_TURNS_PER_PROMPT) return;
      diagnostic("warn", "Turn limit reached", { turns, model: client.modelName });
      return { action: "end" };
    },
  });
  agent.subscribe(event => {
    if (event.type !== "tool_execution_end" || !event.isError) return;
    const result = event.result as { content?: Array<{ text?: string }> };
    const message = result?.content?.[0]?.text || "Unknown tool failure";
    const cancelled = /^(Search declined|Search cancelled|Operation aborted)/.test(message);
    diagnostic(cancelled ? "warn" : "error", cancelled ? "Tool not run" : "Tool failed",
      { tool: event.toolName, callId: event.toolCallId, turn: turns + 1 }, message);
  });
  return {
    agent,
    beginPrompt() { turns = 0; },
  };
}
