// Ring light
// also: selfie light, video light, round light, make-up light, streaming light
// A bright ring that lights your face evenly from all sides. Your phone sits in the middle, and the knob on the pole makes the light softer or stronger.
place("desk");
ring = 290;       // how wide the ring is
glow = 34;        // how wide the band of light is
height = 520;     // how high the middle of the ring is
base = 190;       // how wide the foot is
phone = 74;       // how wide the phone is
board = 9;        // how thick the wood is
r1 = ring/2; r2 = r1 - glow; B = max(base, height*0.36); H = max(height, r1 + 120); pole = 16; yp = 30; n = 60; pw = min(phone, 2*r2 - 60); ph = min(pw*2, 2*r2 - 16); zj = H - r1 + glow/2;
module ringed(o, i, t) rotate([90, 0, 0]) linear_extrude(t) difference() { circle(r = o, $fn = n); circle(r = i, $fn = n); }
piece("foot", "plywood", "#2b3a55") translate([0, yp, 0]) cylinder(d = B, h = 18, $fn = n);
piece("pole", "steel", "#c3c8cc") translate([0, yp, 0]) difference() { translate([0, 0, 4]) cylinder(d = pole, h = zj + 30); translate([0, 0, 3]) cylinder(d = pole - 3, h = zj + 40); }
piece("pole collar", "bought", "#ff7a3d") translate([0, yp, 18]) difference() { cylinder(d1 = 40, d2 = 28, h = 16); translate([0, 0, -1]) cylinder(d = pole, h = 40); }
turns([0, yp, zj], [1, 0, 0]) translate([0, 0, H]) {
  piece("ring", "plywood", "#f5f2ea") translate([0, board, 0]) ringed(r1, r2, board);
  piece("LED ring", "bought", "#fff3cf") ringed(r1 - 4, r2 + 4, 6); }
piece("ring clamp", "bought", "#26282c") translate([0, yp, zj]) difference() { union() { translate([0, -(yp - board)/2, 0]) cube([26, yp - board, 26], center = true); cylinder(d = 28, h = 30, center = true); } cylinder(d = pole, h = 90, center = true); }
piece("phone arm", "aluminium", "#8a8d90") translate([0, board + 1.5, 0]) translate([0, 0, zj + 13]) translate([-10, -1.5, 0]) cube([20, 3, H - zj - 13 + 12]);
piece("phone clamp", "bought", "#26282c") translate([0, board, H]) { translate([0, -5, 0]) cube([pw + 14, 10, 46], center = true); for (s = [-1, 1]) translate([s*(pw/2 + 3.5), -15, 0]) cube([7, 24, 46], center = true); }
piece("phone", "bought", "#33373d") translate([0, board - 10, H]) rotate([90, 0, 0]) linear_extrude(9) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(pw/2 - 9), y*(ph/2 - 9)]) circle(r = 9);
piece("phone screen", "bought", "#8fd0f0") translate([0, board - 19.6, H]) cube([pw - 8, 1.2, ph - 12], center = true);
piece("dimmer box", "printed plastic", "#ff7a3d") translate([0, yp, height*0.42]) difference() { cube([46, 44, 60], center = true); cube([41, 39, 55], center = true); cylinder(d = pole, h = 90, center = true); translate([0, 22, 0]) cube([41, 9, 55], center = true); }
piece("box lid", "printed plastic", "#26282c") translate([0, yp + 20.6, height*0.42]) cube([40.6, 2.8, 54.6], center = true);
piece("knob", "bought", "#f5f2ea") translate([0, yp - 22, height*0.42 + 8]) rotate([90, 0, 0]) { translate([0, 0, -9]) cylinder(d = 7, h = 10); translate([0, 0, -12]) cylinder(d = 15, h = 9.4); difference() { cylinder(d = 28, h = 13); translate([0, 9, 13]) cube([2.6, 10, 4], center = true); } }
piece("driver board", "bought", "#1f6f4a") translate([14.4, yp + 4, height*0.42]) cube([11, 26, 34], center = true);
piece("USB socket", "bought", "#8a8d90") translate([-13, yp + 4, height*0.42 - 25]) cube([9, 9, 9], center = true);
