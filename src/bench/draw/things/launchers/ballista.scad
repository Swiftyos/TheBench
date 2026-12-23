// Ballista
// also: giant crossbow model, siege crossbow, bolt thrower, desk ballista
// Two arms sit in bundles of twisted rope, like a bow cut in half. Wind the string back along the groove, lay a foam-tipped dart in front of it and pull the catch.
place("desk");
length = 460;     // how long the slide is
span = 420;       // how far apart the arm tips are
tall = 210;       // how high it stands
tilt = 14;        // how far the front points up, degrees
frame = 130;      // how high the rope frames are
wood = 18;        // how thick the wood is
dart = 300;       // how long the dart is
hb = 60; oak = "#b9803f"; pine = "#dcb57e"; dark = "#6b4226"; red = "#d5382c"; ax = 74; arm = span/2 - ax; pull = 100; yf = -length*0.36;
for (a = [90, 215, 325]) piece("leg", "wood", oak) rotate(a - 180) rotate([90, 0, 90]) linear_extrude(wood, center = true) polygon([[16, tall - 22], [16, tall - 70], [tall*0.86, 0], [tall*0.86 + 34, 0], [40, tall - 22]]);
piece("post", "wood", dark) translate([0, 0, 40]) cylinder(d = 40, h = tall - 40);
turns([0, 0, tall], [0, 0, 1]) piece("swivel", "wood", oak) difference() { translate([0, 0, tall + 26]) cube([hb + 2*wood, 90, 52], center = true); translate([0, 0, tall + 40]) cube([hb, 100, 50], center = true); }
translate([0, 0, tall + 48]) rotate([-tilt, 0, 0]) {
  piece("slide", "wood", pine) difference() { translate([0, length*0.08, 0]) cube([hb - 1, length, 34], center = true); translate([0, 0, 17]) rotate([90, 0, 0]) cylinder(d = 16, h = 2000, center = true); }
  for (s = [-1, 1]) translate([s*ax, yf, 17]) {
    for (z = [-1, 1]) piece("frame plate", "wood", oak) translate([-s*10, 0, z*(frame/2 - wood/2) + 10]) linear_extrude(wood, center = true) difference() { offset(8) square([ax + 24, 54], center = true); translate([s*10, 0]) circle(d = 34); }
    piece("frame post", "wood", dark) translate([s*36 - s*8, 0, 10]) cube([wood, 54, frame - 2*wood], center = true);
    piece("twisted rope", "rope", "#efe0b8") translate([0, 0, 10]) linear_extrude(frame + 6, center = true, twist = 420) for (a = [0 : 60 : 300]) rotate(a) translate([9.5, 0]) circle(d = 10, $fn = 10);
    piece("rope cap", "steel", "#6b7078") for (z = [-1, 1]) translate([0, 0, 10 + z*(frame/2 + 5)]) cylinder(d = 44, h = 4, center = true);
    piece("arm", "hardwood", red) translate([s*14, 0, 10]) rotate(s*24) translate([s < 0 ? -arm : 0, 0, 0]) hull() { translate([s < 0 ? arm - 10 : 10, 0, 0]) cube([20, 20, 24], center = true); translate([s < 0 ? 6 : arm - 6, 0, 0]) cube([12, 12, 14], center = true); }
  }
  piece("front bar", "wood", dark) translate([0, yf - 36, 10 + 17]) difference() { cube([2*ax + 40, wood, 44], center = true); translate([0, 0, -8]) cube([40, 99, 60], center = true); }
  tx = ax + 14 + (arm - 6)*cos(24); ty = yf + (arm - 6)*sin(24);
  piece("bow string", "rope", "#26282c") for (s = [-1, 1]) hull() { translate([s*tx, ty, 27]) sphere(d = 4); translate([0, ty + pull, 27]) sphere(d = 4); }
  piece("dart", "wood", pine) translate([0, ty + pull - 3, 20]) rotate([90, 0, 0]) cylinder(d = 8, h = dart);
  for (a = [0, 120, 240]) piece("dart feather", "card", red) translate([0, ty + pull - 34, 20]) rotate([0, a + 60, 0]) translate([10, 0, 0]) cube([14, 50, 1], center = true);
  piece("foam tip", "foam", "#f2c230") translate([0, ty + pull - dart, 20]) rotate([90, 0, 0]) { cylinder(d = 24, h = 26); translate([0, 0, 26]) scale([1, 1, 0.8]) sphere(d = 24); }
  piece("catch", "wood", dark) translate([0, ty + pull + 26, 34]) cube([26, 48, 34], center = true);
  turns([0, length*0.5, 0], [1, 0, 0]) translate([0, length*0.5, 0]) rotate([0, 90, 0]) { piece("winding drum", "wood", dark) cylinder(d = 18, h = hb + 70, center = true); for (s = [-1, 1]) piece("winding handle", "wood", pine) translate([0, 0, s*(hb/2 + 24)]) rotate([90, 0, 45]) cylinder(d = 10, h = 110, center = true); }
}
