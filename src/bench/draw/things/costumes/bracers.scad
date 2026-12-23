// Bracer
// also: bracers, arm guard, vambrace, wrist guard, leather cuff, archer's arm guard
// A shaped leather guard for the forearm, laced up the inside of the arm. This is one of a pair: make the other as its mirror image.
place("body");
long = 200;       // how long it is
wrist = 190;      // how far it is round the wrist
arm = 290;        // how far it is round the arm at the other end
opening = 30;     // how wide the gap for the lace is
crosses = 5;      // how many times the lace crosses
leather = 3;      // how thick the leather is
r1 = wrist/2/PI + 6; r2 = arm/2/PI + 6; k = (r2 - r1)/long; step = (long - 40)/crosses;
function r(z) = r1 + k*z;
module cone(o, a = 0, b = long) translate([0, 0, a]) cylinder(r1 = r(a) + o, r2 = r(b) + o, h = b - a);
module gap() translate([-opening/2, 0, -1]) cube([opening, 200, long + 2]);
piece("guard", "leather", "#7a4527") difference() { cone(leather); translate([0, 0, -0.01]) cone(0, 0, long + 0.02); gap(); for (i = [0 : crosses], s = [-1, 1]) translate([s*(opening/2 + 9), 0, 20 + i*step]) rotate([-90, 0, 0]) cylinder(d = 5, h = 200); }
for (q = [[0, 14], [long - 16, long]]) piece("edge band", "leather", "#4a2a17") difference() { cone(2*leather, q[0], q[1]); cone(leather, q[0] - 0.01, q[1] + 0.01); translate([-opening/2 - 22, 0, -1]) cube([opening + 44, 200, long + 2]); }
piece("front plate", "leather", "#a8693a") difference() { intersection() { cone(2*leather, 22, long - 24); translate([0, 0, long/2]) rotate([90, 0, 0]) linear_extrude(200) intersection() { translate([-long*0.32, 0]) circle(r = long*0.52); translate([long*0.32, 0]) circle(r = long*0.52); } } cone(leather); }
for (z = [long*0.24, long*0.5, long*0.76]) piece("rivet", "bought", "#d9b13b") translate([0, -r(z) - 2*leather + 0.4, z]) rotate([90, 0, 0]) scale([1, 1, 0.5]) difference() { sphere(d = z == long*0.5 ? 20 : 12); translate([0, 0, -20]) cube(40, center = true); }
x = opening/2 + 9;
function at(s, z, o) = [s*x, sqrt((r(z) + leather + o)*(r(z) + leather + o) - x*x), z];
module run(p, q) hull() { translate(p) sphere(d = 3.4); translate(q) sphere(d = 3.4); }
piece("lace", "leather", "#e2c08d") { for (i = [0 : crosses - 1]) { z = 20 + i*step; run(at(-1, z, 1.7), [0, r(z) + leather + 3.2, z + step/2]); run([0, r(z) + leather + 3.2, z + step/2], at(1, z + step, 1.7)); run(at(1, z, 1.7), at(-1, z + step, 1.7)); }
  run(at(-1, 20, 1.7), at(1, 20, 1.7)); for (s = [-1, 1]) run(at(s, long - 20, 1.7), [s*30, r(long) + 14, long - 78]); }
