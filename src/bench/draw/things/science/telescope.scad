// Telescope
// also: refractor, refracting telescope, astronomical telescope, star telescope, stargazing telescope
// A big lens at the front gathers light from the moon and the stars, and a small one at the back makes the picture larger. The tube tips and turns on a wooden tripod.
place("floor");
length = 900;     // how long the tube is
tube = 84;        // how wide the tube is
high = 1300;      // how high the middle of the tube is
stance = 800;     // how far apart the feet are
leg = 54;         // how wide the legs are
tilt = 30;        // how far it points up, degrees
hx = tube/2; R = stance/1.732; h1 = high - hx - 140; r1 = 48; lw = 22/sin(atan2(h1, R - r1)); zs = h1*0.56; back = length*0.45; front = -length*0.55;
wood = "#b9783f"; pale = "#e2c08d"; dark = "#26282c"; brass = "#d9a53a";
function inside(z) = r1 + (R - lw/2 - r1)*(h1 - z)/(h1 - 12);
for (a = [90, 210, 330]) rotate(a) {
  piece("leg", "hardwood", wood) rotate([90, 0, 0]) linear_extrude(leg, center = true) polygon([[r1, h1], [r1 + lw, h1], [R + lw/2, 12], [R - lw/2, 12]]);
  piece("foot", "rubber", dark) translate([R, 0, 0]) cylinder(d = 44, h = 12);
}
piece("tray", "plywood", pale) translate([0, 0, zs]) linear_extrude(12) difference() { hull() for (a = [90, 210, 330]) rotate(a) translate([inside(zs + 6) - 10, 0]) square([20, leg], center = true); circle(r = inside(zs)*0.3); }
piece("tripod head", "plywood", wood) translate([0, 0, h1]) cylinder(d = tube + 96, h = 18);
turns([0, 0, h1 + 18], [0, 0, 1]) translate([0, 0, h1 + 18]) {
  piece("turntable", "plywood", pale) linear_extrude(18) offset(16) square([tube + 80, 80], center = true);
  for (s = [-1, 1]) piece("fork side", "plywood", wood) translate([s*(hx + 42), 0, 18]) rotate([90, 0, 90]) linear_extrude(18, center = true) difference() { hull() { translate([0, 1]) square([96, 2], center = true); translate([0, hx + 104]) circle(d = 64); } translate([0, hx + 104]) circle(d = 18.4); }
  opens([0, 0, hx + 122], [1, 0, 0], by = 20) translate([0, 0, hx + 122]) rotate([-tilt, 0, 0]) {
    for (y = [-44, 44]) piece("tube ring", "plywood", pale) translate([0, y, 0]) rotate([90, 0, 0]) linear_extrude(18, center = true) difference() { offset(14) square(tube + 8, center = true); circle(d = tube); }
    for (s = [-1, 1]) {
      piece("side plate", "plywood", pale) translate([s*(hx + 24), 0, 0]) cube([12, 106, 60], center = true);
      piece("pivot", "wood", wood) translate([s*(hx + 18), 0, 0]) rotate([0, s*90, 0]) cylinder(d = 18, h = 46);
      piece("lock knob", "bought", brass) translate([s*(hx + 54), 0, 0]) rotate([0, s*90, 0]) cylinder(d = 50, h = 20);
      piece("focus knob", "bought", brass) translate([s*26, back + 34, 0]) rotate([0, s*90, 0]) cylinder(d = 26, h = 20);
    }
    piece("tube", "cardboard", "#f4f1e8") translate([0, back, 0]) rotate([90, 0, 0]) linear_extrude(length) difference() { circle(d = tube); circle(d = tube - 6); }
    piece("dew shield", "printed plastic", dark) translate([0, front + 60, 0]) rotate([90, 0, 0]) linear_extrude(130) difference() { circle(d = tube + 8); circle(d = tube); }
    piece("front lens", "bought", "#8fcbe8") translate([0, front + 12, 0]) rotate([90, 0, 0]) cylinder(d = tube - 6, h = 9);
    piece("focus holder", "printed plastic", dark) translate([0, back, 0]) rotate([-90, 0, 0]) difference() { union() { translate([0, 0, -18]) cylinder(d = tube - 6, h = 19); cylinder(d1 = tube + 6, d2 = 46, h = 54); } translate([0, 0, -20]) cylinder(d = 30, h = 90); }
    piece("focus tube", "aluminium", "#c9ccd0") translate([0, back + 20, 0]) rotate([-90, 0, 0]) linear_extrude(110) difference() { circle(d = 30); circle(d = 27); }
    piece("corner mirror", "bought", dark) translate([0, back + 150, 0]) { cube([36, 40, 36], center = true); chamfer(14, "bottom back"); }
    piece("eyepiece", "bought", dark) translate([0, back + 150, 18]) { cylinder(d = 26, h = 24); translate([0, 0, 22]) cylinder(d = 34, h = 26); }
    piece("finder", "bought", dark) translate([0, back - 60, hx + 26]) rotate([90, 0, 0]) { cylinder(d = 20, h = 190); translate([0, 0, 180]) cylinder(d = 28, h = 34); }
    for (y = [90, 200]) piece("finder holder", "printed plastic", brass) translate([0, back - y, hx + 8]) cube([14, 14, 19], center = true);
  }
}
