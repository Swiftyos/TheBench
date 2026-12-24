// Ball balancing table
// also: ball balancer, ball and plate robot, balancing plate, ball on plate machine
// A camera above sees where the ball rolls. Three motors tilt the plate a little, again and again, so the ball always comes back to the middle.
place("desk");
plate = 300;      // how wide the plate is
high = 170;       // how high the plate is
arm = 62;         // how long the motor arms are
base = 330;       // how wide the base is
ball = 40;        // how wide the ball is
eye = 270;        // how high the camera is above the plate
b = 12; t = 6; zm = b + 27; rm = base*0.28; rp = plate*0.4; up = 18; dark = "#26282c"; hot = "#ff6a2a"; blue = "#2f7fc4"; steel = "#c9ccd0"; pine = "#e2c08d"; ex = rm + arm*cos(up); ez = zm + arm*sin(up); zj = high - t - 13; yp = base*0.5 + 14; zt = high + eye;
module rod(p, q, d) let (v = q - p, l = norm(v)) translate(p) rotate([0, acos(v[2]/l), atan2(v[1], v[0])]) cylinder(d = d, h = l);
piece("base", "plywood", pine) linear_extrude(b) hull() { for (k = [0 : 2]) rotate(k*120 - 90) translate([base*0.5 - 30, 0]) circle(d = 90); translate([0, yp - 20]) square([90, 60], center = true); }
for (k = [0 : 2]) rotate(k*120 - 90) {
  piece("stepper motor", "bought", dark) { translate([rm, 0, b + 27]) cube([42, 38, 42], center = true); translate([rm, 18, zm]) rotate([-90, 0, 0]) cylinder(d = 5, h = 17); }
  piece("motor stand", "printed plastic", blue) translate([rm, 0, b]) { translate([-30, -19, 0]) cube([60, 38, 6]); for (s = [-1, 1]) translate([s*24.5 - 3.5, -19, 0]) cube([7, 38, 36]); }
  opens([rm, 0, zm], [0, 1, 0], by = -12) piece("motor arm", "printed plastic", hot) translate([0, 30, 0]) rotate([90, 0, 0]) linear_extrude(8, center = true) difference() { hull() { translate([rm, zm]) circle(d = 20); translate([ex, ez]) circle(d = 14); } translate([rm, zm]) circle(d = 5); }
  piece("ball joint", "bought", steel) { translate([ex, 40, ez]) sphere(d = 13); translate([ex, 33, ez]) rotate([-90, 0, 0]) cylinder(d = 5, h = 6); }
  piece("push rod", "aluminium", steel) rod([ex, 40, ez + 4], [rp, 40, zj - 4], 8);
  piece("ball joint", "bought", steel) { translate([rp, 40, zj]) sphere(d = 13); translate([rp, 40, zj]) cylinder(d = 5, h = 14); }
}
piece("plate", "plywood", "#f7f5ef") translate([0, 0, high - t]) cylinder(d = plate, h = t);
for (i = [0 : 2]) piece("ring mark", "paper", [hot, blue, dark][i]) translate([0, 0, high]) linear_extrude(0.4) difference() { circle(d = plate*[0.2, 0.5, 0.86][i]); circle(d = plate*[0.2, 0.5, 0.86][i] - 6); }
piece("ball", "bought", hot) translate([plate*0.07, -plate*0.04, high + 0.4 + ball/2]) sphere(d = ball);
piece("camera post", "wood", blue) translate([-17, yp - 17, b]) cube([34, 34, zt - b]);
piece("camera arm", "wood", blue) translate([-17, -20, zt]) cube([34, yp + 37, 18]);
piece("post brace", "plywood", hot) translate([0, yp - 17, zt]) rotate([90, 0, -90]) linear_extrude(9, center = true) polygon([[0, 0], [70, 0], [0, -70]]);
piece("camera", "bought", dark) translate([0, 0, zt - 9]) { cube([25, 24, 18], center = true); translate([0, 0, -13]) cylinder(d = 14, h = 6); }
piece("LED light", "bought", "#fff2c0") translate([0, 44, zt - 4]) cylinder(d = 40, h = 8, center = true);
piece("microcontroller board", "bought", "#1f7a55") translate([0, 34, b + 7]) cube([70, 54, 14], center = true);
piece("motor driver", "bought", "#8a2be0") for (i = [-1 : 1]) translate([i*30, -14, b + 7]) cube([24, 26, 14], center = true);
piece("USB socket", "bought", steel) translate([28, yp + 6, b + 2]) cube([9, 8, 4], center = true);
