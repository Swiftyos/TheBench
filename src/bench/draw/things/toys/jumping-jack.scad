// Jumping jack
// also: pantin, hampelmann, pull string puppet, jumping clown
// A flat wooden clown that hangs on the wall. Pull the string, and his arms and legs fly up.
place("wall");
tall = 330;       // how tall the clown is
arm = 104;        // how long the arms are
leg = 124;        // how long the legs are
wood = 4;         // how thick the wood is
string = 90;      // how long the pull string is
buttons = 3;      // how many buttons there are
bead = 24;        // how big the bead is
k = tall/330; w = wood; zs = 214*k; zh = 122*k; xs = 40*k; xh = 24*k; zc = 268*k; red = "#e23b3b"; yellow = "#ffcf3f"; blue = "#2f6fb7"; skin = "#f8d3b0"; white = "#fdf8ee";
/* Everything is flat: the arms and legs are behind the body, and the clothes are in front of it. */
module flat(y, t) translate([0, y, 0]) rotate([90, 0, 0]) linear_extrude(t) children();
module limb(p, a, l, r1, r2) translate(p) rotate(a) hull() { circle(r = r1); translate([0, -l]) circle(r = r2); }
module coat() { polygon([[-46*k, zs + 16*k], [46*k, zs + 16*k], [36*k, 160*k], [56*k, 104*k], [-56*k, 104*k], [-36*k, 160*k]]); fillet(9*k); }
module hat() { polygon([[-36*k, zc + 20*k], [36*k, zc + 20*k], [6*k, tall], [-6*k, tall]]); fillet(5*k); }
piece("body", "plywood", skin) { flat(0, w) { coat(); translate([0, zc]) circle(r = 38*k); hat(); } }
piece("coat", "plywood", red) flat(-w, 3) coat();
piece("hat", "plywood", blue) flat(-w, 3) hat();
piece("frill", "felt", yellow) flat(-w - 3, 2) difference() { union() { for (i = [-3 : 3]) translate([i*13*k, zs + 14*k - abs(i)*2*k]) circle(r = 11*k); } translate([0, zc]) circle(r = 38*k); }
for (s = [-1, 1]) {
  piece("hair", "felt", "#f28c28") flat(-w, 2) difference() { for (q = [[37, 4], [41, -12], [34, 18]]) translate([s*q[0]*k, zc + q[1]*k]) circle(r = 12*k); hat(); }
  piece("eye", "felt", "#26282b") flat(-w, 2) translate([s*13*k, zc + 6*k]) scale([0.8, 1.3]) circle(r = 5*k);
  turns([s*xs, 0, zs], [0, 1, 0], by = 70) {
    piece("arm", "plywood", blue) { flat(w, w) limb([s*xs, zs], s*24, arm*k, 15*k, 11*k); hole(5, [s*xs, zs], from = "front"); }
    piece("glove", "plywood", white) flat(0, 3) translate([s*xs, zs]) rotate(s*24) translate([0, -arm*k]) { circle(r = 15*k); translate([-s*13*k, 8*k]) circle(r = 6*k); }
  }
  turns([s*xh, 0, zh], [0, 1, 0], by = 45) {
    piece("leg", "plywood", yellow) { flat(w, w) limb([s*xh, zh], s*9, leg*k, 16*k, 12*k); hole(5, [s*xh, zh], from = "front"); }
    piece("boot", "plywood", "#33373d") flat(0, 3) translate([s*xh, zh]) rotate(s*9) translate([0, -leg*k]) { translate([-14*k, 0]) square([28*k, 26*k]); translate([s*9*k, 0]) scale([1.6, 1]) circle(r = 14*k); }
  }
  for (q = [[xs, zs], [xh, zh]]) piece("rivet", "bought", "#d9b13b") translate([s*q[0], 0, q[1]]) rotate([90, 0, 0]) { translate([0, 0, -w - 1]) cylinder(d = 5, h = 2*w + 5); translate([0, 0, w + 3]) cylinder(d = 11, h = 2); }
}
piece("nose", "wood", red) flat(-w, 9) translate([0, zc - 6*k]) circle(r = 9*k);
piece("smile", "felt", red) flat(-w, 2) difference() { translate([0, zc - 6*k]) circle(r = 25*k); translate([0, zc - 1*k]) circle(r = 24*k); translate([-40*k, zc - 14*k]) square([80*k, 60*k]); }
for (i = [0 : buttons - 1]) piece("button", "bought", yellow) translate([0, -w - 3, 184*k - i*62*k/buttons]) rotate([90, 0, 0]) cylinder(d = 13*k, h = 4);
piece("pull string", "rope", "#f5ead0") { for (q = [[xs, zs], [xh, zh]]) translate([0, w + 1.2, q[1]]) rotate([0, 90, 0]) cylinder(d = 2.4, h = 2*q[0], center = true); translate([0, w + 1.2, zh - 122*k - string]) cylinder(d = 2.4, h = 122*k + string + zs - zh); }
piece("bead", "wood", red) difference() { translate([0, w + 1.2, zh - 122*k - string]) sphere(d = bead); translate([0, w + 1.2, zh - 122*k - string]) cylinder(d = 2.4, h = 99); }
piece("hanging loop", "rope", "#f5ead0") translate([0, -w/2, tall + 9]) rotate([90, 0, 0]) rotate_extrude() translate([10, 0]) circle(d = 2.4);
