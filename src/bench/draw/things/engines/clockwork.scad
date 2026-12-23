// Clockwork
// also: clock mechanism, wooden gear clock, skeleton clock, wind-up mechanism
// A wound spring turns the big wheel. The gears speed it up, and the swinging pendulum lets the last wheel go one tooth at a time: tick, tock.
place("desk");
m = 2;            // how big the gear teeth are
great = 48;       // how many teeth the big wheel has
centre = 40;      // how many teeth the middle wheel has
t = 6;            // how thick the wood is
dial = 124;       // how wide the dial is
swing = 5;        // how far the pendulum hangs over, degrees
base = 190;       // how wide the base is
b = 18; g = 3; pin = 10; r1 = m*great/2; z1 = b + r1 + m + 12; z2 = z1 + r1 + m*pin/2; z3 = z2 + m*(centre + pin)/2; re = m*15; z4 = z3 + re + 13; yy = [0, t + g, 2*(t + g)]; yf = -g - t; yk = 3*(t + g); pine = "#ecd2a4"; oak = "#b9773f"; red = "#d8433f"; teal = "#2f9f93"; gold = "#ffc93c"; steel = "#c9ccd0"; dark = "#3a2a20";
module gear(z) let (p = m*z/2, a = p + m*0.85, c = p - m*1.2, s = 90/z) polygon([for (i = [0 : z - 1], q = [[c, -s*1.25], [p, -s*0.92], [a, -s*0.4], [a, s*0.4], [p, s*0.92], [c, s*1.25]]) q[0]*[cos(i*360/z + q[1]), sin(i*360/z + q[1])]]);
module at(z, y) translate([0, y + t, z]) rotate([90, 0, 0]) linear_extrude(t) children();
module arbor(z, y0, y1) piece("steel pin", "steel", steel) translate([0, y0, z]) rotate([-90, 0, 0]) cylinder(d = 6, h = y1 - y0);
module wheel(r, n) difference() { children(); for (a = [0 : 360/n : 359]) rotate(a + 180/n) hull() { translate([r*0.4, 0]) circle(d = r*0.18); translate([r*0.68, 0]) circle(d = r*0.42); } circle(d = 6); }
module frame(k) difference() { union() { translate([-13, b]) square([26, z4 - b]); translate([0, z4]) circle(d = 26); if (k) for (s = [-1, 1]) hull() { translate([0, z4 - 8]) circle(d = 14); translate([s*base*0.34, b + 12]) circle(d = 24); } hull() for (s = [-1, 1]) translate([s*base*0.34, b + 12]) circle(d = 24); } for (z = [z1, z2, z3, z4]) translate([0, z]) circle(d = 6); }
piece("base", "wood", oak) translate([0, (yf + yk + t)/2, 0]) linear_extrude(b) offset(14) square([base - 28, 104], center = true);
piece("front plate", "plywood", pine) at(0, yf) frame(false);
piece("back plate", "plywood", pine) at(0, yk) frame(true);
for (s = [-1, 1]) piece("spacer", "wood", oak) translate([s*base*0.34, yf + t, b + 12]) rotate([-90, 0, 0]) cylinder(d = 12, h = yk - yf - t);
turns([0, 0, z1], [0, 1, 0]) { arbor(z1, yf - 16, yk + t + 4);
  piece("great wheel", "plywood", red) at(z1, yy[0]) difference() { gear(great); circle(r = r1*0.78); }
  piece("mainspring", "bought", "#6b7078") at(z1, yy[0]) { circle(d = 10); polygon(concat([for (i = [0 : 80]) (4 + i*(r1*0.79 - 4)/80)*[cos(i*16), sin(i*16)]], [for (i = [80 : -1 : 0]) (2.2 + i*(r1*0.79 - 4)/80)*[cos(i*16), sin(i*16)]])); }
  piece("winding key", "bought", gold) translate([0, yf - 26, z1]) rotate([90, 20, 0]) { translate([0, 0, -12]) cylinder(d = 12, h = 14); linear_extrude(5) for (s = [-1, 1]) translate([s*13, 0]) difference() { circle(d = 24); circle(d = 11); } } }
turns([0, 0, z2], [0, 1, 0]) { arbor(z2, yf - 22, yk + t + 4); piece("small gear", "plywood", oak) at(z2, yy[0]) difference() { gear(pin); circle(d = 6); } piece("centre wheel", "plywood", teal) at(z2, yy[1]) wheel(m*centre/2, 5) gear(centre);
  piece("minute hand", "plywood", dark) translate([0, yf - 16, z2]) rotate([90, -52, 0]) linear_extrude(3) hull() { circle(d = 14); translate([0, dial*0.42]) circle(d = 3); } }
turns([0, 0, z3], [0, 1, 0]) { arbor(z3, yf - 2, yk + t + 4); piece("small gear", "plywood", oak) at(z3, yy[1]) difference() { gear(pin); circle(d = 6); } piece("escape wheel", "plywood", gold) at(z3, yy[2]) wheel(re*0.8, 5) polygon([for (i = [0 : 14], q = [[re, 0], [re*0.76, 5], [re*0.76, 20]]) q[0]*[cos(i*24 + q[1] + 6), sin(i*24 + q[1] + 6)]]); }
opens([0, 0, z4], [0, 1, 0], by = -2*swing) translate([0, 0, z4]) rotate([0, swing, 0]) translate([0, 0, -z4]) { arbor(z4, yf - 2, yk + t + 12); piece("anchor", "plywood", red) at(z4, yy[2]) difference() { union() { circle(d = 20); for (s = [-1, 1]) hull() { circle(d = 12); translate([s*re*0.72, -re*0.52 + 2]) circle(d = 7); } } circle(d = 6); }
  piece("pendulum rod", "wood", oak) translate([0, yk + t + 9, b + 26]) cylinder(d = 8, h = z4 - b - 14); piece("pendulum bob", "bought", gold) translate([0, yk + t + 13, b + 34]) rotate([90, 0, 0]) cylinder(d = 46, h = 8); }
piece("dial", "plywood", "#fbf7ea") translate([0, yf - 9, z2]) rotate([90, 0, 0]) linear_extrude(3) difference() { circle(d = dial); circle(d = dial*0.72); for (a = [0 : 30 : 330]) rotate(a) translate([dial*0.43, 0]) square([dial*0.08, a % 90 == 0 ? 5 : 2.5], center = true); }
for (s = [-1, 1]) piece("dial pin", "wood", oak) translate([0, yf - 9, z2 + s*dial*0.4]) rotate([-90, 0, 0]) cylinder(d = 8, h = 9);
piece("hour hand", "plywood", dark) translate([0, yf - 12, z2]) rotate([90, 40, 0]) linear_extrude(3) difference() { hull() { circle(d = 17); translate([0, dial*0.28]) circle(d = 4); } circle(d = 6); }
