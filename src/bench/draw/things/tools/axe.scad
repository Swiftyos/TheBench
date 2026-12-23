// Axe
// also: hatchet, hand axe, felling axe, wood axe, chopper
// A heavy sharp head on a curved handle, for cutting and splitting wood. The knob at the end stops it slipping out of your hands.
place("hand");
length = 620;     // how long it is
head = 175;       // how far it is from the cutting edge to the back of the head
edge = 105;       // how long the cutting edge is
grip = 35;        // how deep the handle is
curve = 16;       // how much the handle curves
y0 = -length/2 + 38; E = head - 36; L = length;
module side(t) rotate([90, 0, 90]) linear_extrude(t, center = true) children();
module oval(a, b, up) translate([0, up]) scale([1, b/a]) circle(d = a);
piece("axe head", "bought", "#4f575f") translate([0, y0, 0]) difference() {
  intersection() {
    side(40) polygon(concat([[-27, 36], [27, 36], [28, -14], [31, -E*0.45], [edge*0.55, -E + 12]], [for (i = [0 : 10]) let (t = i/10) [edge*(0.55 - t), -E + 12 - 18*sin(180*t)*1.0 - 6*t + 2*t], ], [[-edge*0.4, -E*0.62], [-28, -E*0.36], [-29, -14]]));
    rotate([90, 0, 0]) linear_extrude(400, center = true) polygon([[-15, 40], [15, 40], [18, 14], [18, -16], [6, -E*0.62], [1, -E - 9], [-1, -E - 9], [-6, -E*0.62], [-18, -16], [-18, 14]]);
  }
}
piece("handle", "hardwood", "#d9a566") translate([0, -L/2, 0]) rotate([-90, 0, 0]) loft([0, 66, 120, L*0.38, L*0.6, L*0.8, L*0.92, L - 14, L], smooth = true) { oval(20, 46, 0); oval(20, 46, 0); oval(22, 42, 0); oval(24, grip*1.05, curve*0.4); oval(25, grip, curve); oval(25, grip, curve*0.5); oval(26, grip*1.1, -curve*0.7); oval(28, grip*1.6, -curve*1.5); oval(22, grip*1.25, -curve*1.7); }
piece("wedge", "steel", "#c9ced3") translate([0, -L/2 + 12, 0]) cube([3, 26, 34], center = true);
piece("leather collar", "leather", "#a5432b") translate([0, y0 + 30, 0]) rotate([-90, 0, 0]) linear_extrude(56) difference() { scale([1, 48/29]) circle(d = 29); scale([1, 45/23.5]) circle(d = 23.5); }
