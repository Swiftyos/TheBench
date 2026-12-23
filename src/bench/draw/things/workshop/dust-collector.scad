// Dust collector
// also: sawdust collector, dust extractor, workshop vacuum, chip collector
// A strong fan sucks sawdust from your machines through a wide hose. The chips drop into the clear bag below, and the cloth bag on top lets only clean air out.
place("floor");
bag = 480;        // how wide the bags are
top = 760;        // how high the top bag is
low = 560;        // how high the bottom bag is
hose = 125;       // how wide the hose is
base = 950;       // how long the base is
wheel = 75;       // how big the wheels are
teal = "#2f6f7f"; dark = "#26292d"; steel = "#c3c8cd"; red = "#cf3a2b"; pale = "#e2bd86"; R = bag/2; zb = wheel + 20; zp = zb + 18; zr = zp + low; rh = 150; bx = base/2 - R - 20; fx = -base/2 + 210; fz = zp + 260;
module skin(l, t) rotate_extrude() difference() { polygon(l); offset(-t) polygon(concat([[-40, l[0][1]]], [for (p = l) p], [[-40, l[len(l) - 1][1]]])); }
piece("base", "plywood", pale) translate([0, 0, zb + 9]) { cube([base, bag + 40, 18], center = true); fillet(60, "upright"); }
for (x = [-1, 1], y = [-1, 1]) translate([x*(base/2 - 70), y*(bag/2 - 50), 0]) turns([0, 0, 0], [0, 0, 1]) { piece("caster fork", "bought", steel) { translate([0, 0, zb - 4]) cube([70, 70, 8], center = true); translate([0, 0, zb - 14]) cylinder(d = 40, h = 11); for (s = [-1, 1]) hull() { translate([s*16, 20, wheel/2]) rotate([0, 90, 0]) cylinder(d = 22, h = 3, center = true); translate([s*16, 0, zb - 12]) cube([3, 36, 4], center = true); } } turns([0, 20, wheel/2], [1, 0, 0]) piece("caster wheel", "bought", dark) translate([0, 20, wheel/2]) rotate([0, 90, 0]) cylinder(d = wheel, h = 26, center = true); }
translate([bx, 0, 0]) {
  piece("ring", "steel", teal) translate([0, 0, zr]) difference() { cylinder(r = R, h = rh); translate([0, 0, -1]) cylinder(r = R - 2, h = rh + 2); translate([-R, 0, rh/2]) rotate([0, 90, 0]) cylinder(d = hose, h = 80, center = true); }
  for (a = [60, 180 + 60, 300, 120]) piece("post", "steel", dark) rotate(a) translate([R + 13, 0, zp]) difference() { cylinder(d = 25, h = low + rh); translate([0, 0, -1]) cylinder(d = 22, h = 9999); }
  piece("post plate", "steel", dark) for (a = [60, 240, 300, 120]) rotate(a) translate([R + 13, 0, zp]) difference() { cylinder(d = 60, h = 3); cylinder(d = 25, h = 9, center = true); }
  piece("filter bag", "cloth", "#e9e4d4") translate([0, 0, zr + rh - 50]) rotate_extrude() polygon(concat([[R, 0], [R, 50], [R + 14, 110], [R + 18, top*0.45], [R + 6, top*0.75]], [for (t = [0 : 15 : 75]) [(R + 4)*cos(t), top*0.78 + top*0.22*sin(t)]], [[0, top], [0, top - 4]], [for (t = [75 : -15 : 0]) [R*cos(t), top*0.78 + (top*0.22 - 4)*sin(t)]], [[R + 3, top*0.75], [R + 15, top*0.45], [R + 11, 110], [R + 0.3, 50], [R + 0.3, 0]]));
  piece("chip bag", "clear plastic", "#cfe6ee") translate([0, 0, zp]) rotate_extrude() polygon([[0, 0], [R - 30, 0], [R + 2, 40], [R + 4, low*0.6], [R + 2, low], [R + 2, low + 46], [R, low + 46], [R, low], [R + 1, low*0.6], [R - 1, 42], [R - 31, 2.4], [0, 2.4]]);
  piece("sawdust", "wood", "#e0b26a") translate([0, 0, zp + 2.6]) { cylinder(r1 = R - 34, r2 = R - 3, h = 38); translate([0, 0, 38]) cylinder(r = R - 3, h = low*0.24); translate([0, 0, 38 + low*0.24]) cylinder(r1 = R - 3, r2 = 40, h = 80); }
  for (z = [zr + 16, zr + rh - 40]) piece("bag strap", "bought", red) translate([0, 0, z]) difference() { cylinder(r = R + 6, h = 24); translate([0, 0, -1]) cylinder(r = R + 2.6, h = 99); }
}
translate([fx, 0, fz]) {
  piece("fan housing", "steel", teal) { rotate([90, 0, 0]) linear_extrude(130, center = true) union() { circle(d = 340); translate([-170, 0]) square([110, fz*0 + zr + rh/2 - fz]); } shell(2, open = "none"); }
  piece("motor", "bought", dark) translate([0, 65, 0]) rotate([-90, 0, 0]) { cylinder(d = 170, h = 190); translate([0, 0, 190]) cylinder(d1 = 170, d2 = 120, h = 18); translate([0, -96, 90]) cube([90, 40, 90], center = true); }
  for (s = [-1, 1]) piece("fan foot", "steel", dark) translate([s*105, 0, (zp - fz)/2 - 40]) cube([6, 130, fz - zp - 80], center = true);
  piece("inlet", "steel", steel) translate([0, -65, 0]) rotate([90, 0, 0]) difference() { cylinder(d = hose, h = 70); translate([0, 0, -1]) cylinder(d = hose - 4, h = 99); }
  piece("hose", "bought", "#4a5058") { translate([0, -95, 0]) rotate([90, 0, 0]) for (k = [0 : 5]) translate([0, 0, k*14]) cylinder(d = hose + 8, h = 9); sweep([[0, -95, 0], [0, -260, 0], [-60, -330, -fz + hose/2 + 60], [-260, -330, -fz + hose/2 + 4]], d = hose + 2, bend = 90); }
  piece("switch", "bought", red) translate([60, -72, 110]) cube([50, 14, 36], center = true); }
piece("duct", "steel", steel) translate([(fx - 115 + bx - R)/2, 0, zr + rh/2]) rotate([0, 90, 0]) cylinder(d = hose - 2, h = bx - R - fx + 119, center = true);
