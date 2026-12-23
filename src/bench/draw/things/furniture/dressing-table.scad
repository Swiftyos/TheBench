// Dressing table
// also: vanity, vanity table, make-up table, dresser with mirror
// A small table with two drawers and a round mirror that tips on a little stand. A shelf behind the mirror keeps things tidy.
place("floor");
width = 900;      // how wide it is
depth = 450;      // how deep it is
height = 750;     // how high the top is
mirror = 480;     // how big the mirror is
leg = 40;         // how thick the legs are
drawer = 110;     // how deep the drawers are
holds(20, "bottles and brushes", "top");
top = 20; board = 18; under = height - top; lx = width/2 - leg/2 - 12; ly = depth/2 - leg/2 - 10; case_h = drawer + 24; f = -ly - leg/2; in = 2*lx - leg; dw = (in - board)/2 - 6; bd = depth - 90; mid = height + mirror/2 + 90; my = ly - 15;
for (x = [-1, 1], y = [-1, 1]) piece("leg", "hardwood", "#c98f52") translate([x*lx, y*ly, 0]) hull() { translate([0, 0, under - case_h]) translate([0, 0, case_h/2]) cube([leg, leg, case_h], center = true); translate([x*4, y*4, 0]) cylinder(d = leg*0.55, h = 1); }
piece("top", "wood", "#f3ede2") translate([0, 0, under]) linear_extrude(top) offset(12) square([width - 24, depth - 24], center = true);
for (x = [-1, 1]) piece("side", "wood", "#f3ede2") translate([x*lx, 0, under - case_h/2]) cube([board, 2*ly - leg, case_h], center = true);
piece("back", "wood", "#f3ede2") translate([0, ly, under - case_h/2]) cube([in, board, case_h], center = true);
piece("drawer floor", "plywood", "#e2c08d") translate([0, -board/4, under - case_h + 6]) cube([in + leg - 24, 2*ly - leg + 12, 12], center = true);
piece("divider", "plywood", "#e2c08d") translate([0, -2, under - case_h/2 + 6]) cube([board, 2*ly + leg - 40, case_h - 12], center = true);
for (s = [-1, 1]) translate([s*(dw/2 + board/2 + 3), f + 2, under - case_h + 14]) slides([0, -1, 0], by = bd*0.7) {
  piece("drawer front", "wood", "#e8a0a0") translate([-dw/2, 0, 0]) cube([dw, board, drawer]);
  for (e = [-1, 1]) piece("drawer side", "plywood", "#e2c08d") translate([e*(dw/2 - 8) - 6, board, 0]) cube([12, bd, drawer - 30]);
  piece("drawer back", "plywood", "#e2c08d") translate([-dw/2 + 14, board + bd - 12, 0]) cube([dw - 28, 12, drawer - 30]);
  piece("drawer bottom", "plywood", "#e2c08d") translate([-dw/2 + 14, board, 3]) cube([dw - 28, bd - 12, 6]);
  piece("knob", "bought", "#c9a227") translate([0, 0, drawer/2]) rotate([90, 0, 0]) rotate_extrude() polygon([[0, 0], [6, 0], [5, 10], [13, 15], [13, 21], [0, 25]]);
}
piece("mirror foot", "hardwood", "#c98f52") translate([0, my, height + 10]) cube([mirror + 110, 90, 20], center = true);
for (s = [-1, 1]) {
  piece("mirror post", "hardwood", "#c98f52") translate([s*(mirror/2 + 36), my, height + 20]) linear_extrude(mid - height + 20) offset(4) square(22, center = true);
  piece("tilt knob", "bought", "#c9a227") translate([s*(mirror/2 + 51), my, mid]) rotate([0, s*90, 0]) { cylinder(d = 26, h = 16); translate([0, 0, -48]) cylinder(d = 6, h = 49); }
}
turns([0, my, mid], [1, 0, 0]) translate([0, my, mid]) rotate([-6, 0, 0]) {
  piece("mirror frame", "hardwood", "#c98f52") rotate([90, 0, 0]) difference() { cylinder(d = mirror + 36, h = 20, center = true); cylinder(d = mirror - 20, h = 30, center = true); translate([0, 0, -11]) cylinder(d = mirror + 2, h = 16); }
  piece("safety glass mirror", "mirror", "#cfe3ea") rotate([90, 0, 0]) translate([0, 0, 1]) cylinder(d = mirror, h = 4);
  piece("mirror back", "plywood", "#d8b27a") rotate([90, 0, 0]) translate([0, 0, -5]) cylinder(d = mirror, h = 6);
}
