// Pinwheel
// also: whirligig, toy windmill, paper windmill, wind spinner
// Four paper blades, each curled over to the middle and held by one pin. Blow on it, and it spins on the end of its stick.
place("hand");
across = 220;     // how wide the wheel is
stick = 380;      // how long the stick is
blades = 4;       // how many blades there are
curl = 30;        // how far the blades curl up
dowel = 10;       // how thick the stick is
z0 = stick - 18; r = across/2; y0 = -dowel/2; col = ["#e4472e", "#f5c32c", "#2f8fc4", "#3f9f58", "#8a4fa0", "#f58a2c"];
piece("stick", "wood", "#e2c08d") cylinder(d = dowel, h = stick);
piece("back bead", "bought", "#f7f3e6") translate([0, y0, z0]) rotate([90, 0, 0]) difference() { cylinder(d = 12, h = 8); cylinder(d = 2, h = 20, center = true); }
piece("pin", "bought", "#c9ced3") translate([0, y0 + dowel, z0]) rotate([90, 0, 0]) { cylinder(d = 2, h = dowel + 12 + curl + 6); translate([0, 0, dowel + 10 + curl + 5]) sphere(d = 11, $fn = 16); }
turns([0, 0, z0], [0, 1, 0]) translate([0, y0 - 8, z0]) rotate([90, 0, 0]) {
  piece("middle disc", "card", "#f7f3e6") difference() { cylinder(d = 40, h = 2); cylinder(d = 2, h = 9, center = true); }
  for (i = [0 : blades - 1]) piece("blade", "card", col[i % 6]) rotate(i*360/blades) translate([0, 0, 2]) {
    difference() { linear_extrude(1) polygon([[0, 0], [r*0.98, 0], [r*0.72, r*0.72*tan(180/blades)]]); cylinder(d = 2, h = 9, center = true); }
    for (k = [0 : 6]) hull() for (j = [k, k + 1]) { a = j*180/7; for (t = [0, 1]) translate([r*(t == 0 ? 0.98 - 0.98*(1 - cos(a))/2 : 0.72 - 0.72*(1 - cos(a))/2), t == 0 ? 0 : r*0.72*tan(180/blades)*(1 + cos(a))/2, 0.5 + curl*sin(a)*(t == 0 ? 0.1 : 1) + curl*0.5*(1 - cos(a))/2]) cube(1, center = true); } }
  piece("front bead", "bought", "#e4472e") translate([0, 0, curl*0.5 + 4]) difference() { cylinder(d = 14, h = curl*0.5); cylinder(d = 2, h = 99, center = true); } }
