// Pulley
// also: pulley wheel, pulley block, rope pulley, sheave, hoist, rope and pulley
// A grooved wheel turns on a bolt inside a bent steel strap. A rope runs over it, so you lift a load by pulling down.
place("hung");
wheel = 100;      // how high the wheel is
thick = 22;       // how thick the wheel is
rope = 10;        // how thick the rope is
axle = 10;        // how thick the axle bolt is
strap = 25;       // how wide the steel strap is
drop = 140;       // how far the rope hangs down
holds(20, "a load on the rope", "steel strap");
R = wheel/2; rc = R - 0.3*rope; zc = drop + 62; e = thick/2 + 4.5; zt = zc + R + 0.2*rope + 15; st = "#8a9196"; g = rope/2;
module rod(p, d) for (i = [0 : len(p) - 2]) hull() { translate(p[i]) sphere(d = d, $fn = 16); translate(p[i + 1]) sphere(d = d, $fn = 16); }
module hook() { rod(concat([[0, 0, -4], [0, 0, 14]], [for (a = [-75 : 15 : 205]) [17*cos(a), 0, 31 + 17*sin(a)]], [[-20, 0, 18]]), 8); translate([0, 0, 1]) cylinder(d = 15, h = 5); }
module u(o, r) offset(r) offset(-r) translate([-e + o, zc - 60]) square([2*e - 2*o, zt - zc + 60 - o]);
turns([0, 0, zc], [0, 1, 0]) piece("wheel", "printed plastic", "#e07a3f") translate([0, 0, zc]) rotate([90, 0, 0]) difference() {
  rotate_extrude() polygon(concat([[axle/2 + 0.2, -thick/2], [13, -thick/2], [15, -thick/2 + 4], [R - 15, -thick/2 + 4], [R - 13, -thick/2], [R, -thick/2], [R, -g - 2.5]], [for (a = [-90 : 18 : 90]) [rc - (g + 0.35)*cos(a), (g + 0.35)*sin(a)]], [[R, g + 2.5], [R, thick/2], [R - 13, thick/2], [R - 15, thick/2 - 4], [15, thick/2 - 4], [13, thick/2], [axle/2 + 0.2, thick/2]]));
  for (i = [0 : 5]) rotate(i*60 + 30) translate([(R - g)*0.6, 0, 0]) cylinder(d = R*0.26, h = thick + 2, center = true);
}
piece("steel strap", "steel", st) intersection() {
  rotate([90, 0, 90]) linear_extrude(strap, center = true) difference() { u(0, 7); translate([0, -1]) u(3, 4); translate([-e - 1, zc - 70]) square([2*e + 2, 40]); }
  rotate([90, 0, 0]) linear_extrude(4*e, center = true) { translate([0, zc]) circle(d = strap); translate([-strap/2, zc]) square([strap, zt]); }
}
piece("axle bolt", "bought", "#c3cbd0") translate([0, 0, zc]) rotate([90, 0, 0]) { cylinder(d = axle, h = 2*e + 14, center = true); for (s = [-1, 1]) translate([0, 0, s*(e + 3.5)]) cylinder(d = axle*1.9, h = 7, center = true, $fn = 6); }
piece("top hook", "bought", st) translate([0, 0, zt]) { hook(); translate([0, 0, -8]) cylinder(d = 17, h = 5); }
piece("rope", "rope", "#e9d9b0") rod(concat([[-rc, 0, 62]], [for (a = [180 : -7.5 : 0]) [rc*cos(a), 0, zc + rc*sin(a)]], [[rc, 0, 62 + drop*0.25]]), rope);
piece("load hook", "bought", st) translate([-rc, 0, 56]) rotate([0, 180, 0]) { hook(); translate([0, 0, -10]) cylinder(d = rope + 5, h = 12); }
piece("pull handle", "hardwood", "#3f8f9c") translate([rc, 0, 62 + drop*0.25 - rope*0.8]) rotate([0, 90, 0]) { cylinder(d = rope*1.8, h = rope*8.5, center = true); for (s = [-1, 1]) translate([0, 0, s*rope*4.25]) sphere(d = rope*1.8); }
