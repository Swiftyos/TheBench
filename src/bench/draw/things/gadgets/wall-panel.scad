// Wall panel
// also: wall-mounted display, wall controller, smart home panel, touch panel, wall gadget, control panel
// A flat panel on the wall with a big display and three buttons. It hangs on a plate, so it lifts off when you want to get at the inside.
place("wall");
width = 190;      // how wide the panel is
height = 118;     // how high the panel is
depth = 26;       // how far it comes out from the wall
wall = 2.4;       // how thick the case is
corner = 14;      // how round the corners are
screen = 126;     // how wide the display is
w = max(width, screen + 48); h = max(height, screen*0.62 + 24, 80); d = max(depth, 24); x0 = -w/2 + screen/2 + 13; sh = screen*0.62;
module block(w, h, d, c) rotate([90, 0, 0]) linear_extrude(d, center = true) hull() for (x = [-1, 1], z = [c, h - c]) translate([x*(w/2 - c), z]) circle(r = c, $fn = 32);
module front(x, z) translate([x, -d/2, z]) rotate([90, 0, 0]) children();
piece("case", "printed plastic", "#f5f2ea") {
  block(w, h, d, corner); fillet(5, "front"); shell(wall, open = "back");
  cut("wall", "front") translate([x0, h/2]) square([screen - 3, sh - 3], center = true);
  cut() for (i = [-6 : 6]) translate([i*w*0.055, 2, 0]) cube([w*0.028, d*0.4, 4*wall], center = true);
}
piece("wall plate", "printed plastic", "#c9c3b4") translate([0, d/2 - wall/2, wall + 0.3]) difference() { block(w - 2*wall - 0.6, h - 2*wall - 0.6, wall, corner - wall); for (s = [-1, 1]) translate([s*w*0.3, 0, h*0.72]) rotate([90, 0, 0]) { cylinder(d = 8, h = 9, center = true); translate([0, 5, 0]) cube([4, 9, 9], center = true); } }
piece("display", "bought", "#2c6c96") translate([x0, -d/2 + wall + 2.5, h/2]) difference() {
  cube([screen, 5, sh], center = true);
  for (i = [-1 : 1], j = [0, 1]) translate([i*screen*0.31, -2.5, (j - 0.5)*screen*0.28]) rotate([90, 0, 0]) linear_extrude(1.6, center = true) offset(3) square([screen*0.26 - 6, screen*0.23 - 6], center = true);
}
for (i = [-1 : 1]) piece("button", "bought", i == 1 ? "#ff7a3d" : "#d8d2c2") front(w/2 - 18, h/2 + i*24) { translate([0, 0, -9]) cylinder(d = 14, h = 12); translate([0, 0, -9]) cube([12, 12, 8], center = true); }
piece("LED", "bought", "#7be07b") front(w/2 - 18, h/2 + 44) { translate([0, 0, -6]) cylinder(d = 4, h = 6); sphere(d = 4); }
piece("microcontroller board", "bought", "#1f6f4a") translate([x0, d/2 - wall - 4, h*0.5]) cube([51, 8, 21], center = true);
piece("USB socket", "bought", "#8a8d90") translate([w/2 - 26, d/2 - wall - 4, wall + 1]) cube([9, 8, 8], center = true);
