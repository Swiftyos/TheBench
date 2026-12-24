// Drum machine
// also: beat maker, rhythm machine, step sequencer, beat box, groove box
// The coloured buttons are the sixteen steps of a beat. Press the steps where a drum should hit, press the big button, and it plays them round and round.
place("desk");
steps = 16;       // how many step buttons there are
pitch = 18;       // how far apart the buttons are
depth = 180;      // how deep it is
height = 60;      // how high the back is
slope = 22;       // how much lower the front is
cheek = 12;       // how thick the wooden ends are
w = max(steps*pitch + 22, 210); d = max(depth, 164); h = max(height, 50 + slope*0.4); f = -d/2; a = atan(slope/d); c = ["#e4372e", "#ff8a3d", "#ffd23d", "#fbf8f0"]; n = floor(w/42);
module side(o) polygon([[f + o, o > 0 ? -1 : 0], [-f - o, o > 0 ? -1 : 0], [-f - o, h - o], [f + o, h - slope - o]]);
module top(x, y) translate([x, y, h - slope*(0.5 - y/d)]) rotate([a, 0, 0]) children();
for (s = [-1, 1]) piece("end", "hardwood", "#a8703a") translate([s*(w + cheek)/2, 0, 0]) rotate([90, 0, 90]) linear_extrude(cheek, center = true) polygon([[f - 4, 0], [-f, 0], [-f, h + 5], [f - 4, h - slope + 4]]);
piece("case", "aluminium", "#e9e4d6") difference() { rotate([90, 0, 90]) linear_extrude(w, center = true) side(0); rotate([90, 0, 90]) linear_extrude(w + 1, center = true) side(2); top(-w/2 + 56, d*0.28) cube([74, 28, 20], center = true); }
piece("bottom", "plywood", "#c99a62") translate([0, 0, 3]) cube([w, d - 4.2, 6], center = true);
for (i = [0 : steps - 1]) { piece("button", "bought", c[floor(i/4) % 4]) top((i - (steps - 1)/2)*pitch, f + 28) { translate([0, 0, 2]) cube([pitch - 3.4, 26, 5], center = true); translate([0, 0, -5]) cube([10, 10, 10], center = true); }
  piece("LED", "bought", i % 4 == 0 ? "#ff3b3b" : "#7a4a44") top((i - (steps - 1)/2)*pitch, f + 52) { translate([0, 0, -6]) cylinder(d = 5, h = 6); sphere(d = 5); } }
piece("display", "bought", "#ffb347") top(-w/2 + 56, d*0.28) difference() { translate([0, 0, -4.5]) cube([80, 34, 5], center = true); translate([0, -7, -3.2]) linear_extrude(3) text("120", size = 16, halign = "center"); }
for (i = [0 : n - 4]) for (r = [0, 1]) piece("knob", "bought", r == 0 ? "#26282c" : "#58b0a6") top(-w/2 + 120 + i*(w - 176)/max(1, n - 3.4), d*0.12 + r*d*0.22) { difference() { union() { cylinder(d = 20, h = 3); cylinder(d = 16, h = 14); } translate([0, 4, 14]) cube([2, 7, 2.4], center = true); } translate([0, 0, -3]) cylinder(d = 6, h = 4); translate([0, 0, -11]) cylinder(d = 16, h = 9); }
piece("start button", "bought", "#6fdc6f") top(w/2 - 36, d*0.24) { translate([0, 0, -12]) cylinder(d = 24, h = 14); cylinder(d = 34, h = 4); translate([0, 0, 4]) cylinder(d = 26, h = 3); }
for (i = [0 : 2]) piece("mode button", "bought", "#26282c") top(-w/2 + 32 + i*24, d*0.06) { translate([0, 0, -8]) cylinder(d = 9, h = 11); cylinder(d = 13, h = 1.4); }
piece("microcontroller board", "bought", "#1f6f4a") translate([-w*0.2, d*0.24, 13]) cube([70, 54, 14], center = true);
piece("sound board", "bought", "#7a2d8f") translate([w*0.14, d*0.26, 11]) cube([60, 40, 10], center = true);
piece("audio jack", "bought", "#26282c") translate([w*0.3, d/2, 26]) rotate([-90, 0, 0]) { cylinder(d = 14, h = 4); translate([0, 0, -18]) cylinder(d = 11, h = 18); }
piece("USB socket", "bought", "#8a8d90") translate([-w*0.2, d/2 - 4, 26]) cube([9, 10, 6], center = true);
