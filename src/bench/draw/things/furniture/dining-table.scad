// Dining table
// also: kitchen table, farmhouse table, dinner table, family table
// A table for six: long boards held flat by a cross piece at each end, on four stout legs joined by a frame under the top.
place("floor");
length = 1800;    // how long it is
width = 900;      // how wide it is
height = 750;     // how high the top is
top = 27;         // how thick the top is
leg = 69;         // how thick the legs are
boards = 6;       // how many boards there are in the top
holds(90, "dinner for six", "top board");
apron = 105; rail = 27; over = 70; end = 110; under = height - top; lx = length/2 - over - leg/2; ly = width/2 - over*0.8 - leg/2; b = width/boards; foot = leg*0.62;
for (i = [0 : boards - 1]) piece("top board", "wood", i % 2 ? "#d9ab6c" : "#cf9d5d") translate([0, (i - (boards - 1)/2)*b, under + top/2]) cube([length - 2*end, b, top], center = true);
for (x = [-1, 1]) piece("cross end", "wood", "#b98147") translate([x*(length - end)/2, 0, under + top/2]) cube([end, width, top], center = true);
for (x = [-1, 1], y = [-1, 1]) piece("leg", "wood", "#f1ece0") translate([x*lx, y*ly, 0]) {
  translate([-leg/2, -leg/2, under - apron - 20]) cube([leg, leg, apron + 20]);
  hull() { translate([-leg/2, -leg/2, under - apron - 21]) cube([leg, leg, 1]); translate([x*(leg - foot)/2 - foot/2, y*(leg - foot)/2 - foot/2, 0]) cube([foot, foot, 1]); }
}
for (y = [-1, 1]) piece("long apron", "wood", "#f1ece0") translate([0, y*(ly + leg/2 - 8 - rail/2), under - apron/2]) cube([2*lx - leg, rail, apron], center = true);
for (x = [-1, 1]) piece("end apron", "wood", "#f1ece0") translate([x*(lx + leg/2 - 8 - rail/2), 0, under - apron/2]) cube([rail, 2*ly - leg, apron], center = true);
piece("middle rail", "wood", "#d9ab6c") translate([0, 0, under - 35]) cube([60, 2*(ly + leg/2 - 8 - rail), 70], center = true);
