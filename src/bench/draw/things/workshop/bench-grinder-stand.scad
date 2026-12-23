// Bench grinder stand
// also: grinder stand, grinder pedestal, grinding stand, stand for a bench grinder
// A pedestal that holds a grinder at the right height for sharpening, away from the bench. The pot of water in front cools the steel.
place("floor");
height = 900;     // how high the stand is
base = 440;       // how wide the foot is
column = 200;     // how thick the column is
board = 18;       // how thick the wood is
stone_d = 200;    // how big the grinding wheels are
stone_t = 25;     // how thick the grinding wheels are
holds(16, "the grinder, and you leaning on it", "top plate");
teal = "#2f6f7f"; dark = "#26292d"; steel = "#c3c8cd"; red = "#cf3a2b"; pale = "#e2bd86"; zt = height; zg = zt + 115; cw = column*0.8; hc = height - 2*board - 24;
module block(x, y, z) cube([x, y, z], center = true);
piece("foot plate", "plywood", pale) translate([0, 0, 24 + board/2]) { block(base, base, board); fillet(50, "upright"); fillet(4, "top"); }
for (x = [-1, 1], y = [-1, 1]) piece("rubber foot", "rubber", dark) translate([x*(base/2 - 55), y*(base/2 - 55), 0]) cylinder(d1 = 44, d2 = 52, h = 24);
for (s = [-1, 1]) { piece("column side", "plywood", teal) translate([s*(cw/2 - board/2), 0, 24 + board]) rotate([90, 0, 90]) linear_extrude(board, center = true) polygon([[-column*0.75, 0], [column*0.75, 0], [column/2, hc], [-column/2, hc]]);
  piece(s < 0 ? "column front" : "column back", "plywood", teal) rotate([90, 0, 90]) linear_extrude(cw - 2*board, center = true) polygon([[s*column*0.75, 24 + board], [s*column/2, zt - board], [s*(column/2 - board), zt - board], [s*(column*0.75 - board), 24 + board]]); }
piece("top plate", "plywood", pale) translate([0, 0, zt - board/2]) { block(300, 260, board); fillet(24, "upright"); fillet(4, "top"); }
piece("shelf", "plywood", pale) translate([0, 0, height*0.42]) { difference() { block(cw + 170, column + 150, board); } fillet(40, "upright"); }
piece("water pot", "bought", steel) translate([-cw/2 - 42, -30, height*0.42 + 9]) difference() { cylinder(d1 = 62, d2 = 78, h = 80); translate([0, 0, 3]) cylinder(d1 = 58, d2 = 74, h = 80); }
translate([0, 0, zt]) {
  piece("grinder", "bought", dark) { translate([0, 0, 10]) linear_extrude(20, center = true) offset(12) square([170, 130], center = true); translate([0, 0, 40]) block(110, 90, 70); translate([0, 0, 115]) rotate([0, 90, 0]) cylinder(d = 150, h = 190, center = true); for (s = [-1, 1]) translate([s*95, 0, 115]) rotate([0, s*90, 0]) cylinder(d1 = 150, d2 = 70, h = 26); }
  turns([0, 0, 115], [1, 0, 0]) { piece("grinder shaft", "steel", steel) translate([0, 0, 115]) rotate([0, 90, 0]) cylinder(d = 16, h = 350, center = true); for (s = [-1, 1]) { piece("grinding wheel", "bought", s < 0 ? "#9aa3a8" : "#d8d3c6") translate([s*(142 + stone_t/2), 0, 115]) rotate([0, 90, 0]) { cylinder(d = stone_d, h = stone_t, center = true); } piece("wheel nut", "bought", steel) translate([s*(142 + stone_t), 0, 115]) rotate([0, s*90, 0]) { cylinder(d = 60, h = 4); cylinder(d = 28, h = 16, $fn = 6); } } }
  for (s = [-1, 1]) translate([s*(142 + stone_t/2), 0, 115]) {
    piece("wheel guard", "bought", dark) rotate([90, 0, 90]) difference() { linear_extrude(stone_t + 22, center = true) circle(d = stone_d + 34); linear_extrude(stone_t + 12, center = true) circle(d = stone_d + 22); translate([0, 0, s*20]) linear_extrude(30, center = true) circle(d = stone_d*0.62); linear_extrude(99, center = true) polygon([[0, 0], [-stone_d, stone_d*0.75], [-stone_d, -stone_d*0.12]]); }
    piece("tool rest", "steel", steel) translate([0, -stone_d/2 - 24, -8]) { block(stone_t + 50, 42, 6); translate([-s*(stone_t/2 + 20), 40, 0]) block(6, 110, 26); }
    piece("eye shield", "clear plastic", "#bfe3ee") translate([0, -stone_d/2 - 30, 78]) rotate([32, 0, 0]) block(90, 5, 100);
    piece("shield arm", "steel", steel) translate([-s*(stone_t/2 + 14), 0, 0]) sweep([[0, -stone_d*0.33, stone_d*0.42], [0, -stone_d/2 - 24, 82]], d = 8);
  }
  piece("switch", "bought", red) translate([0, -76, 100]) block(40, 12, 26);
}
