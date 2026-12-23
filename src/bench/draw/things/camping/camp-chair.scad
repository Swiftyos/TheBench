// Camp chair
// also: camping chair, folding camp chair, outdoor folding chair, festival chair, fishing chair
// Two pairs of crossed tubes with a cloth seat and back hung between them. It folds flat where the tubes cross, and holds a cup.
place("outside");
width = 540;      // how wide it is
seat = 420;       // how high the seat is at the front
back = 860;       // how high the back is
deep = 460;       // how deep the seat is
arm = 620;        // how high the arms are
tube = 25;        // how thick the tubes are
holds(110, "a person", "seat cloth");
w = width/2; f = -deep/2; b = deep/2; c = "#2f6f9a"; g = "#4a4f55"; foot = tube/2;
A0 = [w, f - 10, foot]; A1 = [w, b + 110, back]; B0 = [w - tube, b + 90, foot]; B1 = [w - tube, f, seat];
function on(p, q, z) = p + (q - p)*(z - p[2])/(q[2] - p[2]);
sb = on(A0, A1, seat - 45); ab = on(A0, A1, arm);
module rod(n, p, q) { v = q - p; piece(n, "aluminium", g) translate(p) rotate([0, acos(v[2]/norm(v)), atan2(v[1], v[0])]) difference() { cylinder(d = tube, h = norm(v)); translate([0, 0, -1]) cylinder(d = tube - 3, h = norm(v) + 2); } }
module sheet(pts, wide, t) { n = len(pts) - 1; rotate([90, 0, 90]) linear_extrude(wide, center = true) polygon(concat(pts, [for (i = [n : -1 : 0]) pts[i] + [0, t]])); }
for (s = [-1, 1]) mirror([s < 0 ? 1 : 0, 0, 0]) { rod("long leg", A0, A1); rod("short leg", B0, B1);
  piece("pivot bolt", "bought", "#c9ced3") translate([w - tube - 15, 0, 0]) { t = (B0[1] - A0[1])/((A1[1] - A0[1])/(A1[2] - A0[2]) - (B1[1] - B0[1])/(B1[2] - B0[2])); translate([0, on(A0, A1, foot + t)[1], foot + t]) rotate([0, 90, 0]) cylinder(d = 8, h = tube*2 + 6); }
  piece("arm strap", "cloth", c) translate([w, 0, 0]) rotate([90, 0, 90]) linear_extrude(60, center = true) polygon([[f - 12, arm - 26], [ab[1], arm], [ab[1], arm + 4], [f - 12, arm - 22]]);
  rod("arm post", [w, f, seat + 0], [w, f, arm - 24]); }
rod("front bar", [-w - 12, f, seat], [w + 12, f, seat]); rod("seat bar", [-w + 12, sb[1], sb[2]], [w - 12, sb[1], sb[2]]); rod("top bar", [-w + 12, A1[1] - 8, back - 14], [w - 12, A1[1] - 8, back - 14]);
rod("back foot bar", [-w + tube*1.5, B0[1], foot], [w - tube*1.5, B0[1], foot]); rod("front foot bar", [-w + 12, A0[1], foot], [w - 12, A0[1], foot]);
piece("seat cloth", "cloth", c) sheet([for (i = [0 : 10]) let (u = i/10) [f + (sb[1] - f)*u, seat + tube/2 + (sb[2] - seat)*u - 150*u*(1 - u)]], width - 3*tube, 4);
piece("back cloth", "cloth", c) rotate([90, 0, 90]) linear_extrude(width - 3*tube, center = true) polygon([[ab[1] - 90, arm - 110], [A1[1] - 24, back + 6], [A1[1] - 20, back + 6], [ab[1] - 86, arm - 110]]);
piece("cup holder", "cloth", "#f2a65a") translate([-w - 50, f + 60, arm - 90]) difference() { cylinder(d1 = 74, d2 = 86, h = 80); translate([0, 0, 4]) cylinder(d1 = 68, d2 = 80, h = 80); }
