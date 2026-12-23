import { captureDiagnostics, diagnostic, trace, type Diagnostic } from "../agent/diagnostics";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Workspace } from "../agent/workspace";
import { isSearch, type searchWeb } from "../agent/research";
import type { AgentEvent, AgentMessage } from "@earendil-works/pi-agent-core";
import { createDesignAgent } from "../agent/agent";
import { client } from "../lib/modelClient";

export type UiTool = { id: string; name: string; summary: string; state: "running" | "done" | "error" | "empty"; output: string };
export type Sources = Awaited<ReturnType<typeof searchWeb>>;
export type UiMessage = { sources?: Sources; id: string; role: "user" | "assistant"; text: string; tools: UiTool[]; streaming: boolean; error?: string };

const nextId = () => crypto.randomUUID();

function summarize(name: string, args: Record<string, unknown> = {}): string {
  if (isSearch(name)) return String(args.query ?? "");
  switch (name) {
    case "read_file": case "write_file": case "delete_file": return String(args.path ?? "");
    case "list_files": return "workspace";
    case "workbench_tools": return "local tools";
    case "run_workbench_tool": return String(args.app ?? args.tool ?? "");
    default: return "";
  }
}

function resultText(result: unknown): string {
  const r = result as { content?: { text?: string }[] } | undefined;
  return (r?.content ?? []).map((c) => c?.text ?? "").join("\n");
}

function assistantText(message: { content?: unknown }): string {
  const content = (message.content ?? []) as { type?: string; text?: string }[];
  return content.filter((b) => b?.type === "text").map((b) => b.text ?? "").join("");
}

type History = { ui: UiMessage[]; transcript: AgentMessage[] };
function restore(key: string): History {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || "null");
    if (Array.isArray(saved?.ui) && Array.isArray(saved?.transcript)) return saved;
  } catch (error) { diagnostic("warn", "Chat restore failed", {}, error); }
  return { ui: [], transcript: [] };
}

export type SearchRequest = { confirm: boolean; provider: string; query: string; decide: (allow: boolean) => void };

