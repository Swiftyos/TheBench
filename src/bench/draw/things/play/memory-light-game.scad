// Memory light game
// also: light pattern game, follow-the-lights game, memory game, copy-me game, colour sequence game
// Four colours light up one after another. Copy the pattern by pressing them, and it gets one step longer each time.
place("desk");
size = 230;       // how wide it is
height = 56;      // how high it is
hub = 92;         // how wide the middle is
gap = 10;         // how wide the gaps between the colours are
buttons = 4;      // how many colours there are
wall = 3;         // how thick the walls are
r = max(size, 180)/2; h = max(height, 50); m = max(hub, 84)/2; n = 60; c = ["#ff4a3d", "#3f9bff", "#ffd23d", "#46d060", "#ff7ad0", "#9a6bff"]; a = 360/buttons;
module sector(o) difference() { circle(r = r - 11 + o, $fn = n); circle(r = m + 6 - o, $fn = n); for (i = [0 : buttons - 1]) rotate(i*a) translate([0, -gap/2 + o]) square([2*r, gap - 2*o]); }
module one(i, o) intersection() { sector(o); rotate(i*a) polygon(concat([[0, 0]], [for (k = [0 : 4]) [3*r*cos(k*a/4), 3*r*sin(k*a/4)]])); }
piece("case", "printed plastic", "#26282c") difference() { union() { cylinder(r1 = r - 8, r2 = r, h = 8, $fn = n); translate([0, 0, 8]) cylinder(r = r, h = h - 14, $fn = n); translate([0, 0, h - 6]) cylinder(r1 = r, r2 = r - 6, h = 6, $fn = n); } translate([0, 0, -1]) cylinder(r = r - 8 - wall, h = h - wall + 1, $fn = n); translate([0, 0, h - 9]) linear_extrude(30) sector(0.6); }
piece("bottom", "printed plastic", "#f5f2ea") difference() { cylinder(r = r - 8 - wall - 0.3, h = 5, $fn = n); for (q = [0 : 5]) rotate(q*60) translate([14, 40, -1]) cylinder(d = 5, h = 20); }
for (i = [0 : buttons - 1]) { piece("arcade button", "bought", c[i%6]) { translate([0, 0, h - 8]) linear_extrude(11) one(i, 0); translate([0, 0, h + 2.9]) hull() { linear_extrude(0.1) one(i, 0); translate([0, 0, 4]) linear_extrude(0.1) one(i, -3); } }
  piece("switch", "bought", "#dfe3e6") rotate((i + 0.5)*a) translate([(r - 11 + m)/2 + 3, 0, 5]) translate([0, 0, (h - 13)/2]) cube([14, 14, h - 13], center = true); }
piece("middle", "printed plastic", "#f5f2ea") translate([0, 0, h]) difference() { cylinder(r1 = m, r2 = m - 4, h = 7, $fn = n); translate([0, 14, 0]) cube([46, 24, 40], center = true); translate([0, 0, -1]) cylinder(r = m - 9, h = 4.6, $fn = n); }
piece("digit display", "bought", "#26282c") translate([0, 14, h + 1]) cube([45.4, 23.4, 9], center = true);
piece("lit digits", "bought", "#ff5a36") translate([-1, 5.4, h + 5.5]) linear_extrude(1) text("12", size = 16, halign = "center");
for (s = [-1, 1]) piece("button", "bought", s < 0 ? "#46b857" : "#ff7a3d") translate([s*17, -16, h + 7]) { translate([0, 0, -10]) cylinder(d = 10, h = 11); cylinder(d = 16, h = 3); }
piece("microcontroller board", "bought", "#1f6f4a") translate([0, -6, 5 + 4]) cube([51, 21, 8], center = true);
piece("battery box", "bought", "#3a3f47") translate([-18, -38, 5 + 8]) cube([58, 31, 16], center = true);
piece("speaker", "bought", "#4a4f57") translate([14, 40, 5]) cylinder(d = 40, h = 20);
piece("power switch", "bought", "#c8372d") translate([0, r - 2, h*0.45]) { translate([0, -5, 0]) cube([20, 14, 12], center = true); translate([3, 2.6, 0]) cube([8, 4, 9], center = true); }
