# brief — DRAFT

Project / revision: micro-duck / A  
Phase: robot-concept  
Date: 2026-12-20  
Status: DRAFT — proposed direction only; owner review not yet recorded  
Proposed direction: Option A (custom six-servo in-place expressive micro-duck), with Option B as the pre-agreed fallback. This is not an owner approval.

## Sources and assumptions

### Inputs inspected

- [morning.webp](refs/morning.webp) and [playroom.webp](refs/playroom.webp) — raw appearance references. Both files were opened by path, but this worker's thread did not render images. The appearance notes below come from the owner's written description, not from an independent visual inspection; the owner should confirm them.
- [brief.md](brief.md) — initialized template, no prior concept content.
- [progress.csv](progress.csv) — all phases initialized as DRAFT with no evidence or reviewer.
- [invocations.jsonl](invocations.jsonl) — route initialization only; no concept-phase output yet.
- No CAD, vendor quotes, measurements, test logs or other raw evidence exist in revision A.

### What is stated versus assumed

**Confirmed for this phase (from the task brief):** this is a digital-only, build-in-public, Make-style worked example that shows design choices, trade-offs and redesigns honestly. There is no physical build, purchase, powering or test in this phase. Only `brief.md` may be written.

**Owner-provided baseline, recorded as assumptions rather than confirmed facts:**

- Quantity: one-off; use: supervised indoor adult desk companion.
- Height: approximately 150–180 mm.
- Power: USB-powered.
- Behavior: non-autonomous expressive motion; operator-triggered, not self-directed.
- Actuation: six micro servos — hip and knee per leg, pan and tilt for the neck. Joint axes are not yet fixed.
- Sensing/privacy: no camera or microphone function unless the owner later approves it. A decorative eye lens is acceptable only if it is clearly non-functional.
- Appearance target (owner description): large rounded white camera-like head; single orange-ringed eye lens; orange chin/trim; exposed black micro servos and grey metal brackets; two legs with white thigh covers; rounded orange feet with yellow soles; desk/playmat setting.

**Guesses and planning estimates (not facts; to be confirmed or measured):**

- Typical use might be 1–3 sessions per day of 10–60 s each, with the adult within arm's reach. Duty cycle is unknown.
- All costs, masses, print times and current figures in this brief are unquoted planning ranges in USD for quantity 1 as of 2026-12-20. They are for comparing concepts, not purchasing or claims.
- The desk is flat and stable; external payload is zero.
- Appearance must never imply a working camera when the lens is decorative.

## Work and evidence

### Mission and boundaries

**Mission:** Produce an honest, buildable-in-principle concept for a one-off, palm-sized bipedal robot duck that sits on a supervised indoor adult desk and performs short, non-autonomous expressive motions. As a build-in-public example, the brief must preserve rejected options, fallbacks and the evidence that would change the decision.

**In scope for the concept:** stationary expressive motion (head pan/tilt, body crouch/bob/lean, small planted-foot gestures); USB-tethered operation; exposed-servo/bracket visual language; repairable digital fabrication; clear documentation of assumptions, hazards and unknowns.

**Out of scope / excluded unless re-scoped:** walking or running; autonomous navigation or recovery; camera, microphone or remote monitoring; battery power; carrying objects; child/pet use; unattended operation; outdoor or wet use; fabrication, purchasing, powering hardware, certification and publishing. If walking or child use is required, this concept must be revisited rather than quietly stretched to cover it.

### One normal use cycle

1. The adult owner places the duck on a clean, flat, indoor desk surface, clear of liquids and at least 150 mm from the desk edge. The robot stays within arm's reach.
2. The owner connects the short USB cable through a strain-relief or breakaway connection to a 5 V USB supply; there is no battery. A decorative eye lens remains blank/non-functional.
3. The owner powers it and triggers a short scripted expressive sequence (planning example: 10–30 s, slow head pan/tilt followed by a small crouch/bob and settle). Motion is operator-triggered; there is no sensing, autonomous initiative or obstacle avoidance.
4. The owner may trigger a few further short gestures while working, but does not leave the robot running unattended or move it by its head or cable.
5. At the end of the session the robot returns to a neutral rest pose, the owner stops commands and disconnects USB, then checks for loose fasteners, cable damage or heat before storage.

### Foreseeable misuse

- Leaving it running unattended, on an uneven surface, or near a desk edge, so it tips or falls.
- Pulling or tripping on the USB tether, or lifting/carrying the duck by its head or cable.
- Forcing joints by hand or blocking the head/legs while powered, causing a stall, pinch, overheating or gear damage.
- Powering from a non-5 V or USB-C PD source, or using a damaged supply/cable.
- Using it around children or pets, in a playroom, or treating it as a child's toy; the assumed use is supervised adult desk only.
- Adding a camera, microphone or network module without a new owner decision and revision.
- Letting liquids spill onto it, or expecting walking, autonomy or fall protection that it does not provide.

### Who takes control after a fault

