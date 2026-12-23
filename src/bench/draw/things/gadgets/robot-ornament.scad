// Robot ornament
// also: robot lamp, robot figure, robot night light, little robot, robot statue, shelf robot, robot with glowing eyes
// A little robot that stands on a shelf like a lamp. Press its heart, and its eyes light up. Its arms turn, so you can pose it.
place("desk");
body = 104;       // how wide the body is
tall = 104;       // how high the body is
head = 92;        // how wide the head is
eye = 25;         // how big the eyes are
leg = 46;         // how long the legs are
arm = 88;         // how long the arms are
wall = 2.4;       // how thick the walls are
bw = max(body, 92); bh = max(tall, 88); bd = bw*0.68; hw = max(head, eye*2 + 34); hh = max(hw*0.74, eye + 38); hd = hw*0.68; zb = 26 + leg; zh = zb + bh + 12; zs = zb + bh - 25; ze = zh + hh*0.6;
module block(w, h, d, c) rotate([90, 0, 0]) linear_extrude(d, center = true) hull() for (x = [-1, 1], z = [c, h - c]) translate([x*(w/2 - c), z]) circle(r = c, $fn = 32);
module heart(s) { for (x = [-1, 1]) translate([x*s*0.24, s*0.12]) circle(d = s*0.56); polygon([[-s*0.48, -s*0.02], [0, -s*0.52], [s*0.48, -s*0.02], [0, s*0.3]]); }
for (s = [-1, 1]) { piece("foot", "printed plastic", "#ff7a3d") translate([s*bw*0.27, -8, 0]) { linear_extrude(26) hull() for (y = [-1, 1]) translate([0, y*20]) circle(d = 42, $fn = 32); fillet(9, "top"); }
  piece("leg", "printed plastic", "#c3c8cc") translate([s*bw*0.27, 0, 26]) { cylinder(d = 24, h = leg); for (z = [8 : 11 : leg - 8]) translate([0, 0, z]) cylinder(d = 28, h = 5); }
  opens([s*bw/2, 0, zs], [1, 0, 0], by = -70) piece("arm", "printed plastic", "#ff7a3d") translate([s*bw/2, 0, zs]) { rotate([0, s*90, 0]) cylinder(d = 30, h = 20, $fn = 32); translate([s*13, 0, 0]) { hull() { sphere(d = 14); translate([s*7, 0, -arm + 26]) sphere(d = 14); } translate([s*7, 0, -arm + 8]) rotate([90, 0, 90]) linear_extrude(15, center = true) difference() { circle(d = 36, $fn = 32); circle(d = 18); translate([0, -14]) square([14, 26], center = true); } } }
  piece("ear", "printed plastic", "#ff7a3d") translate([s*hw/2, 0, zh + hh*0.5]) rotate([0, s*90, 0]) { cylinder(d = 28, h = 7); translate([0, 0, 7]) cylinder(d1 = 18, d2 = 12, h = 6); }
  piece("eye ring", "printed plastic", "#26282c") translate([s*(eye/2 + 7), -hd/2, ze]) rotate([90, 0, 0]) difference() { cylinder(d = eye + 9, h = 4, $fn = 40); cylinder(d = eye, h = 9, center = true, $fn = 40); }
  piece("eye LED", "bought", "#ffe04a") translate([s*(eye/2 + 7), -hd/2, ze]) rotate([90, 0, 0]) { translate([0, 0, -9]) cylinder(d = eye - 0.2, h = 12, $fn = 40); translate([0, 0, 3]) scale([1, 1, 0.3]) sphere(d = eye - 0.4); } }
piece("body", "printed plastic", "#2f8f8b") translate([0, 0, zb]) { block(bw, bh, bd, 18); fillet(8, "front"); shell(wall, open = "back"); }
piece("body back", "printed plastic", "#f1ece0") translate([0, bd/2 - 1.6, zb + wall + 0.2]) block(bw - 2*wall - 0.4, bh - 2*wall - 0.4, 3.2, 15);
piece("neck", "printed plastic", "#c3c8cc") translate([0, 0, zb + bh]) cylinder(d = 44, h = 12);
piece("head", "printed plastic", "#2f8f8b") translate([0, 0, zh]) { block(hw, hh, hd, 20); fillet(8, "front"); shell(wall, open = "back"); cut("wall", "front") for (i = [-3 : 3]) translate([i*6.5, hh*0.2]) square([3.2, hh*0.16], center = true); }
piece("head back", "printed plastic", "#f1ece0") translate([0, hd/2 - 1.6, zh + wall + 0.2]) block(hw - 2*wall - 0.4, hh - 2*wall - 0.4, 3.2, 17);
piece("heart button", "bought", "#ff4a3d") translate([0, -bd/2, zb + bh*0.56]) rotate([90, 0, 0]) { translate([0, 0, -9]) cylinder(d = 12, h = 10); linear_extrude(5) heart(34); }
piece("antenna post", "aluminium", "#c3c8cc") translate([0, 0, zh + hh - 5]) cylinder(d = 6, h = 33);
piece("antenna LED", "bought", "#ff4a3d") translate([0, 0, zh + hh + 34]) difference() { sphere(d = 19); translate([0, 0, -15]) cylinder(d = 6, h = 9); }
piece("microcontroller board", "bought", "#1f6f4a") translate([0, bd/2 - 3.2 - 7, zb + bh*0.56]) cube([54, 14, 70], center = true);
piece("USB socket", "bought", "#8a8d90") translate([bw*0.24, bd/2 - 4, zb + 14]) cube([9, 10, 5], center = true);
