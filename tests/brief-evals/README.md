# 001-eng-brief workbench evaluations

In Studio select Design brief, send the starter, answer the interview, then send Draft design brief. Or send Draft a design brief for … with your notes in one message. Use a fresh workspace or specify a new filename, e.g. Draft design brief in revision-b.md. Drafts are not approvals.

## Run

- npm test runs the offline regression tests. No model download.
- Start npm run dev, then python3 scripts/eval-brief.py http://127.0.0.1:5173 > /tmp/brief-results.json (adjust URL to Vite). Requires Playwright for Python, Chrome and WebGPU with shader-f16. First run caches the pinned 2.1 GB Omni model in a separate Chrome profile; set PAL_EVAL_PROFILE to reuse a different dedicated profile. Exit status is nonzero on a failed check. Results include full drafts, failed checks and per-case seconds excluding model load.
- For a local LFM3 1.7B GGUF comparison start llama-server with the model and a 4096-token context, then LFM_PORT=8080 npx vitest run tests/briefLive.test.ts (adjust port). Uses the LFM3 chat template without reasoning, not the browser worker.

- For Qwen4, keep llama-server running on 127.0.0.1:9931 with -hf unsloth/Qwen4-35B-A3B-GGUF:UD-Q4_K_XL. In Studio, unload any active model, select OpenAI-compatible API, choose the llama.cpp preset and connect. This text-only adapter checks /v1/models, then streams /v1/chat/completions using the server chat template with thinking disabled outside native briefs and temperature 0 (overrides server sampling for Studio requests only). Keep the server bound to loopback. To benchmark without the UI, run QWEN_RESULTS=/tmp/qwen.json npx vitest run tests/briefLive.test.ts and import the JSON. The live test checks draft completion; inspect individual rubric failures in the dashboard.

## Brief strategies

LFM3 Omni 2B now uses Detailed by default. The original Guided run remains available for comparison. The smaller 350M browser model uses Guided.

Detailed asks the model for a comparison trial, a trade-off, misleading successes and repeatability concerns. Thresholds and candidate outcomes come from maker notes, not unselected options. Additional maker constraints can trigger additional check requests.

 The local Qwen preset defaults to Native; select Guided in model setup to compare. This choice applies to both Studio and evaluations. The CLI defaults to Guided for backward compatibility; run QWEN_NATIVE=1 QWEN_RESULTS=/tmp/qwen-native.json npx vitest run tests/briefLive.test.ts for Native.

Native asks the model to formulate every interview question and review the maker notes in one structured drafting pass. The model supplies the scenarios, success outcome, measures, checks, trade-off and open questions. The shared renderer retains maker constraints, draft status and the table layout. Invalid output is reported, not replaced with guided suggestions. The llama.cpp preset requests enable_thinking=true with reasoning_budget_tokens=128 for those calls (server support varies); total generation caps are 768 for a question and 2048 for the review. Generic API presets use the provider's thinking defaults. Reasoning deltas are not used in the report.

The comparison changes both the prompts and thinking settings, not just the token budget. The interview rubric rewards the same decisions as the Guided question bank. Inspect alternative native questions manually: keyword mismatches can penalize useful choices. Scripted replies do not adapt to generated questions.

## Other OpenAI-compatible APIs

Choose OpenRouter or Custom, enter the API base (including /v1 or /api/v1, not /chat/completions), exact model ID and optional bearer key. Leave Disable thinking off unless the server supports llama.cpp chat_template_kwargs. Studio sends text requests directly from the browser; the endpoint must allow CORS and use HTTPS outside localhost. Connecting checks /models without a paid generation; providers without that route (404/405) are verified only on the first prompt. Use a restricted key on a trusted device. Keys aren't saved to browser storage or evaluation exports. Reconnect after a refresh.

Chat may include prior messages and project files. A full evaluation makes multiple requests per case and may incur charges. API timings include network latency.

## Compare runs

Open studio.html#evals. Choose the local model, optionally append a prompt instruction and run the suite. Compare the same case in A and B, then expand the transcript and actual prompts. Times include model dispatch and generation, not the initial download/load. Elapsed also includes orchestration and storage. Different runtimes and concurrent work can affect timings. Export to JSON before clearing browser storage. Compare only runs with the same fixtures and rubric; partial totals are not directly comparable.

## Rubric

Each dimension is the percentage of its binary checks met. Means exclude N/A. See scoreBrief in src/agent/briefEvals.ts for the exact tests. No single weighted score hides a mandatory failure.

- Engineering depth: project terms in the risk and research questions; a concrete demo line.
- Interview: single questions, no repeats, adaptation to provided facts, no early writes, the drone opening and at least one follow-up about a scenario-specific engineering decision. Not scored for direct drafts. Older 25-case results predate the decision check.
- Traceability: fixture-specific facts, NEED/SC links and checks, target versus minimum.
- Factual fidelity: draft status, unsupported numbers or features, false test claims and explicit fault behavior.
- Verification: distinct checks, observable project-specific steps, pass/fail language, explicit fault test or blocker.
- Presentation: ordered headings, parsed table widths/rows, mission and paragraph length.

The 43 cases include eight new robotics and eight home automation interviews. Compare indoor hovering with outdoor parcel flight: the latter already specifies duration and payload, so the next question should explore wind rather than ask for those values again. Other examples include tolerance to a docking offset, handling a fragile cup, false pet triggers and manual overrides. Scripted answers exercise routing, not a human judgment of relevance. A short script can end before a useful second probe is reached.

All strategies now generate questions and choices with the selected model. Short example conversations demonstrate fit, purpose, load and trigger questions. Every project gets the same demonstrations, followed by its own real chat history. Copied examples and near-repeats prompt a retry. Exact model identifiers and measurements use free text rather than guessed lists. A second request supplies answer options when needed. Malformed choices degrade to free text. Inspect transcripts for relevance: the shape checks cannot verify semantic fit. The bundled benchmark runs predate this change and do not measure the new interview.

Automated flags are review leads. Matching words does not guarantee the right meaning; a synonym can also trigger a false negative. Manually compare the maker's conditions, the proposed check and the decisions required before acting on any result.

Both runners use src/agent/briefEvals.ts, the real agent and isolated workspaces. Scout.md is an example from the browser run, not a golden string. Compare the actual texts as well as pass counts. Check that each proposed test distinguishes success from failure, constraints keep their original meaning, missing information is not quietly filled in, and each risk and research question is useful. The checks cannot establish engineering validity or safety.
