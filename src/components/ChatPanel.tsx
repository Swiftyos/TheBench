import { useEffect, useRef, useState } from "react";
import { activeInterview, interviewChoices, questionText } from "../agent/briefInterview";
import { downloadErrorReport } from "../lib/errorReport";
import { Markdown } from "../lib/markdown";
import type { UiMessage, Sources, useAgent } from "../hooks/useAgent";

type Props = {
  events: ReturnType<typeof useAgent>["events"];
  provider: string;
  files: string[];
  draftMention?: { path: string; seq: number } | null;
  permissions: ReturnType<typeof useAgent>["permissions"];
  messages: UiMessage[]; busy: boolean; ready: boolean; field: string; goal: string;
  onSend: (text: string) => void; onStop: () => void; onSetup: () => void;
  onArtifact: (file: string) => void;
};

function activeMention(value: string, cursor: number): { start: number; query: string } | null {
  const before = value.slice(0, cursor);
  const match = before.match(/(?:^|\s)@([\w./-]*)$/);
  if (!match) return null;
  return { start: cursor - match[1].length - 1, query: match[1] };
}
function Links({ sources }: { sources: Sources }) {
  return <ol className="sources">{sources.map((s,i) => <li key={i}><a href={s.url} target="_blank" rel="noreferrer" title={s.snippet}>{s.title} ↗</a></li>)}</ol>;
}

