// Zoetrope
// also: picture drum, animation wheel, spinning picture drum, wheel of life
// Spin the drum and look through the slots. Each slot shows the next picture for a moment, so the ball seems to bounce.
place("desk");
wide = 270;       // how wide the drum is
high = 140;       // how high the drum is
frames = 12;      // how many pictures there are
slot = 5;         // how wide the slots are
stand = 96;       // how high the stand is
foot = 180;       // how wide the foot is
jump = 30;        // how high the ball jumps
r = wide/2; z0 = stand + 8; step = 360/frames; red = "#d5382c"; gold = "#d9a53a"; dark = "#26282c";
piece("foot", "wood", red) { cylinder(d = foot, h = 27); fillet(9, "top"); }
piece("column", "wood", red) translate([0, 0, 27]) rotate_extrude() polygon([[0, 0], [34, 0], [30, 8], [17, 18], [14, stand*0.36], [20, stand - 40], [26, stand - 34], [26, stand - 27], [0, stand - 27]]);
piece("bearing", "bought", "#8d9298") translate([0, 0, stand]) cylinder(d = 30, h = 8);
piece("bolt", "bought", "#8d9298") translate([0, 0, stand - 30]) cylinder(d = 8, h = 62);
turns([0, 0, z0], [0, 0, 1]) translate([0, 0, z0]) {
  piece("drum floor", "plywood", "#e2c08d") cylinder(d = wide - 6, h = 6);
  piece("drum wall", "cardboard", dark) difference() { cylinder(d = wide, h = high); translate([0, 0, -1]) cylinder(d = wide - 6, h = high + 2); for (i = [0 : frames - 1]) rotate((i + 0.5)*step) translate([r, 0, high*0.74]) cube([20, slot, high*0.38], center = true); }
  piece("hub", "wood", red) translate([0, 0, 6]) difference() { cylinder(d1 = 44, d2 = 30, h = 14); translate([0, 0, -1]) cylinder(d = 10, h = 30); }
  piece("picture strip", "paper", "#fbf8ee") translate([0, 0, 6]) linear_extrude(high*0.46) difference() { circle(d = wide - 6.2); circle(d = wide - 8.2); }
  for (i = [0 : frames - 1]) rotate(i*step) translate([r - 4.1, 0, 14]) rotate([0, -90, 0]) {
    let (u = abs(sin(i*step))) piece("printed ball", "paper", red) translate([8 + min(jump, high*0.3)*u, 0, -0.4]) scale([0.72 + 0.28*u, 1, 1]) cylinder(d = 17, h = 0.8);
    piece("printed shadow", "paper", "#8d9298") translate([-4, 0, -0.4]) scale([0.25, 1, 1]) cylinder(d = 18, h = 0.8);
  }
  for (z = [2, high*0.5, high - 9]) piece("gold band", "paper", gold) translate([0, 0, z]) linear_extrude(7) difference() { circle(d = wide + 1); circle(d = wide); }
}
