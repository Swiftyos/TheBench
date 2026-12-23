// Toy chest
// also: toy box, toy storage box, kids toy trunk, blanket chest for kids
// A low chest on the floor for toys. A gap keeps small fingers safe under the lid, two stays let it down slowly, and the handles let air in.
place("floor");
width = 800;      // how wide it is
depth = 420;      // how deep it is
height = 420;     // how high the box is
board = 18;       // how thick the boards are
letters = 120;    // how high the letters are
foot = 50;        // how high the bottom is off the floor
holds(40, "a child sitting on it", "lid");
b = board; in = width - 2*b; word = "TOYS"; cols = ["#d1495b", "#edae49", "#3a8fb7", "#66a182"]; gap = 12;
for (s = [-1, 1]) piece("side", "plywood", "#f4ead2") translate([s*(width - b)/2, 0, 0]) rotate([90, 0, 90]) linear_extrude(b, center = true) difference() { translate([-depth/2, 0]) square([depth, height]); hull() for (e = [-1, 1]) translate([e*(depth/2 - 75), -8]) circle(d = 2*foot); hull() for (e = [-1, 1]) translate([e*45, height - 80]) circle(d = 36); }
piece("front", "plywood", "#f4ead2") translate([0, -depth/2 + b/2, (foot + height - gap)/2]) cube([in, b, height - gap - foot], center = true);
piece("back", "plywood", "#f4ead2") translate([0, depth/2 - b/2, (foot + height)/2]) cube([in, b, height - foot], center = true);
piece("bottom", "plywood", "#e2c08d") translate([0, 0, foot + 6]) cube([in, depth - 2*b, 12], center = true);
for (i = [0 : 3]) piece("letter", "plywood", cols[i]) translate([(i - 1.5)*letters*1.12, -depth/2, foot + (height - gap - foot)/2 - letters/2]) rotate([90, 0, 0]) linear_extrude(6) offset(3) text(word[i], size = letters, halign = "center");
opens([0, depth/2, height], [1, 0, 0], by = -80) {
  piece("lid", "plywood", "#3f7f8c") translate([0, -6, height + b/2]) linear_extrude(b, center = true) offset(14) square([width - 8, depth - 16], center = true);
  for (s = [-1, 1]) piece("lid batten", "wood", "#e2b877") translate([s*(in/2 - 70), 0, height - 10]) cube([44, depth - 2*b - 40, 20], center = true);
}
