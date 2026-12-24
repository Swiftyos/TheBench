// Folding workbench
// also: portable workbench, clamping bench, folding work table, work stand
// A small bench you can carry about. Its top is two boards: turn the cranks and they squeeze the work between them like a big vise.
place("floor");
width = 640;      // how wide it is
height = 780;     // how high the top is
jaw = 135;        // how deep each half of the top is
thick = 24;       // how thick the top is
gap = 44;         // how far apart the two halves are
foot = 560;       // how far apart the feet are, front to back
tube = 25;        // how thick the legs are
holds(60, "a plank and somebody leaning on it", "back jaw");
red = "#d5482c"; dark = "#2f3338"; ax = width/2 - 90; arm = 40; za = height - thick - arm; al = 2*jaw + gap + 90; ty = al/2 - 70;
module bar(points, t, wall = 2) sweep(points, bend = 0) difference() { square(t, center = true); square(t - 2*wall, center = true); }
module top(y, name) piece(name, "plywood", "#e2bd86") translate([0, y, height - thick]) { linear_extrude(thick) offset(14) square([width - 28, jaw - 28], center = true); chamfer(2, "top"); hole(20, [for (x = [-1.5 : 1.5]) [x*width/4.6, 0]]); }
for (s = [-1, 1]) {
  piece("side arm", "steel", red) translate([s*ax, 0, za + arm/2]) bar([[0, -al/2, 0], [0, al/2, 0]], arm);
  for (f = [-1, 1]) piece("leg", "steel", dark) bar([[s*ax, f*ty*0.35, za - 10], [s*(ax + 30), f*foot/2, 14]], tube);
  for (f = [-1, 1]) piece("rubber foot", "rubber", "#17191c") translate([s*(ax + 30), f*foot/2, 0]) translate([-20, -20, 0]) cube([40, 40, 24]);
  piece("hinge plate", "steel", red) translate([s*(ax - tube/2 - 2), 0, za - 30]) rotate([90, 0, 90]) linear_extrude(3, center = true) hull() { for (f = [-1, 1]) translate([f*ty*0.42, 10]) circle(d = 38); translate([0, -30]) circle(d = 30); }
  piece("folding stay", "steel", "#8d9298") translate([s*(ax + 32), 0, za*0.42]) rotate([90, 0, 90]) linear_extrude(3, center = true) hull() for (f = [-1, 1]) translate([f*(foot/2*0.62 + 6), 0]) circle(d = 22);
}
piece("step", "plywood", "#e2bd86") translate([0, -foot/2*0.76 - 24, za*0.24]) { cube([2*ax + 90, 70, 18], center = true); fillet(10, "upright"); }
piece("back bar", "steel", dark) translate([0, foot/2*0.76 + 24, za*0.24]) bar([[-ax - 40, 0, 0], [ax + 40, 0, 0]], tube);
top((jaw + gap)/2, "back jaw");
slides([0, -1, 0], by = 60) top(-(jaw + gap)/2, "front jaw");
for (s = [-1, 1]) turns([s*ax, 0, za + arm/2], [0, 1, 0]) translate([s*ax, -al/2, za + arm/2]) rotate([90, 0, 0]) {
  piece("crank", "printed plastic", dark) { cylinder(d = 44, h = 12); hull() { cylinder(d = 26, h = 12); translate([0, s*62, 0]) cylinder(d = 22, h = 12); } }
  piece("crank knob", "hardwood", "#8a5a30") translate([0, s*62, 12]) { cylinder(d1 = 16, d2 = 25, h = 34); translate([0, 0, 34]) scale([1, 1, 0.5]) sphere(d = 25); }
  piece("long screw", "steel", "#b9bdc2") translate([0, 0, -al + 30]) cylinder(d = 12, h = al - 24);
}
for (x = [-1.5, 1.5], f = [-1, 1]) if (f > 0) piece("bench peg", "printed plastic", red) translate([x*width/4.6, f*(jaw + gap)/2, height - 14]) { cylinder(d = 19.6, h = 14); translate([0, 0, 14]) cylinder(d = 32, h = 18); }
