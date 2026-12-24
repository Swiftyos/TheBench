// Portable radio
// also: transistor radio, FM radio, kitchen radio, retro radio, battery radio
// Turn the big knob to move the red needle along the scale until you hear a station. The rod at the back catches the radio waves.
place("desk");
width = 252;      // how wide the radio is
height = 152;     // how high the radio is
depth = 76;       // how deep the radio is
wall = 2.6;       // how thick the case is
corner = 20;      // how round the corners are
speaker = 96;     // how big the speaker is
aerial = 240;     // how long the aerial is
w = max(width, speaker + 134); h = max(height, speaker + 38); d = max(depth, 72); f = -d/2; g = speaker/2 + 4; xg = -w/2 + g + 16; xs = (xg + g + w/2)/2; sw = w/2 - xg - g - 28; zs = h*0.7;
module block(w, h, d, c) rotate([90, 0, 0]) linear_extrude(d, center = true) hull() for (x = [-1, 1], z = [c, h - c]) translate([x*(w/2 - c), z]) circle(r = c, $fn = 32);
module front(x, z) translate([x, f, z]) rotate([90, 0, 0]) children();
piece("case", "printed plastic", "#e4572e") { block(w, h, d, corner); fillet(7, "front"); shell(wall, open = "back"); cut("wall", "front") translate([xs, zs]) square([sw, h*0.28], center = true); hole(2*g - 10, [xg, h/2], from = "front", depth = "wall"); }
piece("grille", "printed plastic", "#f5f2ea") front(xg, h/2) linear_extrude(3) difference() { circle(r = g); for (z = [-g + 9 : 7 : g - 8]) translate([0, z]) square([2*sqrt(max(1, (g - 7)*(g - 7) - z*z)), 3.4], center = true); }
piece("speaker", "bought", "#26282c") front(xg, h/2) { translate([0, 0, -wall - 8]) cylinder(d = speaker, h = 8); translate([0, 0, -wall - 32]) cylinder(d1 = speaker*0.5, d2 = speaker*0.9, h = 24); }
piece("tuning scale", "card", "#fbf6e6") translate([xs, f + wall + 0.5, zs]) cube([sw + 10, 1, h*0.28 + 10], center = true);
piece("marks", "card", "#26282c") front(xs, zs) translate([0, 0, -wall]) linear_extrude(0.8) { for (i = [0 : 10]) translate([(i/10 - 0.5)*sw*0.86, -h*0.02]) square([1.6, i % 5 == 0 ? h*0.1 : h*0.06], center = true); for (i = [0 : 2]) translate([(i/2 - 0.5)*sw*0.8, h*0.045]) text(["88", "98", "108"][i], size = h*0.062, halign = "center"); translate([0, -h*0.115]) text("FM", size = h*0.055, halign = "center"); }
slides([1, 0, 0], by = sw*0.2) piece("needle", "bought", "#ff2d2d") front(xs - sw*0.12, zs) translate([0, 0, -wall + 0.8]) translate([-1.2, -h*0.13, 0]) cube([2.4, h*0.26, 1]);
piece("window", "clear plastic", "#f4f8fa") front(xs, zs) translate([0, 0, 0]) cube([sw + 8, h*0.28 + 8, 3], center = true);
for (s = [-1, 1]) piece("knob", "bought", "#f5f2ea") front(xs + s*sw*0.27, h*0.26) { difference() { cylinder(d = s < 0 ? 26 : 40, h = 16, $fn = 32); translate([0, s < 0 ? 8 : 14, 16]) cube([2.4, 9, 3], center = true); } translate([0, 0, -wall - 1]) cylinder(d = 7, h = wall + 2); translate([0, 0, -wall - 10]) cylinder(d = 17, h = 9); }
piece("back", "printed plastic", "#b93f1d") translate([0, d/2 - wall/2, wall + 0.3]) block(w - 2*wall - 0.6, h - 2*wall - 0.6, wall, corner - wall);
piece("radio board", "bought", "#1f6f4a") translate([xs, d/2 - wall - 4, h*0.62]) cube([70, 8, 54], center = true);
piece("battery box", "bought", "#26282c") translate([xs, d/2 - wall - 8, h*0.24]) cube([62, 16, 58], center = true);
piece("amplifier board", "bought", "#7a2d8f") translate([xg, d/2 - wall - 4, h*0.3]) cube([26, 8, 24], center = true);
opens([0, 0, h*0.82], [1, 0, 0], by = 80) piece("handle", "printed plastic", "#f5f2ea") { for (s = [-1, 1]) hull() { translate([s*(w/2 + 4), 0, h*0.82]) rotate([0, 90, 0]) cylinder(d = 18, h = 8, center = true); translate([s*(w/2 + 4), 0, h + 22]) rotate([0, 90, 0]) cylinder(d = 16, h = 8, center = true); } translate([0, 0, h + 22]) rotate([0, 90, 0]) cylinder(d = 16, h = w + 8, center = true); }
translate([w/2 - 34, d/2 + 6, h - 24]) { piece("antenna", "bought", "#c3c8cc") { rotate([-90, 0, 0]) translate([0, 0, -7]) cylinder(d = 11, h = 12); rotate([0, 32, 0]) { cylinder(d = 7, h = aerial*0.36); cylinder(d = 5, h = aerial*0.68); cylinder(d = 3, h = aerial); translate([0, 0, aerial]) sphere(d = 7); } } }
