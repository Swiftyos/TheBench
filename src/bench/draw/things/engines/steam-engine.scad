// Steam engine
// also: model steam engine, live steam engine, mill engine, toy steam engine
// Steam, or air from a small pump, pushes a piston to and fro, and a rod and crank turn that into a spinning flywheel. The boiler is a bought one with a safety valve.
place("desk");
width = 460;      // how wide the base is
depth = 270;      // how deep the base is
wheel = 150;      // how wide the flywheel is
spokes = 6;       // how many spokes the flywheel has
stroke = 44;      // how far the piston moves
boiler = 84;      // how wide the boiler is
funnel = 190;     // how high the chimney is
base = 22; zs = base + wheel/2 + 14; ye = -depth*0.16; xs = width*0.27; cr = stroke/2; rod = 112; pin = [xs - cr*cos(55), zs + cr*sin(55)]; cx = pin[0] - sqrt(rod*rod - pow(cr*sin(55), 2)); xb = cx - stroke - 20; yf = ye - 46; yb = depth*0.22; bl = width*0.56; zb = base + 74 + boiler/2; bx = -width*0.14; brass = "#d9a53a"; green = "#2f6b4f"; red = "#c8312a";
piece("base", "hardwood", "#7a4a2a") linear_extrude(base) offset(8) square([width - 16, depth - 16], center = true);
turns([xs, ye, zs], [0, 1, 0]) translate([xs, 0, zs]) rotate([90, 0, 0]) {
  piece("shaft", "steel", "#c9ccd0") translate([0, 0, -ye - 1]) cylinder(d = 12, h = 74);
  piece("crank disc", "steel", "#8d9298") translate([0, 0, -ye - 9]) hull() { cylinder(d = 34, h = 8); rotate(125) translate([cr, 0, 0]) cylinder(d = 20, h = 8); }
  piece("flywheel", "steel", red) translate([0, 0, -yf - 11]) { linear_extrude(22) difference() { circle(d = wheel); circle(d = wheel - 26); } cylinder(d = 34, h = 26); translate([0, 0, 5]) linear_extrude(12) for (i = [0 : spokes - 1]) rotate(i*360/spokes) translate([0, -5]) square([wheel/2 - 6, 10]); }
}
for (y = [ye - 24, yf - 28]) piece("bearing block", "hardwood", green) translate([xs, y, base]) rotate([90, 0, 0]) linear_extrude(14, center = true) polygon([[-32, 0], [32, 0], [14, zs - base + 12], [-14, zs - base + 12]]);
slides([1, 0, 0], by = stroke*0.3) translate([0, ye, 0]) {
  piece("connecting rod", "steel", "#c9ccd0") translate([0, 18, 0]) rotate([90, 0, 0]) linear_extrude(8) { hull() { translate([cx, zs]) circle(d = 12); translate(pin) circle(d = 12); } translate([cx, zs]) circle(d = 20); translate(pin) circle(d = 24); }
  piece("crosshead", "bought", brass) translate([cx, 5, zs]) { cube([26, 10, 28], center = true); rotate([-90, 0, 0]) cylinder(d = 8, h = 14); }
  piece("piston rod", "steel", "#c9ccd0") translate([xb - 20, 5, zs]) rotate([0, 90, 0]) cylinder(d = 8, h = cx - xb + 16);
}
piece("guide", "bought", green) translate([cx + stroke*0.1, ye + 5, zs]) for (s = [-1, 1]) translate([0, 0, s*18.5]) cube([stroke + 60, 14, 8], center = true);
piece("guide stand", "hardwood", green) translate([cx + stroke*0.1, ye + 5, base]) translate([-10, -20, 0]) cube([20, 40, zs - base - 22]);
piece("steam cylinder", "bought", brass) translate([xb - 2, ye + 5, zs]) { rotate([0, -90, 0]) { for (z = [0, stroke + 34]) translate([0, 0, z]) cylinder(d = 54, h = 8); cylinder(d = 42, h = stroke + 36); } translate([-stroke/2 - 21, 0, 24]) cube([stroke + 10, 30, 18], center = true); translate([-stroke/2 - 41, -26, base - zs]) cube([40, 52, zs - base - 16]); }
piece("boiler stand", "steel", "#33373d") translate([bx, yb, base]) difference() { translate([-bl*0.46, -boiler*0.55, 0]) cube([bl*0.92, boiler*1.1, 74 + boiler*0.3]); translate([-bl*0.46 + 2, -boiler*0.55 + 2, -1]) cube([bl*0.92 - 4, boiler*1.1 - 4, 74 + boiler*0.3 + 9]); for (i = [-3 : 3]) translate([i*bl*0.11, -boiler*0.5, 30]) cube([10, 40, 34], center = true); }
piece("boiler", "bought", "#c97a45") translate([bx, yb, zb]) rotate([0, 90, 0]) { cylinder(d = boiler, h = bl, center = true); for (z = [-0.5, 0.5]) translate([0, 0, z*bl]) sphere(d = boiler*0.5); for (z = [-0.42, 0.42]) translate([0, 0, z*bl]) cylinder(d = boiler + 4, h = 6, center = true); }
piece("chimney", "steel", "#33373d") translate([bx - bl*0.32, yb, zb + boiler/2 - 6]) rotate_extrude() polygon([[13.5, 0], [15, 0], [15, funnel - 12], [22, funnel], [20.5, funnel], [13.5, funnel - 12]]);
piece("safety valve", "bought", brass) translate([bx, yb, zb + boiler/2 - 4]) { cylinder(d = 14, h = 22); translate([0, 0, 22]) cylinder(d = 22, h = 6); }
piece("pressure gauge", "bought", "#f7f5ef") translate([bx + bl*0.24, yb, zb + boiler/2 - 4]) { cylinder(d = 8, h = 20); translate([0, 8, 34]) rotate([90, 0, 0]) cylinder(d = 36, h = 14); }
piece("steam pipe", "copper", "#c97a45") for (p = [[[bx - bl*0.12, yb, zb + boiler/2 - 2], [bx - bl*0.12, yb, zb + boiler/2 + 26]], [[bx - bl*0.12, yb, zb + boiler/2 + 26], [xb - 23 - stroke/2, ye + 5, zb + boiler/2 + 26]], [[xb - 23 - stroke/2, ye + 5, zb + boiler/2 + 26], [xb - 23 - stroke/2, ye + 5, zs + 32]]]) hull() for (q = p) translate(q) sphere(d = 8);
