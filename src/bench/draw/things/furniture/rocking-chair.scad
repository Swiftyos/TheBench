// Rocking chair
// also: rocker, nursing chair, porch rocker, grandfather's chair
// A chair on two curved runners. It rocks to and fro, and always comes back to the middle.
place("floor");
width = 600;      // how wide it is
seat = 420;       // how high the seat is
back = 1080;      // how high the back is
curve = 1050;     // how gently the runners curve
leg = 40;         // how thick the legs are
spindles = 6;     // how many spindles there are in the back
holds(110, "a person", "seat slat");
run = 27; yf = -215; yb = 175; lean = 14; arm = seat + 215; lx = width/2 - leg/2; in = width - 2*leg;
function on(y) = curve - sqrt(curve*curve - y*y);
function by(z) = yb + (z - 40)*tan(lean);
module stick(p, q, w, t) rotate([90, 0, 90]) linear_extrude(t, center = true) hull() { translate(p) circle(d = w); translate(q) circle(d = w); }
for (s = [-1, 1]) translate([s*lx, 0, 0]) {
  piece("runner", "hardwood", "#8f3f2a") rotate([90, 0, 90]) linear_extrude(run, center = true) polygon(concat([for (a = [-20 : 2 : 24]) [curve*sin(a), curve - curve*cos(a)]], [for (a = [24 : -2 : -20]) [(curve - 42)*sin(a), curve - (curve - 42)*cos(a)]]));
  piece("front leg", "hardwood", "#c08a4d") translate([0, yf, on(yf) + 22]) cylinder(d = leg, h = arm - on(yf) - 22);
  piece("back post", "hardwood", "#c08a4d") stick([by(on(yb) + 40), on(yb) + 40], [by(back - 20), back - 20], leg, leg);
  piece("arm", "hardwood", "#8f3f2a") translate([0, 0, arm]) linear_extrude(22) hull() { translate([0, yf - 15]) circle(d = 80); translate([0, by(arm)]) circle(d = 46); }
  piece("side stretcher", "hardwood", "#c08a4d") translate([0, (yf + by(220))/2, 220]) rotate([90, 0, 0]) cylinder(d = 18, h = by(220) - yf, center = true);
}
for (z = [170, 270]) piece("front stretcher", "hardwood", "#c08a4d") translate([0, yf, z]) rotate([0, 90, 0]) cylinder(d = 18, h = 2*lx, center = true);
piece("front rail", "hardwood", "#c08a4d") translate([0, yf, seat - 45]) cube([in + 4, 22, 56], center = true);
piece("back rail", "hardwood", "#c08a4d") translate([0, by(seat - 45) - 4, seat - 45]) rotate([-lean, 0, 0]) cube([in, 22, 56], center = true);
n = 7; for (i = [0 : n - 1]) piece("seat slat", "wood", "#e2c08d") translate([(i - (n - 1)/2)*(in - 62)/(n - 1), (yf - 40 + by(seat) - 12)/2, seat - 7]) cube([56, by(seat) - yf + 26, 20], center = true);
translate([0, by(seat), seat]) rotate([-lean, 0, 0]) {
  up = (back - seat)/cos(lean); piece("lower back rail", "hardwood", "#c08a4d") translate([0, 0, 75]) cube([in, 22, 46], center = true);
  piece("top rail", "hardwood", "#8f3f2a") translate([0, 0, up - 95]) rotate([90, 0, 0]) linear_extrude(24, center = true) intersection() { translate([0, -in*0.75 + 60]) circle(r = in*0.75 + 20, $fn = 0); square([in, 170], center = true); }
  for (i = [0 : spindles - 1]) piece("spindle", "hardwood", "#e2c08d") translate([(i - (spindles - 1)/2)*in/(spindles + 0.6), 0, 90]) cylinder(d = 15, h = up - 90 - 150);
}
