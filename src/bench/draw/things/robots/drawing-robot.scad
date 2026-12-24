// Drawing robot
// also: turtle robot, robot that draws, art robot, doodle bot, drawing turtle, scribble robot
// Two motors roll it over the paper, and the pen in its middle draws where it goes. A servo lifts the pen when it moves on to the next line.
place("desk");
wide = 150;       // how wide the robot is
high = 74;        // how high its shell is
wheel = 66;       // how big the wheels are
pen = 12;         // how thick the pen is
sheet = 420;      // how long the paper is
petals = 7;       // how many loops it has drawn
p = 0.5; z0 = p + 14; teal = "#12b5a5"; dark = "#26282c"; gold = "#ffc93c"; steel = "#c9ccd0"; white = "#f7f5ef"; xw = wide/2 - 9; R = sheet*0.2; zw = p + wheel/2; ro = [sheet*0.17, -sheet*0.02, 0];
module shell(o) rotate_extrude() polygon([[0, -o*3], [wide/2 - o, -o*3], [wide/2 - o, high*0.55], [wide*0.44 - o, high*0.86 - o*0.5], [wide*0.32, high - o], [0, high - o]]);
module slots() for (s = [-1, 1]) translate([s*xw, 0, zw]) rotate([0, 90, 0]) cylinder(d = wheel + 8, h = 24, center = true);
piece("sheet of paper", "paper", "#ffffff") translate([-sheet/2, -sheet*0.35, 0]) cube([sheet, sheet*0.7, p]);
piece("drawn line", "paper", "#2f5fd0") translate([0, 0, p]) linear_extrude(0.4) intersection() { square([sheet - 24, sheet*0.7 - 24], center = true); for (i = [0 : petals - 1]) rotate(i*360/petals) translate([R*0.72, 0]) difference() { circle(d = R*1.42); circle(d = R*1.42 - 3); } }
translate(ro) rotate(-24) {
  piece("base plate", "printed plastic", dark) translate([0, 0, z0]) difference() { cylinder(d = wide - 7, h = 3); translate([0, 0, -z0]) slots(); cylinder(d = pen + 8, h = 20, center = true); }
  for (s = [-1, 1]) {
    turns([s*xw, 0, zw], [1, 0, 0]) translate([s*xw, 0, zw]) rotate([0, 90, 0]) { piece("tyre", "rubber", dark) difference() { cylinder(d = wheel, h = 8, center = true); cylinder(d = wheel - 10, h = 20, center = true); } piece("wheel", "printed plastic", gold) cylinder(d = wheel - 10, h = 8, center = true); }
    piece("stepper motor", "bought", steel) translate([s*(pen/2 + 26), 0, zw]) rotate([0, s*90, 0]) { cylinder(d = 28, h = 30, center = true); translate([0, 0, 10]) cylinder(d = 5, h = xw - pen/2 - 34); }
    piece("motor stand", "printed plastic", dark) translate([s*(pen/2 + 26), 0, z0 + 3]) translate([-12, -17, 0]) cube([24, 34, zw - z0 - 9]);
    piece("eye", "bought", white) translate([s*wide*0.15, -wide*0.475, z0 + 3 + high*0.44]) sphere(d = 26);
    piece("pupil", "bought", dark) translate([s*wide*0.15 + 2, -wide*0.475 - 10, z0 + 3 + high*0.44]) sphere(d = 13); }
  piece("ball caster", "bought", steel) translate([0, wide*0.36, p]) { translate([0, 0, 7]) sphere(d = 14); translate([0, 0, 7]) cylinder(d = 22, h = z0 - p - 7); }
  piece("ball caster", "bought", steel) translate([0, -wide*0.36, p]) { translate([0, 0, 7]) sphere(d = 14); translate([0, 0, 7]) cylinder(d = 22, h = z0 - p - 7); }
  piece("shell", "printed plastic", teal) translate([0, 0, z0 + 3]) difference() { shell(0); shell(2.5); translate([0, 0, -z0 - 3]) slots(); cylinder(d = pen + 14, h = 999); translate([0, wide/2, 10]) cube([14, 30, 9], center = true); }
  piece("smile", "paper", dark) translate([0, 0, z0 + 3 + high*0.2]) intersection() { difference() { cylinder(d = wide + 1, h = 30, center = true); cylinder(d = wide, h = 40, center = true); } translate([0, -wide/2, 6]) rotate([90, 0, 0]) linear_extrude(60, center = true) difference() { circle(d = 40); circle(d = 33); translate([-50, -4]) square(100); } }
  slides([0, 0, 1], by = 8) { piece("pen", "bought", "#2f5fd0") translate([0, 0, p]) { cylinder(d1 = 2, d2 = pen, h = 14); translate([0, 0, 14]) cylinder(d = pen, h = high + 50); }
    piece("pen collar", "printed plastic", gold) translate([0, 0, z0 + high + 8]) difference() { cylinder(d = pen + 12, h = 12); cylinder(d = pen, h = 90, center = true); } }
  piece("servo", "bought", "#2f7fc4") translate([0, 30, z0 + 3 + 14.5]) cube([23, 12, 29], center = true);
  piece("battery pack", "bought", dark) translate([0, wide*0.36, z0 + 3 + 12]) cube([50, 20, 24], center = true);
  piece("microcontroller board", "bought", "#1f7a55") translate([0, -wide*0.31, z0 + 7]) cube([51, 21, 8], center = true);
  piece("switch", "bought", dark) translate([0, wide/2, z0 + 13]) cube([14, 8, 9], center = true);
}
