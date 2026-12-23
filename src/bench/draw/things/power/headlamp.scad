// Headlamp
// also: head torch, head light, running light, camping head lamp
// A stretchy strap goes round your head, so both hands are free. The lamp in front tips up and down, and the batteries sit at the back.
place("body");
head = 176;       // how wide the head is
strap = 28;       // how wide the strap is
lamp = 74;        // how wide the lamp is
lamp_height = 48; // how high the lamp is
wall = 2.4;       // how thick the case is
tip = 12;         // how far the lamp points down, degrees
a = head/2; c = a*1.18; z = 90; w = max(lamp, 66); h = max(lamp_height, 44); d = 34; n = 40;
module oval(r) scale([1, c/a]) circle(r = r, $fn = 60);
module block(w, h, d, r) rotate([90, 0, 0]) linear_extrude(d) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(w/2 - r), y*(h/2 - r)]) circle(r = r);
piece("strap", "cloth", "#ff7a3d") translate([0, 0, z]) linear_extrude(strap, center = true) difference() { oval(a + 2.5); oval(a); }
piece("top strap", "cloth", "#2b2e33") difference() { translate([0, 0, z - 6]) rotate([90, 0, 90]) linear_extrude(22, center = true) intersection() { difference() { scale([1, 0.9]) circle(r = c + 5, $fn = 60); scale([1, 0.9]) circle(r = c + 2.5, $fn = 60); } translate([-2*c, 0]) square([4*c, 2*c]); } }
translate([0, -c - 5, z]) {
  piece("back plate", "printed plastic", "#26282c") difference() { block(w + 8, h + 4, 5, 10); translate([0, c + 5 - 2.5, 0]) linear_extrude(200, center = true) oval(a + 2.5); for (s = [-1, 1]) translate([s*(w/2 - 6), 0, 0]) cube([4, 30, strap + 2], center = true); }
  opens([0, -5, -h/2], [1, 0, 0], by = 30) translate([0, -5, -h/2]) rotate([tip, 0, 0]) translate([0, -1, h/2]) {
    piece("case", "printed plastic", "#f5f2ea") difference() { translate([0, -2, 0]) block(w, h, d - 2, 12); translate([0, -2.1 + 2.1, 0]) block(w - 2*wall, h - 2*wall, d - wall, 10); translate([0, -d + 6, 0]) rotate([90, 0, 0]) cylinder(d = 32, h = 20); for (s = [-1, 1]) translate([s*w*0.34, -d + 6, 0]) rotate([90, 0, 0]) cylinder(d = 11, h = 20); }
    piece("case back", "printed plastic", "#26282c") block(w, h, 2, 12);
    piece("reflector", "bought", "#e6e9ec") translate([0, -d + wall, 0]) rotate([90, 0, 0]) difference() { translate([0, 0, -14]) cylinder(d = 36, h = 14); translate([0, 0, -11]) cylinder(d1 = 12, d2 = 33, h = 12); }
    piece("LED", "bought", "#fff6c0") translate([0, -d + wall + 12, 0]) rotate([90, 0, 0]) { cylinder(d = 11, h = 4); translate([0, 0, 4]) sphere(d = 11); }
    for (s = [-1, 1]) piece("side LED", "bought", "#ff5a4a") translate([s*w*0.34, -d + wall + 9, 0]) rotate([90, 0, 0]) { cylinder(d = 10, h = 8); translate([0, 0, 8]) sphere(d = 10); }
    piece("button", "bought", "#ff7a3d") translate([w*0.16, -d*0.5, h/2]) { translate([0, 0, -7]) cylinder(d = 10, h = 10); cylinder(d = 15, h = 1.4); }
  } }
translate([0, c + 2.5, z]) { piece("battery case", "printed plastic", "#26282c") difference() { translate([0, 26, 0]) block(74, 44, 26, 9); translate([0, 23.6, 0]) block(69, 39, 30, 7); }
  piece("battery box", "bought", "#3a3f47") translate([0, 12.6, 0]) cube([58, 16, 31], center = true);
  piece("battery cover", "printed plastic", "#ff7a3d") translate([0, 28.4, 0]) block(74, 44, 2.4, 9); }
piece("cable", "bought", "#26282c") for (i = [0 : 7]) { p = [a + 5.5, c + 5.5]; t0 = -62 + i*15.5; t1 = t0 + 15.5; hull() { translate([p[0]*cos(t0), p[1]*sin(t0), z + 8]) sphere(d = 5); translate([p[0]*cos(t1), p[1]*sin(t1), z + 8]) sphere(d = 5); } }
