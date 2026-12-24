// Coat stand
// also: coat tree, hat stand, hall tree, free standing coat rack, hat tree
// A tall post on four curved feet, with pegs that lean up and out for coats, and small ones lower down for children.
place("floor");
height = 1750;    // how high the post is
post = 44;        // how thick the post is
pegs = 4;         // how many pegs there are at the top
foot = 330;       // how far the feet reach out
peg = 170;        // how long the pegs are
low = 1050;       // how high the low pegs are
holds(8, "wet coats on one side", "peg");
module branch(z, len, a) rotate(a) translate([0, 0, z]) rotate([0, 52, 0]) { translate([0, 0, post*0.2]) cylinder(d = 18, h = len); translate([0, 0, post*0.2 + len]) sphere(d = 30); }
piece("post", "wood", "#e2b877") { translate([0, 0, 70]) linear_extrude(height - 70) offset(9) square(post - 18, center = true); translate([0, 0, height]) sphere(d = post*1.3); }
for (a = [0 : 90 : 270]) piece("foot", "wood", "#3f7f8c") rotate(a) translate([post/2, 0, 0]) rotate([90, 0, 0]) linear_extrude(27, center = true) difference() {
  polygon([[0, 70], [0, 300], [26, 300], [40, 210], [90, 120], [foot - post/2 - 40, 46], [foot - post/2, 30], [foot - post/2, 0], [foot - post/2 - 60, 0], [foot*0.5, 34], [60, 70]]);
}
for (i = [0 : pegs - 1]) piece("peg", "wood", "#e07a3f") branch(height - 90 - (i % 2)*60, peg, i*360/pegs + 45);
for (i = [0 : 1]) piece("low peg", "wood", "#e07a3f") branch(low + i*70, peg*0.8, i*180 + 45);
