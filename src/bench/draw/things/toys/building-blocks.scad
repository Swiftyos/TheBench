// Building blocks
// also: wooden blocks, toy bricks, toy blocks, wooden bricks, alphabet blocks
// Smooth wooden blocks to stack in any way you like: cubes, posts, planks, an arch and some roofs. Here they make a little castle.
place("floor");
block = 44;       // how big one cube is
arch = 132;       // how wide the arch is
tower = 2;        // how many cubes there are in each tower
rounded = 3;      // how much the edges are rounded
letter = 26;      // how big the letters are
paint = 3;        // how thick the letters are
b = block; ha = b*1.5; xt = arch/2 + b/2; z1 = ha + b/2; colours = ["#e23b3b", "#ffcf3f", "#2f7fd1", "#37a65e", "#f28c28", "#8a5cc2"]; plain = "#e8c793";
module front(t) rotate([90, 0, 0]) linear_extrude(t, center = true) children();
module cube_(p, colour) piece("cube", "hardwood", colour) translate(p) { cube(b, center = true); fillet(rounded); }
module letter_(p, t, colour) piece("letter", "plywood", colour) translate(p) rotate([90, 0, 0]) linear_extrude(paint) text(t, size = letter, halign = "center", valign = "center");
piece("arch", "hardwood", plain) { front(b) difference() { translate([-arch/2, 0]) square([arch, ha]); translate([0, -0.01]) intersection() { circle(r = min(arch*0.36, ha*0.8)); translate([-arch, 0]) square(arch*2); } } fillet(rounded, "outline"); }
for (s = [-1, 1]) {
  piece("post", "hardwood", colours[s < 0 ? 2 : 3]) translate([s*xt, 0, 0]) { cylinder(d = b, h = ha); fillet(rounded); }
  for (i = [0 : tower - 1]) cube_([s*xt, 0, z1 + b*(i + 0.5)], colours[(i*2 + (s < 0 ? 0 : 4))%6]);
  piece("pointed roof", "hardwood", colours[s < 0 ? 1 : 5]) translate([s*xt, 0, z1 + b*tower]) { cylinder(d1 = b, d2 = 7, h = b*1.15); fillet(2, "top"); }
}
piece("plank", "hardwood", plain) translate([0, 0, ha + b/4]) { cube([arch + 2*b, b, b/2], center = true); fillet(rounded); }
/* In the middle of the plank: a cube, two quarter rounds beside it and a roof on top. */
cube_([0, 0, z1 + b/2], colours[1]); letter_([0, -b/2, z1 + b/2], "B", colours[0]);
piece("roof", "hardwood", colours[0]) { translate([0, 0, z1 + b]) front(b) { polygon([[-b, 0], [b, 0], [0, b*0.8]]); fillet(rounded); } fillet(rounded, "front, back"); }
for (s = [-1, 1]) piece("quarter round", "hardwood", colours[4]) { translate([0, 0, z1]) front(b) { polygon(concat([[s*b/2, 0]], [for (a = [0 : 9 : 90]) [s*(b/2 + b*0.8*cos(a)), b*0.8*sin(a)]])); fillet(rounded*0.6); } fillet(rounded, "front, back"); }
/* A few that are left over, in front. */
for (q = [[-xt - b*0.2, "A", 5, 1], [xt + b*0.2, "C", 0, 1]]) { cube_([q[0], -b, b/2], colours[q[2]]); letter_([q[0], -b*1.5, b/2], q[1], colours[q[3]]); }
piece("short post", "hardwood", colours[4]) translate([-xt - b*0.2, -b, b]) { cylinder(d = b*0.7, h = b*0.7); fillet(rounded); }
