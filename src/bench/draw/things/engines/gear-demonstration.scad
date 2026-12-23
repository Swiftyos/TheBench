// Gear demonstration
// also: gear board, gear toy, gear wall, spinning gears, gear train model
// Turn the handle and every wheel goes round. Small gears spin faster than big ones, and each one turns the opposite way to its neighbour.
place("desk");
tooth = 6;        // how big the teeth are
first = 30;       // how many teeth the first gear has
second = 18;      // how many teeth the second gear has
third = 24;       // how many teeth the third gear has
fourth = 12;      // how many teeth the fourth gear has
thick = 12;       // how thick the gears are
board = 12;       // how thick the board is
n = [first, second, third, fourth]; col = ["#e8452f", "#ffc93c", "#2f7fc4", "#3f9a5a"]; dir = [18, -34, 58]; gap = 1.2;
function r(i) = n[i]*tooth/2;
function at(i) = i == 0 ? [0, 0] : at(i - 1) + (r(i - 1) + r(i) + gap)*[cos(dir[i - 1]), sin(dir[i - 1])];
function turned(i) = i == 0 ? 0 : let (d = dir[i - 1]) d + 180 + 180/n[i] - (turned(i - 1) - d)*n[i - 1]/n[i]*-1*-1;
left = -r(0) - tooth - 24; right = max([for (i = [0 : 3]) at(i)[0] + r(i)]) + tooth + 24; low = min([for (i = [0 : 3]) at(i)[1] - r(i)]) - tooth - 50; top = max([for (i = [0 : 3]) at(i)[1] + r(i)]) + tooth + 24; mid = (left + right)/2;
module gear(k) let (z = n[k], a = r(k) + tooth*0.9, b = r(k) - tooth*1.2, s = 90/z) polygon([for (i = [0 : z - 1], p = [[b, -s*1.25], [r(k), -s*0.95], [a, -s*0.42], [a, s*0.42], [r(k), s*0.95], [b, s*1.25]]) p[0]*[cos(i*360/z + p[1]), sin(i*360/z + p[1])]]);
translate([-mid, 0, -low]) {
  piece("board", "plywood", "#f0dcb4") translate([0, board, 0]) rotate([90, 0, 0]) linear_extrude(board) translate([left, low]) offset(16) translate([16, 16]) square([right - left - 32, top - low - 32]);
  for (i = [0 : 3]) let (p = at(i)) {
    piece("pin", "steel", "#c9ccd0") translate([p[0], board, p[1]]) rotate([90, 0, 0]) cylinder(d = 8, h = board + thick + 12);
    piece("spacer", "wood", "#8a5a33") translate([p[0], 0, p[1]]) rotate([90, 0, 0]) difference() { cylinder(d = 22, h = 4); translate([0, 0, -1]) cylinder(d = 8, h = 9); }
    turns([p[0], 0, p[1]], [0, 1, 0]) translate([p[0], -5, p[1]]) rotate([90, 0, 0]) rotate(turned(i)) {
      piece("gear", "plywood", col[i]) linear_extrude(thick) difference() { gear(i); circle(d = 8.6); if (n[i] > 15) for (a = [0 : 60 : 300]) rotate(a) translate([r(i)*0.55, 0]) circle(r = r(i)*0.19); }
      if (i == 0) piece("handle", "wood", "#26282c") translate([r(0)*0.8 - 6, 0, thick - 6]) rotate(0) { cylinder(d = 12, h = 12); translate([0, 0, 6]) cylinder(d1 = 20, d2 = 26, h = 40); }
    }
    piece("cap", "wood", "#8a5a33") translate([p[0], -thick - 6, p[1]]) rotate([90, 0, 0]) difference() { cylinder(d = 18, h = 7); translate([0, 0, -1]) cylinder(d = 8, h = 7); }
  }
}
for (s = [-1, 1]) piece("foot", "plywood", "#c08a4e") translate([s*(right - left)*0.32, board/2, 0]) rotate([90, 0, 90]) linear_extrude(board, center = true) difference() { polygon([[-90, 0], [90, 0], [90, 14], [22, 40], [-22, 40], [-90, 14]]); translate([-board/2, 14]) square([board, 60]); }
