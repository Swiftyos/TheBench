// Plague doctor mask
// also: plague mask, beak mask, bird mask, crow mask, steampunk mask
// A leather mask with a long curved beak and round glass eyes, sewn from two halves and held on by a buckled strap.
place("body");
wide = 170;       // how wide the face is
high = 230;       // how high the face is
beak = 210;       // how long the beak is
bend = 60;        // how far the beak bends down
eye = 56;         // how wide the eye pieces are
strap = 24;       // how wide the strap is
leather = 3;      // how thick the leather is
a = wide/2; b = high/2; d = 92; n = 7;
function mid(t) = [0, -d*0.45 - (beak + d*0.4)*t, -b*0.12 - bend*t*t];
function big(t) = 52*pow(1 - t, 0.8) + 9;
module face(o) scale([a/100, d/100, b/100]) sphere(r = 100 + o);
module beak_(o) for (i = [0 : n - 1]) hull() { translate(mid(i/n)) sphere(r = big(i/n) + o); translate(mid((i + 1)/n)) sphere(r = big((i + 1)/n) + o); }
module eyes(r) for (s = [-1, 1]) translate([s*a*0.5, -d*0.6, b*0.3]) rotate([82, 0, s*30]) cylinder(r = r, h = 70);
module side(s) translate([s > 0 ? 0 : -600, -900, -600]) cube([600, 900, 1200]);
translate([0, 0, max(b, bend + b*0.12 + 12)]) {
  for (s = [-1, 1]) piece("half of the face", "leather", s > 0 ? "#3b2a20" : "#453226") difference() { intersection() { face(0); side(s); } face(-leather); beak_(-leather); eyes(eye/2 - 3); beak_(0); }
  for (s = [-1, 1]) piece("half of the beak", "leather", s > 0 ? "#6b4a33" : "#75523a") difference() { intersection() { beak_(0); side(s); } beak_(-leather); face(0); eyes(eye/2); }
  for (s = [-1, 1]) translate([s*a*0.5, -d*0.6, b*0.3]) rotate([82, 0, s*30]) {
    piece("eye ring", "bought", "#c9973b") translate([0, 0, 22]) difference() { union() { cylinder(r = eye/2, h = 18); translate([0, 0, 18]) cylinder(r1 = eye/2 + 5, r2 = eye/2 + 2, h = 7); } translate([0, 0, -1]) cylinder(r = eye/2 - 6, h = 30); translate([0, 0, 17]) cylinder(r = eye/2 - 3, h = 3); }
    piece("eye glass", "clear plastic", "#7fb7a4") translate([0, 0, 39]) cylinder(r = eye/2 - 3, h = 3);
  }
  piece("strap", "leather", "#2a1c14") translate([0, 0, b*0.05]) linear_extrude(strap, center = true) difference() { scale([1, 1.12]) circle(r = a + 2.5); scale([1, 1.12]) circle(r = a - 0.2); translate([-300, -600]) square([600, 600]); }
  piece("buckle", "bought", "#c9973b") translate([0, a*1.12 + 5, b*0.05]) rotate([90, 0, 0]) linear_extrude(4, center = true) difference() { offset(3) square([30, strap + 4], center = true); square([22, strap - 4], center = true); }
}
