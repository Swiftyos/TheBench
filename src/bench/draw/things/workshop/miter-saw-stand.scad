// Miter saw stand
// also: mitre saw stand, chop saw stand, miter saw station, saw table
// The saw sits low in the middle, so long boards lie flat across it and both wings. A stop on the fence helps you cut many pieces to the same length.
place("floor");
width = 1700;     // how wide it is
depth = 500;      // how deep it is
height = 880;     // how high the wings are
gap = 600;        // how wide the space for the saw is
saw = 90;         // how high the saw's own table is
fence = 80;       // how high the fence is
board = 18;       // how thick the wood is
holds(30, "the saw and long boards", "saw shelf");
red = "#cf3a2b"; dark = "#2b2f34"; steel = "#c3c8cd"; pale = "#e2bd86"; wing = (width - gap)/2; wx = gap/2 + wing/2; under = height - board; zs = height - saw; low = 130; fy = 60;
module block(x, y, z) cube([x, y, z], center = true);
piece("bottom shelf", "plywood", pale) translate([0, 0, low - board/2]) block(width - 80, depth - 20, board);
for (s = [-1, 1]) {
  piece("wing", "plywood", pale) translate([s*wx, 0, height - board/2]) { block(wing, depth, board); fillet(3, "top"); }
  for (x = [gap/2 + board/2, width/2 - 40 - board/2]) piece("upright", "plywood", "#3f7f8c") translate([s*x, 0, (low + under)/2]) block(board, depth - 20, under - low);
  piece("middle shelf", "plywood", pale) translate([s*(gap/2 + board + (wing - 40 - 2*board)/2), 0, low + (under - low)*0.48]) block(wing - 40 - 2*board, depth - 40, board);
  piece("back panel", "plywood", "#3f7f8c") translate([s*(gap/2 + board + (wing - 40 - 2*board)/2), depth/2 - 16, (low + under)/2]) block(wing - 40 - 2*board, 12, under - low);
  piece("fence", "wood", "#c08a50") translate([s*wx, fy + 9, height + fence/2]) block(wing, 18, fence);
  piece("tape measure", "bought", "#f2c230") translate([s*wx, fy + 6, height + fence + 1]) block(wing, 12, 2);
  piece("cleat", "wood", "#c08a50") translate([s*(gap/2 - 14), 0, zs - board - 22]) block(28, depth - 40, 44);
  for (x = [gap/2 + 40, width/2 - 90], y = [-1, 1]) piece("foot", "bought", dark) translate([s*x, y*(depth/2 - 60), 0]) { cylinder(d = 60, h = 16); cylinder(d = 16, h = low - board); }
}
piece("saw shelf", "plywood", pale) translate([0, 0, zs - board/2]) block(gap - 1, depth, board);
slides([1, 0, 0], by = wing*0.3) translate([gap/2 + wing*0.45, fy - 9, height]) { piece("stop block", "hardwood", red) translate([0, 0, 42]) difference() { block(50, 18, 82); } piece("stop clamp", "bought", dark) translate([0, 0, fence + 3]) { translate([0, 12, 6]) block(26, 54, 10); translate([0, 6, 10]) cylinder(d = 32, h = 20, $fn = 6); } }
translate([0, 0, zs]) {
  piece("saw base", "bought", dark) difference() { union() { translate([0, 0, saw/2 - 8]) block(500, 170, saw - 16); translate([0, -20, 0]) cylinder(d = 330, h = saw - 16); translate([0, -20, saw - 17]) cylinder(d = 300, h = 17); for (s = [-1, 1]) translate([s*170, 0, saw - 10]) block(160, 170, 20); translate([0, -200, saw - 30]) block(70, 110, 24); translate([0, 150, saw/2 + 10]) block(90, 90, saw + 60); } translate([0, -40, saw]) block(5, 240, 60); }
  for (s = [-1, 1]) piece("saw fence", "bought", steel) translate([s*140, fy + 8, saw + 32]) block(220, 16, 64);
  opens([0, 170, saw + 70], [1, 0, 0], by = 24) translate([0, 0, saw]) {
    piece("saw arm", "bought", steel) hull() { translate([0, 170, 70]) rotate([0, 90, 0]) cylinder(d = 44, h = 70, center = true); translate([0, 60, 215]) rotate([0, 90, 0]) cylinder(d = 60, h = 40, center = true); }
    turns([0, 0, 190], [1, 0, 0]) piece("saw blade", "bought", steel) translate([0, 0, 190]) rotate([0, 90, 0]) linear_extrude(2.4, center = true) polygon([for (i = [0 : 79]) (i % 2 ? 125 : 119)*[cos(i*4.5), sin(i*4.5)]]);
    piece("blade guard", "bought", red) translate([0, 0, 190]) rotate([0, 90, 0]) difference() { cylinder(d = 280, h = 46, center = true); translate([0, 0, 0]) cylinder(d = 258, h = 36, center = true); translate([150, 0, 0]) rotate([0, 0, 8]) cube([300, 400, 99], center = true); }
    piece("saw motor", "bought", dark) translate([24, 10, 215]) rotate([0, 90, 0]) { cylinder(d = 90, h = 70); translate([0, 0, 70]) cylinder(d = 104, h = 80); }
    piece("saw handle", "bought", dark) sweep([[0, -40, 325], [0, -120, 372], [0, -190, 320], [0, -128, 236]], d = 30, bend = 26);
  }
}
