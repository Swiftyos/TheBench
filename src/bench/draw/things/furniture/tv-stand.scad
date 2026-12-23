// TV stand
// also: media console, TV cabinet, media unit, entertainment unit, TV unit
// A long low cabinet for a television, with a door at each end, open shelves between them for the boxes, and holes at the back for cables.
place("floor");
width = 1600;     // how wide it is
height = 520;     // how high it is
depth = 400;      // how deep it is
board = 18;       // how thick the boards are
top = 27;         // how thick the top is
leg = 150;        // how high the legs are
door = 420;       // how wide each door is
holds(45, "a television", "top");
body = height - leg; inner = body - board - top; mid = width - 2*board - 2*door; half = width/2;
piece("top", "wood", "#c08a4d") translate([0, 0, height - top/2]) cube([width, depth, top], center = true);
piece("bottom", "wood", "#c08a4d") translate([0, 0, leg + board/2]) cube([width, depth, board], center = true);
for (s = [-1, 1]) piece("side", "wood", "#c08a4d") translate([s*(half - board/2), 0, leg + board + inner/2]) cube([board, depth, inner], center = true);
for (s = [-1, 1]) piece("divider", "wood", "#c08a4d") translate([s*(mid/2 - board/2), 0, leg + board + inner/2]) cube([board, depth - 22, inner], center = true);
piece("shelf", "wood", "#d9a866") translate([0, 10, leg + board + inner*0.48]) cube([mid - 2*board, depth - 50, board], center = true);
piece("back", "plywood", "#a9713b") translate([0, depth/2 + 3, leg + body/2]) difference() { cube([width, 6, body], center = true); for (s = [-1, 1]) translate([s*mid*0.22, 0, -inner*0.28]) rotate([90, 0, 0]) cylinder(d = 60, h = 20, center = true); }
for (s = [-1, 1]) opens([s*(half - board), -depth/2 + board/2, 0], [0, 0, 1], by = -s*-100) {
  piece("door", "wood", "#2f6f6b") translate([s*(half - board - door/2 + 1), -depth/2 + board/2, leg + board + inner/2]) difference() { cube([door - 4, board, inner - 5], center = true); for (i = [-3 : 3]) translate([i*(door - 4)/7.2, -board/2, 0]) cube([4, 6, inner], center = true); }
  piece("knob", "bought", "#c9a227") translate([s*(mid/2 + 32), -depth/2, leg + board + inner/2]) rotate([90, 0, 0]) cylinder(d1 = 14, d2 = 24, h = 22);
}
for (x = [-1, 1], y = [-1, 1]) piece("leg", "hardwood", "#5b3a21") translate([x*(half - 130), y*(depth/2 - 65), 0]) hull() { translate([0, 0, leg - 1]) cylinder(d = 44, h = 1); translate([x*35, y*22, 0]) cylinder(d = 24, h = 1); }
