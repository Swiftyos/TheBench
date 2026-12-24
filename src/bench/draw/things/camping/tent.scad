// Tent
// also: ridge tent, a-frame tent, camping tent, two-person tent, pup tent
// A ridge pole on two uprights carries a cloth roof that runs down to the ground on both sides. Guy ropes and pegs pull it tight.
place("ground");
width = 1500;     // how wide it is on the ground
length = 2100;    // how long it is
height = 1200;    // how high it is
opening = 720;    // how wide the door is at the bottom
guy = 750;        // how far out the guy ropes reach
tube = 20;        // how thick the poles are
W = width/2; L = length/2; H = height; ph = atan(W/H); t = 3; zr = H - tube/2/sin(ph); yp = L - 50; zt = H - 170; c = "#e07b39";
module flat(d) rotate([90, 0, 0]) linear_extrude(d, center = true) children();
module line(p, q, d) { v = q - p; translate(p) rotate([0, acos(v[2]/norm(v)), atan2(v[1], v[0])]) cylinder(d = d, h = norm(v), $fn = 8); }
module pole(p, turn, l) piece("pole", "aluminium", "#b9bfc4") translate(p) rotate(turn) difference() { cylinder(d = tube, h = l); translate([0, 0, -1]) cylinder(d = tube - 3, h = l + 2); }
module peg(p, turn) piece("tent peg", "bought", "#c9a227") translate(p) rotate(turn) { rotate([0, -25, 0]) cylinder(d = 7, h = 95); translate([-46, 0, 88]) rotate([90, 0, 0]) cylinder(d = 20, h = 6, center = true); }
piece("ridge pole", "aluminium", "#b9bfc4") translate([0, L - 10, zr]) rotate([90, 0, 0]) difference() { cylinder(d = tube, h = length - 20); translate([0, 0, -1]) cylinder(d = tube - 3, h = length); }
for (s = [-1, 1]) { pole([0, s*yp, 3], [0, 0, 0], zr - tube/2 - 3);
  piece("roof cloth", "cloth", s < 0 ? c : "#e88f4f") flat(length) polygon([[0, H], [s*W, 0], [s*(W + t/cos(ph)), 0], [0, H + t/sin(ph)]]);
  piece("door flap", "cloth", "#f3c98b") translate([0, -L - 1.5*t, 0]) flat(t) polygon([[s*6, zt], [s*opening/2, 6], [s*(W - 330*W/H) , 330], [s*(opening/2 + 40), 360]]);
  for (x = [-1, 1]) peg([x*(W + 4), s*(L - 25), 0], x > 0 ? 180 : 0);
  piece("guy rope", "rope", "#f4efe2") line([0, s*(L + 4), H - 8], [0, s*(L + guy), 60], 5); peg([0, s*(L + guy + 24), 0], s*90);
}
piece("front cloth", "cloth", "#d96f2e") translate([0, -L - t/2, 0]) flat(t) difference() { polygon([[-W, 0], [W, 0], [0, H]]); polygon([[-opening/2, -1], [opening/2, -1], [0, zt]]); }
piece("back cloth", "cloth", "#d96f2e") translate([0, L + t/2, 0]) flat(t) polygon([[-W, 0], [W, 0], [0, H]]);
piece("groundsheet", "cloth", "#4f6f7f") translate([0, 0, t/2]) cube([width - 12, length, t], center = true);
