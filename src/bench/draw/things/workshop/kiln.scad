// Kiln
// also: pottery kiln, ceramic kiln, electric kiln, clay kiln, pottery oven
// A many-sided stack of soft bricks with heating wires in grooves inside. It gets hot enough to turn clay into pottery. The box on its side controls the heat.
place("floor");
across = 640;     // how wide it is
height = 480;     // how high the walls are
brick = 75;       // how thick the bricks are
sides = 10;       // how many sides it has
rows = 3;         // how many rows of bricks there are
stand = 200;      // how high the stand is
steel = "#b9bec4"; dark = "#2f3338"; clay = "#efe3c8"; red = "#cf3a2b"; a = 180/sides; R = across/2/cos(a); Ri = (across/2 - brick)/cos(a); zb = stand + brick; zt = zb + height; h = height/rows; back = across/2;
module gon(r) rotate(a + 90) circle(r = r, $fn = sides);
module hoop(z, t, w) translate([0, 0, z]) linear_extrude(t) difference() { gon(R + w); gon(R); }
piece("stand", "steel", dark) { translate([0, 0, stand - 30]) linear_extrude(30) difference() { square(across*0.72, center = true); square(across*0.72 - 6, center = true); } translate([0, 0, stand - 3]) linear_extrude(3) difference() { square(across*0.72, center = true); square(across*0.72 - 120, center = true); }
  for (x = [-1, 1], y = [-1, 1]) translate([x*(across*0.36 - 15), y*(across*0.36 - 15), 0]) linear_extrude(stand) difference() { square(30, center = true); square(26, center = true); } }
piece("floor slab", "brick", clay) translate([0, 0, stand]) linear_extrude(brick) gon(R);
for (j = [0 : rows - 1], i = [0 : sides - 1]) piece("wall brick", "brick", (i + j) % 2 ? clay : "#e8d9b8") translate([0, 0, zb + j*h]) difference() { linear_extrude(h) rotate(i*2*a) polygon([[across/2, -R*sin(a)], [across/2, R*sin(a)], [across/2 - brick, Ri*sin(a)], [across/2 - brick, -Ri*sin(a)]]);
  for (k = [0.3, 0.7]) translate([0, 0, k*h - 8]) linear_extrude(16) gon(Ri + 14); if (j == 1 && i == sides - 2) rotate(i*2*a) translate([0, 0, h/2]) rotate([0, 90, 0]) cylinder(d1 = 40, d2 = 30, h = across); }
for (j = [0 : rows - 1], k = [0.3, 0.7]) piece("heating wire", "bought", "#ff8a3a") translate([0, 0, zb + (j + k)*h]) sweep([for (i = [0 : sides - 1]) (Ri + 5)*[cos(i*2*a + a), sin(i*2*a + a), 0]], d = 9, closed = true, bend = 0);
piece("steel jacket", "steel", steel) translate([0, 0, stand]) difference() { linear_extrude(brick + height - 14) difference() { gon(R + 1.5); gon(R); } rotate((sides - 2)*2*a) translate([0, 0, brick + h*1.5]) rotate([0, 90, 0]) cylinder(d = 38, h = across); }
for (z = [stand + 14, zb + height*0.3, zb + height*0.86]) piece("band", "steel", "#8d9298") hoop(z, 22, 3.5);
piece("peephole plug", "brick", "#c9a27a") rotate((sides - 2)*2*a) translate([across/2 - brick + 20, 0, zb + h*1.5]) rotate([0, 90, 0]) { cylinder(d1 = 31, d2 = 37, h = brick - 18); translate([0, 0, brick - 18.4]) cylinder(d = 52, h = 22); }
opens([0, back + 22, zt], [1, 0, 0], by = -95) { piece("lid", "brick", clay) translate([0, 0, zt]) linear_extrude(brick) gon(R);
  piece("lid band", "steel", steel) translate([0, 0, zt + 8]) linear_extrude(brick - 16) difference() { gon(R + 1.5); gon(R); }
  piece("lid hinge", "steel", dark) for (s = [-1, 1]) translate([s*60, back + 12, zt + 20]) cube([40, 21, 36], center = true);
  piece("lid handle", "bought", dark) translate([0, -across/2, zt + brick/2]) sweep([[-60, 2, 0], [-60, -46, 0], [60, -46, 0], [60, 2, 0]], d = 16, bend = 18); }
piece("hinge bracket", "steel", dark) for (s = [-1, 1]) translate([s*60, back + 12, zt - 60]) cube([40, 20, 116], center = true);
piece("hinge pin", "steel", "#8d9298") translate([0, back + 22, zt]) rotate([0, 90, 0]) cylinder(d = 10, h = 180, center = true);
rotate((sides % 2 ? a : 0) + 0) translate([across/2 + 1.5, 0, stand + 60]) { piece("control box", "bought", dark) { translate([42, 0, 160]) cube([84, 200, 320], center = true); fillet(8, "upright"); for (z = [30 : 22 : 100]) cut(3, "front") translate([42, z]) square([60, 7], center = true); }
  piece("display", "bought", "#ffb347") translate([85, 0, 262]) cube([3, 80, 36], center = true); piece("power switch", "bought", red) translate([89, 52, 190]) cube([10, 24, 34], center = true); for (i = [0 : 2]) piece("button", "bought", "#e9e6dc") translate([84, -56 + i*32, 190]) rotate([0, 90, 0]) cylinder(d = 18, h = 7); }
