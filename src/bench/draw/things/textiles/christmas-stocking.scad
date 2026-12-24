// Christmas stocking
// also: xmas stocking, santa stocking, fireplace stocking, stocking for presents
// A big felt sock to hang up on Christmas Eve, with a fluffy turned-over top and room for presents.
place("hung");
high = 430;       // how high it is
wide = 170;       // how wide the leg is
foot = 290;       // how long the foot is
fluff = 95;       // how deep the fluffy top is
star = 92;        // how big the star is
felt = 3;         // how thick the felt is
r = wide/2; red = "#c8283c"; white = "#fdf8ee"; green = "#2f8f5b"; xb = r*0.2; d = 0.52;
/* Seen from the front: the leg goes down to the heel, and the toe points left. */
module sock(o) scale([1, d, 1]) { hull() { translate([xb, 0, high - 1]) cylinder(r = r + o, h = 1 + (o < 0 ? 2 : 0)); translate([xb + r*0.06, 0, r*1.02]) sphere(r = r + o); }
  hull() { translate([xb + r*0.06, 0, r*1.02]) sphere(r = r + o); translate([xb - foot + r*1.6, 0, r*0.8]) sphere(r = r*0.8 + o); translate([xb - foot*0.4, 0, r*1.02]) sphere(r = r*0.96 + o); } }
module heel() translate([xb + r*0.78, 0, r*0.4]) rotate([0, 45, 0]) cube([r*1.5, 400, r*1.7], center = true);
module toe() translate([xb - foot*0.86 - 200 + r*0.3, -200, -20]) cube([200 + r*0.1, 400, 400]);
module above(z) translate([-500, -300, z]) cube([1000, 600, 600]);
piece("stocking", "felt", red) difference() { sock(0); sock(-felt); heel(); toe(); }
piece("heel", "felt", green) difference() { intersection() { sock(0); heel(); } sock(-felt); }
piece("toe", "felt", green) difference() { intersection() { sock(0); toe(); } sock(-felt); }
/* The top folds over: a loose ring outside the leg, joined to it along the top. */
piece("fluffy top", "yarn", white) difference() { translate([xb, 0, high - fluff]) scale([1, d*1.05, 1]) union() { cylinder(r = r + 11, h = fluff); for (z = [0.12, 0.38, 0.64, 0.9]) translate([0, 0, fluff*z]) rotate_extrude() translate([r + 6, 0]) circle(d = fluff*0.3); } sock(0); translate([xb, 0, 0]) scale([1, d, 1]) cylinder(r = r - felt, h = high*2); }
piece("star", "felt", "#ffcf3f") difference() { intersection() { sock(3); translate([xb, 0, high*0.52]) rotate([90, 0, 0]) linear_extrude(300) polygon([for (i = [0 : 9]) (i%2 ? 0.21 : 0.5)*star*[sin(i*36), cos(i*36)]]); } sock(0); }
piece("hanging loop", "ribbon", green) translate([xb + r - 1.5, 0, high]) rotate([90, 0, 0]) linear_extrude(16, center = true) difference() { hull() { translate([-3, -12]) square([6, 1]); translate([0, 56]) circle(r = 15); } hull() { translate([-1, -13]) square([2, 1]); translate([0, 56]) circle(r = 12); } }
