// RC plane
// also: radio controlled plane, RC airplane
// A high wing with raised tips keeps it level, so it's good to learn on. Servos move the flaps.
place("outside");
span = 1080;      // how wide the wings are
chord = 190;      // how deep the wings are
length = 800;     // how long the body is
body = 78;        // how wide the body is
rise = 4;         // how far the wing tips tilt up, degrees
prop = 220;       // how wide the propeller is
tail = 380;       // how wide the tail is
zc = prop/2 + 62; top = zc + body*0.6; ny = -length*0.36; ty = length*0.62; wy = -length*0.17; wd = 64; h = span/2;
module foil(c) polygon([for (p = [[0, 0.02], [0.012, 0.05], [0.05, 0.085], [0.15, 0.12], [0.3, 0.132], [0.5, 0.11], [0.75, 0.06], [1, 0.012], [1, 0], [0.04, 0]]) p*c]);
module sec(y, z, w, t) translate([0, y, z]) rotate([90, 0, 0]) linear_extrude(1, center = true) offset(w*0.24) square([w*0.52, t - w*0.48], center = true);
module yz(t) rotate([90, 0, 90]) linear_extrude(t, center = true) children();
module blade(R, c) for (k = [0, 1]) hull() for (j = [k, k + 1]) rotate([0, 90, 0]) translate([0, 0, R*[0.05, 0.35, 1][j]]) linear_extrude(0.5) rotate([45, 58, 74][j]) scale([1, 0.14]) circle(d = c*[0.5, 1, 0.5][j]);
module wing() rotate([90, 0, 90]) linear_extrude(h, scale = 0.86) foil(chord);
module flap(g) translate([h*0.42, chord*0.68 + g, -20]) cube([h*0.48 - 2*g, chord, 60]);
piece("body", "foam", "#f7f5ef") difference() {
  union() { hull() { sec(ny, zc, body*0.72, body*0.76); sec(wy, zc, body, body*1.2); } hull() { sec(wy, zc, body, body*1.2); sec(wy + chord, zc, body, body*1.2); } hull() { sec(wy + chord, zc, body, body*1.2); sec(ty, zc + body*0.42, body*0.24, body*0.36); } }
  translate([0, (ny + wy + chord)/2 + 20, zc]) cube([body - 24, wy + chord - ny - 70, body*0.8], center = true);
}
piece("windscreen", "clear plastic", "#25282d") hull() { translate([0, wy - 34, zc + body*0.55]) cube([body*0.56, 2, 6], center = true); translate([0, wy + 2, top + 8]) cube([body*0.6, 4, 30], center = true); }
for (s = [-1, 1]) mirror([s < 0 ? 1 : 0, 0, 0]) translate([0, wy, top - 0.5]) rotate([0, -rise, 0]) {
  piece("wing", "foam", "#e0342b") difference() { wing(); flap(0); translate([-50, -10, -30]) cube([50, chord*2, 90]); }
  opens([0, chord*0.68, 3], [1, 0, 0], by = 25) piece("aileron", "foam", "#f7f5ef") intersection() { wing(); flap(1.5); }
  piece("servo", "bought", "#25282d") translate([h*0.36, chord*0.5, 6]) cube([23, 29, 12], center = true);
}
translate([0, ty, zc + body*0.6]) {
  piece("fin", "foam", "#e0342b") yz(6) polygon([[-130, 0], [-2, 0], [-2, 150], [-46, 150]]);
  opens([0, -1, 0], [0, 0, 1], by = 25) piece("rudder", "foam", "#f7f5ef") yz(6) polygon([[0, 6], [46, 6], [40, 150], [0, 150]]);
  piece("tail wing", "foam", "#e0342b") translate([0, 0, -6]) linear_extrude(6) polygon([[-tail/2, -50], [-60, -112], [60, -112], [tail/2, -50], [tail/2, -2], [-tail/2, -2]]);
  opens([0, -1, -3], [1, 0, 0], by = 25) piece("elevator", "foam", "#f7f5ef") translate([0, 0, -6]) linear_extrude(6) polygon([[-tail/2, 0], [tail/2, 0], [tail/2, 42], [30, 42], [8, 10], [-8, 10], [-30, 42], [-tail/2, 42]]);
}
piece("motor", "bought", "#8d9298") translate([0, ny, zc]) rotate([90, 0, 0]) { cylinder(d = 34, h = 26); cylinder(d = 6, h = 50); }
turns([0, ny, zc], [0, 1, 0]) { piece("propeller", "printed plastic", "#25282d") translate([0, ny - 35, zc]) rotate([90, 0, 0]) rotate(35) { cylinder(d = 24, h = 10, center = true); for (a = [0, 180]) rotate(a) blade(prop/2, 28); } piece("spinner", "printed plastic", "#ffc93c") translate([0, ny - 40, zc]) rotate([90, 0, 0]) rotate_extrude() polygon([[0, 0], [18, 0], [15, 12], [8, 21], [0, 25]]); }
piece("battery pack", "bought", "#25282d") translate([0, wy - 40, zc - body*0.4 + 16]) cube([36, 100, 32], center = true);
piece("microcontroller board", "bought", "#1f7a55") translate([0, wy + 90, zc - body*0.4 + 7]) cube([50, 60, 14], center = true);
piece("wheel leg", "aluminium", "#b9bdc2") translate([0, wy + 40, 0]) rotate([90, 0, 0]) linear_extrude(26, center = true) for (s = [-1, 1], p = [[[0, zc - body*0.6 - 1], [body*0.38, zc - body*0.6 - 1]], [[body*0.38, zc - body*0.6 - 1], [body*0.95, wd/2 + 12]], [[body*0.95, wd/2 + 12], [body*0.95, wd/2 - 8]]]) hull() for (q = p) translate([s*q[0], q[1]]) circle(d = 2);
piece("nose leg", "steel", "#b9bdc2") translate([0, ny + 14, wd/2 + 34]) cylinder(d = 5, h = zc - body*0.3 - wd/2 - 34);
piece("nose fork", "printed plastic", "#25282d") translate([0, ny + 14, wd/2]) difference() { translate([0, 0, 15]) cube([30, 14, 52], center = true); cube([22, 30, wd + 6], center = true); }
for (p = [[-1, wy + 40], [1, wy + 40], [0, ny + 14]]) turns([0, p[1], wd/2], [1, 0, 0]) { piece("axle", "steel", "#b9bdc2") translate([p[0]*(body*0.95 + 10), p[1], wd/2]) rotate([0, 90, 0]) cylinder(d = 4, h = 32, center = true); piece("wheel", "rubber", "#25282d") translate([p[0]*(body*0.95 + 15), p[1], wd/2]) rotate([0, 90, 0]) cylinder(d = wd, h = 16, center = true); }
