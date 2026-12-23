// Desk display
// also: information display, status display, dashboard, weather display, bus times display, price ticker, counter display, desk gadget with a screen
// A display that leans back on your desk and shows whatever you like: the weather, the next bus, how many people came in. Two buttons on top change the page.
place("desk");
width = 146;      // how wide it is
height = 98;      // how high it is
foot = 74;        // how deep the foot is
lean = 18;        // how far the front leans back, degrees
screen = 112;     // how wide the display is
wall = 2.4;       // how thick the walls are
w = max(width, screen + 22); sh = screen*0.6; h = max(height, (sh + 24)*cos(lean)); top = 30; d = max(foot, h*tan(lean) + top); f = -d/2; yt = f + h*tan(lean);
module side(o, l) rotate([90, 0, 90]) linear_extrude(l, center = true) offset(o) polygon([[f + 6, 6], [d/2 - 6, 6], [yt + top - 6, h - 6], [yt + 6, h - 6]]);
module face(z) translate([0, f, 0]) rotate([90 - lean, 0, 0]) translate([0, z, 0]) children();
zs = h/cos(lean)*0.5;
piece("case", "printed plastic", "#f1ece0") difference() { side(6, w); translate([0, 0, 0]) side(6 - wall, w - 2*wall); face(zs) cube([screen - 3, sh - 3, 20], center = true); translate([0, d/2 - 14, h*0.3]) cube([w - 40, 60, h*0.42], center = true); for (s = [-1, 1], i = [0 : 3]) translate([s*w/2, i*8 - 4, h*0.3]) cube([20, 3.4, h*0.3], center = true); }
piece("back door", "printed plastic", "#2f8f8b") intersection() { difference() { side(6, w); side(6 - wall, w); } translate([0, d/2 - 14, h*0.3]) cube([w - 40.6, 60, h*0.42 - 0.6], center = true); }
piece("display", "bought", "#bfe6ff") face(zs) difference() { translate([0, 0, -wall - 2.5]) cube([screen, sh, 5], center = true); translate([-screen*0.4, -4, -wall - 1]) linear_extrude(4) { text("21", size = 28); translate([0, -20]) square([screen*0.5, 4]); translate([0, -29]) square([screen*0.36, 4]); } translate([screen*0.26, sh*0.12, -wall - 1]) linear_extrude(4) { difference() { circle(d = 24); circle(d = 20); } for (a = [0 : 45 : 315]) rotate(a) translate([17, 0]) square([5, 2], center = true); } }
for (s = [-1, 1]) piece("button", "bought", s < 0 ? "#ff7a3d" : "#2b3a55") translate([s*18, yt + top/2, h]) { translate([0, 0, -10]) cylinder(d = 11, h = 11); cylinder(d = 16, h = 3); }
piece("LED", "bought", "#7be07b") translate([w/2 - 22, yt + top/2, h]) { translate([0, 0, -7]) cylinder(d = 5, h = 7); sphere(d = 5); }
piece("microcontroller board", "bought", "#1f6f4a") translate([-w*0.18, 4, wall + 4]) cube([51, 21, 8], center = true);
piece("battery pack", "bought", "#3d6fb5") translate([w*0.22, 4, wall + 6]) cube([54, 36, 12], center = true);
piece("USB socket", "bought", "#8a8d90") translate([w/2 - 5, d/2 - 26, wall + 5]) cube([11, 9, 4], center = true);