The **named adult owner/operator supervising the session** owns control. There is no autonomous fault recovery and no remote or child control. On unexpected motion, a fall, jam, cable snag, heat, odor, smoke or electrical damage, the owner does not grab moving links: they support the body if safe and disconnect USB at the plug/socket. The desired firmware response to a command timeout or fault is to stop issuing new motion and enter a low-risk rest state; this is a convenience, not a safety function. The robot may not attempt to walk, self-right or restart itself. Re-powering waits until the owner has inspected it; qualified help is required for electrical damage. Any camera/microphone or autonomy feature requires a new owner decision and revision.

### Hard-failure screen before comparison

- **Option A (custom six-servo) and Option B (custom four-servo):** pass the hard gates only with the motion scope limited to planted-foot, in-place expression. No free walking is promised.
- **Option C (buy/reuse programmable kit):** conditional pass only after vendor/manual evidence confirms USB-only operation with the battery removed or not fitted, no camera/microphone, at least four usable DOF, a controller that accepts custom sequences, and enough servo capacity for the duck shell. Until then these are unverified gates.
- **Option D (reuse a battery smart/toy duck):** eliminated before scoring — likely camera/microphone function, unknown charging battery, glued/non-serviceable mechanism, and no reliable way to verify privacy or safe control.

### Concepts compared

All cost and mass values are rough unquoted planning estimates, not measurements. No weighted score is used because the weights are not owner-confirmed; the ratings show the trade-offs directly.

| Option | Cost (planning) | Mass (planning) | Fabrication access | Service | Hazards | Expressiveness |
|---|---|---|---|---|---|---|
| **A — Custom six-servo micro-duck** (2 hip + 2 knee + pan/tilt neck; FDM-printed shell/brackets, off-the-shelf micro servos, 5 V USB controller) | US$95–160 parts; tools/3D printer excluded; est. 6–12 h printing plus assembly | Est. 320–430 g; design budget ≤420 g | **Medium:** CAD, FDM printer or print service, soldering iron and hand tools | **Good:** split shell, screw-mounted servos, plugs; replace one servo without scrapping the robot | **Medium:** six pinch zones, head-heavy tip risk, USB tether; no battery | **High:** head pan/tilt plus crouch, bob and lean with feet planted; no stepping/walking |
| **B — Custom four-servo waddle duck** (2 hip + pan/tilt neck; fixed or compliant knee legs) | US$70–120 parts; fewer prints and fasteners | Est. 230–350 g; budget ≤350 g | **Low–medium:** fewer parts, same basic tools; quicker to revise | **Very good:** fewer actuators and wear points; fixed/spring knees are simple spares | **Lower–medium:** four pinch zones, lighter body; tip and tether risks remain | **Medium:** head pan/tilt and body rock/waddle with planted feet; no knee crouch and no step |
| **C — Buy/reuse programmable biped/desk robot kit**, with duck shell adapted | US$60–160 kit plus US$15–40 adapters/shell/power; needs quotes | Est. 300–550 g, kit-dependent | **Low:** screwdriver and PC; shell adaptation may still need printing | **Mixed:** vendor modules/spares; proprietary controller limits repair and modification | **Medium/unknown:** battery must be excluded; pinch/tip; privacy must be verified if kit has camera/mic | **Medium/unknown:** vendor gaits/poses; large duck head and reference look may not fit |
| **D — Reuse battery toy/smart duck** | US$0–40 if already owned | Unknown | **Low:** none beyond disassembly | **Poor:** glued or proprietary construction | **High/unknown:** battery/charging, privacy, non-serviceable | **Low–medium:** fixed toy behavior |

**Eliminated:** Option D fails the privacy, service and power hard gates before scoring.

### Decision and the trade-off that could reverse it

**Proposed choice: Option A**, because it gives the most expressive in-place motion, the best fit to the described duck, clear privacy control (no camera/mic) and serviceable individual servos — while keeping the six-servo owner baseline. It costs more fabrication effort and has tighter balance/current margins than Option B. **Option B is the fallback** if the head-heavy six-servo stance fails the experiment or if mass/cost must drop. **Option C is the honest time-and-possibly-cost competitor:** it likely reaches first motion fastest and may be cheaper, but loses design control, shell fit, privacy certainty and repairability. It becomes the preferred choice if a validated kit is available for ≤US$100 delivered, meets all hard gates, and the owner values time-to-first-motion over a custom build. Option A is rejected if true walking is made a must-have, because the six-servo allocation has no dedicated lateral balance DOF and would need a different architecture.

### Changes from the baseline reference

1. **No walking promise.** The described duck looks bipedal, but the six-servo set (hip + knee per leg, pan/tilt neck) and the assumed lack of lateral balance/ankle DOF make free stepping a different, riskier project. The concept keeps the biped look and changes the function to planted-foot, in-place expression.
2. **Decorative eye only.** The orange-ringed lens remains a visibly blank/non-functional styling part; no camera or microphone is populated unless the owner approves a later revision.
3. **USB-only, no battery.** The robot stays tethered; cable strain relief/breakaway and desk-edge distance become design requirements.
4. **Explicit budgets.** Initial planning budgets are ≤420 g, ≤US$160 parts for Option A, and ≤140 × 100 mm footprint if needed for stability.

