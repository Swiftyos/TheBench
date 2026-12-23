// Slippers
// also: slipper, house shoes, felt slippers, indoor shoes, mules
// A warm felt slipper with a soft sole, a fluffy edge and a pom-pom. Your foot just slides in. This is one of the pair: make the other as its mirror image.
place("floor");
foot = 265;       // how long the foot is
wide = 98;        // how wide the foot is
rise = 76;        // how high it is over the instep
sole = 12;        // how thick the sole is
fluff = 24;       // how wide the fluffy edge is
pompom = 46;      // how big the pom-pom is
felt = 5;         // how thick the felt is
l = foot/2; w = wide/2; back = l*0.12; f = l*0.85;
module print(o) { hull() { translate([0, l - w*0.76]) circle(r = w*0.76 + o); translate([-w*0.06, l*0.05]) circle(r = w*0.7 + o); } hull() { translate([-w*0.06, l*0.05]) circle(r = w*0.7 + o); translate([0, -l*0.42]) circle(r = w + o); translate([w*0.1, -l + w*0.66]) circle(r = w*0.66 + o); } }
module upper(o) hull() { translate([w*0.08, -l + w*0.72, 0]) scale([1, 1, 0.66]) sphere(r = w*0.72 + o); translate([0, -l*0.42, 0]) scale([1, 1, rise*0.72/w]) sphere(r = w + o); translate([-w*0.04, l*0.08, 0]) scale([1, 0.9, rise/(w*0.9)]) sphere(r = w*0.9 + o); }
/* Everything behind a leaning cut is open: that's where the foot goes in. */
module behind(d) translate([-300, back - d, -100]) rotate([22, 0, 0]) cube([600, 600, 600]);
module ground() translate([-300, -300, -400]) cube([600, 600, 400]);
piece("sole", "rubber", "#2f3e46") linear_extrude(sole*0.5) print(3);
piece("insole", "felt", "#f3e6cf") translate([0, 0, sole*0.5]) linear_extrude(sole*0.5) print(3);
translate([0, 0, sole]) {
  piece("upper", "felt", "#c8553d") difference() { upper(0); upper(-felt); behind(fluff); ground(); }
  piece("fluffy edge", "yarn", "#fbf4ea") difference() { intersection() { upper(3); behind(fluff); } upper(-felt); behind(0); ground(); }
  piece("pom-pom", "yarn", "#fbf4ea") difference() { translate([0, -l*0.36, rise*0.72 + pompom*0.36]) sphere(d = pompom); upper(0); upper(3); }
}
