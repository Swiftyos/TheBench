// Tool roll
// also: tool wrap, tool pouch, chisel roll, brush roll, spanner roll
// A strip of canvas with a pocket for each tool. Roll it up from one end and buckle the strap round it. It's drawn half unrolled.
place("desk");
pockets = 6;      // how many pockets there are
pocket = 46;      // how wide each pocket is
deep = 150;       // how deep the pockets are
long = 290;       // how long the cloth is, from the bottom to the top edge
roll = 74;        // how thick the rolled-up end is
strap = 24;       // how wide the strap is
cloth = 3;        // how thick the cloth is
w = pockets*pocket; y0 = -long/2; yp = y0 + deep; R = roll/2; xr = w/2 + R*0.5; olive = "#5f6f52"; brown = "#8a4b2a";
/* The rolled end, seen from the front edge: each turn is a little smaller. */
function turn(o) = [for (i = [0 : 85]) let(a = -90 + i*10, r = R - o - i*(cloth*1.5)/36) [xr + r*cos(a), R + r*sin(a)]];
coil = turn(0); inner = turn(cloth);
module along(y, h) translate([0, y, 0]) rotate([90, 0, 0]) linear_extrude(h) children();
piece("cloth", "canvas", olive) along(long/2, long) { translate([-w/2 - 14, 0]) square([w/2 + 14 + xr + 0.2, cloth]); polygon(concat(coil, [for (i = [85 : -1 : 0]) inner[i]])); }
piece("pockets", "canvas", "#c9a45c") along(yp, deep) translate([0, cloth]) difference() { union() { translate([-w/2, 0]) square([w, cloth]); for (i = [0 : pockets - 1]) translate([(i + 0.5)*pocket - w/2, 0]) scale([1, 1.12]) circle(d = pocket*0.86); } for (i = [0 : pockets - 1]) translate([(i + 0.5)*pocket - w/2, 0]) scale([1, 1.12]) circle(d = pocket*0.86 - 2*cloth); translate([-w, -99]) square([2*w, 99]); }
piece("bound edge", "cotton", "#d1495b") translate([-w/2 - 14, y0, cloth]) cube([9, long, 2]);
/* Five sorts of tool, lying in their pockets along y from the open end. */
module lie(d) translate([0, 0, d/2]) rotate([-90, 0, 0]) children();
module tool(k) translate([0, yp, cloth]) {
  if (k == 0) piece("screwdriver", "bought", "#e4344f") lie(24) { translate([0, 0, -deep + 24]) cylinder(d = 7, h = deep); cylinder(d1 = 14, d2 = 24, h = 14); translate([0, 0, 14]) cylinder(d = 24, h = 62); translate([0, 0, 76]) cylinder(d1 = 24, d2 = 14, h = 9); }
  if (k == 1) piece("paintbrush", "bought", "#2f6fb7") lie(12) { translate([0, 0, -deep + 20]) cylinder(d = 11, h = deep - 8); hull() { translate([0, 0, 12]) cylinder(d = 11, h = 1); translate([0, 0, 28]) cube([26, 10, 1], center = true); } }
  if (k == 1) piece("bristles", "bought", "#3a2a1c") lie(12) translate([0, 0, 28.5]) hull() { cube([26, 9, 0.2], center = true); translate([0, 0, 42]) cube([22, 5, 1], center = true); }
  if (k == 2) piece("spanner", "bought", "#c9ced4") linear_extrude(6) difference() { union() { translate([-7, -deep + 24]) square([14, deep + 10]); translate([0, 46]) circle(d = 36); } translate([0, 60]) rotate(15) square([16, 32], center = true); }
  if (k == 3) piece("chisel", "bought", "#e0a458") lie(26) { cylinder(d1 = 16, d2 = 26, h = 16); translate([0, 0, 16]) cylinder(d1 = 26, d2 = 22, h = 66); }
  if (k == 3) piece("chisel blade", "bought", "#aeb6bd") lie(26) translate([-9, 6, -deep + 26]) cube([18, 5, deep - 26]);
  if (k == 4) piece("pencil", "bought", "#f2c230") lie(10) { translate([0, 0, -deep + 28]) cylinder(d = 10, h = deep + 14); translate([0, 0, 42]) cylinder(d1 = 10, d2 = 1.5, h = 20); }
}
for (i = [0 : pockets - 1]) translate([(i + 0.5)*pocket - w/2, 0, 0]) tool(i%5);
xs = xr + sqrt(R*R - pow(R - cloth, 2)); piece("strap", "leather", brown) translate([xs, -strap/2, 0]) difference() { cube([170, strap, cloth]); for (i = [0 : 3]) translate([90 + i*20, strap/2, -1]) cylinder(d = 5, h = 9); }
piece("buckle", "bought", "#d9b13b") translate([xs + 44, 0, cloth]) { linear_extrude(4) difference() { square([30, strap + 12], center = true); square([22, strap], center = true); } translate([-13, -2, 0]) cube([26, 4, 4]); }