### Robotics check

- **Reach/mobility:** No arms and no object reach; height 150–180 mm. Mobility is limited to in-place expressive poses (head pan/tilt, crouch/bob/lean) with both feet planted. No walking, stepping or self-recovery is claimed.
- **Payload:** 0 g external; self-weight only. The large head is the dominant structural load and trades directly against balance and servo current.
- **Autonomy:** None. Operator-triggered non-autonomous scripts only; no camera, microphone, obstacle sensing or collision avoidance. It cannot be relied on to avoid people or desk edges.
- **Human proximity:** Continuous close adult supervision with hands/face nearby. Controls: slow bounded motion, current-limited 5 V supply, rounded covers/guards around linkages, tether management and mandatory unplugging after a fault.
- **Control after fault:** Adult owner/operator as defined above; unplug USB, support the body, inspect before re-powering.

### Largest unknown and cheapest safe experiment

**Largest unknown:** whether the head-heavy six-servo stance remains statically stable and within the USB current, mass and footprint budgets during the planned in-place poses, with no dedicated balance DOF. Balance and current are coupled: adding ballast to stabilise the head increases servo load.

**Proposed experiment — NOT RUN (digital-only phase; no purchase committed):**

1. **Zero-print 1:1 mass mock-up:** stand-in at 150–180 mm made from card/foam with mass dummies for six servos, controller, wiring, shell and feet. Find the balance point, mark the two-foot support polygon, and measure the horizontal CoM margin in neutral and extreme head/crouch poses. Consumables ≤US$10, or US$0 from on-hand material.
2. **Restrained powered bench check — only if stage 1 passes and servos/controller are already on hand:** mount the bare mechanism on a low tray away from the desk edge, powered from a 5 V current-limited 2.0 A USB supply through a short breakaway cable. Run a 30 s slow scripted sequence (six 5 s cycles: head pan ±35°, head tilt ±15°, body crouch/bob about 10 mm, feet planted). Record peak/average current and servo case temperature rise. No stepping, no free walking, no unattended running; the adult operator stays present and unplugs to stop. An inline USB meter may add up to US$25 if not on hand.

**Pass criterion (all must hold):**

- Projected CoM stays at least **8 mm inside** the two-foot support polygon in every planned rest pose, within **≤420 g** total mass and a footprint no larger than **140 × 100 mm**, using no more than **40 g** of non-functional ballast.
- The 30 s powered sequence completes with no tip, brownout/reset or current-limit trip: peak current **≤2.0 A**, average **≤0.8 A**, and servo case rise **≤20 °C** above ambient.
- If stage 2 cannot run because parts are not on hand, the current/temperature check is **NOT RUN** and Option A is not cleared for CAD/BOM.

Raw measurements must be linked here once actually run; none exist as of this draft.

### Evidence check — what would reverse the choice

- **A → B or C:** any of these measured/estimated results reverses the proposed Option A: CoM margin below 8 mm at a scripted pose; required non-functional ballast above 40 g; footprint above 140 × 100 mm; total mass above 420 g; peak current above 2.0 A or average above 0.8 A; brownout/current-limit trip; or servo temperature rise above 20 °C.
- **A → C:** a validated buy/reuse kit at ≤US$100 delivered that meets the USB-only, no-camera/no-microphone, ≥4 DOF and shell-fit gates, or an owner decision that time-to-first-motion outweighs custom look and repairability.
- **Reject A as configured:** owner makes walking or autonomy a must-have; or the intended setting includes children/pets rather than a supervised adult desk.

## Open questions and review

**Review gate:** Owner has not yet chosen a feasible direction. Status remains **DRAFT**; no human approval is claimed. Next skill after the owner's choice: `robot-requirements`.

Open items for the owner:

1. **Direction choice (one decision):** approve Option A (custom six-servo, planted-foot expression only, no walking promise) as the concept direction, with Option B as fallback — or select Option B/C? This also confirms the baseline assumptions: supervised adult desk, 150–180 mm, USB-only, no camera/mic.
2. **Environment conflict:** the raw reference is named `playroom.webp`, which could imply a child playroom. This brief assumes an adult desk with no children/pets. If children are intended nearby, stop and re-scope: the current controls do not cover child use.
3. **Privacy perception:** the reference has a camera-like eye lens. Confirm the decorative blank lens treatment and that no camera/microphone is populated; any later sensing feature needs owner approval and a new revision.
4. **Joint axes and gesture list:** hip/knee axes and the exact expressive repertoire/duty cycle are still unknown; these determine whether any foot-lift gesture is even possible.
5. **Budget validity:** confirm or replace the planning caps (≤US$160 parts, ≤420 g) and obtain real quotes at BOM.
6. **Experiment ownership:** owner/operator to decide whether to run the mock-up and powered bench check later; no physical work was performed in this phase.

**Omissions / holds carried forward:** no physical fabrication, purchase, powering or testing; no vendor quotes or measurements; visual inspection of the reference images was not available in this worker thread; `progress.csv` and `invocations.jsonl` were left untouched as instructed.
