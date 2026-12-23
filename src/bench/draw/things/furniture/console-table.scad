// Console table
// also: hall table, entryway table, sofa table, narrow table
// A tall narrow table for a hallway, with two small drawers for keys and letters and a shelf near the floor.
place("floor");
width = 1100;     // how wide it is
height = 820;     // how high the top is
depth = 320;      // how deep it is
leg = 44;         // how thick the legs are
top = 20;         // how thick the top is
drawer = 110;     // how high the drawers are
shelf = 180;      // how high the shelf is off the floor
holds(25, "a lamp and a bowl", "top");
gap = 2.5; board = 18; under = height - top; low = under - drawer - 2*gap - board; lx = width/2 - leg/2 - 12; ly = depth/2 - leg/2 - 10; in = 2*lx - leg; w = (in - board)/2; bd = 2*ly + leg - board - 40; f = -ly - leg/2 + 3;
piece("top", "wood", "#b97f45") translate([0, 0, under]) linear_extrude(top) offset(8) square([width - 16, depth - 16], center = true);
for (x = [-1, 1], y = [-1, 1]) piece("leg", "wood", "#2d3f55") translate([x*lx, y*ly, 0]) { translate([-leg/2, -leg/2, low]) cube([leg, leg, under - low]); hull() { translate([-leg/2, -leg/2, low - 1]) cube([leg, leg, 1]); translate([x*leg*0.2 - leg*0.3, y*leg*0.2 - leg*0.3, 0]) cube([leg*0.6, leg*0.6, 1]); } }
for (x = [-1, 1]) piece("side panel", "wood", "#2d3f55") translate([x*(lx + leg/2 - 4 - board/2), 0, (low + under)/2]) cube([board, 2*ly - leg, under - low], center = true);
piece("back panel", "wood", "#2d3f55") translate([0, ly + leg/2 - 4 - board/2, (low + under)/2]) cube([in, board, under - low], center = true);
piece("drawer floor", "plywood", "#d8b27a") translate([0, -board/2 + 1, low + board/2]) cube([in, 2*ly + leg - board - 10, board], center = true);
piece("divider", "wood", "#2d3f55") translate([0, -board/2 + 1, (low + board + under)/2]) cube([board, 2*ly + leg - board - 10, under - low - board], center = true);
for (x = [-1, 1]) piece("shelf rail", "wood", "#2d3f55") translate([x*lx, 0, shelf - 20]) cube([20, 2*ly - leg*0.6, 40], center = true);
piece("shelf", "wood", "#b97f45") translate([0, 0, shelf + board/2]) cube([2*lx + 20, 2*ly - leg - 4, board], center = true);
for (x = [-1, 1]) translate([x*(w + board)/2, f, low + board + gap]) slides([0, -1, 0], by = bd*0.7) {
  piece("drawer front", "wood", "#2d3f55") translate([-w/2 + gap, 0, 0]) cube([w - 2*gap, board, drawer]);
  for (s = [-1, 1]) piece("drawer side", "plywood", "#e2c08d") translate([s*(w/2 - gap - 6) - 6, board, 4]) cube([12, bd, drawer - 20]);
  piece("drawer back", "plywood", "#e2c08d") translate([-w/2 + gap + 12, board + bd - 12, 4]) cube([w - 2*gap - 24, 12, drawer - 20]);
  piece("drawer bottom", "plywood", "#e2c08d") translate([-w/2 + gap + 12, board, 7]) cube([w - 2*gap - 24, bd - 12, 6]);
  piece("cup handle", "bought", "#c9a227") translate([0, 0, drawer/2 - 8]) difference() { scale([1.9, 1, 1]) sphere(d = 44); translate([-60, 0, -60]) cube(120); translate([-60, -60, -62]) cube([120, 120, 60]); scale([1.9, 0.9, 0.9]) sphere(d = 40); }
}
