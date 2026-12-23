// Laser cutter
// also: laser engraver, laser cutting machine
// A beam of light cuts wood or card as motors move it about. Opening the lid switches it off, and a fan blows the smoke out.
place("desk");
width = 640;      // how wide it is
depth = 480;      // how deep it is
height = 190;     // how high the case is
panel = 130;      // how wide the controls are
wall = 9;         // how thick the walls are
hose = 100;       // how wide the smoke hose is
foot = 20; H = foot + height; iw = width - panel - 2*wall; cx = -panel/2; zb = foot + 58; gy = -20; blue = "#2f6fb5"; dark = "#26282c"; h2 = height*0.62; id = depth - 2*wall; px = width/2 - panel/2 - wall/2;
module slab(n, p, s, c) piece(n, "plywood", c) translate(p) cube(s, center = true);
slab("bottom", [0, 0, foot + wall/2], [width, depth, wall], dark);
for (x = [-width/2 + wall/2, width/2 - wall/2]) slab("side", [x, 0, foot + wall + (height - wall)/2], [wall, depth, height - wall], blue);
piece("front", "plywood", blue) translate([0, -depth/2 + wall, 0]) rotate([90, 0, 0]) linear_extrude(wall) polygon([[-width/2 + wall, foot + wall], [width/2 - wall, foot + wall], [width/2 - wall, H - wall], [width/2 - panel, H - wall], [width/2 - panel, foot + h2], [-width/2 + wall, foot + h2]]);
piece("back", "plywood", blue) translate([0, depth/2 - wall/2, foot + wall + (height - wall)/2]) difference() { cube([width - 2*wall, wall, height - wall], center = true); translate([cx, 0, 10]) rotate([90, 0, 0]) cylinder(d = hose, h = 99, center = true); }
slab("divider", [width/2 - panel - wall, 0, foot + wall + (height - wall)/2], [wall, id, height - wall], blue);
slab("control panel", [px, 0, H - wall/2], [panel - wall, depth - wall*2, wall], dark);
for (x = [-1, 1], y = [-1, 1]) piece("foot", "rubber", dark) translate([x*(width/2 - 40), y*(depth/2 - 40), 0]) cylinder(d = 32, h = foot);
opens([cx, depth/2 - wall, H], [1, 0, 0], by = -75) {
  piece("lid frame", "plywood", blue) translate([cx, 0, H - wall/2 + 0.5]) difference() { translate([0, wall/2 - 3, 0]) cube([iw - 3, id + 3, wall], center = true); cube([iw - 74, id - 90, 30], center = true); }
  piece("lid front", "plywood", blue) translate([cx, -depth/2 + wall/2, H - (height - h2)/2 + 1.5]) cube([iw - 3, wall, height - h2 - 2], center = true);
  piece("orange window", "clear plastic", "#ff7a00") translate([cx, 0, H + wall/2 + 3]) cube([iw - 50, id - 66, 5], center = true);
  piece("handle", "bought", "#c9ccd0") translate([cx, -depth/2 + 22, H + 5]) difference() { translate([0, 0, 12]) cube([120, 12, 24], center = true); translate([0, 0, 7]) cube([100, 20, 16], center = true); }
}
piece("honeycomb bed", "aluminium", "#b9bdc2") translate([cx, 0, zb - 24]) linear_extrude(24) difference() { square([iw - 8, id - 8], center = true); for (i = [-7 : 7], j = [-6 : 6]) translate([i*(iw - 20)/15, j*(id - 20)/13]) square([(iw - 20)/15 - 3, (id - 20)/13 - 3], center = true); }
for (s = [-1, 1]) piece("bed support", "wood", "#b07a45") translate([cx + s*(iw/2 - 10), 0, foot + wall]) translate([-10, 20 - id/2, 0]) cube([20, id - 40, zb - 24 - foot - wall]);
piece("sheet being cut", "plywood", "#e2c08d") translate([cx, -20, zb]) linear_extrude(3) difference() { square([iw*0.62, id*0.56], center = true); for (i = [-1 : 1], j = [0, 1]) translate([i*iw*0.17, (j - 0.5)*id*0.24]) circle(d = 58, $fn = [6, 48, 3][i + 1]); }
for (s = [-1, 1]) piece("rail", "steel", "#c9ccd0") translate([cx + s*(iw/2 - 14), 0, zb + 50]) rotate([90, 0, 0]) cylinder(d = 12, h = id, center = true);
slides([0, 1, 0], by = 80) translate([cx, gy, zb + 50]) {
  for (s = [-1, 1]) piece("slide block", "printed plastic", dark) translate([s*(iw/2 - 18), 0, 0]) cube([28, 40, 26], center = true);
  piece("gantry beam", "aluminium", "#c9ccd0") cube([iw - 64, 20, 20], center = true);
  slides([1, 0, 0], by = 70) { piece("laser head", "bought", "#d5382c") translate([-30, -24, -2]) cube([40, 28, 60], center = true); piece("lens tube", "brass", "#d9a53a") translate([-30, -24, -44]) cylinder(d1 = 6, d2 = 16, h = 12); }
}
translate([cx, depth/2, foot + (height + wall)/2 + 10]) rotate([-90, 0, 0]) { piece("fan", "bought", dark) translate([0, 0, 12.5]) difference() { cube([120, 120, 25], center = true); cylinder(d = hose - 8, h = 30, center = true); }
  piece("smoke hose", "bought", "#c9ccd0") translate([0, 0, 25]) difference() { union() for (i = [0 : 6]) translate([0, 0, i*12]) cylinder(d1 = hose - 8, d2 = hose, h = 12); translate([0, 0, -1]) cylinder(d = hose - 14, h = 100); } }
translate([px, 0, H]) { piece("display", "bought", "#4aa3ff") translate([0, -id*0.2, 2]) cube([80, 36, 8], center = true); piece("arcade button", "bought", "#e0342b") translate([0, -id*0.38, 0]) cylinder(d = 34, h = 14); }
piece("microcontroller board", "bought", "#1f7a55") translate([px, 20, foot + wall + 7]) cube([54, 70, 14], center = true);
piece("switch", "bought", "#c9ccd0") translate([cx + iw/2 - 6, depth/2 - wall - 40, H - 24]) cube([10, 20, 12], center = true);
