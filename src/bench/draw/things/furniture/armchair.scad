// Armchair
// also: lounge chair, easy chair, reading chair, accent chair
// A low chair to sink into: a wooden frame with flat arms, slats under a thick seat cushion and a leaning back cushion.
place("floor");
width = 720;      // how wide it is
depth = 640;      // how deep the seat frame is
seat = 300;       // how high the seat frame is
arm = 570;        // how high the arms are
back = 860;       // how high the back is
cushion = 120;    // how thick the cushions are
leg = 40;         // how thick the legs are
holds(120, "a person", "seat slat");
slat = 27; lean = 20; f = -depth/2; b = depth/2; lx = width/2 - leg/2; in = width - 2*leg; bh = (back - seat)/cos(lean);
module stick(p, q, w, t) rotate([90, 0, 90]) linear_extrude(t, center = true) hull() { translate(p) circle(d = w); translate(q) circle(d = w*0.8); }
for (s = [-1, 1]) translate([s*lx, 0, 0]) {
  piece("front leg", "hardwood", "#a9713b") hull() { translate([-leg/2, f, 0]) cube([leg, leg*0.7, 1]); translate([-leg/2, f, arm - 1]) cube([leg, leg, 1]); }
  piece("back leg", "hardwood", "#a9713b") hull() { translate([-leg/2, b + 60, 0]) cube([leg, leg*0.7, 1]); translate([-leg/2, b - leg, arm - 1]) cube([leg, leg, 1]); }
  piece("arm", "hardwood", "#8f5a30") translate([0, 0, arm]) linear_extrude(24) hull() { translate([0, f + 20]) circle(d = 90); translate([0, b + 30]) circle(d = 56); }
  piece("side rail", "hardwood", "#a9713b") translate([0, 0, seat - 40]) cube([26, depth - leg + 20, 80], center = true);
}
piece("front rail", "hardwood", "#a9713b") translate([0, f + leg/2 + 4, seat - 40]) cube([in, 26, 80], center = true);
piece("back rail", "hardwood", "#a9713b") translate([0, b - leg/2 + 6, seat - 40]) cube([in, 26, 80], center = true);
for (i = [0 : 5]) piece("seat slat", "wood", "#e2c08d") translate([(i - 2.5)*(in - 70)/5, 5, seat + slat/2]) cube([60, depth - leg + 28, slat], center = true);
translate([0, b - leg/2 - 8, seat + slat]) rotate([-lean, 0, 0]) {
  for (s = [-1, 1]) piece("back post", "hardwood", "#a9713b") translate([s*(in/2 - 30), 4, 6]) translate([-14, 0, 0]) cube([28, 34, bh]);
  for (z = [0.3, 0.62, 0.93]) piece("back slat", "wood", "#8f5a30") translate([0, -8, bh*z]) cube([in - 24, 16, 55], center = true);
  piece("back cushion", "foam", "#3f8f86") translate([0, -16 - cushion/2, cushion*0.95 + (bh - cushion)*0.52]) rotate([90, 0, 0]) linear_extrude(cushion, center = true) offset(34) square([in - 90, bh - cushion - 62], center = true);
}
piece("seat cushion", "foam", "#3f8f86") translate([0, -16, seat + slat]) linear_extrude(cushion) offset(30) square([in - 68, depth - 70], center = true);
