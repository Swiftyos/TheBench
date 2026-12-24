// Dice
// also: die, pair of dice, wooden dice, giant dice, game dice
// Two big wooden cubes with rounded corners. The spots on opposite sides always add up to seven.
place("desk");
size = 60;        // how wide the dice are
round_ = 8;       // how round the corners are
spot = 11;        // how wide the spots are
turn = 28;        // how far one of them is turned, degrees
spread = 0.27;    // how far from the middle the spots are, as a share of the width
s = size; q = spread*s;
faces = [[[0, 0, 0], 5], [[90, 0, 0], 3], [[0, -90, 0], 6], [[0, 90, 0], 1], [[-90, 0, 0], 4]];   // how each side is turned, and its number
function spots(n) = concat(n % 2 == 1 ? [[0, 0]] : [], n > 1 ? [[-q, q], [q, -q]] : [], n > 3 ? [[q, q], [-q, -q]] : [], n == 6 ? [[-q, 0], [q, 0]] : []);
module die(tint, dots) {
  piece("die", "hardwood", tint) translate([0, 0, s/2]) intersection() { for (a = [[0, 0, 0], [90, 0, 0], [0, 90, 0]]) rotate(a) linear_extrude(s, center = true) offset(round_) square(s - 2*round_, center = true); }
  for (f = faces, p = spots(f[1])) piece("spot", "paper", dots) translate([0, 0, s/2]) rotate(f[0]) translate([p[0], p[1], s/2]) cylinder(d = spot, h = 0.6);
}
translate([-s*0.55, 0, 0]) die("#d8342c", "#ffffff");
translate([-s*0.05 + s*(cos(turn) + sin(turn))/2, s*0.12, 0]) rotate(turn) die("#fdf6e6", "#1f2126");
