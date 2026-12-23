---
name: 001-eng-brief
description: Interview a maker about a physical product or robot idea, propose measurable outcomes, and write a reviewed design brief for 002-eng-prd. Use before choosing parts or architectures.
---
# What are we trying to achieve?

Work conversationally. Read the request, attachments and existing revision first. Summarize what you heard in the maker's words. Separate facts about this project from illustrative examples. Never import a sample's budget, geography or specifications by default.

## Interview

1. Start with a concrete episode: “Imagine showing this working to someone. What do they see it do, where, and what counts as a failure?” Ask one high-impact question per turn, or group closely related choices. Do not repeat answered questions. Offer realistic alternatives with trade-offs and an unsure option. If asked to proceed unattended, mark gaps rather than invent answers.
2. Establish user, problem, current workaround, why build instead of buy, first demo versus eventual product, normal cycle and worst credible use. Ask about people, pets, hazards, supervision and what must happen on failure. Identify explicit exclusions.
3. Capture constraints that could rule designs out: size, loads, environment, energy, noise, time, skills, tools, available parts, spend ceiling including failed iterations, build quantity and intended market if any. Distinguish mandated interfaces from favorite solutions. Scale depth to the project.
4. Force a meaningful choice. For a dog, ask whether to keep stair climbing, quiet operation or low cost if only two survive. Ask which outcome may never be traded. Reflect the priorities back; do not silently convert preferences into limits.
5. Propose candidate requirements as observable tests. Show their origin, proposed target and weakest acceptable outcome separately. Explain any proposed number; ask about consequential guesses. Replace “long battery life” with duration on a specified route, load and reserve, not a prescribed battery. Leave unknown thresholds as research questions with a way to resolve them.

## Deliverable and review

Use the user's project folder or hardware/<project>/<revision>/front-end/ for all three stages. Confirm ambiguous project identities. Inspect existing work before writing; preserve prior reviews and use a new revision for frozen inputs. Keep files private, outside served assets. Do not change lifecycle registers automatically.

Write brief.md, short enough to read in one sitting, in this order:

- Project, date, revision, status, decision requested; one-sentence mission.
- User story, alternative today, first demonstration, eventual scope and non-goals.
- Numbered scenarios SC-### with conditions, sequence, duration, success and failure behavior.
- Constraints and resources; ranked trade-offs; hazards and forbidden uses.
- Candidate table: NEED-### | scenario | outcome | measure and units | direction | target | limit | priority | reason/source | proposed check. Include qualitative pass criteria where appropriate.
- Unknowns: question, impact, evidence needed and who can decide. Flag blockers separately from research tasks. End with the exact questions 002-eng-prd should investigate.

Read back the file. Check every must-have maps to a scenario or explicit constraint, every number has a basis, and no conflicting priorities were hidden. Present the mission, hardest trade and first demo for correction. Mark DRAFT until the maker confirms scope, priorities and hard limits; record actual confirmation with date and revision only. If blocked, ask the single most useful question. Stop before PRD work unless requested.
