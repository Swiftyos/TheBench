---
name: engineering-process
description: Guide a small AI through a physical product or hardware project from idea to production review, or resume at the next incomplete phase.
---
# General engineering process

## Mandatory delegation — coordinator only

If you are already the assigned phase subagent, read this master for constraints only. Do not spawn anyone, reinitialize the project or run the route. Return to your assigned skill.

The parent invokes engineering-process once and coordinates. For every step in scope (including a single step, a blocked or proposed NA step, or requested media), spawn a **fresh, separate subagent**. A full numbered route has 16 workers, one at a time in order. Never reuse a worker across phases, load its skill on its behalf or do its work yourself. If delegation or skill invocation is unavailable, stop and report BLOCKED; do not silently fall back to solo work.

Send this brief, replacing every bracketed field:

> You are the sole worker for [exact skill name]. Your **first action** must be to invoke [exact skill name] using the host skill tool (e.g. load_skill). Before that, do not plan, read files, run commands or invoke another skill. If unavailable, stop and report BLOCKED. After invocation, read engineering-process/SKILL.md as reference only, then inspect [project path, revision, inputs, previous evidence and unresolved holds]. Do only [goal] using that skill. Write only [assigned outputs]; leave progress and invocation logs to the coordinator. No delegation, approvals or physical operations. Return your first invocation reference, files, checks and actual results, omissions, proposed status and next decision.

Before dispatch, provide the actual paths, scope and review limits. After return, match the worker and first skill call against the execution trace. If wrong or unverifiable, do not credit the phase; stop or retry with a fresh worker. Inspect saved outputs and rerun relevant checks before recording the handoff. Record the worker reference and first invocation reference in progress notes; never invent IDs. Respect the review gates below before dispatching the next step. For release, finalize the tracker before sealing its hash; do not mutate sealed records.

## Choose the route

Use this family for mechanical parts, furniture, fixtures, enclosures, tools, instruments, electronics and mixed hardware. For robots use robot-process instead. Keep the original route for existing progress.csv files; never mix phase prefixes. Shared media skills work on either route. Do not impose motors, electronics, software, motion or simulation on a passive design.

- Passive example: for a shelving bracket, define load, wall interface and allowable deflection. Check strength, fasteners, finish, tolerances and inspection. Propose electronics as NA with rationale; follow the review rule below.
- Electronic example: for a sensor box, check board keepouts, power, heat, ingress, connector access and mounting. Include electronics and consider outsourced fabrication instead of internal CNC.
- For a single task use just the matching phase with its inputs. For a full lifecycle mark scope explicitly; a one-off prototype is not production approval. Treat discipline-specific steps as conditional. If a prior phase is reviewed NA, cite that rationale in dependent work instead of inventing its files. For a real empty register (e.g. zero issues), document a scoped negative finding, reviewer and evidence; never fabricate an event.

## Start or resume

1. Identify project, revision, goal and current files. Read the actual progress.csv and evidence first. If absent, ask what the product must do, where, for whom and at what volume. Never invent market or risk class.
2. For a new baseline run from workspace root:    `python3 .agents/skills/engineering-process/project.py init hardware/example/A` (replace example/A). This creates empty templates, not results. For an existing folder, copy only missing templates; never overwrite prior evidence. Keep job files under the revision directory, not in the skill folders. Use a private location for confidential designs; don't put them on a served website.
3. Run `python3 .agents/skills/engineering-process/project.py check hardware/example/A` to find the next phase. Delegate the corresponding phase using the brief above. Read references.md for standards. Use a preliminary BOM during CAD, then reconcile after drawings. Plan tests with requirements. Revisit safety at each gate.
4. Copy exact identifiers across records. Example chain (illustrative only): REQ-004 → HAZ-002 → ASM-010 / P-014 rev A → drawing D-014 → OP-020 → TEST-009 → raw file for serial S001. Use relative paths, explicit units, date, tool/version and source revision. One row per link if many-to-many.
5. Have the worker complete the procedure, then inspect saved outputs and record the phase in progress.csv. Never use placeholders as facts. Distinguish measured, calculated, vendor-rated, assumed and unknown. Do not invent files, citations, approvals, machine settings or test results. No tool? Write a precise execution and inspection plan; report NOT RUN.
6. Use DRAFT, BLOCKED or REVIEW. Only record ACCEPTED from a real named reviewer with dated evidence covering the gate. NA needs a reviewed rationale (e.g. passive mechanism, no PCB). Do not skip requirements, risk or release. For ACCEPTED/NA use a local review record path in evidence. To avoid deadlock, acceptance is scoped to the next step: e.g. CAM may be accepted for offline review before operator prove-out; record deferred actions and close them before production. Release acceptance means dossier review only.
7. For any changed input, identify affected dependencies, reopen them as DRAFT and repeat checks. Fork a new revision for a frozen baseline. Never advance physical operations on unresolved safety issues. No purchasing, powering, machine operation, certification or production authorization. Escalate to qualified people. A file checker cannot establish safety.

## Artifact contract — required before handoff

