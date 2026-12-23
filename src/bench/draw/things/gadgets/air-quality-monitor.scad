// Air quality monitor
// also: CO2 monitor, air monitor, dust sensor, pollution monitor, fresh air alarm
// A small fan pulls the room's air past two sensors. The ring round the number goes from green to red when it's time to open a window.
place("desk");
width = 112;      // how wide it is
height = 116;     // how high it is
depth = 84;       // how deep it is
wall = 2.4;       // how thick the case is
corner = 24;      // how round the corners are
ring = 78;        // how big the light ring is
w = max(width, ring + 18, 96); h = max(height, ring + 22, 100); d = max(depth, 76); f = -d/2; c = min(corner, 34); q = min(ring, w - 16); zc = h*0.52;
module block(w, h, d, c) translate([0, 0, h/2]) rotate([90, 0, 0]) linear_extrude(d, center = true) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(w/2 - c), y*(h/2 - c)]) circle(r = c, $fn = 40);
module front(z, y) translate([0, y, z]) rotate([90, 0, 0]) children();
piece("case", "printed plastic", "#fbf8f0") difference() { block(w, h, d, c); translate([0, wall, wall]) block(w - 2*wall, h - 2*wall, d, c - wall); front(zc, f + 2*wall) cylinder(d = q - 22, h = 4*wall); for (i = [0 : 7]) translate([-w/2, f + 16 + i*7.4, h/2]) cube([4*wall, 3.4, h - 2*c - 2], center = true); }
piece("back", "printed plastic", "#58b0a6") translate([0, d/2 - wall/2, wall + 0.3]) difference() { block(w - 2*wall - 0.6, h - 2*wall - 0.6, wall, c - wall); front(h*0.44, 9) for (a = [0 : 45 : 315]) rotate(a) translate([13, 0]) cylinder(d = 7, h = 20); }
piece("LED ring", "bought", "#6fe07f") front(zc, f + 1) linear_extrude(3) difference() { circle(d = q); circle(d = q - 13); }
piece("display", "bought", "#e4efe4") difference() { front(zc, f + wall + 5) cylinder(d = q - 16, h = 5); front(zc, f + wall + 1.4) linear_extrude(3) { translate([0, -4]) text("412", size = q*0.24, halign = "center"); translate([0, -q*0.24]) text("AIR", size = q*0.1, halign = "center"); } }
piece("fan", "bought", "#26282c") translate([0, d/2 - wall - 5.3, h*0.44]) cube([40, 10, 40], center = true);
piece("CO2 sensor", "bought", "#c9a227") translate([-w*0.24, 8, wall + 5]) cube([33, 20, 10], center = true);
piece("air quality sensor", "bought", "#8a8d90") translate([w*0.2, 8, wall + 6]) cube([38, 36, 12], center = true);
piece("microcontroller board", "bought", "#1f6f4a") translate([0, 4, h - wall - 4]) cube([51, 21, 8], center = true);
piece("USB socket", "bought", "#8a8d90") translate([w*0.2, d/2 - 5, h*0.17]) cube([9, 10, 6], center = true);
