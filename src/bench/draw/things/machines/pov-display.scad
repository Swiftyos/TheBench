// POV display
// also: persistence of vision display, spinning LED display, propeller clock, LED fan display
// A row of LEDs spins so fast that your eye joins the flashes into a picture hanging in the air. A magnet tells the board where each turn starts.
place("desk");
wide = 280;       // how wide the spinning bar is
lights = 14;      // how many LEDs there are
base = 230;       // how wide the base is
deep = 150;       // how deep the base is
low = 54;         // how high the base is
gap = 42;         // how far the guard stands in front
dark = "#1b1e23"; pink = "#ff4f8b"; cyan = "#4fe3ff"; steel = "#c9ccd0"; w = 9; R = wide/2 + 22; zc = low + R - 16; yb = 22; col = ["#ff4f5e", "#ff9a3c", "#ffe14f", "#5fe070", cyan, "#5f8cff", "#c46bff"]; pw = 40; st = (wide/2 - 46)/lights;
piece("base side", "plywood", dark) for (s = [-1, 1]) translate([s*(base - w)/2, 0, low/2]) cube([w, deep, low], center = true);
piece("base front", "plywood", dark) for (s = [-1, 1]) translate([0, s*(deep - w)/2, low/2]) cube([base - 2*w, w, low], center = true);
piece("base top", "plywood", pink) translate([0, 0, low + w/2]) difference() { cube([base, deep, w], center = true); translate([0, yb, 0]) cube([R*1.02, w, 30], center = true); }
piece("back disc", "plywood", dark) translate([0, yb, zc]) rotate([90, 0, 0]) linear_extrude(w, center = true) difference() { intersection() { circle(r = R); translate([-R, low - zc]) square([2*R, 3*R]); } for (s = [-1, 1]) translate([s*(R*0.51 + 100), low + w/2 - zc]) square([200, w], center = true); }
piece("disc support", "plywood", dark) for (s = [-1, 1]) translate([s*R*0.36, yb + w/2, low + w]) rotate([90, 0, 90]) linear_extrude(w, center = true) polygon([[0, 0], [deep/2 - yb - 8, 0], [0, R*0.56]]);
for (k = [0 : 3]) translate([(R - 10)*cos(45 + k*90), 0, zc + (R - 10)*sin(45 + k*90)]) rotate([90, 0, 0]) piece("spacer", "wood", steel) translate([0, 0, w/2 - yb]) cylinder(d = 12, h = gap - 6);
piece("guard ring", "plywood", pink) translate([0, yb - w/2 - gap, zc]) rotate([90, 0, 0]) linear_extrude(w) difference() { circle(r = R); circle(r = R - 18); }
piece("motor", "bought", steel) translate([0, yb + w/2, zc]) rotate([-90, 0, 0]) { cylinder(d = 36, h = 44); translate([0, 0, -w - 18]) cylinder(d = 5, h = w + 19); }
turns([0, 0, zc], [0, 1, 0]) translate([0, yb - w/2 - 6, zc]) rotate([90, 0, 0]) {
  piece("spinning bar", "printed plastic", "#f7f5ef") linear_extrude(6) hull() for (s = [-1, 1]) translate([s*(wide/2 - 12), 0]) circle(d = 24);
  for (i = [0 : lights - 1]) piece("LED", "bought", col[i % 7]) translate([36 + i*st, 0, 6]) cylinder(d = min(10, st*0.9), h = 5);
  piece("microcontroller board", "bought", "#1f7a55") translate([0, 0, 10]) cube([51, 21, 8], center = true);
  piece("battery pack", "bought", "#ffb21f") translate([-58, 0, 12]) cube([44, 22, 12], center = true);
  piece("switch", "bought", dark) translate([-92, 0, 9]) cube([14, 10, 6], center = true);
  piece("magnetic sensor", "bought", dark) translate([wide/2 - 8, 0, -1.5]) cube([8, 8, 3], center = true);
}
piece("magnet", "bought", steel) translate([wide/2 - 8, yb - w/2, zc]) rotate([90, 0, 0]) cylinder(d = 10, h = 1.4);
piece("speed knob", "bought", pink) translate([base*0.3, -deep/2, low*0.55]) rotate([90, 0, 0]) cylinder(d = 24, h = 14);
piece("switch", "bought", steel) translate([-base*0.3, -deep/2 - 3, low*0.55]) cube([30, 6, 18], center = true);
piece("USB socket", "bought", steel) translate([0, deep/2, low*0.4]) cube([9, 8, 4], center = true);
