// Companion robot
// also: pet robot, desk robot, friendly robot, robot friend, emotional robot, desk pet
// A small round friend for your desk. It turns its head to whoever talks, shows how it feels with its eyes, and flaps its wings when you stroke it.
place("desk");
width = 150;      // how wide it is
high = 200;       // how high it is
face = 104;       // how wide its face is
wing = 92;        // how long its wings are
ear = 46;         // how high its ears are
wall = 2.6;       // how thick the shell is
white = "#f7f4ec"; mint = "#5fd0b8"; dark = "#14181d"; peach = "#ff9a7a"; lit = "#7fe9ff"; steel = "#c9ccd0"; R = width/2; zs = 16; zc = zs + high*0.46; H = high - zs; cut = zs + H*0.44;
module egg(o) translate([0, 0, zs]) rotate_extrude() polygon(concat([[0, o]], [for (i = [0 : 24]) let (t = -90 + i*7.5, k = sin(t)) [max(0, (R - o)*cos(t)*(1 - 0.13*k)), H/2 + (H/2 - o)*k]], [[0, H - o]]));
module below(z) translate([0, 0, z - 500]) cube(1000, center = true);
module above(z) translate([0, 0, z + 500]) cube(1000, center = true);
module faceplate(g) translate([0, -R, cut + H*0.23]) rotate([90, 0, 0]) linear_extrude(400, center = true) offset(22 + g) square([face - 44, H*0.34 - 44], center = true);
module front(y) translate([0, y - 500, 0]) cube(1000, center = true);
piece("base ring", "rubber", dark) difference() { cylinder(d = width*0.62, h = zs + 4); translate([0, 0, -1]) cylinder(d = width*0.62 - 12, h = 40); egg(0); }
piece("body", "printed plastic", mint) difference() { egg(0); egg(wall); above(cut - 2); }
piece("shelf", "printed plastic", mint) intersection() { egg(wall); translate([0, 0, zs + H*0.14]) cube([400, 400, 3], center = true); }
piece("belly", "printed plastic", white) intersection() { difference() { egg(-1.6); egg(0); above(cut - 6); } translate([0, -R, zs + H*0.24]) scale([1, 1.4, 1]) sphere(d = H*0.34); }
piece("neck plate", "printed plastic", dark) intersection() { egg(wall); translate([0, 0, cut - 3]) cube([400, 400, 4], center = true); }
turns([0, 0, cut], [0, 0, 1]) {
  piece("head", "printed plastic", white) difference() { egg(0); egg(wall); below(cut); intersection() { faceplate(0); front(0); } }
  piece("face", "printed plastic", dark) intersection() { difference() { egg(0.2); egg(3); } faceplate(-0.3); front(0); }
  for (s = [-1, 1]) {
    piece("LED eye", "bought", lit) intersection() { difference() { egg(-0.8); egg(0.3); } translate([s*face*0.22, -R, cut + H*0.25]) rotate([90, 0, 0]) linear_extrude(400, center = true) difference() { scale([1, 1.25]) circle(d = face*0.2); translate([-s*3, -face*0.2]) scale([1, 0.7]) circle(d = face*0.24); } front(0); }
    piece("cheek", "paper", peach) intersection() { difference() { egg(-0.7); egg(0.2); } translate([s*face*0.33, -R, cut + H*0.14]) rotate([90, 0, 0]) cylinder(d = face*0.13, h = 400, center = true); front(0); }
    piece("ear", "printed plastic", mint) translate([s*R*0.42, 4, zs + H*0.86]) rotate([0, s*20, 0]) difference() { hull() { cylinder(d = 34, h = 10); translate([0, 0, ear - 4]) sphere(d = 13); } translate([0, -15, 14]) hull() { sphere(d = 13); translate([0, 6, ear*0.44]) sphere(d = 5); } } }
  piece("touch sensor", "bought", steel) translate([0, 0, zs + H - 5]) cylinder(d = 26, h = 6.4);
  piece("camera", "bought", dark) intersection() { translate([0, -R, cut + H*0.36]) rotate([90, 0, 0]) cylinder(d = 10, h = 400, center = true); difference() { egg(-0.6); egg(14); } front(0); }
}
for (s = [-1, 1]) opens([s*(R + 2), 0, zs + H*0.36], [0, 1, 0], by = s*35) { piece("wing", "printed plastic", white) translate([s*(R + 3), 0, zs + H*0.36]) rotate([90, 0, s*90]) rotate([-12, 0, 0]) linear_extrude(7) hull() { circle(d = 40); translate([0, 34 - wing]) scale([0.6, 1]) circle(d = 40); }
  piece("wing pin", "steel", steel) translate([s*(R - 14), 0, zs + H*0.36]) rotate([0, s*90, 0]) cylinder(d = 6, h = 22); }
for (s = [-1, 1]) piece("servo", "bought", "#2f7fc4") translate([s*(R - 34), 0, zs + H*0.14 + 16]) cube([23, 12, 29], center = true);
piece("servo", "bought", "#2f7fc4") translate([0, 0, cut - 19.5]) { cube([23, 12, 29], center = true); cylinder(d = 8, h = 21); }
piece("battery pack", "bought", "#ffb21f") translate([0, 34, zs + H*0.14 + 13]) cube([62, 24, 23], center = true);
piece("microcontroller board", "bought", "#1f7a55") translate([0, 0, zs + H*0.14 + 5.5]) cube([21, 51, 8], center = true);
piece("speaker", "bought", dark) translate([0, -R*0.62, zs + H*0.14 + 22]) rotate([90, 0, 0]) cylinder(d = 40, h = 14);
piece("USB socket", "bought", steel) translate([0, R*0.78, zs + H*0.14 + 4]) cube([9, 16, 5], center = true);
