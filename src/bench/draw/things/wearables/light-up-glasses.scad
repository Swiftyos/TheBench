// Light-up glasses
// also: LED glasses, party glasses, glowing glasses, disco glasses, rave glasses
// Round rims of light for a party. A battery sits in one arm, and the button on the other changes the pattern. The arms fold flat.
place("body");
width = 150;      // how wide the glasses are
rim = 58;         // how big the rims are
front = 7;        // how thick the front is
arm = 140;        // how long the arms are
bar = 17;         // how high the arms are
nose = 15;        // how far apart the rims are
wall = 2; b = max(bar, 16); xs = (rim + nose)/2; w = max(width, 2*xs + rim + 14); z = rim/2 + 8; za = z + rim*0.16;
module flat(d) rotate([90, 0, 0]) linear_extrude(d) children();
piece("frame", "printed plastic", "#26282c") translate([0, front, z]) difference() {
  flat(front) { for (s = [-1, 1]) translate([s*xs, 0]) difference() { circle(d = rim + 12, $fn = 48); circle(d = rim - 8, $fn = 48); } difference() { translate([0, rim*0.2]) square([nose + 14, 14], center = true); for (s = [-1, 1]) translate([s*xs, 0]) circle(d = rim, $fn = 48); }
    for (s = [-1, 1]) translate([s*(w/2 + xs + rim/2)/2, rim*0.16]) square([w/2 - xs - rim/2 + 6, b], center = true); }
  for (s = [-1, 1]) translate([s*xs, -front + 3, 0]) flat(9) difference() { circle(d = rim + 6, $fn = 48); circle(d = rim - 2, $fn = 48); } }
for (s = [-1, 1]) { piece("LED strip", "bought", s < 0 ? "#ff5ac8" : "#46d7ff") translate([s*xs, 3, z]) flat(4) difference() { circle(d = rim + 6, $fn = 48); circle(d = rim - 2, $fn = 48); }
  piece("lens", "clear plastic", "#4a4f5c") translate([s*xs, front - 1, z]) flat(3) circle(d = rim - 8, $fn = 48);
  opens([s*(w/2 - 5), front, za], [0, 0, 1], by = s*84) translate([s*(w/2 - 6), front, za]) {
    piece("arm", "printed plastic", s < 0 ? "#ff5ac8" : "#46d7ff") { difference() { translate([-6, 0, -b/2]) cube([12, 62, b]); translate([s < 0 ? -4 : -9, wall, -b/2 + wall]) cube([13, 58, b - 2*wall]); }
      hull() { translate([s*3.4, 62, 0]) cube([5, 2, b*0.8], center = true); translate([s*3.4, arm*0.76, 0]) cube([5, 8, b*0.5], center = true); } hull() { translate([s*3.4, arm*0.76, 0]) cube([5, 8, b*0.5], center = true); translate([s*3.4, arm, -26]) rotate([0, 90, 0]) cylinder(d = 9, h = 5, center = true); } }
    piece("arm cover", "printed plastic", "#26282c") translate([-s*7, 31, 0]) cube([2, 62, b], center = true);
    if (s > 0) piece("battery pack", "bought", "#3d6fb5") translate([0.5, 28, 0]) cube([7, 44, b - 2*wall - 1], center = true);
    else { piece("control board", "bought", "#1f6f4a") translate([-0.5, 34, 0]) cube([6, 40, b - 2*wall - 1], center = true); }
    if (s < 0) piece("button", "bought", "#ffc53d") translate([-6, 20, 0]) rotate([0, -90, 0]) { translate([0, 0, -2.4]) cylinder(d = 7, h = 4.4); cylinder(d = 10, h = 1); } } }
for (s = [-1, 1]) piece("nose pad", "rubber", "#f5f2ea") translate([s*(nose/2 - 2.4 + rim*0.03), front, z - rim*0.14]) rotate([-90, 0, 0]) cylinder(d = 7, h = 6);
