// Butterfly house
// also: butterfly box, butterfly shelter, butterfly hibernation box
// A tall box on a post with narrow slots. Butterflies squeeze in and rest on the rough boards inside, out of the wind and away from birds.
place("ground");
width = 180;      // how wide the box is
height = 520;     // how high the box is
deep = 140;       // how deep the box is
slots = 3;        // how many slots there are in a row
stand = 850;      // how high the box is off the ground
board = 22;       // how thick the wood is
slope = 40;       // how much the roof drops to the front
in = width - 2*board; yf = -deep/2; hb = height + slope; tilt = atan(slope/deep); c = "#7d5ba6";
module wing(s) scale([s, 1]) { hull() { circle(r = 5); translate([42, 34]) circle(r = 17); translate([20, 38]) circle(r = 12); } hull() { translate([2, -4]) circle(r = 5); translate([30, -20]) circle(r = 13); } }
translate([0, 0, stand]) {
  piece("back", "wood", c) translate([0, deep/2 - board/2, hb/2]) cube([width, board, hb], center = true);
  for (s = [-1, 1]) piece("side", "wood", c) translate([s*(width - board)/2, 0, 0]) rotate([90, 0, 90]) linear_extrude(board, center = true) polygon([[yf + board, 0], [deep/2 - board, 0], [deep/2 - board, hb - slope*board/deep], [yf + board, height + slope*board/deep]]);
  piece("floor", "wood", "#5e4380") translate([0, 0, board/2]) cube([in, deep - 2*board, board], center = true);
  piece("front", "wood", c) translate([0, yf + board, 0]) rotate([90, 0, 0]) linear_extrude(board) difference() { translate([-width/2, 0]) square([width, height]); for (i = [0 : slots - 1], z = [0, 1]) translate([(i - (slots - 1)/2)*in/slots + (z - 0.5)*14, height*(0.2 + 0.24*z)]) hull() for (e = [-1, 1]) translate([0, e*height*0.075]) circle(d = 12); }
  for (s = [-1, 1]) piece("rough board", "wood", "#8a5a34") translate([s*in*0.2, deep/2 - board - 11, board + (height - 60)/2]) cube([in*0.3, 22, height - 60], center = true);
  piece("roof", "wood", "#3f8f6a") translate([0, deep/2, hb]) rotate([tilt, 0, 0]) translate([-width/2 - 20, -(deep + 40)/cos(tilt), 0]) cube([width + 40, (deep + 40)/cos(tilt), board]);
  piece("butterfly", "plywood", "#f5a623") translate([0, yf, height*0.76]) rotate([90, 0, 0]) linear_extrude(6) { wing(1); wing(-1); hull() { translate([0, -22]) circle(r = 4); translate([0, 28]) circle(r = 4); } }
}
piece("post", "wood", "#8a6a45") translate([0, deep/2 + 23.5, 4 + (stand + hb - 24)/2]) cube([47, 47, stand + hb - 24], center = true);
piece("post spike", "bought", "#3a3d40") translate([0, deep/2 + 23.5, 0]) difference() { translate([0, 0, 60]) cube([53, 53, 120], center = true); translate([0, 0, 504]) cube([47, 47, 1000], center = true); }
