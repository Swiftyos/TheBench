// Tarp shelter
// also: tarp tent, fly sheet, camping tarp, rain shelter, tarp lean-to
// One big sheet over a rope between two poles. Its edges are pulled out and down by cords to pegs, so rain runs off both sides.
place("ground");
length = 3000;    // how long the sheet is
width = 2400;     // how wide it reaches on the ground
height = 1700;    // how high the ridge is
eaves = 650;      // how high the edges are
pull = 550;       // how far out the cords reach at the sides
pole = 25;        // how thick the poles are
W = width/2; L = length/2; H = height; py = L + 60; c = "#4f7f5a"; sag = 60; n = 6;
function Z(u) = H - (H - eaves)*u - sag*4*u*(1 - u);       // how high the sheet is, u from the ridge to the edge
module flat(d) rotate([90, 0, 0]) linear_extrude(d, center = true) children();
module line(p, q, d) { v = q - p; translate(p) rotate([0, acos(v[2]/norm(v)), atan2(v[1], v[0])]) cylinder(d = d, h = norm(v), $fn = 8); }
module peg(p, a) piece("tent peg", "bought", "#e4a93c") translate(p) rotate(a) { rotate([0, -25, 0]) cylinder(d = 8, h = 110); translate([-50, 0, 100]) rotate([90, 0, 0]) cylinder(d = 22, h = 7, center = true); }
for (s = [-1, 1]) {
  piece("half of the sheet", "cloth", s < 0 ? c : "#5d8f68") flat(length) polygon(concat([for (i = [0 : n]) [s*W*i/n, Z(i/n)]], [for (i = [n : -1 : 0]) [s*W*i/n, Z(i/n) + 3]]));
  piece("pole", "aluminium", "#b9bfc4") translate([0, s*py, 0]) difference() { cylinder(d = pole, h = H + 40); translate([0, 0, -1]) cylinder(d = pole - 3, h = H + 60); }
  for (x = [-1, 1]) { piece("pole rope", "rope", "#f2c230") line([x*8, s*(py + 6), H + 20], [x*700, s*(py + 950), 60], 6); peg([x*718, s*(py + 974), 0], atan2(s*974, x*718) + 0);
    for (y = [-1, 0, 1]) if (y != 0 || x == s) { piece("edge cord", "rope", "#f2c230") line([s*(W - 6), y*(L - 40) + 0.01, eaves + 1], [s*(W + pull), y*(L - 40), 60], 5); peg([s*(W + pull + 24), y*(L - 40), 0], s > 0 ? 0 : 180); } }
}
piece("ridge rope", "rope", "#f2c230") rotate([90, 0, 0]) translate([0, H - 4, 0]) cylinder(d = 8, h = 2*py, center = true);
