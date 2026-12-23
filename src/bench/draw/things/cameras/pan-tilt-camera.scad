// Pan-tilt camera
// also: moving camera, robot camera, turning webcam, camera turret, remote camera
// Two small motors turn the camera from side to side and tip it up and down, so you can look around the room from your phone.
place("desk");
base = 92;        // how wide the base is
base_height = 44; // how high the base is
head = 62;        // how wide the camera is
arms = 5;         // how thick the arms are
wall = 2.4;       // how thick the walls are
corner = 14;      // how round the corners are
B = max(base, 84); bh = max(base_height, 42); hw = max(head, 56); hh = 46; hd = 44; zt = bh + 5 + hh/2 + 12; xa = hw/2 + 1 + arms/2;
module slab(o, h) linear_extrude(h) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(B/2 - corner), y*(B/2 - corner)]) circle(r = corner + o, $fn = 32);
piece("base", "printed plastic", "#2b3a55") difference() { slab(0, bh - 3); translate([0, 0, wall]) slab(-wall, bh); }
piece("lid", "printed plastic", "#f5f2ea") translate([0, 0, bh - 3]) slab(0, 3);
piece("servo", "bought", "#3d6fb5") translate([0, 0, bh - 3 - 14.5]) { cube([23, 12, 29], center = true); translate([0, 0, 4]) cube([33, 12, 3], center = true); translate([0, 0, 14]) cylinder(d = 9, h = 8); }
piece("microcontroller board", "bought", "#1f6f4a") translate([0, 26, wall + 4]) cube([51, 21, 8], center = true);
piece("USB socket", "bought", "#8a8d90") translate([0, B/2 - 5, wall + 5]) cube([9, 10, 4], center = true);
for (i = [0, 1]) piece("LED", "bought", i ? "#5ef07a" : "#ff4a3d") translate([i*14 - 7, -B/2, bh*0.45]) rotate([90, 0, 0]) { translate([0, 0, -7]) cylinder(d = 5, h = 7); sphere(d = 5); }
turns([0, 0, 0], [0, 0, 1]) {
  piece("turning fork", "printed plastic", "#ff7a3d") translate([0, 0, bh]) difference() { union() { cylinder(d = 58, h = 5, $fn = 40); translate([0, 0, 2.5]) cube([2*xa + arms, 34, 5], center = true); for (s = [-1, 1]) hull() { translate([s*xa, 0, 2.5]) cube([arms, 34, 5], center = true); translate([s*xa, 0, zt - bh]) rotate([0, 90, 0]) cylinder(d = 26, h = arms, center = true); } } translate([0, 0, -1]) cylinder(d = 9, h = 4); translate([xa, 0, zt - bh]) rotate([0, 90, 0]) cylinder(d = 7, h = 30, center = true); }
  turns([0, 0, zt], [1, 0, 0]) translate([0, 0, zt]) {
    piece("camera case", "printed plastic", "#f5f2ea") rotate([90, 0, 0]) difference() { linear_extrude(hd, center = true) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(hw/2 - 10), y*(hh/2 - 10)]) circle(r = 10, $fn = 32); translate([0, 0, -wall]) linear_extrude(hd, center = true) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(hw/2 - 10), y*(hh/2 - 10)]) circle(r = 10 - wall, $fn = 32); }
    piece("case back", "printed plastic", "#2b3a55") translate([0, hd/2 - 1.4, 0]) rotate([90, 0, 0]) linear_extrude(2.8, center = true) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(hw/2 - 10), y*(hh/2 - 10)]) circle(r = 10 - wall - 0.2, $fn = 32);
    piece("lens", "bought", "#1b1c20") translate([0, -hd/2, 0]) rotate([90, 0, 0]) difference() { union() { translate([0, 0, -9]) cylinder(d = 24, h = 10); cylinder(d = 36, h = 12, $fn = 40); } translate([0, 0, 7]) cylinder(d1 = 20, d2 = 31, h = 6, $fn = 40); }
    piece("lens glass", "bought", "#4f7fe0") translate([0, -hd/2 - 7, 0]) rotate([90, 0, 0]) scale([1, 1, 0.35]) intersection() { sphere(d = 19.4); translate([0, 0, 20]) cube(40, center = true); }
    piece("camera", "bought", "#1f6f4a") translate([0, -hd/2 + 9 + 4.5, 0]) cube([25, 9, 24], center = true);
    piece("tilt servo", "bought", "#3d6fb5") translate([hw/2 - wall - 14.5, 8, 0]) { cube([29, 22, 12], center = true); translate([14, -8, 0]) rotate([0, 90, 0]) cylinder(d = 7, h = wall + 1 + arms - 0.6); }
    piece("tilt pin", "bought", "#8a8d90") translate([-xa - arms/2, 0, 0]) rotate([0, 90, 0]) cylinder(d = 7, h = arms + 1 + wall + 3); } }
