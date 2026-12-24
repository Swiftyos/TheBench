// Solar phone charger
// also: sun charger, solar charger, solar USB charger, camping charger
// Point the dark panel at the sun. It fills the battery underneath, and the battery fills your phone, even after the sun has gone.
place("outside");
panel = 210;      // how wide the solar panel is
tall = 176;       // how high the solar panel is
tilt = 38;        // how far it leans back, degrees
board = 9;        // how thick the wood is
phone = 74;       // how wide the phone is
w = panel + phone + 50; L = max(max(tall, 150) + 26, 2*phone + 46); H = L*sin(tilt); B = L*cos(tilt); f = -B/2; xs = -w/2 + 16 + panel/2; xp = w/2 - 17 - phone/2;
module slope(x, k, z) translate([x, f + B*k, 12 + H*k]) rotate([tilt, 0, 0]) translate([0, 0, z]) children();
for (s = [-1, 1]) piece("side", "plywood", "#ff8a3d") translate([s*(w - board)/2, 0, 0]) rotate([90, 0, 90]) linear_extrude(board, center = true) polygon([[f, 0], [-f, 0], [-f, 12 + H - board/cos(tilt)], [f, 12 - board/cos(tilt) > 1 ? 12 - board/cos(tilt) : 1]]);
piece("sloping board", "plywood", "#d8ac74") slope(0, 0.5, -board/2) cube([w, L, board], center = true);
piece("floor", "plywood", "#c99a62") translate([0, B*0.16, 3]) cube([w - 2*board, B*0.68, 6], center = true);
ph = max(tall, 150);
piece("solar panel", "bought", "#24407c") slope(xs, 0.5, 6) cube([panel, ph, 12], center = true);
piece("panel frame", "bought", "#dfe3e6") slope(xs, 0.5, 12) linear_extrude(1.2) { difference() { square([panel, ph], center = true); square([panel - 14, ph - 14], center = true); } for (i = [1 : 5]) translate([(i/6 - 0.5)*(panel - 14), 0]) square([1.6, ph - 13], center = true); for (i = [1, 2]) translate([0, (i/3 - 0.5)*(ph - 14)]) square([panel - 13, 1.6], center = true); }
piece("ledge", "wood", "#7a4a2a") slope(xp, 0, 0) translate([0, 16, 9]) cube([phone + 18, 14, 18], center = true);
piece("phone", "bought", "#26282c") slope(xp, 0, 0) translate([0, 23 + phone, 4.5]) difference() { hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(phone/2 - 8), y*(phone - 8), 0]) cylinder(r = 8, h = 9, center = true); translate([0, -6, 4]) cube([phone - 7, 2*phone + 1, 3], center = true); }
piece("phone screen", "bought", "#8fd0f0") slope(xp, 0, 0) translate([0, 23 + phone, 7]) difference() { translate([0, -2.75, 1]) cube([phone - 7, 2*phone - 5.5, 2], center = true); translate([0, 0, 1]) linear_extrude(2) { difference() { square([26, 48], center = true); square([20, 42], center = true); } translate([0, 26]) square([12, 5], center = true); translate([0, -8]) square([16, 22], center = true); } }
a = xp + phone/2; l = [[a + 9, 23 + phone*1.3, 4.5], [a + 13, 23 + phone*1.6, 3], [a + 9, 23 + 2*phone, 3], [a - 6, 23 + 2*phone + 8, 3], [xp, 23 + 2*phone + 8, 2.3]];
piece("USB cable", "bought", "#f5f2ea") slope(0, 0, 0) { translate([a + 5, 23 + phone*1.3, 4.5]) cube([10, 9, 7], center = true); for (i = [0 : 3]) hull() { translate(l[i]) sphere(d = 4.6); translate(l[i + 1]) sphere(d = 4.6); } }
piece("battery pack", "bought", "#3d6fb5") translate([-w*0.18, B*0.3, 16]) cube([70, 56, 20], center = true);
piece("charger board", "bought", "#1f6f4a") translate([w*0.04, B*0.3, 10]) cube([40, 30, 8], center = true);
piece("USB socket", "bought", "#8a8d90") translate([w*0.2, B*0.34, 10]) cube([16, 14, 8], center = true);
