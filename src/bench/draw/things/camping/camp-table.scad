// Camp table
// also: camping table, roll-up table, folding camp table, picnic table for camping
// Slats on two straps roll up small. The crossed legs fold flat, and the bars between them hold the top.
place("outside");
length = 1000;    // how long the table is
width = 600;      // how wide the table is
height = 560;     // how high the table is
slats = 9;        // how many slats there are in the top
slat = 22;        // how thick the slats are
leg = 47;         // how wide the legs are
spread = 460;     // how far apart the feet are
holds(20, "a stove and pans", "slat");
under = height - slat; t = 22; run = spread; X = length/2 - 150; pitch = length/slats; a = atan(run/under); half = leg/2/cos(a); c = "#d9a566"; k = run/2 - 10;
module side(d) rotate([90, 0, 90]) linear_extrude(d, center = true) children();
for (i = [0 : slats - 1]) piece("slat", "wood", c) translate([(i - (slats - 1)/2)*pitch, 0, under + slat/2]) cube([pitch - 8, width, slat], center = true);
for (e = [-1, 1]) {
  for (s = [-1, 1]) piece("leg", "wood", "#8a5a34") translate([e*X + s*t/2, 0, 0]) side(t) polygon([[s*run/2 - half, 0], [s*run/2 + half, 0], [-s*run/2 + half, under - 0.01], [-s*run/2 - half, under - 0.01]]);
  piece("pivot bolt", "bought", "#c9ced3") translate([e*X, 0, under/2]) rotate([0, 90, 0]) cylinder(d = 8, h = 2*t + 14, center = true);
}
for (s = [-1, 1]) { piece("top bar", "wood", "#8a5a34") translate([0, s*(run/2 - half - 16), under - 23.5]) cube([2*X - 2*t, 22, 47], center = true);
  piece("foot bar", "wood", "#8a5a34") translate([0, s*(run/2 - 60*tan(a)), 60]) cube([2*X - 2*t, 22, 47], center = true); }
piece("camping mug", "bought", "#3f8fb5") translate([length*0.22, -60, height]) difference() { union() { cylinder(d = 84, h = 80); translate([42, 0, 42]) rotate([90, 0, 0]) rotate_extrude() translate([22, 0]) circle(d = 7); } translate([0, 0, 3]) cylinder(d = 79, h = 90); }