The route table names the primary records, not the entire delivery. Include the specialist's native files, derived files, reports and raw evidence. Preserve the matching skill pack with each baseline; do not silently rewrite legacy records to pass a newer checker. These are house forms for design review, not a claim of standards compliance. Identify contractual document rules and resolve conflicts before issue.

- Coordinator owns progress.csv (one ordered row per numbered skill) and invocations.jsonl (one receipt per invocation on the full route). Workers return findings, not edits to these records. For release, the worker prepares the manifest inventory; the coordinator freezes progress, refreshes its digest in manifest.csv, verifies the final manifest and only then records the release receipt. Never hash the manifest or receipt log into itself.
- Copy the matching UTF-8 Markdown template verbatim, then replace every TBD. Keep its title, field order, numbered headings and table headers. Read the embedded comments in source; guidance is not evidence. Use ### for additions. Use a stable project/type/sequence ID such as FIX-CON-001, revision equal to folder name, YYYY-MM-DD, actual author or agent reference and issue status DRAFT, BLOCKED or REVIEW. This describes the issue as submitted; approval lives separately in progress.csv and the dated review record. Never backdate or sign for someone.
- CSV: preserve the exact first line, UTF-8, comma delimiter, one record per line, quote commas and double embedded quotes. Use stable IDs, explicit units and revision-relative paths. Leave unobserved traveler measurements and signatures blank, never invent results. For unknown inputs record impact, responsible role and resolution gate; for inapplicable fields state why. For a genuinely empty issues.csv keep only its header and supply issues-none.md with scope, reviewer, date and evidence. Never fabricate a row to satisfy a check.
- Independently run the worker's validate command against saved files. Inspect linked evidence, open native and exported files, recalculate a critical value, and reconcile IDs, units, revisions and gates. A format pass is not technical acceptance. Return incomplete work as BLOCKED with the exact missing artifact, consequence and next action. NA requires independent review, not an empty form.

## Route

| Step | Skill | Files |
|---|---|---|
| 1 | engineering-concept | brief.md |
| 2 | engineering-requirements | requirements.csv |
| 3 | engineering-standards | standards.csv, hazards.csv |
| 4 | engineering-architecture | architecture.md, interfaces.csv |
| 5 | engineering-sizing | sizing.md |
| 6 | engineering-cad | cad.md |
| 7 | engineering-electronics | electronics.md, wiring.csv |
| 8 | engineering-simulation | simulation.md |
| 9 | engineering-drawings | drawings.csv |
| 10 | engineering-bom | bom.csv, buy.csv |
| 11 | engineering-dfm | route.csv, control-plan.csv |
| 12 | engineering-cam | cam.csv |
| 13 | engineering-assembly | assembly.md, traveler.csv |
| 14 | engineering-verification | tests.csv, issues.csv |
| 15 | engineering-pilot | pilot.md |
| 16 | engineering-release | manifest.csv, release.md |

## Optional product media after CAD

Use only when requested. Start at any step with suitable inputs. This branch is not a fabrication gate and is not tracked by project.py. Keep media/notes.md with the source revision, paths, assumptions, settings, review results and next action. Recheck after CAD or motion changes.

- M1 engineering-render: CAD or mesh → studio PNG, annotated or exploded view.
- M2 engineering-video: render scene or existing footage → clean motion master and optional CRT teaser.
- M3 engineering-web-gif: selected video segment → size-limited looping GIF and static JPEG.

Mark concepts clearly. Check rights and confidentiality before distribution. Media is not engineering evidence. Never publish automatically.

## End every turn with a handoff

Phase and revision / files actually saved / checks run and outcomes / missing evidence or decision / next skill and one next action. Stop at the first unresolved gate. If only planning was requested, provide the plan without claiming completion.

## Mandatory route for a full project

Invoke this master yourself. Require each fresh worker to invoke its numbered sibling first, in order, even to document why a gate is blocked. Never infer use from filenames. After init and again after each specialist's work, run from the root:

    python3 .agents/skills/engineering-process/project.py record hardware/example/A engineering-process 'unique tool-call ID' 'specific finding and outstanding hold'

Use the master call reference for initialization. For each phase substitute its exact name and the verified worker:first-skill-call reference. Keep invocations.jsonl with the bundle, outside manifest.csv to avoid a circular digest. Compare receipts with the actual agent transcript: the CLI cannot authenticate them. On changed inputs preserve the old revision, fork, reopen dependent reviews and repeat the route. For partial tasks report partial coverage. Use virtual as the digital serial. Link each hazard to one primary matching requirement/test; separate multiple hazard IDs with spaces. Include every used artifact, raw path and review in the manifest except the manifest and invocation log themselves.

    python3 .agents/skills/engineering-process/project.py audit hardware/example/A --level digital

Run all requested levels separately; report failures. Digital checks dossier integrity, not engineering adequacy; show every NOT RUN and hold. Physical (--level physical) additionally needs reviewed gates through verification, serialized traveler PASS, all tests PASS and issues/hazards CLOSED with independent evidence. Production (--level production) additionally needs accepted pilot and release, pilot-results.csv and production-review.md. Inspect the actual evidence and named decisions; no CLI result grants permission to build or ship. Never substitute a receipt for a review.
