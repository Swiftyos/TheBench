// Hammer
// also: claw hammer, carpenter's hammer, nail hammer, joiner's hammer
// The flat face drives nails in, and the split claw pulls them out. A wedge spreads the end of the handle, so the head can't fly off.
place("hand");
length = 330;     // how long it is
head = 135;       // how long the head is, from the face to the claw
face = 30;        // how wide the face is
grip = 34;        // how thick the handle is where you hold it
slot = 11;        // how wide the gap in the claw is
k = head/135; y0 = -length/2 + 17*k; L = length;
module side(t) rotate([90, 0, 90]) linear_extrude(t, center = true) children();
module oval(a, b) scale([1, b/a]) circle(d = a);
piece("hammer head", "bought", "#59616a") translate([0, y0, 0]) scale(k) difference() {
  union() {
    side(25) polygon([[-15, -20], [15, -20], [15, 16], [15, 32], [20, 47], [31, 60], [47, 68], [45, 73], [24, 73], [6, 65], [-8, 48], [-15, 26]]);
    translate([0, 0, -44]) cylinder(d1 = 21, d2 = 25, h = 25); translate([0, 0, -58]) cylinder(d = face/k, h = 11); translate([0, 0, -47.5]) cylinder(d1 = face/k, d2 = 21, h = 6); translate([0, 0, -62]) cylinder(d1 = face/k - 5, d2 = face/k, h = 4.1);
  }
  translate([0, 0, 36]) linear_extrude(60) polygon([[-0.8, 0], [0.8, 0], [slot/2, 50], [-slot/2, 50]]);
}
piece("handle", "hardwood", "#dba45f") translate([0, -L/2, 0]) rotate([-90, 0, 0]) loft([0, 36*k, 52*k, L*0.4, L*0.6, L*0.82, L - 14, L - 3, L], smooth = true) { oval(17*k, 25*k); oval(17*k, 24*k); oval(16*k, 26*k); oval(17*k, 25*k); oval(grip*0.7, grip*0.92); oval(grip*0.76, grip); oval(grip*0.82, grip*1.2); oval(grip*0.72, grip*1.05); oval(grip*0.45, grip*0.7); }
piece("wedge", "steel", "#c9ced3") translate([0, -L/2 + 8, 0]) cube([11*k, 18, 3], center = true);
piece("hanging cord", "rope", "#d0392c") translate([0, L/2 - 20, 0]) sweep([[-grip*0.5, 0, 0], [grip*0.5, 0, 0], [grip*0.62, 26, 0], [grip*0.3, 52, 0], [-grip*0.3, 52, 0], [-grip*0.62, 26, 0]], d = 4, closed = true, bend = 9);
