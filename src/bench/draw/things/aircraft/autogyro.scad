// Autogyro
// also: gyrocopter, gyroplane
// The motor only turns the propeller. The wind blows the big rotor round, and that holds it up.
place("outside");
rotor = 780;      // how wide the big rotor is
length = 560;     // how long it is
body = 120;       // how wide the body is
blade = 48;       // how deep the rotor blades are
prop = 210;       // how wide the propeller is
wheel = 66;       // how big the wheels are
stance = 270;     // how far apart they are
zb = wheel/2 + 24; zc = zb + body*0.36; my = 34; zr = zc + body*0.62 + 150; ny = -length*0.4; ty = length*0.6; pz = zc + prop/2 + 22; keel = 20; zk = zb + keel/2 + 3; tail = 230;
module tub(o) hull() { translate([0, ny + 26, zb + body*0.3]) scale([1.1, 1.2, 0.9]) sphere(d = body*0.42 - 2*o); translate([0, ny*0.42, zc]) scale([1, 1.3, 0.84]) sphere(d = body - 2*o); translate([0, my, zc + 4]) scale([1, 0.8, 0.86]) sphere(d = body*0.8 - 2*o); }
module foil(c) polygon([for (p = [[-0.3, 0], [-0.27, 0.06], [-0.12, 0.1], [0.1, 0.09], [0.7, 0], [-0.12, -0.04], [-0.27, -0.04]]) p*c]);
piece("body", "printed plastic", "#e0342b") difference() { tub(0); tub(3); translate([0, -length*0.09, zc + body*0.42]) scale([0.8, 1.25, 1]) cylinder(d = body*0.9, h = body*0.6, center = true); }
module glass(o) translate([0, -length*0.09, zc + body*0.12]) scale([0.8, 1.25, 1]) cylinder(d1 = body*0.96 - o, d2 = body*0.6 - o, h = body*0.62);
piece("windscreen", "clear plastic", "#7fb7d6") difference() { glass(0); translate([0, 0, 0.5]) glass(6); translate([-body, -length*0.09 - body*0.1, 0]) cube([2*body, body*2, 900]); tub(0); }
piece("seat", "printed plastic", "#26282c") translate([0, -length*0.07, zk + 4]) { translate([0, 0, 9]) cube([body*0.46, body*0.4, 18], center = true); translate([0, body*0.24, 40]) rotate([-14, 0, 0]) cube([body*0.46, 8, body*0.65], center = true); }
piece("keel tube", "aluminium", "#c9ccd0") translate([0, ny*0.5, zk]) rotate([-90, 0, 0]) linear_extrude(ty - ny*0.5) difference() { circle(d = keel); circle(d = keel - 3); }
piece("mast", "aluminium", "#c9ccd0") translate([0, my, zk]) linear_extrude(zr - zk - 8) difference() { square([20, 30], center = true); square([16, 26], center = true); }
piece("rotor block", "printed plastic", "#26282c") translate([0, my, zr - 14]) cube([34, 40, 30], center = true);
turns([0, my, zr], [0, 0, 1]) {
  piece("rotor pin", "steel", "#c9ccd0") translate([0, my, zr - 14]) cylinder(d = 8, h = 34);
  piece("rotor bar", "aluminium", "#c9ccd0") translate([0, my, zr + 9]) cube([150, 30, 6], center = true);
  for (a = [0, 180]) translate([0, my, 0]) rotate(a) piece("rotor blade", "wood", "#f7f5ef") translate([44, 0, zr + 15]) rotate([90, 0, 90]) linear_extrude(rotor/2 - 44) foil(blade);
}
piece("motor plate", "plywood", "#d8b27a") translate([0, my + 18, pz]) cube([54, 6, 104], center = true);
piece("motor", "bought", "#8d9298") translate([0, my + 21, pz]) rotate([-90, 0, 0]) { cylinder(d = 38, h = 32); cylinder(d = 6, h = 56); }
turns([0, my, pz], [0, 1, 0]) piece("propeller", "printed plastic", "#26282c") translate([0, my + 68, pz]) rotate([-90, 0, 0]) { cylinder(d = 24, h = 12, center = true); for (a = [30 : 120 : 270], k = [0, 1]) rotate(a) hull() for (j = [k, k + 1]) rotate([0, 90, 0]) translate([0, 0, prop/2*[0.05, 0.35, 1][j]]) linear_extrude(0.5) rotate([45, 58, 74][j]) scale([1, 0.14]) circle(d = 30*[0.5, 1, 0.55][j]); }
piece("tail wing", "foam", "#f7f5ef") translate([0, ty - 40, zk + keel/2 + 3]) cube([tail, 84, 6], center = true);
for (s = [-1, 0, 1]) { x = s*(tail/2 + 3); piece("tail fin", "foam", "#e0342b") translate([x, ty - 40, zk + keel/2 + (s == 0 ? 6 : -14)]) rotate([90, 0, 90]) linear_extrude(6, center = true) polygon([[-34, 0], [38, 0], [42, 120], [0, 120]]); }
piece("wheel leg", "aluminium", "#c9ccd0") translate([0, my, 0]) rotate([90, 0, 0]) linear_extrude(26, center = true) for (s = [-1, 1], p = [[[0, zb], [30, zb]], [[30, zb], [stance/2 - 14, wheel/2]]]) hull() for (q = p) translate([s*q[0], q[1]]) circle(d = 3);
for (s = [-1, 1]) turns([0, my, wheel/2], [1, 0, 0]) { piece("axle", "steel", "#c9ccd0") translate([s*(stance/2 - 4), my, wheel/2]) rotate([0, 90, 0]) cylinder(d = 5, h = 40, center = true); piece("wheel", "rubber", "#26282c") translate([s*stance/2, my, wheel/2]) rotate([0, 90, 0]) cylinder(d = wheel, h = 20, center = true); }
piece("nose fork", "printed plastic", "#26282c") translate([0, ny + 40, 0]) difference() { translate([0, 0, wheel*0.62]) cube([32, 16, wheel*0.86], center = true); translate([0, 0, wheel*0.5]) cube([24, 40, wheel + 8], center = true); }
turns([0, ny + 40, wheel/2], [1, 0, 0]) { piece("axle", "steel", "#c9ccd0") translate([0, ny + 40, wheel/2]) rotate([0, 90, 0]) cylinder(d = 5, h = 36, center = true); piece("wheel", "rubber", "#26282c") translate([0, ny + 40, wheel/2]) rotate([0, 90, 0]) cylinder(d = wheel, h = 16, center = true); }
piece("battery pack", "bought", "#ffd23f") translate([0, ny*0.72, zb + body*0.2]) cube([36, 60, 24], center = true);
