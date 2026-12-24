// Cat laser toy
// also: cat toy, laser pointer toy, automatic cat toy, laser cat teaser, pet laser toy
// Two small motors turn and nod the head, so the red dot from its nose dances over the floor for the cat to chase. It stops by itself after ten minutes.
place("desk");
head = 88;        // how wide the head is
ears = 34;        // how high the ears are
base = 104;       // how wide the base is
base_height = 46; // how high the base is
wall = 2.4;       // how thick the walls are
nod = 12;         // how far the head looks down, degrees
D = max(head, 84); B = max(base, 100); bh = max(base_height, 44); zn = bh + 30; zh = zn + D*0.46; r = D/2;
piece("base", "printed plastic", "#2b3a55") difference() { cylinder(d1 = B, d2 = B - 14, h = bh - 3, $fn = 48); translate([0, 0, wall]) cylinder(d1 = B - 2*wall, d2 = B - 14 - 2*wall, h = bh, $fn = 48); }
piece("lid", "printed plastic", "#f5f2ea") translate([0, 0, bh - 3]) cylinder(d = B - 14, h = 3, $fn = 48);
piece("servo", "bought", "#3d6fb5") translate([0, 0, bh - 3 - 14]) { cube([40, 20, 28], center = true); cylinder(d = 10, h = 14 + 3 + 4); }
turns([0, 0, 0], [0, 0, 1]) { piece("neck", "printed plastic", "#ff9a3d") translate([0, 0, bh]) difference() { union() { cylinder(d = 46, h = 5); for (s = [-1, 1]) hull() { translate([s*(r + 5), 0, zh - bh]) rotate([0, 90, 0]) cylinder(d = 22, h = 5, center = true); translate([s*20, 0, 2.5]) cube([8, 30, 5], center = true); } } translate([0, 0, -1]) cylinder(d = 10, h = 5); translate([0, 0, zh - bh]) sphere(r = r + 1.5, $fn = 40); }
  turns([0, 0, zh], [1, 0, 0]) translate([0, 0, zh]) rotate([nod, 0, 0]) {
    piece("face", "printed plastic", "#ff9a3d") { difference() { intersection() { sphere(r = r, $fn = 48); translate([0, -200, 0]) cube(400, center = true); } sphere(r = r - wall, $fn = 48); }
      for (s = [-1, 1]) rotate([0, s*36, 0]) translate([0, -2, r - 4]) hull() { translate([0, 0, 0]) scale([1, 0.32, 1]) cylinder(d = 38, h = 1); translate([s*3, 0, ears]) sphere(d = 5); } }
    piece("back of the head", "printed plastic", "#ff9a3d") difference() { intersection() { sphere(r = r, $fn = 48); translate([0, 200, 0]) cube(400, center = true); } sphere(r = r - wall, $fn = 48); for (i = [-2 : 2]) translate([i*9, r, 0]) cube([4, 60, 26], center = true); }
    for (s = [-1, 1]) piece("inner ear", "printed plastic", "#ffc9d6") rotate([0, s*36, 0]) translate([0, -8.6, r]) rotate([4, 0, 0]) linear_extrude(ears*0.62, scale = 0.12) square([20, 1.6], center = true);
    for (s = [-1, 1]) piece("eye", "bought", "#7cf08a") rotate([-16, 0, 0]) rotate(s*25) translate([0, -r + 1, 0]) scale([1, 0.5, 1.15]) sphere(d = 18);
    for (s = [-1, 1]) piece("pupil", "bought", "#1b1c20") rotate([-16, 0, 0]) rotate(s*25) translate([0, -r - 3.2, 0]) scale([0.45, 0.4, 1]) sphere(d = 13);
    piece("laser module", "bought", "#ff3b30") rotate([90, 0, 0]) translate([0, -5, 0]) { translate([0, 0, r - 26]) cylinder(d = 12, h = 27); translate([0, 0, r + 1]) cylinder(d = 16, h = 3); }
    for (s = [-1, 1]) piece("whiskers", "bought", "#f5f2ea") for (k = [-1, 0, 1]) rotate(s*17) translate([s*4, -r - 0.4, -14]) rotate([0, 90 - s*90 + s*k*13, s*14]) translate([0, 0, 0]) rotate([0, 90, 0]) cylinder(d = 1.8, h = 34);
    piece("nod servo", "bought", "#3d6fb5") translate([r - 14, 0, 0]) { cube([24, 23, 12], center = true); rotate([0, 90, 0]) cylinder(d = 7, h = 21); }
    piece("nod pin", "bought", "#8a8d90") translate([-r - 8, 0, 0]) rotate([0, 90, 0]) cylinder(d = 7, h = 18);
  } }
piece("microcontroller board", "bought", "#1f6f4a") translate([0, 26, wall + 4]) cube([51, 21, 8], center = true);
piece("USB socket", "bought", "#8a8d90") translate([0, B/2 - 7, wall + 5]) cube([9, 10, 4], center = true);
piece("button", "bought", "#ff7a3d") translate([0, -B/2 + 3.6, bh*0.5]) rotate([90 - 7, 0, 0]) { translate([0, 0, -8]) cylinder(d = 11, h = 9); cylinder(d = 16, h = 2.6); }
