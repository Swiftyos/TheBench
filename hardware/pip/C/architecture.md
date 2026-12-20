# Bench configuration
PIP-C → P01 base → P02 upright → M1 rear servo → horn / F2 → P03 + F1 face. Stationary harness exits rear to an external controller; electronics not housed in this revision. USB host → E1 → U1 → M1. PS1 → SW1 → switched servo/buffer branch. See wiring.csv.

Single roll axis. Boot locked, no Wi-Fi or automatic startup. Proposed reviewed mode: idle → L/R → centre settle 300 ms → smooth ramp 700 ms → hold 200 ms → return 700 ms → centre 300 ms → PWM off. A stop ends commands; it does not cut power. Operator controls independent isolation. No position sensor or stall detection. Host loss can leave a finite gesture in progress.

Proposed moving budget 20 g including horn hardware. External bench supply current and cable rating TBD pending actual startup, stall and thermal data. No cost ceiling supplied.

I2: opening centre X3.5 Z101; output axis X0 Z101 mm. I4: 20 ms command interval; open loop without watchdog. After supply loss gravity can move the face: support it independently. Peak concurrent load is motor startup plus buffer; USB controller budget separate. Heat, supply margin and shutdown latency unknown pending measurements.
