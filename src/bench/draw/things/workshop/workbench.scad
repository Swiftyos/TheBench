// Workbench
// also: woodworking bench, work table, shop bench, garage bench, joiner's bench
// A heavy table for sawing, planing and hammering. A vise on the front grips the work, and pegs in the round holes stop it from sliding.
place("floor");
width = 1500;     // how wide it is
depth = 620;      // how deep it is
height = 870;     // how high the top is
top = 44;         // how thick the top is
leg = 69;         // how thick the legs are
rail = 120;       // how high the rails are
holes = 8;        // how many peg holes there are
holds(100, "heavy work and tools", "top board");
under = height - top; lx = width/2 - 100; ly = depth/2 - 30 - leg/2; low = 150; vx = -lx + leg/2 + 160; vz = under - 60; hy = -ly + 38; pitch = (width - 260)/holes;
module block(x, y, z) cube([x, y, z], center = true);
for (x = [-lx, lx], y = [-ly, ly]) piece("leg", "wood", "#c08a50") translate([x, y, under/2]) block(leg, leg, under);
for (y = [-ly, ly], z = [low, under - rail/2]) piece("long rail", "wood", "#d9b382") translate([0, y, z]) block(2*lx - leg, 44, rail);
for (x = [-lx, lx], z = [low, under - rail/2]) piece("short rail", "wood", "#d9b382") translate([x, 0, z]) block(44, 2*ly - leg, rail);
piece("shelf", "plywood", "#e8cfa0") translate([0, 0, low + rail/2 + 9]) block(2*lx - leg, 2*ly + 44, 18);
for (i = [0 : 3]) piece("top board", "wood", i % 2 ? "#e2bd86" : "#dcb277") translate([0, (i - 1.5)*depth/4, under + top/2]) {
  block(width, depth/4, top); chamfer(2, "top");
  if (i == 0) hole(19, [for (k = [0 : holes - 1]) [-width/2 + 130 + (k + 0.5)*pitch, hy + 1.5*depth/4]]);
}
for (k = [holes - 3, holes - 1]) piece("bench peg", "hardwood", "#8a5a30") translate([-width/2 + 130 + (k + 0.5)*pitch, hy, under + 4]) cylinder(d = 18, h = top + 22);
piece("vise block", "hardwood", "#a9713b") translate([vx, -ly + 22 + 30, vz + 5]) block(240, 60, 110);
slides([0, -1, 0], by = 130) {
  piece("vise jaw", "hardwood", "#a9713b") translate([vx, -depth/2 - 22, height - 80]) { block(260, 44, 156); fillet(30, "front bottom upright"); chamfer(4, "front"); hole(26, [0, vz - height + 80], from = "front"); }
  for (s = [-1, 1]) piece("guide rod", "steel", "#b9bdc2") translate([vx + s*80, -depth/2 - 30, vz]) rotate([-90, 0, 0]) cylinder(d = 16, h = 290);
  turns([vx, 0, vz], [0, 1, 0]) {
    piece("vise screw", "steel", "#8d9298") translate([vx, -depth/2 - 100, vz]) rotate([-90, 0, 0]) { cylinder(d = 25, h = 350); cylinder(d = 38, h = 55); }
    piece("vise handle", "steel", "#b9bdc2") translate([vx, -depth/2 - 82, vz]) rotate([0, 25, 0]) { cylinder(d = 14, h = 230, center = true); for (s = [-1, 1]) translate([0, 0, s*115]) sphere(d = 24); }
  }
}
