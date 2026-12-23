// Cold frame
// also: mini greenhouse, seedling frame, plant frame, cloche box
// A low box with a sloping clear lid. The sun warms the soil inside, so young plants start weeks earlier. Prop the lid open on warm days.
place("outside");
width = 1200;     // how wide it is
deep = 650;       // how deep it is
back = 420;       // how high the back is
front = 260;      // how high the front is
ply = 18;         // how thick the walls are
panes = 3;        // how many clear sheets the lid has
plants = 5;       // how many plants there are in each row
W = width/2; D = deep/2; a = atan((back - front)/deep); g = "#5c8a72"; oak = "#d9a566"; len = deep/cos(a) + 24; st = 22; soil = 130;
module side(t) rotate([90, 0, 90]) linear_extrude(t, center = true) children();
for (s = [-1, 1]) { piece("side wall", "plywood", g) translate([s*(W - ply/2), 0, 0]) side(ply) polygon([[-D, 0], [D, 0], [D, back], [-D, front]]);
  for (y = [-1, 1]) piece("corner post", "wood", oak) translate([s*(W - ply - 23.5), y*(D - ply - 23.5), (y < 0 ? front : back - 14)/2 - 6]) cube([47, 47, (y < 0 ? front : back - 14) - 12], center = true); }
piece("front wall", "plywood", g) translate([0, -D + ply/2, front/2]) cube([width - 2*ply, ply, front], center = true); piece("back wall", "plywood", g) translate([0, D - ply/2, back/2 - 2.5]) cube([width - 2*ply, ply, back - 5], center = true);
piece("soil", "soil", "#5a4030") translate([0, 0, soil/2]) difference() { cube([width - 2*ply, deep - 2*ply, soil], center = true); for (x = [-1, 1], y = [-1, 1]) translate([x*(W - ply - 23.5), y*(D - ply - 23.5), 0]) cube([47, 47, soil + 9], center = true); }
for (y = [-1, 1], i = [0 : plants - 1]) translate([((i + 0.5)/plants - 0.5)*(width - 160), y*deep*0.2, soil]) piece("lettuce plant", "bought", (i + y) % 2 == 0 ? "#7cb342" : "#a3385a") { translate([0, 0, -30]) cylinder(d = 14, h = 40, $fn = 6); for (k = [0 : 6]) rotate(k*51) rotate([0, -38 - 26*(k % 2), 0]) translate([42, 0, 2]) scale([1, 0.62, 0.08]) sphere(d = 84, $fn = 8); }
translate([0, D, back]) opens([0, 0, 0], [1, 0, 0], by = -55) rotate([a, 0, 0]) translate([0, -len, 0]) {
  for (s = [-1, 1]) piece("lid side", "wood", oak) translate([s*(W - 22 + 6), len/2, st/2]) cube([44, len, st], center = true);
  for (y = [22, len - 22]) piece("lid rail", "wood", oak) translate([0, y, st/2]) cube([width - 76, 44, st], center = true);
  w = (width - 76)/panes; for (i = [1 : panes - 1]) piece("lid bar", "wood", oak) translate([-W + 38 + i*w, len/2, st/2]) cube([30, len - 88, st], center = true);
  for (i = [0 : panes - 1]) { l = i == 0 ? 0 : 15; r = i == panes - 1 ? 0 : 15; piece("clear pane", "clear plastic", "#cdeaf2") translate([-W + 38 + i*w + l, 44, st/2 - 2.5]) cube([w - l - r, len - 88, 5]); }
  piece("lid handle", "bought", "#2b2d30") translate([0, 0, st/2]) { for (x = [-45, 45]) translate([x, -12, 0]) cube([12, 24, 12], center = true); translate([0, -28, 0]) cube([110, 10, 14], center = true); } }
for (x = [-0.6, 0.6]) piece("hinge", "bought", "#c9ced3") translate([x*W, D + 1.5, back - 14]) cube([60, 3, 28], center = true);
