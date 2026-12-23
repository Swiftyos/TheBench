// Gadget box
// also: plain gadget box, project box, electronics box, desk gadget, gizmo, enclosure, device
// A plain box for a gadget of your own. The board and the batteries stand inside, a display, a knob, a button and a light are on the front, and the lid lifts off.
place("desk");
width = 124;      // how wide the box is
depth = 82;       // how deep the box is
height = 64;      // how high the box is
wall = 2.4;       // how thick the walls are
corner = 10;      // how round the corners are
screen = 56;      // how wide the display is
w = max(width, screen + 44, 98); d = max(depth, 66); h = max(height, screen/2 + 24); c = max(corner, 4);
module slab(w, d, h, c) linear_extrude(h) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(w/2 - c), y*(d/2 - c)]) circle(r = c, $fn = 32);
module front(x, z) translate([x, -d/2, z]) rotate([90, 0, 0]) children();
piece("case", "printed plastic", "#f1ece0") {
  slab(w, d, h, c); fillet(3, "bottom"); shell(wall, open = "top");
  cut("wall", "front") translate([-16, h*0.56]) square([screen - 3, screen/2 - 3], center = true);
  cut("wall", "left") for (i = [-2 : 2]) translate([i*8, h*0.52]) square([3.4, h*0.42], center = true);
}
piece("lid", "printed plastic", "#2f8f8b") {
  translate([0, 0, h]) slab(w, d, 4, c); fillet(3, "top");
  translate([0, 0, h - 3]) difference() { slab(w - 2*wall - 0.4, d - 2*wall - 0.4, 3, c - wall); slab(w - 4*wall, d - 4*wall, 3, 2); }
}
piece("display", "bought", "#1d4a68") translate([-16, -d/2 + wall + 2, h*0.56]) cube([screen, 4, screen/2], center = true);
piece("knob", "bought", "#2b2e33") front(w/2 - 21, h*0.66) { difference() { cylinder(d = 21, h = 14); translate([0, 7, 14]) cube([2, 8, 2], center = true); } translate([0, 0, -wall - 1]) cylinder(d = 7, h = wall + 2); translate([0, 0, -wall - 10]) cylinder(d = 17, h = 10); }
piece("button", "bought", "#ff7a3d") front(w/2 - 21, h*0.28) { cylinder(d = 15, h = 2); translate([0, 0, -10]) cylinder(d = 11, h = 15); }
piece("LED", "bought", "#7be07b") front(w/2 - 40, h*0.28) { translate([0, 0, -7]) cylinder(d = 5, h = 8); translate([0, 0, 1]) sphere(d = 5); }
piece("microcontroller board", "bought", "#1f6f4a") translate([w/2 - wall - 14, 2, wall + 4]) cube([21, 51, 8], center = true);
piece("battery box", "bought", "#26282c") translate([-w/2 + wall + 33, 0, wall + 8]) cube([62, 58, 16], center = true);
piece("power switch", "bought", "#c8372d") translate([w*0.22, d/2, h*0.55]) { translate([0, 1, 0]) cube([23, 2, 16], center = true); translate([0, -4, 0]) cube([19, 12, 12], center = true); translate([0, 2, 2]) rotate([12, 0, 0]) cube([16, 4, 10], center = true); }
