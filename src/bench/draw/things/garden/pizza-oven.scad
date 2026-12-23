// Pizza oven
// also: wood fired oven, clay oven, bread oven, outdoor oven, garden oven
// A thick clay dome on a brick floor, with a layer under the bricks that keeps the heat in. A wood fire heats it for two hours, then it bakes a pizza in two minutes.
place("outside");
inside = 620;     // how wide the oven is inside
wall = 90;        // how thick the dome is
base = 640;       // how high the stand is
mouth = 320;      // how wide the mouth is
rise = 260;       // how high the mouth is
courses = 4;      // how many rows of blocks the stand has
flue = 420;       // how high the chimney is
r = inside/2; R = r + wall; B = 2*R + 120; yc = 60; bh = (base - 80)/courses; lag = 60; zf = base + lag + 65; clay = "#d08a5a"; col = ["#a9563c", "#b9674a", "#9a4a34"]; ym = yc - R + 8; m = mouth/2;
module flat(t) rotate([90, 0, 0]) linear_extrude(t) children();
module hole(g) { translate([-m - g, -1]) square([mouth + 2*g, rise - m + 1]); translate([0, rise - m]) circle(r = m + g, $fn = 32); }
for (k = [0 : courses - 1]) { n = 3; w = B/n; for (s = [-1, 1], i = [0 : n - (k % 2 == 0 ? 1 : 0)]) { a = max(-B/2, -B/2 + w*(i - (k % 2)*0.5)); b = min(B/2, -B/2 + w*(i + 1 - (k % 2)*0.5)); piece("concrete block", "concrete", (i + k) % 2 == 0 ? "#c4bdb0" : "#b5aea1") translate([s*(B/2 - 70), (a + b)/2, bh*(k + 0.5)]) cube([140, b - a, bh], center = true); }
  for (s = [-1, 1]) piece("concrete block", "concrete", (s + k) % 2 == 0 ? "#b5aea1" : "#c4bdb0") translate([s*(B/4 - 70), B/2 - 70, bh*(k + 0.5)]) cube([B/2 - 140, 140, bh], center = true); }
piece("concrete slab", "concrete", "#d2cbbd") translate([0, 0, base - 40]) cube([B, B, 80], center = true);
piece("vermiculite layer", "concrete", "#e8dcae") translate([0, 0, base + lag/2]) cube([B, B, lag], center = true);
q = floor(B/220); for (i = [0 : q - 1], j = [0 : q - 1]) piece("fire brick", "brick", col[(i*2 + j) % 3]) translate([(i + 0.5)*B/q - B/2, (j + 0.5)*B/q - B/2, base + lag + 32.5]) cube([B/q - 0.6, B/q - 0.6, 65], center = true);
piece("clay dome", "clay", clay) translate([0, yc, zf]) difference() { scale([1, 1, 0.96]) sphere(r = R, $fn = 40); scale([1, 1, 0.94]) sphere(r = r, $fn = 40); translate([0, 0, -R]) cube(2*R, center = true); translate([0, -r + 60, 0]) flat(900) hole(66); translate([0, -r + 40, 0]) cylinder(d = 124, h = 900); }
piece("clay throat", "clay", clay) translate([0, yc - r + 62, zf]) difference() { flat(r*0.42) hole(66); translate([0, 1, 0]) flat(r) hole(0); translate([0, -22, 0]) cylinder(d = 124, h = 900); }
nb = 3*3; h = 90/nb - 0.4; for (i = [0 : nb - 1]) piece("arch fire brick", "brick", col[(i*2) % 3]) translate([0, yc - r + 62 - r*0.42, zf + rise - m]) rotate([0, -90 + (i + 0.5)*180/nb, 0]) flat(65) polygon([[-m*sin(h), m*cos(h)], [m*sin(h), m*cos(h)], [(m + 66)*sin(h), (m + 66)*cos(h)], [-(m + 66)*sin(h), (m + 66)*cos(h)]]);
for (s = [-1, 1], i = [0 : 1]) piece("arch fire brick", "brick", col[(i + 1) % 3]) translate([s*(m + 33), yc - r + 62 - r*0.42 - 32.5, zf + (rise - m)*(i + 0.5)/2]) cube([66, 65, (rise - m)/2 - 0.6], center = true);
piece("chimney", "steel", "#3a3d40") translate([0, yc - r + 40, zf + rise + 8]) difference() { cylinder(d = 124, h = flue, $fn = 28); translate([0, 0, -1]) cylinder(d = 120, h = flue + 2, $fn = 28); }
piece("chimney cap", "steel", "#3a3d40") translate([0, yc - r + 40, zf + rise + 8 + flue]) { translate([0, 0, 40]) cylinder(d1 = 200, d2 = 20, h = 50, $fn = 28); for (a = [0, 120, 240]) rotate(a) translate([60, 0, -20]) cube([3, 16, 126], center = false); }
for (i = [0 : 2]) piece("burning wood", "bought", "#7a4a2c") translate([-r*0.42 + (i == 2 ? 24 : 0), yc + r*0.2 + (i - 0.5)*(i < 2 ? 66 : 0), zf + (i < 2 ? 27 : 74)]) rotate([0, 90, i*4]) cylinder(d = 54, h = 220, center = true, $fn = 10);
wd = (B - 280)/6; for (k = [0 : 2], i = [0 : 5 - k]) piece("stored log", "bought", (i + k) % 2 == 0 ? "#b07f4c" : "#8a5a34") translate([(i - (5 - k)/2)*wd, -40, wd*(0.5 + k*0.866)]) rotate([90, 0, 0]) rotate(15) cylinder(d = wd/cos(15), h = 420, center = true, $fn = 12);
