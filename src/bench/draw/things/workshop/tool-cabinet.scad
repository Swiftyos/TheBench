// Tool cabinet
// also: tool cupboard, wall tool chest, workshop cabinet, hanging tool cabinet
// A cupboard for the workshop wall. You see every tool through its two clear doors, and small things go in the drawers below.
place("wall");
width = 840;      // how wide it is
height = 760;     // how high it is
depth = 190;      // how deep it is
board = 18;       // how thick the wood is
drawer = 110;     // how high the drawers are
drawers = 3;      // how many drawers there are
holds(15, "a set of hand tools", "shelf");
blue = "#2f5d73"; pale = "#e8cfa0"; steel = "#c3cbd0"; iw = width - 2*board; sz = board + drawer + 4; bay = height - sz - 2*board; zc = sz + board + bay/2; back = -14; dw = width/2 - 1; fb = 48; f = -depth;
module slab(x, y, z) cube([x, y, z], center = true);
module hang(x, z, t = 7) translate([x, back - 26, z]) rotate([90, 0, 0]) linear_extrude(t, center = true) children();
module peg(x, z) piece("peg", "hardwood", "#c08a50") translate([x, back + 6, z]) rotate([90, 0, 0]) cylinder(d = 10, h = 56);
for (s = [-1, 1]) piece("side", "wood", blue) translate([s*(width - board)/2, -depth/2, height/2]) slab(board, depth, height);
for (z = [board/2, height - board/2]) piece(z < 99 ? "bottom" : "top", "wood", blue) translate([0, -depth/2, z]) slab(iw, depth, board);
piece("shelf", "wood", pale) translate([0, -depth/2, sz + board/2]) slab(iw, depth, board);
piece("back", "plywood", pale) translate([0, -7, height/2]) slab(iw, 14, height - 2*board);
piece("wall strap", "wood", blue) translate([0, back - 9, height - board - 30]) slab(iw, 18, 60);
for (s = [-1, 1]) opens([s*width/2, f, 0], [0, 0, 1], by = s*110) translate([s*(dw/2 + 1), f - 9, 0]) {
  for (z = [-1, 1]) piece("door rail", "wood", blue) translate([0, 0, zc + z*(bay/2 + board - fb/2)]) slab(dw - 2*fb, 18, fb);
  for (x = [-1, 1]) piece("door stile", "wood", blue) translate([x*(dw - fb)/2, 0, zc]) slab(fb, 18, bay + 2*board);
  piece("door window", "clear plastic", "#cfe6ee") translate([0, 7.5, zc]) slab(dw - 2*fb + 16, 3, bay + 2*board - 2*fb + 16);
  piece("door knob", "bought", steel) translate([-s*(dw/2 - fb/2), -9, zc]) rotate([90, 0, 0]) { cylinder(d = 10, h = 14); translate([0, 0, 12]) cylinder(d1 = 16, d2 = 26, h = 10); }
}
for (i = [0 : drawers - 1]) slides([0, -1, 0], by = depth*0.6) translate([(i - (drawers - 1)/2)*iw/drawers, f, board + 2 + drawer/2]) { w = iw/drawers - 4;
  piece("drawer front", "wood", "#d9822b") translate([0, 7, 0]) slab(w, 14, drawer);
  piece("drawer", "plywood", pale) translate([0, 14 + (depth - 36)/2, -4]) { slab(w - 8, depth - 36, drawer - 12); shell(6, open = "top"); }
  piece("drawer knob", "bought", steel) rotate([90, 0, 0]) { cylinder(d = 10, h = 14); translate([0, 0, 12]) cylinder(d1 = 14, d2 = 24, h = 10); } }
hx = -width*0.33; hz = zc + bay*0.2; for (s = [-1, 1]) peg(hx + s*22, hz - 20);
piece("hammer handle", "bought", "#c8553d") hang(hx, hz, 22) polygon([[-11, 0], [11, 0], [16, -230], [-16, -230]]);
piece("hammer head", "bought", "#5b6166") translate([hx, back - 26, hz]) rotate([0, 90, 0]) { translate([0, 0, -34]) cylinder(d = 28, h = 64); translate([0, 0, -54]) cylinder(d = 34, h = 24); translate([0, 0, 28]) hull() { cylinder(d = 26, h = 1); translate([10, 0, 44]) cube([4, 26, 4], center = true); } }
for (i = [0 : 2]) { x = -width*0.13 + i*52; peg(x, hz + 30); piece("spanner", "bought", steel) hang(x, hz + 30) { l = 210 - i*34; difference() { translate([0, -5]) circle(d = 36); translate([0, -4.6]) circle(d = 19); } translate([-7, -l]) square([14, l - 18]); translate([0, -l - 10]) difference() { circle(d = 38); translate([-8, -32]) square([16, 32]); } } }
sx = width*0.27; peg(sx + 60, hz + 20); peg(sx - 90, hz - 36);
piece("saw blade", "bought", steel) translate([sx + 60, back - 26, hz + 20]) rotate([90, 0, 0]) linear_extrude(3, center = true) polygon([[-30, 0], [30, 0], [30, -100], [-10, -300], [-60, -300], [-60, -120]]);