export function ChatPanel({ events, provider, files, draftMention, permissions: { request, fullAuto, changeMode }, messages, busy, ready, field, goal, onSend, onStop, onSetup, onArtifact }: Props) {
  const [text, setText] = useState("");
  const [cursor, setCursor] = useState(0);
  const [mentionIndex, setMentionIndex] = useState(0);
  const [dismissedAt, setDismissedAt] = useState<number | null>(null);
  const [reportError, setReportError] = useState("");
  const [savingReport, setSavingReport] = useState(false);
  const reportDialog = useRef<HTMLDialogElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const prompt = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (log.current) log.current.scrollTop = log.current.scrollHeight; }, [messages, request, busy]);
  useEffect(() => {
    if (!draftMention) return;
    const token = "@" + draftMention.path + " ";
    setText(current => current.includes("@" + draftMention.path) ? current : token + current.trimStart());
    setDismissedAt(null);
    requestAnimationFrame(() => {
      const el = prompt.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
      setCursor(el.value.length);
    });
  }, [draftMention]);
  const mention = activeMention(text, cursor);
  const mentionMatches = mention && dismissedAt !== mention.start
    ? files.filter(f => f.toLowerCase().includes(mention.query.toLowerCase())).slice(0, 8)
    : [];
  useEffect(() => { setMentionIndex(0); }, [mention?.start, mention?.query]);
  function insertMention(path: string) {
    if (!mention) return;
    const before = text.slice(0, mention.start);
    const after = text.slice(cursor);
    const next = before + "@" + path + (after.startsWith(" ") ? "" : " ") + after;
    const nextPos = before.length + path.length + 2;
    setText(next);
    setDismissedAt(null);
    requestAnimationFrame(() => {
      const el = prompt.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(nextPos, nextPos);
      setCursor(nextPos);
    });
  }
  const last = messages.at(-1);
  const question = last?.role === "assistant" && !last.streaming && !last.error && activeInterview(last.text)
    ? questionText(last.text) : "";
  const { options, multiple } = interviewChoices(last?.text ?? "");
  const [choices, setChoices] = useState<string[]>([]);
  useEffect(() => setChoices([]), [last?.id]);
  const answer = [choices.join(", "), text.trim()].filter(Boolean).join(". ");
  function choose(option: string) {
    setChoices(current => current.includes(option) ? current.filter(item => item !== option)
      : multiple ? [...current.filter(item => item !== "Not sure yet"), option] : [option]);
  }
  function send(value: string) {
    onSend(value);
    setChoices([]);
    setText("");
  }
  function submit() {
    if (busy) return;
    if (!ready) return onSetup();
    if (answer) send(answer);
  }
  const starters = [
    ["Explore concepts", "Start concept exploration. Compare three mechanisms and ask about the most important missing constraint. " + goal],
    ["Size a mechanism", "Help me size an actuator. Ask about load, motion and duty cycle, then show the calculations."],
    ["Design brief", "Start a design brief interview. "],
    ["Create an HTML page", "Create a static HTML comparison of the design options in concepts.html, with inline CSS.\nTopic: "],
  ];
  return <section className="conversation" aria-label="Chat with Pal">
    <div ref={log} className="timeline" aria-live="polite">
      {!messages.length && <div className="intro">
        <img src="assets/buddy.svg" alt="" />
        <small>{field || "Hardware · Mechatronics · Robotics"}</small>
        <h1>{field ? "Let’s explore the concept." : "What are we building?"}</h1>
        <p>{goal || "Bring an idea, a design constraint or a question. Pal can help compare mechanisms, size components and draft your first brief."}</p>
        <div className="starters">{starters.map(([title, value]) => <button key={title} onClick={() => {setText(value); prompt.current?.focus();}}>{title} ↗</button>)}</div>
      </div>}
      {messages.filter(m => m.role === "user" || m.streaming || m.text.trim() || m.tools.length || m.sources?.length || m.error).map(m => <article key={m.id} className={"msg " + m.role}>
        {m.role === "user" ? <><div>{m.text}</div>{!!m.sources?.length && <Links sources={m.sources} />}</> : <>
          {m === last && question ? <section className="interview-card" aria-labelledby="brief-question">
            <strong>Pal · Design brief</strong>
            <h2 id="brief-question">{question}</h2>
            <fieldset disabled={busy || !ready}>
              <legend>{options.length ? (multiple ? "Pick any that apply" : "Pick one") + " or type your answer below." : "Type your answer below."}</legend>
              <div className="answer-options">
                {options.map(option => <button key={option} aria-pressed={choices.includes(option)} onClick={() => choose(option)}>{option}</button>)}
                {question.endsWith("?") && <button aria-pressed={choices.includes("Not sure yet")} onClick={() => setChoices(choices.includes("Not sure yet") ? [] : ["Not sure yet"])}>Not sure yet</button>}
                <button onClick={() => { setChoices([]); prompt.current?.focus(); }}>Write my own ↓</button>
              </div>
              <div className="brief-actions">
                {question.endsWith("?") && <button onClick={() => send("What do you mean?")}>Rephrase</button>}
                <button onClick={() => send("Draft design brief")}>Draft design brief</button>
                <button onClick={() => send("Cancel brief")}>Cancel brief</button>
              </div>
            </fieldset>
          </section> : <><strong>Pal</strong><div className="body"><Markdown source={m.text.startsWith("Design brief interview · ") ? questionText(m.text) : m.text} />{m.streaming && <span className="caret" />}</div></>}
          {m.tools.map(t => t.name === "write_file" && t.state === "done" ? <button className="open-file" key={t.id} onClick={() => onArtifact(t.summary)}>Open {t.summary} ↗</button> :
            <small key={t.id}>{t.name} · {t.summary} {t.state === "empty" ? "· No relevant sources" : t.state === "done" ? "✓" : t.state === "error" ? t.output.slice(0, 160) : "…"}</small>)}
          {!!m.sources?.length && <Links sources={m.sources} />}
          {m.error && <p role="alert">{m.error}</p>}
        </>}
      </article>)}
      {request && <section className="search-request" aria-label="Search permission">
        <strong>Allow Pal to send this search to {request.provider}?</strong>
        <p dir="auto">{request.query}</p>
        <div className="actions">
          <button onClick={() => request.decide(false)}>Decline</button>
          <button className="solid" onClick={() => request.decide(true)}>Allow once</button>
        </div>
      </section>}
    </div>
    <div className="compose">
      {!!mentionMatches.length && <div className="mention-menu" role="listbox" aria-label="Reference a workspace file">
        {mentionMatches.map((path, i) => <button key={path} type="button" role="option" aria-selected={i === mentionIndex}
          onMouseDown={e => { e.preventDefault(); insertMention(path); }}>@{path}</button>)}
      </div>}
      {!!choices.length && <div className="answer-summary">{choices.join(", ")} <button onClick={() => setChoices([])}>Clear ×</button></div>}
      <textarea id="prompt" aria-label="Message Pal" ref={prompt} rows={question ? 2 : 3} value={text} placeholder={question ? choices.length ? "Add details (optional)…" : "Type your own answer…" : files.length ? "Ask Pal about your design… (type @ to reference a file)" : "Ask Pal about your design…"}
        onChange={e => { setText(e.target.value); setCursor(e.target.selectionStart); setDismissedAt(null); }}
        onClick={e => setCursor(e.currentTarget.selectionStart)}
        onKeyUp={e => setCursor(e.currentTarget.selectionStart)}
        onKeyDown={e => {
          if (e.nativeEvent.isComposing) return;
          if (mentionMatches.length) {
            if (e.key === "ArrowDown") { e.preventDefault(); setMentionIndex(i => (i + 1) % mentionMatches.length); return; }
            if (e.key === "ArrowUp") { e.preventDefault(); setMentionIndex(i => (i - 1 + mentionMatches.length) % mentionMatches.length); return; }
            if (e.key === "Tab" || (e.key === "Enter" && !e.shiftKey)) { e.preventDefault(); insertMention(mentionMatches[mentionIndex] ?? mentionMatches[0]); return; }
            if (e.key === "Escape") { e.preventDefault(); setDismissedAt(mention?.start ?? null); return; }
          }
          if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); }
        }} />
      <div className="actions">
        <label className="search-mode" title="Send external searches without asking until you switch chats or reload">
          <input type="checkbox" role="switch" checked={fullAuto} onChange={e => changeMode(e.target.checked)} />
          Full-auto searches
        </label>
        {busy ? <button className="solid" onClick={onStop}>Stop</button> : <button className="solid" onClick={submit} disabled={ready && !answer}>{ready ? "Send ↑" : "Set up AI"}</button>}
      </div>
    </div>
    <small className="disclaimer">{provider && `API: ${provider} · `}{fullAuto ? "Automatic searches are on for this chat. Brief reviews still ask first." : "Check estimates and safety limits before building."} <button className="error-report" aria-haspopup="dialog" onClick={() => { setReportError(""); reportDialog.current?.showModal(); }}>Download error report</button></small>
    <dialog ref={reportDialog} aria-labelledby="report-title" aria-describedby="report-details">
      <h3 id="report-title">Download error report?</h3>
      <p id="report-details">The JSON file includes up to 32 recent messages from this chat, search terms, filenames and diagnostic events. Nothing is uploaded. Review it for private information before sharing.</p>
      {reportError && <p role="alert">{reportError}</p>}
      <div className="actions">
        <button disabled={savingReport} onClick={() => reportDialog.current?.close()}>Cancel</button>
        <button className="solid" disabled={savingReport} onClick={async () => {
          setReportError("");
          setSavingReport(true);
          try {
            await downloadErrorReport(messages, events.current, busy, fullAuto, !!request);
            reportDialog.current?.close();
          } catch (error) {
            if (!(error instanceof DOMException && error.name === "AbortError")) {
              setReportError("Could not save the report. Try another folder or check write permissions.");
            }
          } finally {
            setSavingReport(false);
          }
        }}>{savingReport ? "Saving…" : "Save JSON"}</button>
      </div>
    </dialog>
  </section>;
}