export function useAgent(workspace: Workspace, project: string, chatId: string) {
  const logKey = "palware.diagnostics." + chatId;
  const [initialEvents] = useState<Diagnostic[]>(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(logKey) ?? "[]");
      if (Array.isArray(saved)) return saved.filter(e => e?.details && typeof e.event === "string").slice(-200);
    } catch { /* Storage can be disabled. Keep in-memory diagnostics available. */ }
    return [];
  });
  const events = useRef(initialEvents);
  useEffect(() => {
    const detach = captureDiagnostics(events.current, () => {
      try { sessionStorage.setItem(logKey, JSON.stringify(events.current)); } catch { /* Memory only. */ }
    });
    const onError = (e: ErrorEvent) => diagnostic("error", "Browser error", { line: e.lineno, column: e.colno }, e.error ?? e.message);
    const onRejection = (e: PromiseRejectionEvent) => diagnostic("error", "Unhandled rejection", {}, e.reason);
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      detach();
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);
  const key = "palware.thread." + chatId;
  const [history] = useState(() => restore(key));
  const [saveError, setSaveError] = useState(false);
  const [request, setRequest] = useState<SearchRequest | null>(null);
  const [fullAuto, setFullAuto] = useState(false);
  const auto = useRef(false);
  const pending = useRef<SearchRequest | null>(null);
  function approve(provider: string, query: string, signal?: AbortSignal, confirm = false): Promise<boolean> {
    if (signal?.aborted || pending.current) return Promise.resolve(false);
    trace("Search permission", { provider, mode: auto.current && !confirm ? "automatic" : "ask" });
    if (auto.current && !confirm) return Promise.resolve(true);
    return new Promise(resolve => {
      const cancel = () => decide(false);
      function decide(allow: boolean) {
        if (pending.current?.decide !== decide) return;
        signal?.removeEventListener("abort", cancel);
        pending.current = null;
        setRequest(null);
        trace("Search decision", { allow, aborted: !!signal?.aborted });
        resolve(allow);
      }
      signal?.addEventListener("abort", cancel, { once: true });
      pending.current = { confirm, provider, query, decide };
      setRequest(pending.current);
    });
  }
  function changeMode(enabled: boolean) {
    auto.current = enabled;
    setFullAuto(enabled);
    if (enabled && !pending.current?.confirm) pending.current?.decide(true);
  }
  const designRef = useRef<ReturnType<typeof createDesignAgent> | null>(null);
  if (!designRef.current) designRef.current = createDesignAgent(client, workspace, project, history.transcript, approve);
  const uiRef = useRef<UiMessage[]>(history.ui);
  const [messages, setMessages] = useState<UiMessage[]>(history.ui);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (busy || !messages.length) return;
    const ui = messages.map(m => ({ ...m, tools: m.tools.map(t => ({ ...t, output: t.output.slice(0, 600) })) }));
    const transcript = designRef.current!.agent.state.messages.filter(m => m.role !== "system").slice(-32);
    try { localStorage.setItem(key, JSON.stringify({ ui, transcript })); setSaveError(false); }
    catch (error) { diagnostic("error", "Chat save failed", {}, error); setSaveError(true); }
  }, [busy, messages, key]);

  const publish = useCallback(() => {
    setMessages(uiRef.current.map((m) => ({ ...m, tools: m.tools.map((t) => ({ ...t })) })));
  }, []);

  useEffect(() => {
    const { agent } = designRef.current!;
    const lastAssistant = () => {
      for (let i = uiRef.current.length - 1; i >= 0; i--) if (uiRef.current[i].role === "assistant") return uiRef.current[i];
      return undefined;
    };
    const onEvent = (event: AgentEvent) => {
      if (event.type === "tool_execution_start" || event.type === "tool_execution_end") {
        trace(event.type, { tool: event.toolName, callId: event.toolCallId, failed: event.type === "tool_execution_end" ? event.isError : undefined });
      } else if (event.type === "turn_start" || event.type === "agent_end") trace(event.type, {});
      switch (event.type) {
        case "message_start": {
          if (event.message.role === "assistant") {
            uiRef.current.push({ id: nextId(), role: "assistant", text: "", tools: [], streaming: true });
            publish();
          }
          break;
        }
        case "message_update": {
          if (event.message.role !== "assistant") break;
          const target = lastAssistant();
          if (target?.streaming) { target.text = assistantText(event.message); publish(); }
          break;
        }
        case "message_end": {
          const m = event.message;
          if (m.role !== "assistant") break;
          const target = lastAssistant();
          if (target) {
            target.text = assistantText(m);
            target.streaming = false;
            const stopReason = (m as { stopReason?: string }).stopReason;
            const errorMessage = (m as { errorMessage?: string }).errorMessage;
            if (stopReason === "error") target.error = errorMessage || "The local model failed.";
            else if (stopReason === "aborted") {
              diagnostic("warn", "Turn aborted", { awaitingSearch: !!pending.current }, errorMessage);
              target.error = target.error || "Stopped.";
            }
            publish();
          }
          break;
        }
        case "tool_execution_start": {
          const target = lastAssistant();
          if (!target) break;
          let tool = target.tools.find((t) => t.id === event.toolCallId);
          if (!tool) {
            tool = { id: event.toolCallId, name: event.toolName, summary: summarize(event.toolName, event.args), state: "running", output: "" };
            target.tools.push(tool);
          }
          tool.state = "running";
          publish();
          break;
        }
        case "tool_execution_end": {
          const target = lastAssistant();
          if (!target) break;
          let tool = target.tools.find((t) => t.id === event.toolCallId);
          if (!tool) {
            tool = { id: event.toolCallId, name: event.toolName, summary: "", state: "running", output: "" };
            target.tools.push(tool);
          }
          tool.state = event.isError ? "error" : "done";
          tool.output = resultText(event.result);
          if (isSearch(event.toolName) && !event.isError) {
            const result = event.result as { details?: { sources?: Sources } };
            target.sources = result.details?.sources;
            if (!target.sources?.length) tool.state = "empty";
          }
          publish();
          break;
        }
        case "agent_end": {
          for (const m of uiRef.current) m.streaming = false;
          publish();
          setBusy(false);
          break;
        }
        default: break;
      }
    };
    const off = agent.subscribe((event) => { onEvent(event); });
    return () => {
      if (agent.state.isStreaming) diagnostic("warn", "Chat closed during turn", { awaitingSearch: !!pending.current });
      off(); agent.abort(); pending.current?.decide(false);
    };
  }, [publish]);

  const send = useCallback((text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const design = designRef.current!;
    uiRef.current.push({ id: nextId(), role: "user", text: clean, tools: [], streaming: false });
    publish();
    setBusy(true);
    trace("Prompt started", { model: client.modelName, length: clean.length });
    design.beginPrompt();
    design.agent.prompt(clean).catch((error: unknown) => {
      diagnostic("error", "Prompt failed", {}, error);
      uiRef.current.push({ id: nextId(), role: "assistant", text: "", tools: [], streaming: false, error: error instanceof Error ? error.message : String(error) });
      publish();
      setBusy(false);
    });
  }, [publish]);

  const stop = useCallback(() => {
    diagnostic("warn", "Stop requested", { awaitingSearch: !!pending.current });
    designRef.current?.agent.abort();
    pending.current?.decide(false);
  }, []);

  const clear = useCallback(() => {
    if (busy) return;
    designRef.current?.agent.reset();
    uiRef.current = [];
    events.current.length = 0;
    try { sessionStorage.removeItem(logKey); } catch { /* Memory only. */ }
    publish();
  }, [busy, publish]);

  return { events, permissions: { request, fullAuto, changeMode }, messages, busy, send, stop, clear, saveError };
}
