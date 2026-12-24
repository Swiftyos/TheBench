// Venetian mask
// also: masquerade mask, carnival mask, ball mask, eye mask, masked ball mask
// A half mask for a masked ball, in stiffened paper with gold edges, a stone between the eyes, a fan of feathers and ribbons to tie it on.
place("body");
wide = 190;       // how wide it is
high = 88;        // how high it is
curve = 62;       // how far it curves back at the sides
eye = 50;         // how wide the eye holes are
feathers = 5;     // how many feathers there are
feather = 170;    // how long the longest feather is
paper = 3;        // how thick the paper is
a = wide/2; h = high/2;
/* The outline from the front: high at the temples, dipping between the eyes, with a point over the nose. */
module outline(o) offset(o) { for (s = [0, 1]) mirror([s, 0]) { hull() { translate([a*0.42, h*0.1]) circle(r = h*0.86); translate([a*0.86, h*0.5]) circle(r = h*0.28); translate([a*0.95, h*0.9]) circle(r = 3); } hull() { translate([0, h*0.1]) circle(r = h*0.55); translate([a*0.3, -h*0.05]) circle(r = h*0.7); } } polygon([[-a*0.24, 0], [a*0.24, 0], [a*0.16, -h*0.86], [0, -h*0.72], [-a*0.16, -h*0.86]]); }
module holes(o) for (s = [-1, 1]) translate([s*a*0.44, h*0.12]) rotate(s*10) offset(o) intersection() { translate([0, -eye*0.36]) circle(r = eye*0.62); translate([0, eye*0.36]) circle(r = eye*0.62); }
module shell(o, t) difference() { scale([1, curve/a, 1]) translate([0, 0, -200]) cylinder(r = a + o + t, h = 500); scale([1, curve/a, 1]) translate([0, 0, -201]) cylinder(r = a + o, h = 502); translate([-300, 0, -250]) cube([600, 300, 600]); }
module cut(o, t) intersection() { shell(o, t); rotate([90, 0, 0]) linear_extrude(300) children(); }
translate([0, 0, h]) {
  piece("mask", "papier-mâché", "#5a2a83") cut(0, paper) difference() { outline(-5); holes(5); }
  piece("gold edge", "papier-mâché", "#d9b13b") cut(0, paper + 1.5) { difference() { outline(0.01); outline(-5); } difference() { holes(5); holes(0.01); } }
  piece("stone", "bought", "#e4344f") translate([0, -curve - paper, h*0.36]) rotate([90, 0, 0]) scale([0.8, 1.1, 0.5]) difference() { sphere(d = 24); translate([0, 0, -50]) cube(100, center = true); }
  for (i = [0 : feathers - 1]) let(t = i/max(1, feathers - 1), l = feather*(1 - 0.32*abs(t - 0.45)/0.55)) translate([a*0.62, -curve*0.7 - paper - 3 - i*1.6, h*0.6]) rotate([0, 42 - 74*t, 0]) rotate([90, 0, 0]) piece("feather", "bought", ["#1fa3a3", "#5a2a83", "#d9b13b"][i%3]) linear_extrude(1.4) hull() { circle(r = 3); translate([0, l*0.62]) circle(r = l*0.11); translate([0, l - 4]) circle(r = 4); }
  piece("feather clasp", "bought", "#d9b13b") translate([a*0.62, -curve*0.62 - paper, h*0.6]) rotate([90, 0, 22]) cylinder(d = 26, h = 6);
  for (s = [-1, 1]) piece("ribbon", "ribbon", "#d9b13b") { cut(-2, 2) translate([s*a*0.88, h*0.6]) square([a*0.24, 13], center = true); hull() { translate([s*(a - 1), 0.5, h*0.6]) cube([2, 1, 13], center = true); translate([s*(a + 2), 60, -h*0.8]) cube([2, 6, 14], center = true); } }
}
