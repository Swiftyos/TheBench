// Puppet theatre
// also: puppet theater, puppet stage, puppet show stand, finger puppet theatre
// A painted front with a window for the stage, and curtains that draw back. The puppeteer kneels behind, between two wings that keep it standing.
place("floor");
wide = 860;       // how wide the front is
high = 1250;      // how high the front is
wing = 380;       // how wide each side wing is
stage = 620;      // how high the stage is above the floor
opening = 400;    // how high the stage opening is
folds = 5;        // how many folds each curtain has
board = 12;       // how thick the wood is
b = board; W = wide/2; ow = wide*0.7; red = "#c9303e"; gold = "#ffcf3f"; blue = "#2b4a9b"; cream = "#fdf3dc"; zt = stage + opening;
module front(y, h) translate([0, y, 0]) rotate([90, 0, 0]) linear_extrude(h) children();
module star_(r) polygon([for (i = [0 : 9]) (i%2 ? 0.44 : 1)*r*[-sin(i*36), cos(i*36)]]);
/* The front has a round top. */
piece("front", "plywood", blue) front(0, b) difference() { union() { translate([-W, 0]) square([wide, high - wide*0.16]); intersection() { translate([0, high - wide*0.86]) circle(r = wide*0.86); translate([-W, stage]) square([wide, high]); } } translate([-ow/2, stage]) square([ow, opening]); }
for (s = [-1, 1]) piece("wing", "plywood", red) translate([s*W, 0, 0]) rotate(s*18) translate([s < 0 ? 0 : -b, 0, 0]) rotate([90, 0, 90]) linear_extrude(b) { polygon([[0, 0], [wing, 0], [wing, stage*0.8], [wing*0.55, high*0.76], [0, high*0.8]]); fillet(40); translate([0, 0]) square([60, high*0.8]); }
for (s = [-1, 1]) piece("foot", "wood", gold) { translate([s*(W - 40), -b - 45, 22]) cube([44, 90, 44], center = true); fillet(16, "top front"); }
piece("stage shelf", "wood", gold) translate([0, 0, stage - 9]) { translate([0, -b - 55, 0]) cube([ow + 60, 110, 18], center = true); fillet(8, "front upright"); }
/* Curtains hang in folds from a rod behind the opening. */
rod = zt + 26; piece("rod", "wood", gold) translate([0, 34, rod]) rotate([0, 90, 0]) cylinder(d = 18, h = ow + 90, center = true);
for (s = [-1, 1]) {
  piece("rod holder", "wood", gold) translate([s*(ow/2 + 36), 24, rod]) { cube([18, 48, 40], center = true); hole(18, [34, rod], from = "right"); }
  n = folds*8; cw = ow*0.3; piece("curtain", "velvet", red) { translate([s*(ow/2 - cw/2 + 18), 34, stage + 4]) linear_extrude(opening + 34) polygon(concat([for (i = [0 : n]) [cw*(i/n - 0.5), 15*sin(i*45) - 1.5]], [for (i = [n : -1 : 0]) [cw*(i/n - 0.5), 15*sin(i*45) + 1.5]])); cut() translate([0, 34, rod]) rotate([0, 90, 0]) cylinder(d = 18, h = wide, center = true); }
  piece("star", "plywood", gold) front(-b, 3) { translate([s*W*0.6, stage*0.5]) star_(62); }
}
/* The striped edge over the stage hangs in round scallops. */
k = 7; for (i = [0 : k - 1]) piece("scallop", "felt", i%2 ? cream : red) front(-b, 3) translate([(i - (k - 1)/2)*(ow + 40)/k, zt]) { translate([-(ow + 40)/k/2, -20]) square([(ow + 40)/k, 74]); translate([0, -20]) circle(d = (ow + 40)/k); }
piece("sign", "plywood", cream) front(-b - 3, 6) { translate([0, zt + 84]) square([ow*0.86, 84], center = true); fillet(30); }
piece("sign letters", "plywood", blue) front(-b - 9, 3) translate([0, zt + 84]) text("PUPPETS", size = ow*0.086, halign = "center", valign = "center");
piece("moon", "plywood", gold) front(-b, 3) translate([0, stage*0.5]) difference() { circle(r = 88); translate([42, 26]) circle(r = 78); }
/* Somebody is on stage already. */
translate([ow*0.06, -b - 40, stage]) { piece("puppet's coat", "felt", "#37a65e") { cylinder(d1 = 120, d2 = 44, h = 130); for (s = [-1, 1]) hull() { translate([s*18, 0, 104]) sphere(d = 32); translate([s*78, 0, 128]) sphere(d = 24); } }
  piece("puppet's head", "wood", "#f2c59a") translate([0, 0, 164]) { sphere(d = 84); translate([0, -42, -4]) sphere(d = 20); }
  piece("crown", "felt", gold) translate([0, 0, 186]) linear_extrude(44) difference() { circle(d = 82); circle(d = 72.6); }
  for (s = [-1, 1]) piece("puppet's eye", "bought", "#1d1a18") translate([s*16, -37, 172]) sphere(d = 11); }
