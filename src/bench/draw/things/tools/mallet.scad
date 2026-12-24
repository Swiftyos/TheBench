// Wooden mallet
// also: mallet, joiner's mallet, carpenter's mallet, wooden hammer, beetle
// A heavy wooden head for hitting chisels without hurting them. The handle gets wider at the top, so every blow drives the head on tighter.
place("hand");
length = 340;     // how long it is
head = 150;       // how long the head is, from face to face
high = 95;        // how deep the head is, along the handle
layer = 22;       // how thick each of the three layers of the head is
grip = 36;        // how wide the handle is
slope = 3;        // how much the two faces slope, degrees
ya = -length/2 + 9; yb = ya + high; e = length/2;
function w(y) = grip/2 + 5 - 7*(y - ya)/high;               // half the handle's width inside the head, widest at the top
function H(y) = head/2 - (y - ya)*tan(slope);
module side(t) rotate([90, 0, 90]) linear_extrude(t, center = true) children();
for (s = [-1, 1]) {
  piece("head side", "hardwood", "#b06a35") translate([s*layer, 0, 0]) { side(layer) polygon([[ya, -H(ya)], [ya, H(ya)], [yb, H(yb)], [yb, -H(yb)]]); chamfer(5, s > 0 ? "right" : "left"); }
  piece("head middle", "hardwood", "#d9a566") side(layer) polygon([[ya, s*w(ya)], [ya, s*H(ya)], [yb, s*H(yb)], [yb, s*w(yb)]]);
}
piece("handle", "hardwood", "#ecc994") { side(layer) polygon(concat([for (p = [[ya - 9, w(ya - 9)], [yb, w(yb)], [yb + 40, grip*0.42], [e - 70, grip*0.45], [e - 16, grip*0.56], [e - 5, grip*0.5], [e, grip*0.3]]) p], [for (p = [[e, -grip*0.3], [e - 5, -grip*0.5], [e - 16, -grip*0.56], [e - 70, -grip*0.45], [yb + 40, -grip*0.42], [yb, -w(yb)], [ya - 9, -w(ya - 9)]]) p])); fillet(5, "left"); fillet(5, "right"); }
