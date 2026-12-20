# External bench harness · not approved
No custom PCB. See wiring.csv. ESP32 DevKitC V4 with WROOM-32E on USB only. Verify GPIO18 on the actual board; do not route servo load through it. Independent, regulated current-limited 5 V source and local rated DC disconnect. Common ground only between positive supply domains. Confirm servo pinout from its connector drawing, not colours.

U1 SN74AHCT125N PDIP, top view per https://www.ti.com/lit/ds/symlink/sn74ahct125.pdf : 14 VCC, 7 GND, 1 low enables, 2 input from GPIO18 with 10k pull-down, 3 signal out. 100 nF locally between 14 and 7. Unused enables 4,10,13 high, inputs 5,9,12 low; leave 6,8,11 open. VCC recommended 4.5–5.5 V; VIH min 2 V. Confirm output pulse voltage accepted by servo and prevent backfeed when either rail is off. Verify powered-off behavior or replace with a validated isolated interface. Do not connect before review.

Scope the locked/reset state with no actuator connected. Pulse constants are placeholders. A qualified reviewer must define calibration, polarity, limited travel and external guard before any powered trials. No feedback, mechanical limit or independent watchdog. L/R requests are serial ASCII at 115200, ! cancels software motion only. PWM off may release holding torque; support the face.

C review: no fabricated board; ERC/DRC and plots not run. Both absent: verify discharge. USB only: check buffer input backfeed. Motor supply only: verify pull-down and startup twitch. Both on or reset: scope 1Y under lock before considering attachment. All four NOT RUN. No brake or fault telemetry.
