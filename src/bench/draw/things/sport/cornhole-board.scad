// Cornhole board
// also: bean bag toss, corn hole game, bag toss, bean bag board
// A sloping board with a hole near the top. You throw bean bags from a few steps away: three points in the hole, one on the board.
place("outside");
length = 1220;    // how long the board is
width = 610;      // how wide the board is
hole = 152;       // how big the hole is
high = 305;       // how high the back is
rail = 75;        // how high the frame is
ply = 12;         // how thick the board is
bag = 150;        // how big the bean bags are
a = asin((high - rail - ply)/length); c = ["#d9412f", "#2f6fb5"]; hy = length - 229; leg_y = length - 130; b = 22;
module laid() translate([0, -length*cos(a)/2, 0]) rotate([a, 0, 0]) children();
laid() {
  piece("board", "plywood", "#f1e2c2") translate([0, 0, rail]) linear_extrude(ply) difference() { translate([-width/2, 0]) square([width, length]); translate([0, hy]) circle(d = hole); }
  for (s = [-1, 1]) piece("long rail", "wood", "#c79a63") translate([s*(width - b)/2, length/2, rail/2]) cube([b, length, rail], center = true);
  for (y = [b/2, length*0.5, length - b/2]) piece("cross rail", "wood", "#c79a63") translate([0, y, rail/2]) cube([width - 2*b, b, rail], center = true);
  for (s = [-1, 1]) piece("painted stripe", "paper", c[(s + 1)/2]) translate([0, 0, rail + ply]) linear_extrude(1) polygon([[s*(width/2 - 1), 1], [s*(width/2 - 130), 1], [s*hole*0.3, hy - hole*0.62], [s*hole*0.72, hy - hole*0.2]]);
  for (i = [0 : 3]) piece("loose bean bag", "cloth", c[i % 2]) translate([[-150, 120, -40, 170][i], [330, 480, 660, 820][i], rail + ply + 1]) rotate([20, -25, 50, 10][i]) hull() { translate([0, 0, 9]) cube([bag, bag, 8], center = true); translate([0, 0, 15]) cube([bag*0.6, bag*0.6, 30], center = true); }
}
ly = -length*cos(a)/2 + leg_y*cos(a) - rail/2*sin(a); lz = leg_y*sin(a) + rail/2*cos(a);
opens([0, ly, lz], [1, 0, 0], by = -80) { for (s = [-1, 1]) piece("leg", "wood", "#8a5a34") translate([s*(width/2 - b - 12), 0, 0]) rotate([90, 0, 90]) linear_extrude(22, center = true) hull() { translate([ly, lz]) circle(r = rail/2 - 2); translate([ly - rail/2 + 2, 0]) square([rail - 4, 1]); }
  piece("leg bar", "wood", "#8a5a34") translate([0, ly, 70]) cube([width - 2*b - 46, 22, 47], center = true); }
