// Pirate hat
// also: captain hat, buccaneer hat, bicorne, tricorn hat
// A felt hat with its brim folded up in front and behind, gold edging, and a white skull and crossbones on the front.
place("body");
round = 580;      // how far it is round the head
reach = 205;      // how far each corner sticks out to the side
front = 155;      // how high the front is
back = 120;       // how high the back is
trim = 12;        // how wide the gold edging is
felt = 4;         // how thick the felt is
r = round/2/PI; deep = r*1.1 + 6; R = (reach*reach + deep*deep)/2/deep;
module wall(o) translate([0, R - deep, -5]) cylinder(r = R + o, h = 400, $fn = 120);
module shape(h, o) offset(o) polygon(concat([for (i = [0 : 20]) let(x = -1 + i/10) [x*reach, 20*pow(abs(x), 2)]], [for (i = [0 : 20]) let(x = 1 - i/10) [x*reach, h*(0.26 + 0.74*pow(cos(x*90), 1.3)) + 14*pow(abs(x), 6)]]));
module flap(h, o, t0, t1) intersection() { difference() { wall(t1); wall(t0); } translate([0, 1, 0]) rotate([90, 0, 0]) linear_extrude(R*3) shape(h, o); }
piece("crown", "felt", "#2b2430") difference() { scale([0.92, 1.08, 1]) union() { cylinder(r = r, h = 45); translate([0, 0, 45]) scale([1, 1, 0.62]) sphere(r = r); } translate([0, 0, -1]) scale([0.92, 1.08, 1]) union() { cylinder(r = r - felt, h = 46); translate([0, 0, 46]) scale([1, 1, 0.62]) sphere(r = r - felt); } translate([0, 0, -200]) cube(400, center = true); }
piece("front brim", "felt", "#3a3142") flap(front, -trim, 0, felt);
piece("front edging", "gold ribbon", "#e8b923") difference() { flap(front, 0.01, 0, felt); translate([0, 1, 0]) rotate([90, 0, 0]) linear_extrude(R*3) shape(front, -trim); }
mirror([0, 1, 0]) { piece("back brim", "felt", "#3a3142") flap(back, -trim, 0, felt);
  piece("back edging", "gold ribbon", "#e8b923") difference() { flap(back, 0.01, 0, felt); translate([0, 1, 0]) rotate([90, 0, 0]) linear_extrude(R*3) shape(back, -trim); } }
module emblem() translate([0, front*0.5]) scale(front/155) { difference() { union() { translate([0, 14]) scale([1.08, 1]) circle(r = 27); translate([0, -12]) offset(4) square([24, 18], center = true); } for (s = [-1, 1]) translate([s*11, 11]) circle(r = 7.5); polygon([[0, 2], [-4, -5], [4, -5]]); for (x = [-7, 0, 7]) translate([x, -20]) square([1.6, 12], center = true); }
  for (s = [-1, 1]) rotate(s*24) translate([0, -40]) { square([92, 8], center = true); for (e = [-1, 1], f = [-1, 1]) translate([e*46, f*4]) circle(r = 6); } }
piece("skull and crossbones", "felt", "#f7f3e8") intersection() { difference() { wall(felt + 2); wall(felt); } translate([0, 1, 0]) rotate([90, 0, 0]) linear_extrude(R*3) emblem(); }
