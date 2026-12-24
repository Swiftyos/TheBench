// Laptop stand
// also: laptop riser, notebook stand, laptop holder, computer stand
// Two plywood sides and two bars slot together without screws. The laptop leans back on them and air gets underneath.
place("desk");
width = 260;      // how wide it is
depth = 240;      // how deep it is
back = 150;       // how high the back is
front = 55;       // how high the front is
board = 12;       // how thick the plywood is
lip = 14;         // how high the lip at the front is
laptop = 330;     // how wide the laptop is
holds(4, "a laptop", "side");
a = atan((back - front)/depth); f = -depth/2; lx = width/2 - 25; t = 7; ld = laptop*0.68; rest = [f + 12, front];
module prof() difference() {
  offset(6) offset(-6) polygon([[f, 0], [f + 46, 0], [f + 70, front*0.42], [-f - 80, back*0.42], [-f - 50, 0], [-f, 0], [-f, back - 12*tan(a)], [f + 12, front], [f + 12 - lip*sin(a), front + lip*cos(a)], [f - 8 - lip*sin(a), front + lip*cos(a) - 7], [f - 8, front*0.6]]);
}
for (s = [-1, 1]) piece("side", "plywood", "#e2b877") difference() { translate([s*lx, 0, 0]) rotate([90, 0, 90]) linear_extrude(board, center = true) prof(); for (p = [[f + 62, front*0.52], [-f - 40, back*0.42]]) translate([s*lx, p[0], p[1] - 0.1]) cube([board + 2, board, 60], center = false); }
module bar(y, z, h) piece("cross bar", "plywood", "#3f7f8c") translate([0, y, z]) rotate([90, 0, 0]) linear_extrude(board, center = true) offset(5) offset(-5) square([2*lx + board + 30, h], center = true);
bar(f + 40, front*0.58, 34); bar(-f - 32, back*0.5, 44);
translate([0, rest[0], rest[1]]) rotate([a, 0, 0]) { ang = 112;
  piece("loose laptop", "bought", "#b9c1c6") translate([0, ld/2 + 0.4, t]) linear_extrude(2*t, center = true) offset(12) square([laptop - 24, ld - 24], center = true);
  piece("keys", "bought", "#33383d") translate([0, ld*0.62, 2*t]) cube([laptop*0.86, ld*0.42, 1.4], center = true); piece("touch pad", "bought", "#9aa3a9") translate([0, ld*0.2, 2*t]) cube([laptop*0.34, ld*0.26, 1.2], center = true);
  translate([0, ld - 3, 2*t + 0.2]) rotate([-ang, 0, 0]) { piece("laptop screen", "bought", "#b9c1c6") translate([0, -ld/2, 3]) linear_extrude(6, center = true) offset(12) square([laptop - 24, ld - 24], center = true); piece("picture on the screen", "bought", "#5fb0c9") translate([0, -ld/2, -0.6]) cube([laptop - 20, ld - 22, 1.2], center = true); } }
