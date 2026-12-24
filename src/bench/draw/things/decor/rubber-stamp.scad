// Rubber stamp
// also: hand stamp, carved stamp, name stamp, wooden stamp, craft stamp
// A picture cut in rubber, glued to a wooden block with a turned handle. Press it on the ink pad and then on the paper.
place("desk");
width = 64;       // how wide the block is
block = 20;       // how thick the block is
handle = 66;      // how high the handle is
knob = 34;        // how wide the knob is
rubber = 4;       // how thick the rubber is
paper = 210;      // how wide the paper is
w = width; r = knob/2; ink = "#c81f3a"; P = paper; bx = P*0.22;
module star(R) polygon([for (i = [0 : 9]) (i % 2 == 0 ? R : R*0.45)*[sin(i*36), cos(i*36)]]);
module picture() { star(w*0.3); difference() { circle(r = w*0.46); circle(r = w*0.4); } }
piece("paper", "paper", "#fffdf5") translate([-P/2, -P*0.36, 0]) cube([P, P*0.72, 0.6]);
for (q = [[-0.3, -0.16, -8], [0.02, -0.2, 14], [0.33, -0.15, -20]]) piece("print", "paper", ink) translate([q[0]*P, q[1]*P, 0.6]) rotate(q[2]) linear_extrude(0.4) picture();
translate([-P*0.2, P*0.16, 0.6]) {
  piece("ink pad tin", "bought", "#33405c") difference() { translate([-46, -34, 0]) cube([92, 68, 14]); translate([-43, -31, 2]) cube([86, 62, 20]); }
  piece("ink pad", "felt", ink) translate([-43, -31, 2]) cube([86, 62, 8]);
  opens([0, 34, 14], [1, 0, 0], by = -100) piece("ink pad lid", "bought", "#33405c") translate([0, 34, 14]) rotate([-100, 0, 0]) translate([-46, -68, 0]) difference() { cube([92, 68, 6]); translate([3, 3, -1]) cube([86, 62, 5]); }
}
translate([bx, P*0.13, 0.6]) {
  piece("rubber", "rubber", "#b9404f") { translate([0, 0, 2]) linear_extrude(rubber - 2) square(w - 4, center = true); linear_extrude(2) picture(); }
  piece("block", "hardwood", "#d9a566") translate([0, 0, rubber]) hull() { linear_extrude(block - 5) square(w, center = true); linear_extrude(block) square(w - 8, center = true); }
  piece("handle", "hardwood", "#8a4522") translate([0, 0, rubber + block]) rotate_extrude() polygon([[0, 0], [r*0.86, 0], [r*0.8, 5], [r*0.45, 14], [r*0.42, handle*0.36], [r*0.7, handle*0.55], [r, handle*0.72], [r*0.96, handle*0.86], [r*0.66, handle*0.97], [0, handle]]);
}
