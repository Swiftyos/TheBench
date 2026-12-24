// Notification light
// also: message light, alert light, email light, reminder light, status light, glowing bell
// The bell glows when a message comes in or when something's ready. Tap the button to say you've seen it, and it goes dark again.
place("desk");
bell = 104;       // how wide the bell is
bell_height = 108; // how high the bell is
base = 38;        // how high the base is
width = 100;      // how wide the base is
wall = 2.4;       // how thick the walls are
corner = 16;      // how round the corners are
w = max(width, 90); b = max(base, 36); r = bell/2; H = bell_height; z0 = b + 24; f = -w/2;
module slab(o, h) linear_extrude(h) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(w/2 - corner), y*(w/2 - corner)]) circle(r = corner + o, $fn = 32);
function side(q) = r*(q < 0.12 ? 1 - q*0.9 : 0.892 - 0.4*pow((q - 0.12)/0.88, 0.8) - 0.3*pow((q - 0.12)/0.88, 6));
piece("base", "printed plastic", "#2b3a55") difference() { slab(0, b - 3); translate([0, 0, wall]) slab(-wall, b); translate([w/2, 0, b*0.5]) for (i = [-3 : 3]) translate([0, i*7, 0]) cube([20, 3, b*0.45], center = true); }
piece("lid", "printed plastic", "#f5f2ea") translate([0, 0, b - 3]) slab(0, 3);
piece("neck", "printed plastic", "#f5f2ea") translate([0, 0, b]) cylinder(d1 = 34, d2 = 24, h = z0 - b + 6);
piece("shelf", "printed plastic", "#f5f2ea") translate([0, 0, z0 + 6]) cylinder(r = side(6/H) - wall, h = 3, $fn = 48);
piece("LED ring", "bought", "#fff1a8") translate([0, 0, z0 + 9]) difference() { cylinder(r = r*0.62, h = 4, $fn = 48); translate([0, 0, -1]) cylinder(r = r*0.45, h = 9, $fn = 48); }
piece("bell", "printed plastic", "#ffd23d") translate([0, 0, z0]) rotate_extrude($fn = 60) polygon(concat([for (i = [0 : 16]) [side(i/16), H*i/16]], [[0, H], [0, H - wall]], [for (i = [15 : -1 : 0]) [side(i/16) - wall, max(0, H*i/16 - (i > 12 ? wall : 0))]]));
piece("bell ring", "printed plastic", "#ff7a3d") translate([0, 0, z0 + H + 7]) rotate([90, 0, 0]) difference() { cylinder(d = 24, h = 8, center = true); translate([0, 2, 0]) cylinder(d = 11, h = 20, center = true); translate([0, -17, 0]) cube([40, 20, 20], center = true); }
piece("LED strip", "bought", "#ffe88a") translate([0, 0, z0 + 2]) difference() { cylinder(r = r + 2.6, h = 6, $fn = 60); translate([0, 0, -1]) cylinder(r = r, h = 9, $fn = 60); }
piece("letter sign", "bought", "#f5f2ea") translate([-w*0.14, f, b*0.48]) rotate([90, 0, 0]) difference() { translate([0, 0, 0.8]) cube([36, 22, 1.6], center = true); translate([0, 0, 0.7]) linear_extrude(4) for (s = [-1, 1]) polygon([[s*17, 10], [0, -2.4], [0, -0.4], [s*17, 12]]); }
piece("button", "bought", "#ff7a3d") translate([w*0.26, f, b*0.48]) rotate([90, 0, 0]) { translate([0, 0, -10]) cylinder(d = 12, h = 12); cylinder(d = 18, h = 2.4); }
piece("microcontroller board", "bought", "#1f6f4a") translate([-14, 8, wall + 4]) cube([51, 21, 8], center = true);
piece("buzzer", "bought", "#26282c") translate([w/2 - wall - 10, 0, wall]) cylinder(d = 14, h = 9);
piece("USB socket", "bought", "#8a8d90") translate([0, w/2 - 5, wall + 5]) cube([9, 11, 4], center = true);
