// Trackball
// also: trackball mouse, ball mouse, rolling ball pointer
// The mouse stays still and you roll the ball with your fingers. Three small beads let it spin freely, and a light sensor watches it turn.
place("desk");
width = 128;      // how wide it is
length = 156;     // how long it is
ball = 55;        // how big the ball is
back = 46;        // how high the back is
wall = 2.4;       // how thick the walls are
corner = 26;      // how round the corners are
w = max(width, ball + 58); L = max(length, ball + 86); h0 = 24; h1 = max(back, h0 + 10); a = atan2(h1 - h0, L); R = ball/2; yb = L*0.1; zb = h0 + (h1 - h0)*0.6 + R*0.12; f = -L/2;
module plan(o) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(w/2 - corner), y*(L/2 - corner)]) circle(r = corner + o, $fn = 32);
module under(o) translate([0, f, h0 - o]) rotate([a, 0, 0]) translate([-w, -L, -300]) cube([2*w, 3*L, 300]);
module on(x, y) translate([0, f, h0]) rotate([a, 0, 0]) translate([x, (y - f)/cos(a), 0]) children();
module keys(o) difference() { translate([-w, f - 9]) square([2*w, L*0.36 + 9]); translate([0, yb]) circle(r = R + 9 - o, $fn = 48); translate([-0.8, f - 9]) square([1.6, L]); }
piece("case", "printed plastic", "#2b3a55") difference() { intersection() { linear_extrude(h1 + 9) plan(0); under(0); } intersection() { translate([0, 0, 3.2]) linear_extrude(h1 + 9) plan(-wall); under(wall); } translate([0, 0, -1]) linear_extrude(9) plan(-wall); translate([0, yb, zb]) sphere(r = R + 0.8, $fn = 48); translate([0, yb, zb]) cylinder(r = R + 0.8, h = 60, $fn = 48); intersection() { translate([0, 0, 0]) linear_extrude(h1 + 9) keys(0); translate([0, 0, 3]) under(-9); translate([0, f, h0 - 3.6]) rotate([a, 0, 0]) translate([-w, -L, 0]) cube([2*w, 3*L, 60]); } }
for (s = [-1, 1]) piece("mouse button", "printed plastic", s < 0 ? "#ff7a3d" : "#f5f2ea") intersection() { linear_extrude(h1 + 20) plan(0); linear_extrude(h1 + 20) keys(0.8); under(-2); translate([0, f, h0 - 3.6]) rotate([a, 0, 0]) translate([-w, -L, 0]) cube([2*w, 3*L, 60]); translate([s*100, 0, 0]) cube([200, 400, 400], center = true); }
piece("bottom", "printed plastic", "#26282c") linear_extrude(3.2) plan(-wall - 0.3);
turns([0, yb, zb], [1, 0, 0]) piece("ball", "bought", "#e4372e") translate([0, yb, zb]) sphere(r = R, $fn = 48);
piece("ball cup", "printed plastic", "#f5f2ea") translate([0, yb, 3.2]) difference() { cylinder(r = R*0.72 + 6, h = zb - 3.2 - R*0.5, $fn = 40); translate([0, 0, zb - 3.2]) sphere(r = R + 0.4, $fn = 48); translate([0, 0, -1]) cylinder(d = 16, h = 40); }
piece("light sensor", "bought", "#ff4a3d") translate([0, yb, 3.2 + 2.5]) cube([14, 7, 5], center = true);
piece("microcontroller board", "bought", "#1f6f4a") translate([0, L/2 - wall - 13, 3.2 + 4]) cube([51, 21, 8], center = true);
for (s = [-1, 1]) piece("switch", "bought", "#dfe3e6") translate([s*24, f + 22, 3.2 + (h0 - 8)/2]) cube([12, 12, h0 - 8.6], center = true);
piece("USB cable", "bought", "#26282c") { l = [[0, L/2 - 4, 10], [0, L/2 + 16, 10], [6, L/2 + 34, 3], [30, L/2 + 50, 3]]; for (i = [0 : 2]) hull() { translate(l[i]) sphere(d = 5); translate(l[i + 1]) sphere(d = 5); } }
