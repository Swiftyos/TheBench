// Retro computer
// also: old-style computer, vintage computer, 1980s computer, home computer, classic computer
// A small modern computer in a cream case like the ones from the 1980s, with a chunky screen, a keyboard on a slope and a slot for disks.
place("desk");
width = 244;      // how wide it is
height = 262;     // how high it is
depth = 250;      // how deep it is
wall = 3;         // how thick the walls are
corner = 12;      // how round the screen's corners are
stripes = 4;      // how many colour stripes there are
w = max(width, 220); h = max(height, 236); d = max(depth, 230); f = -d/2; hb = 58; ym = f + 112; mw = w - 16; mh = h - hb; sw = mw - 44; sh = mh - 84; zs = hb + mh - 24 - sh/2; a = atan2(32, 100); c = ["#5aa845", "#ffc53d", "#ff8a2e", "#e4372e", "#9a4a9c", "#3f8fd8"];
module side(l) rotate([90, 0, 90]) linear_extrude(l, center = true) children();
module rim(w, h, y, c) translate([0, y, 0]) rotate([90, 0, 0]) linear_extrude(0.1, center = true) hull() for (x = [-1, 1], z = [-1, 1]) translate([x*(w/2 - c), z*(h/2 - c)]) circle(r = c, $fn = 32);
module tube(o) translate([0, 0, hb + mh/2]) hull() { rim(mw + 2*o, mh + 2*o, ym - o, corner + o); rim(mw + 2*o, mh + 2*o, ym + 60, corner + o); rim(mw - 50 + 2*o, mh - 30 + 2*o, d/2 + o, corner + o); }
module front(x, z) translate([x, ym, z]) rotate([90, 0, 0]) children();
module slope(x, y) translate([x, f + 6, 24]) rotate([a, 0, 0]) translate([0, y, 0]) children();
piece("base", "printed plastic", "#efe3c8") difference() { side(w) polygon([[f, 0], [d/2, 0], [d/2, hb], [f + 112, hb], [f + 6, 24], [f, 22]]); side(w - 2*wall) polygon([[f + wall, -1], [d/2 - wall, -1], [d/2 - wall, hb - wall], [f + 113, hb - wall], [f + 7, 24 - wall], [f + wall, 20]]); slope(0, 52) cube([w - 36, 84, 40], center = true); }
piece("bottom", "printed plastic", "#5a4a3f") translate([0, 0, 1.6]) cube([w - 2*wall - 0.4, d - 2*wall - 0.4, 3.2], center = true);
piece("keyboard", "bought", "#5a4a3f") slope(0, 52) { translate([0, 0, -3]) cube([w - 36.4, 83.6, 6], center = true); for (j = [0 : 3], i = [0 : 10]) translate([(i - 5)*(w - 40)/11, 30 - j*17 + 1, 0]) hull() { translate([0, 0, 0.2]) cube([(w - 40)/11 - 2, 15, 0.4], center = true); translate([0, 0.6, 6]) cube([(w - 40)/11 - 6, 11, 0.4], center = true); } translate([0, -35, 2.6]) cube([(w - 40)*0.5, 12, 5.2], center = true); }
piece("screen case", "printed plastic", "#efe3c8") difference() { tube(0); tube(-wall); front(0, zs) hull() { translate([0, 0, 1]) cube([sw, sh, 0.1], center = true); translate([0, 0, -wall - 1]) cube([sw - 14, sh - 14, 0.1], center = true); } front(mw*0.24, hb + 36) cube([74, 5, 20], center = true); for (i = [-3 : 3]) translate([-mw/2, ym + 40 + i*7, hb + mh*0.6]) cube([20, 3.4, mh*0.36], center = true); }
piece("display", "bought", "#a9e8bb") front(0, zs) difference() { translate([0, 0, -wall - 4]) cube([sw - 6, sh - 6, 8], center = true); translate([-sw/2 + 18, sh/2 - 30, -wall - 1.4]) linear_extrude(4) { text("HELLO", size = 17); translate([0, -30]) text("READY.", size = 17); translate([0, -52]) square([12, 15]); } }
for (i = [0 : stripes - 1]) piece("colour stripe", "bought", c[i%6]) front(-mw*0.27, hb + 36 + (stripes/2 - i - 0.5)*5) translate([0, 0, 0.5]) cube([64, 5, 1], center = true);
piece("disk drive", "bought", "#33302c") front(mw*0.24, hb + 36) { translate([0, 0, -wall - 10]) cube([84, 24, 20], center = true); translate([0, 0, -wall/2]) cube([73.6, 4.6, wall], center = true); translate([24, 0, 0]) cube([14, 11, 3], center = true); }
piece("LED", "bought", "#ff4a3d") front(mw*0.24 - 30, hb + 22) { translate([0, 0, -8]) cylinder(d = 5, h = 8); sphere(d = 5); }
piece("computer board", "bought", "#1f6f4a") translate([0, ym + 74, hb + wall + 9]) cube([86, 57, 18], center = true);
piece("speaker", "bought") translate([-mw/2 + wall, ym + 40, hb + mh*0.6]) rotate([0, 90, 0]) cylinder(d = 40, h = 20);
piece("power switch", "bought", "#e4372e") translate([w/2, d/2 - 40, 30]) { translate([-5, 0, 0]) cube([14, 20, 14], center = true); translate([3, 3, 0]) cube([4, 8, 11], center = true); }
piece("power socket", "bought", "#26282c") translate([w*0.3, d/2 - 6, 22]) cube([14, 14, 14], center = true);
