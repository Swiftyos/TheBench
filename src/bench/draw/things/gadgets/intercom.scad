// Intercom
// also: door intercom, talk box, room intercom, entry phone, baby monitor
// Hold the big bar and speak: the other one, somewhere else in the house, plays your voice through the round grille.
place("wall");
width = 124;      // how wide it is
height = 186;     // how high it is
depth = 44;       // how far it comes out from the wall
wall = 2.6;       // how thick the case is
corner = 16;      // how round the corners are
grille = 84;      // how wide the grille is
w = max(width, grille + 24, 96); h = max(height, grille + 84); d = max(depth, 40); zg = h - grille/2 - 20; k = 7.4; n = floor(grille/2/k);
module block(w, h, d, c) translate([0, 0, h/2]) rotate([90, 0, 0]) linear_extrude(d, center = true) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(w/2 - c), y*(h/2 - c)]) circle(r = max(c, 0.5));
module front(x, z) translate([x, -d/2, z]) rotate([90, 0, 0]) children();
piece("case", "printed plastic", "#f1e8d3") difference() { block(w, h, d, corner); translate([0, wall, wall]) block(w - 2*wall, h - 2*wall, d, corner - wall); front(0, zg) for (x = [-n : n], y = [-n : n]) if (norm([x, y])*k < grille/2 - 2) translate([x*k, y*k, 0]) cylinder(d = 4, h = 4*wall, center = true); front(-w*0.36, h*0.28) cylinder(d = 3, h = 4*wall, center = true); }
piece("back", "printed plastic", "#b9b19c") translate([0, d/2 - wall/2, wall + 0.3]) difference() { block(w - 2*wall - 0.6, h - 2*wall - 0.6, wall, corner - wall); for (s = [-1, 1]) translate([s*w*0.3, 0, h*0.8]) rotate([90, 0, 0]) cylinder(d = 6, h = 9, center = true); }
piece("speaker", "bought", "#2b2e33") front(0, zg) translate([0, 0, -wall - 22]) { translate([0, 0, 17]) cylinder(d = 77, h = 5); cylinder(d1 = 40, d2 = 70, h = 17); }
piece("talk button", "bought", "#5cc9bd") front(-w*0.1, h*0.13 + 4) { translate([0, 0, -8]) cube([w*0.5, 26, 14], center = true); translate([0, 0, 1.5]) difference() { cube([w*0.56, 32, 7], center = true); translate([0, -6, 2]) linear_extrude(4) text("TALK", size = 12, halign = "center"); } }
piece("knob", "bought", "#2b2e33") front(w*0.32, h*0.13 + 4) { translate([0, 0, 0.5]) difference() { cylinder(d = 22, h = 14); translate([0, 8, 14]) cube([2.4, 9, 3], center = true); } translate([0, 0, -wall - 1]) cylinder(d = 7, h = wall + 2); translate([0, 0, -wall - 9]) cylinder(d = 17, h = 9); }
piece("LED", "bought", "#6fdc6f") front(w*0.32, h*0.28) { translate([0, 0, -6]) cylinder(d = 6, h = 6); sphere(d = 6); }
piece("microphone", "bought", "#b9bec5") front(-w*0.36, h*0.28) translate([0, 0, -wall - 5]) cylinder(d = 10, h = 5);
piece("microcontroller board", "bought", "#1f6f4a") translate([-w*0.22, d/2 - wall - 4, h*0.4]) cube([21, 8, 51], center = true);
piece("amplifier board", "bought", "#7a2d8f") translate([w*0.2, d/2 - wall - 4, h*0.4]) cube([26, 8, 24], center = true);
piece("USB socket", "bought", "#8a8d90") translate([w*0.2, d/2 - wall - 4, wall + 1]) cube([9, 8, 8], center = true);
