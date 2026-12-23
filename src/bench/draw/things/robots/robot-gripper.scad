// Robot gripper
// also: robot claw, gripper hand, servo gripper, end effector, mechanical claw
// Two claws with gears at their roots, so when a servo turns one the other follows and they close together. It bolts to the end of a robot's arm.
place("desk");
reach = 120;      // how long the claws are
spread = 46;      // how far the claws bow out on each side
gear = 34;        // how big the gears are across
teeth = 14;       // how many teeth each gear has
thick = 9;        // how thick the claws are
flange = 92;      // how wide the round foot is
plate = 5;        // how thick the two plates are
gz = 46; g = gear/2; tip = gz + reach; y0 = thick/2 + 0.4;
module claw(s) { difference() { union() { circle(r = g - 1.6); for (i = [0 : teeth - 1]) rotate((i + (s > 0 ? 0 : 0.5))*360/teeth) polygon([[g - 3, -2.9], [g + 1.3, -1.2], [g + 1.3, 1.2], [g - 3, 2.9]]); link([[0, 0], [s*(spread - g), reach*0.34], [s*(spread - g), reach*0.56], [-s*g + s*9, reach*0.78], [-s*g + s*9, reach]], [22, 19, 16, 11, 9]); } circle(d = 6); for (k = [0.38, 0.51]) translate([s*(spread - g), reach*k]) circle(d = 7); } }
module link(p, w) for (i = [0 : len(p) - 2]) hull() { translate(p[i]) circle(d = w[i]); translate(p[i + 1]) circle(d = w[i + 1]); }
module face(t) rotate([90, 0, 0]) linear_extrude(t, center = true) children();
module cheek() difference() { hull() { for (s = [-1, 1]) translate([s*g, gz]) circle(d = 26); translate([0, 10]) square([2*g + 30, 8], center = true); } translate([0, gz*0.42]) circle(d = 14); }
piece("flange", "printed plastic", "#2f343b") linear_extrude(6) difference() { circle(d = flange); for (a = [45 : 90 : 315]) rotate(a) translate([flange/2 - 9, 0]) circle(d = 6); }
piece("front plate", "printed plastic", "#2f343b") translate([0, -y0 - plate/2, 0]) face(plate) cheek();
piece("back plate", "printed plastic", "#2f343b") translate([0, y0 + plate/2, 0]) face(plate) cheek();
piece("spacer block", "printed plastic", "#ff8a1f") translate([0, 0, 6 + 8]) cube([2*g + 26, 2*y0, 16], center = true);
piece("servo", "bought", "#17191c") translate([g, y0 + plate + 20, gz - 10]) cube([20, 40, 40], center = true);
for (s = [-1, 1]) {
  opens([s*g, 0, gz], [0, 1, 0], by = s*24) {
    piece("claw", "printed plastic", "#ff8a1f") translate([s*g, 0, gz]) face(thick) claw(s);
    piece("grip pad", "rubber", "#23262a") translate([s*g, 0, gz]) face(thick + 6) translate([-s*g + s*2.3, reach*0.9]) square([3.6, reach*0.22], center = true);
  }
  piece("pivot pin", "steel", "#c9ccd0") translate([s*g, 0, gz]) rotate([90, 0, 0]) cylinder(d = 6, h = 2*(y0 + plate) + 2, center = true);
}
