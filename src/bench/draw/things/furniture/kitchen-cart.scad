// Kitchen cart
// also: kitchen trolley, rolling cart, serving trolley, utility cart, bar cart, tea trolley
// A worktop on wheels with a drawer and two slatted shelves. A round bar at one end is for pushing it and for hanging towels.
place("floor");
width = 760;      // how wide it is
depth = 460;      // how deep it is
height = 900;     // how high the worktop is
leg = 44;         // how thick the legs are
slats = 5;        // how many slats there are in each shelf
wheel = 75;       // how big the wheels are
holds(30, "pans and bowls", "worktop");
holds(20, "bottles and tins", "slat");
top = 27; rail = 20; up = wheel + 32; under = height - top; lx = width/2 - leg/2 - 20; ly = depth/2 - leg/2 - 15; in = 2*lx - leg; din = 2*ly - leg; dh = 110; bw = in - 6; bd = din + leg - 40; f = -ly - leg/2; pitch = (2*ly + leg)/slats;
module caster(x, y) translate([x, y, 0]) turns([0, 0, 0], [0, 0, 1]) {
  piece("caster fork", "bought", "#8a8d90") translate([0, 0, up - 4]) { cube([leg, leg, 8], center = true); translate([0, 0, -11]) cylinder(d = 34, h = 14, center = true); for (s = [-1, 1]) translate([s*17, 0, -12]) rotate([90, 0, 90]) linear_extrude(3, center = true) hull() { square([34, 10], center = true); translate([24, wheel/2 - up + 16]) circle(d = 22); } }
  turns([0, 24, wheel/2], [1, 0, 0]) piece("caster wheel", "bought", "#33373a") translate([0, 24, wheel/2]) rotate([0, 90, 0]) { cylinder(d = wheel, h = 26, center = true); cylinder(d = 10, h = 42, center = true); }
}
for (x = [-1, 1], y = [-1, 1]) { caster(x*lx, y*ly); piece("leg", "wood", "#f1ece0") translate([x*lx, y*ly, up]) linear_extrude(under - up) offset(4) square(leg - 8, center = true); }
piece("worktop", "hardwood", "#c98f52") translate([0, 0, under]) linear_extrude(top) offset(12) square([width - 24, depth - 24], center = true);
for (x = [-1, 1]) piece("end apron", "wood", "#f1ece0") translate([x*lx, 0, under - dh/2 - 5]) cube([rail, din, dh + 10], center = true);
piece("back apron", "wood", "#f1ece0") translate([0, ly, under - dh/2 - 5]) cube([in, rail, dh + 10], center = true);
piece("front rail", "wood", "#f1ece0") translate([0, -ly, under - dh - 20]) cube([in, leg - 6, 22], center = true);
for (x = [-1, 1]) piece("runner", "wood", "#c08a4d") translate([x*(in/2 + 1), 0, under - dh - 1]) cube([24, din, 16], center = true);
slides([0, -1, 0], by = bd*0.7) translate([0, f, under - dh + 8]) {
  piece("drawer front", "wood", "#4f8f7f") translate([-bw/2, 2, 0]) cube([bw, 18, dh - 12]);
  for (s = [-1, 1]) piece("drawer side", "plywood", "#e2c08d") translate([s*(bw/2 - 26) - 6, 20, 0]) cube([12, bd, dh - 40]);
  piece("drawer back", "plywood", "#e2c08d") translate([-bw/2 + 32, 8 + bd, 0]) cube([bw - 64, 12, dh - 40]);
  piece("drawer bottom", "plywood", "#e2c08d") translate([-bw/2 + 32, 20, 4]) cube([bw - 64, bd - 12, 6]);
  piece("knob", "bought", "#c9a227") translate([0, 2, dh/2 - 6]) rotate([90, 0, 0]) rotate_extrude() polygon([[0, 0], [7, 0], [6, 12], [15, 17], [15, 24], [0, 28]]);
}
for (z = [up + 60, up + 60 + (under - dh - up)*0.45]) {
  for (x = [-1, 1]) piece("shelf rail", "wood", "#f1ece0") translate([x*lx, 0, z - 20]) cube([rail, din, 40], center = true);
  for (i = [0 : slats - 1]) piece("slat", "wood", "#e2b877") translate([0, (i - (slats - 1)/2)*pitch*0.86, z + 9]) cube([in + rail, pitch*0.7, 18], center = true);
}
for (y = [-1, 1]) piece("bar bracket", "wood", "#c98f52") translate([lx + leg/2, y*ly, under - 60]) rotate([90, 0, 0]) linear_extrude(20, center = true) hull() { translate([0, -35]) square([1, 85]); translate([62, 18]) circle(d = 44); }
piece("push bar", "wood", "#c98f52") translate([lx + leg/2 + 62, 0, under - 42]) rotate([90, 0, 0]) cylinder(d = 25, h = 2*ly + 40, center = true);
