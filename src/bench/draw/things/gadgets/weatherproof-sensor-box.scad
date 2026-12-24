// Weatherproof sensor box
// also: outdoor sensor, outdoor gadget box, weatherproof case, garden sensor node, waterproof electronics box, remote sensor
// A sealed box for outdoors. A rubber seal under the front keeps the rain out, a small solar panel fills the battery, and the sensor hangs below in the shade of a stack of plates.
place("wall");
width = 108;      // how wide the box is
height = 128;     // how high the box is
depth = 46;       // how deep the box is
wall = 3;         // how thick the walls are
corner = 12;      // how round the corners are
plates = 5;       // how many plates shade the sensor
pitch = 11;       // how far apart the plates are
w = max(width, 90); h = max(height, 100); d = max(depth, 40); up = plates*pitch + 14;
module block(w, h, d, c) rotate([90, 0, 0]) linear_extrude(d, center = true) hull() for (x = [-1, 1], z = [c, h - c]) translate([x*(w/2 - c), z]) circle(r = c, $fn = 32);
translate([0, 0, up]) {
  piece("case", "printed plastic", "#8f9aa3") {
    block(w, h, d, corner); fillet(3, "back"); shell(wall, open = "front");
    for (s = [-1, 1]) translate([0, d/2 - 4, h/2 + s*(h/2 + 5)]) rotate([90, 0, 0]) linear_extrude(4, center = true) difference() { hull() { translate([0, s*4]) circle(d = 18); translate([0, -s*6]) square([40, 4], center = true); } translate([0, s*4]) circle(d = 6); }
  }
  piece("seal", "rubber", "#23262a") translate([0, -d/2 - 1, 0]) difference() { block(w, h, 2, corner); translate([0, 0, wall + 2]) block(w - 2*wall - 4, h - 2*wall - 4, 4, corner - wall); }
  piece("lid", "printed plastic", "#dfe5e8") translate([0, -d/2 - 5, 0]) { block(w, h, 6, corner); fillet(4, "front"); cut() for (x = [-1, 1], z = [-1, 1]) translate([x*(w/2 - 10), -3, h/2 + z*(h/2 - 10)]) rotate([90, 0, 0]) cylinder(d = 8, h = 5, center = true); }
  piece("LED", "bought", "#7be07b") translate([w*0.3, -d/2 - 8, h*0.2]) rotate([90, 0, 0]) { translate([0, 0, -8]) cylinder(d = 5, h = 8); sphere(d = 5); }
  piece("solar panel", "bought", "#1d3557") translate([0, -d/2 - 9.5, h*0.62]) difference() { cube([w - 30, 3, h*0.5], center = true); for (i = [-2 : 2]) translate([i*(w - 30)/5.4, -1.5, 0]) cube([1, 1, h*0.5 - 6], center = true); }
  piece("battery pack", "bought", "#3d6fb5") translate([-w*0.18, d/2 - wall - 5, h*0.55]) cube([36, 10, 66], center = true);
  piece("microcontroller board", "bought", "#1f6f4a") translate([w*0.24, d/2 - wall - 4, h*0.55]) cube([21, 8, 51], center = true);
  piece("cable gland", "bought", "#2b2e33") translate([0, 0, wall]) { cylinder(d = 20, h = 6, $fn = 6); translate([0, 0, -14]) cylinder(d = 14, h = 15); translate([0, 0, -9]) cylinder(d = 22, h = 6, $fn = 6); }
}
piece("temperature sensor", "bought", "#e9e6df") translate([0, 0, 24]) cylinder(d = 8, h = up - 34);
for (i = [0 : plates - 1]) piece("shade plate", "printed plastic", "#f7f5ef") translate([0, 0, 2 + i*pitch]) difference() { cylinder(d1 = 78, d2 = 62, h = 6); translate([0, 0, -2.5]) cylinder(d1 = 78, d2 = 62, h = 6); if (i > 0) cylinder(d = 22, h = 30, center = true); }
for (a = [0 : 120 : 240]) piece("spacer rod", "aluminium", "#b9bec5") rotate(a + 30) translate([22, 0, 4]) cylinder(d = 4, h = up - 4);
