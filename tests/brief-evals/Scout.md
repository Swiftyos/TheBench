# Scout

**DESIGN BRIEF · DRAFT**   /   Rev A   /   2026-12-21

> Robot dog for a school robotics club — Students walk a robot dog on a flat indoor course for 15 minutes.

**Review requested** — Confirm the demo, trade-off and hard limits before PRD research.

## 01   Scope

**Today** — TBD

**First demo** — Students walk a robot dog on a flat indoor course for 15 minutes.

**Later** — TBD

**Out of scope** — No stairs. No unsupervised use. No machining.

## 02   Operating scenarios

### SC-001 · First demonstration

Students walk a robot dog on a flat indoor course for 15 minutes.

**Success** — Target 20 minutes · Minimum 15 minutes

### SC-002 · Interrupted operation

On radio loss stop moving.

**Safe response** — Confirm the response before testing under supervision.

## 03   Design boundaries

**Resources** — We have a 3D printer. No machining. Budget $450 including retries.

**Stated constraints** — Students walk a robot dog on a flat indoor course for 15 minutes. Runtime target 20 minutes, minimum 15 minutes.

**Trade-off** — Keep the safe stop over speed.

**Risk to review** — Could the robot dog slip on the indoor surface?

## 04   Candidate requirements

Proposals for review, not verified results. TBD means the maker has not set a threshold.

| Need | Scenario | Outcome | Priority / basis |
| --- | --- | --- | --- |
| NEED-001 | SC-001 | Students walk a robot dog on a flat indoor course for 15 minutes. | Keep the safe stop over speed. |
| NEED-002 | SC-002 | On radio loss stop moving. | Maker failure condition |

| Need | Measure | Target | Limit |
| --- | --- | --- | --- |
| NEED-001 | At least · 15 minutes | 20 minutes | 15 minutes |
| NEED-002 | Required response observed · pass/fail | TBD | On radio loss stop moving. |

**NEED-001 · Proposed check** — Record the student's walk of the robot dog on the indoor course for 15 minutes and note any stops, hesitations, or missteps that indicate failure.

**NEED-002 · Proposed check** — Review a simulated interruption. Fail if the following response is absent: On radio loss stop moving.

## 05   Open decisions

**Maker blocker** — Which limits are mandatory? Confirm the pass criteria before selecting a concept.

**002-eng-prd · Research** — How can we quantify the effectiveness of this 15-minute indoor course on a robot dog?
