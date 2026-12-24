// Security camera
// also: CCTV camera, surveillance camera, outdoor camera, bullet camera, watch camera
// It watches the garden day and night. When the light sensor says it's dark, a ring of lights we can't see shines on the scene. The hood keeps off rain and sun.
place("wall");
length = 164;     // how long the camera is
across = 84;      // how thick the camera is
wall = 3;         // how thick the walls are
arm = 36;         // how far it stands out from the wall
tilt = 6;         // how far it looks down, degrees
plate = 100;      // how big the plate on the wall is
D = max(across, 76); L = max(length, 146); yb = L*0.44; y1 = yb + arm; zp = plate/2; zc = zp + D/2 + 26;
module along(y) translate([0, y, 0]) rotate([90, 0, 0]) children();
piece("wall plate", "printed plastic", "#dfe3e6") translate([0, y1, zp]) rotate([90, 0, 0]) difference() { union() { cylinder(d = plate, h = 8, $fn = 48); translate([0, 0, 8]) cylinder(d1 = plate*0.8, d2 = 40, h = 10, $fn = 48); } for (a = [30 : 120 : 270]) rotate(a) translate([plate*0.43, 0, -1]) cylinder(d = 5, h = 30); }
piece("arm", "bought", "#8a8f96") { hull() { translate([0, y1 - 24, zp]) sphere(d = 24); translate([0, y1 - 14, zp]) sphere(d = 24); translate([0, 20, zp]) sphere(d = 24); } hull() { translate([0, 20, zp]) sphere(d = 24); translate([0, 6, zc - D/2 - 9]) sphere(d = 22); } translate([0, 6, zc - D/2 - 5]) rotate([tilt, 0, 0]) cylinder(d = 34, h = 9, center = true); }
translate([0, 0, zc]) rotate([tilt, 0, 0]) {
  piece("case", "printed plastic", "#fbf8f0") along(yb) difference() { cylinder(d = D, h = L, $fn = 48); translate([0, 0, wall]) cylinder(d = D - 2*wall, h = L, $fn = 48); }
  piece("hood", "printed plastic", "#2b3a55") along(yb - 14) difference() { cylinder(d = D + 6, h = L - 4, $fn = 48); translate([0, 0, -1]) cylinder(d = D, h = L + 20, $fn = 48); translate([-D, -2*D + D*0.16, -1]) cube([2*D, 2*D, 2*L]); }
  along(yb - L + 5) {
    piece("light plate", "printed plastic", "#23262b") translate([0, 0, -4]) difference() { cylinder(d = D - 2*wall, h = 4, $fn = 48); translate([0, 0, -1]) cylinder(d = 32, h = 9); }
    for (a = [0 : 45 : 315]) if (a != 270) piece("infrared LED", "bought", "#d8455a") rotate(a) translate([(D/2 - wall + 16)/2, 0, -9]) { cylinder(d = 8, h = 9); translate([0, 0, 9]) sphere(d = 8); }
    piece("light sensor", "bought", "#f5e6a0") translate([0, -(D/2 - wall + 16)/2, -9]) { cylinder(d = 7, h = 10); }
    piece("camera", "bought", "#3a4048") translate([0, 0, -30]) { translate([-19, -19, 0]) cube([38, 38, 9]); difference() { cylinder(d = 32, h = 32, $fn = 32); translate([0, 0, 27]) cylinder(d1 = 18, d2 = 27, h = 6); } }
    piece("lens", "bought", "#5aa0e0") translate([0, 0, -4]) scale([1, 1, 0.4]) sphere(d = 19);
    piece("shelf", "printed plastic", "#fbf8f0") translate([-D/2 + wall + 5, -D*0.22, -L + 12]) cube([D - 2*wall - 10, 4, L - 46]);
    piece("microcontroller board", "bought", "#1f6f4a") translate([-10.5, -D*0.22 + 4, -92]) cube([21, 8, 51]);
  }
  piece("power cable", "bought", "#26282c") hull() { translate([0, yb - 6, -D*0.24]) sphere(d = 8); translate([0, yb + 14, -D*0.24 - 6]) sphere(d = 8); }
}
