// Toy plane
// also: wooden plane, toy aeroplane, toy airplane, wooden biplane
// A wooden biplane to swoop round the room. The propeller spins, the wheels roll, and a wooden pilot sits in the middle.
place("floor");
long = 250;       // how long the plane is
span = 290;       // how wide the wings are
chord = 64;       // how deep each wing is, front to back
gap = 84;         // how far apart the two wings are
wheel = 42;       // how big the wheels are
body = 44;        // how thick the body is
wing = 9;         // how thick the wings are
L = long/2; zb = wheel + 22; yw = -long*0.2; za = wheel/2; h = body; w = body/2; red = "#e4452f"; cream = "#fbf0d8"; blue = "#2f7fd1"; yellow = "#ffcf3f";
module flat(t) rotate([90, 0, 90]) linear_extrude(t, center = true) children();
module wing_(z) translate([0, yw, z]) linear_extrude(wing) { square([span, chord], center = true); fillet(chord*0.42); }
piece("body", "hardwood", cream) { flat(body) { polygon([[-L, zb + 5], [-L + 12, zb], [0, zb], [L, zb + h*0.4], [L, zb + h*0.82], [L*0.55, zb + h*0.82], [L*0.1, zb + h], [-L, zb + h*0.94]]); fillet(5); }
  keep("top") polygon([[-w, -L], [w, -L], [w, 0], [w*0.42, L], [-w*0.42, L], [-w, 0]]); fillet(4);
  cut() translate([0, L*0.18, zb + h*0.45]) cylinder(d = 28, h = h); cut() translate([0, L - 18, 0]) cylinder(d = 12, h = zb + h*0.6); hole(8, [0, zb + h*0.48], from = "front", depth = 24); }
piece("lower wing", "plywood", red) wing_(zb - wing);
piece("upper wing", "plywood", red) wing_(zb + gap);
for (s = [-1, 1], k = [-1, 1]) piece("strut", "wood", "#d9b382") translate([s*span*0.34, yw + k*chord*0.27, zb]) cylinder(d = 8, h = gap);
for (s = [-1, 1]) piece("star", "plywood", yellow) translate([s*span*0.32, yw, zb + gap + wing]) linear_extrude(3) polygon([for (i = [0 : 9]) (i%2 ? 0.17 : 0.4)*chord*[-sin(i*36), -cos(i*36)]]);
piece("pilot", "wood", "#f2b98a") translate([0, L*0.18, zb + h*0.45]) { cylinder(d = 24, h = h*0.5); translate([0, 0, h*0.5 + 11]) sphere(d = 27); }
piece("flying helmet", "leather", "#8a4b2a") translate([0, L*0.18, zb + h*0.95 + 11]) difference() { sphere(d = 32); sphere(d = 27); translate([-20, -30, -40]) cube([40, 30, 44]); translate([0, 0, -26]) cube([60, 60, 40], center = true); }
piece("tailplane", "plywood", red) translate([0, L - 22, zb + h*0.82]) linear_extrude(6) { square([span*0.36, 40], center = true); fillet(14); }
piece("fin", "plywood", blue) translate([0, 0, zb + h*0.82 + 6]) flat(6) { polygon([[L - 40, 0], [L - 2, 0], [L + 4, h], [L - 16, h]]); fillet(5); }
piece("tail skid", "wood", "#d9b382") translate([0, L - 18, 0]) { cylinder(d = 12, h = zb + h*0.6); translate([0, 0, 9]) sphere(d = 18); }
yp = -L - 1; zp = zb + h*0.48; turns([0, yp, zp], [0, 1, 0]) translate([0, yp, zp]) rotate([90, 0, 0]) {
  piece("propeller", "plywood", yellow) linear_extrude(6) { for (s = [-1, 1]) hull() { circle(d = 16); translate([s*long*0.2, s*4]) circle(d = 22); } hole(8); }
  piece("spindle", "wood", "#d9b382") translate([0, 0, -21]) cylinder(d = 8, h = 34);
  piece("nose cone", "wood", blue) translate([0, 0, 6]) { cylinder(d1 = 28, d2 = 12, h = 18); fillet(5, "top"); cut() translate([0, 0, -1]) cylinder(d = 8, h = 8); }
}
for (s = [-1, 1]) piece("wheel leg", "plywood", blue) translate([s*(w - 2), 0, 0]) flat(9) { polygon([[yw - 22, zb - wing], [yw + 22, zb - wing], [yw + 9, za - 9], [yw - 9, za - 9]]); fillet(4); hole(9, [yw, za]); }
turns([0, yw, za], [1, 0, 0]) translate([0, yw, za]) rotate([0, 90, 0]) {
  piece("axle", "wood", "#d9b382") cylinder(d = 8, h = 2*w + 36, center = true);
  for (s = [-1, 1]) { piece("wheel", "hardwood", "#33373d") translate([0, 0, s*(w + 11)]) { cylinder(d = wheel, h = 14, center = true); fillet(3, "outline"); hole(8); } piece("hub cap", "plywood", yellow) translate([0, 0, s*(w + 20)]) cylinder(d = 18, h = 4, center = true); }
}
