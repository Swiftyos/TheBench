// Automaton
// also: mechanical toy, flying bird automaton, wooden automaton, cam toy, moving sculpture
// Turn the handle and the round cams inside the box push rods up and down. The rods lift the bird's wings, so it flies.
place("desk");
width = 260;      // how wide the box is
depth = 150;      // how deep the box is
height = 190;     // how high the box is
span = 340;       // how wide the bird's wings are
body = 190;       // how long the bird is
cam = 74;         // how wide the cams are
lift = 12;        // how far the cams lift, up and down
wood = 9;         // how thick the box wood is
zc = height*0.44; zt = height; zb = zt + 130; oak = "#c08a4e"; pine = "#ecd3a0"; red = "#e8452f"; blue = "#2f7fc4"; gold = "#ffc93c"; dark = "#6b4226"; ox = width*0.2; zf = zc + cam/2 + lift;
piece("bottom", "plywood", oak) translate([0, 0, wood/2]) cube([width + 30, depth + 20, wood], center = true);
piece("top", "plywood", oak) translate([0, 0, zt - wood/2]) difference() { cube([width + 30, depth + 20, wood], center = true); for (s = [-1, 1]) translate([s*ox, 0, 0]) cylinder(d = 11, h = 40, center = true); }
for (s = [-1, 1]) piece("side", "plywood", oak) translate([s*(width/2 - wood/2), 0, zt/2]) cube([wood, depth, height - 2*wood], center = true);
piece("back", "plywood", blue) translate([0, depth/2 - 3, zt/2]) cube([width - 2*wood, 6, height - 2*wood], center = true);
piece("cloud", "plywood", "#f7f5ef") for (p = [[-0.24, 0.28], [0.22, 0.4]]) translate([p[0]*width, depth/2 - 6, zt/2 + p[1]*height*0.6]) rotate([90, 0, 0]) linear_extrude(3) { circle(d = 34); translate([20, -4]) circle(d = 26); translate([-20, -4]) circle(d = 24); }
turns([0, 0, zc], [1, 0, 0]) translate([0, 0, zc]) rotate([0, 90, 0]) {
  piece("shaft", "wood", dark) translate([0, 0, -width/2 - 8]) cylinder(d = 12, h = width + 46);
  for (s = [-1, 1]) piece("cam", "plywood", s < 0 ? red : gold) translate([-lift, 0, s*ox]) difference() { cylinder(d = cam, h = 12, center = true); translate([lift, 0, 0]) cylinder(d = 12, h = 20, center = true); }
  translate([0, 0, width/2 + 26]) rotate(130) { piece("crank arm", "wood", red) hull() { cylinder(d = 26, h = 12); translate([56, 0, 0]) cylinder(d = 22, h = 12); } piece("crank handle", "wood", gold) translate([56, 0, 6]) { cylinder(d = 10, h = 10); translate([0, 0, 6]) cylinder(d1 = 18, d2 = 24, h = 40); } }
}
slides([0, 0, -1], by = lift) for (s = [-1, 1]) {
  piece("follower", "wood", pine) translate([s*ox, 0, zf]) cylinder(d = 40, h = 9);
  piece("push rod", "wood", dark) translate([s*ox, 0, zf + 9]) cylinder(d = 10, h = zb - zf - 9 - 12 + ox*0.12);
}
for (s = [-1, 1]) piece("rod guide", "wood", dark) translate([s*ox, 0, zt]) difference() { cylinder(d = 24, h = 14); translate([0, 0, -1]) cylinder(d = 11, h = 20); }
piece("bird post", "wood", dark) translate([0, 0, zt]) cylinder(d = 15, h = zb - zt - 8);
piece("bird", "wood", "#f7f5ef") translate([0, 0, zb]) { scale([1, 1, 0.9]) hull() { translate([0, -body*0.2, 4]) sphere(d = 42); translate([0, body*0.1, 0]) sphere(d = 34); translate([0, body*0.34, 4]) sphere(d = 12); } translate([0, -body*0.36, 14]) sphere(d = 34); hull() { translate([0, -body*0.36, 12]) sphere(d = 28); translate([0, -body*0.2, 4]) sphere(d = 34); } }
piece("beak", "wood", "#ff9a2f") translate([0, -body*0.36 - 15, 12 + zb]) rotate([90, 0, 0]) cylinder(d1 = 13, d2 = 2, h = 26);
for (s = [-1, 1]) piece("eye", "bought", "#17181a") translate([s*14, -body*0.36 - 8, zb + 20]) sphere(d = 7);
piece("tail", "plywood", blue) translate([0, body*0.3, zb + 3]) linear_extrude(4) polygon([[-6, 0], [6, 0], [30, 66], [12, 56], [0, 70], [-12, 56], [-30, 66]]);
for (s = [-1, 1]) opens([s*15, 0, zb + 6], [0, 1, 0], by = s*22) piece("wing", "plywood", blue) translate([s*15, 0, zb + 6]) rotate([0, -s*8, 0]) translate([0, -8, 0]) linear_extrude(4) mirror([s < 0 ? 1 : 0, 0]) polygon([[0, -30], [span*0.2, -40], [span*0.36, -20], [span*0.46, 22], [span*0.38, 14], [span*0.34, 36], [span*0.26, 24], [span*0.2, 44], [span*0.12, 30], [0, 34]]);
