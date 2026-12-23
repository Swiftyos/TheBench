// Guitar amplifier
// also: guitar amp, combo amp, practice amp, electric guitar speaker, bass amp
// Plug the guitar into the socket on the panel and it comes out loud. The big speaker is behind the cloth, and the knobs set the volume and the tone.
place("floor");
width = 440;      // how wide the box is
height = 410;     // how high the box is
depth = 220;      // how deep the box is
board = 15;       // how thick the wood is
speaker = 250;    // how big the speaker is
knobs = 6;        // how many knobs there are
panel = 62; w = max(width, speaker + 80); h = max(height, speaker + panel + 74); d = max(depth, 180); f = -d/2; iw = w - 2*board; gz = h - board - panel - 6; gh = gz - board;
for (s = [-1, 1]) { piece("side", "plywood", "#2b2e33") translate([s*(w - board)/2, 0, h/2]) cube([board, d, h], center = true); piece("top and bottom", "plywood", "#33373d") translate([0, 0, h/2 + s*(h - board)/2]) cube([iw, d, board], center = true); }
piece("speaker board", "plywood", "#c99a62") difference() { translate([0, f + 21, board + gh/2]) cube([iw, 12, gh], center = true); translate([0, f, board + gh/2]) rotate([90, 0, 0]) cylinder(d = speaker - 24, h = 90, center = true); }
piece("speaker cloth", "cloth", "#d9c9a3") translate([0, f + 13.5, board + gh/2]) cube([iw, 3, gh], center = true);
piece("trim", "bought", "#dfe3e6") translate([0, f + 11, 0]) difference() { translate([0, 0, board + gh/2]) cube([iw, 2, gh], center = true); translate([0, 0, board + gh/2]) cube([iw - 16, 9, gh - 16], center = true); }
piece("speaker", "bought", "#26282c") translate([0, f + 27, board + gh/2]) rotate([-90, 0, 0]) { cylinder(d = speaker, h = 6); cylinder(d1 = speaker*0.9, d2 = speaker*0.45, h = speaker*0.3); translate([0, 0, speaker*0.3]) cylinder(d = speaker*0.5, h = 30); }
piece("control panel", "aluminium", "#e6c65a") translate([0, f + 13, gz + panel/2 + 3]) cube([iw, 2, panel + 6], center = true);
for (i = [0 : knobs - 1]) piece("knob", "bought", "#26282c") translate([-iw*0.24 + i*iw*0.62/(knobs - 0.5), f + 12, gz + panel/2 + 5]) rotate([90, 0, 0]) { difference() { union() { cylinder(d = 32, h = 4); cylinder(d = 25, h = 17); } translate([0, 7, 17]) cube([2.6, 11, 3], center = true); } translate([0, 0, -4]) cylinder(d = 7, h = 5); translate([0, 0, -15]) cylinder(d = 17, h = 11); }
piece("audio jack", "bought", "#26282c") translate([-iw*0.4, f + 12, gz + panel/2 + 5]) rotate([90, 0, 0]) { difference() { cylinder(d = 24, h = 4); translate([0, 0, -1]) cylinder(d = 9, h = 9); } translate([0, 0, -26]) cylinder(d = 16, h = 24); }
piece("power switch", "bought", "#ff3b3b") translate([iw*0.42, f + 12, gz + panel/2 + 5]) { cube([18, 6, 28], center = true); translate([0, 12, 0]) cube([14, 20, 24], center = true); }
piece("amplifier board", "bought", "#1f6f4a") translate([0, f + 75, h - board - 9]) cube([iw*0.6, 90, 18], center = true);
piece("power supply", "bought", "#8a8d90") translate([iw*0.28, d/2 - 60, board + 22]) cube([110, 90, 44], center = true);
piece("back", "plywood", "#c99a62") difference() { translate([0, d/2 - 6, h*0.32]) cube([iw, 12, h*0.64 - 2*board], center = true); translate([iw*0.28, d/2, board + 26]) cube([48, 60, 28], center = true); }
piece("handle", "bought", "#26282c") translate([0, 0, h]) { for (s = [-1, 1]) translate([s*w*0.2, 0, 3]) cube([34, 26, 6], center = true); hull() for (i = [-1 : 1]) translate([i*w*0.14, 0, i == 0 ? 27 : 22]) sphere(d = 15); for (s = [-1, 1]) hull() { translate([s*w*0.2, 0, 7]) sphere(d = 13); translate([s*w*0.14, 0, 22]) sphere(d = 15); } }
for (x = [-1, 1], z = [0, 1]) piece("corner", "bought", "#dfe3e6") difference() { translate([x*(w/2 - 11), f + 11, z*h + (z ? -11 : 11)]) cube([27, 27, 27], center = true); translate([0, 0, h/2]) cube([w, d, h], center = true); }
for (x = [-1, 1], y = [-1, 1]) piece("foot", "rubber", "#26282c") translate([x*(w/2 - 60), y*(d/2 - 50), -14]) cylinder(d = 34, h = 14);
