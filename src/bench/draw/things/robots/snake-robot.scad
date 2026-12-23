// Snake robot
// also: robot snake, serpentine robot, slithering robot, crawling pipe robot
// A chain of short pieces with a servo between each two. Bending one after the other sends a wave down its body, and it slides along on small wheels, even through a pipe.
place("floor");
links = 9;        // how many pieces it has
link = 78;        // how long each piece is
thick = 56;       // how thick the body is
bend = 32;        // how far it bends, degrees
wheel = 30;       // how big the wheels are
nose = 80;        // how long the head is
zc = 6 + thick/2; green = "#3fae5a"; pale = "#c6e86a"; dark = "#22262b"; red = "#e8452f"; steel = "#c9ccd0"; L = link;
function turn(i) = bend*cos(i*72);
function dir(i) = i <= 0 ? 0 : dir(i - 1) + turn(i);
module body_(l, o) rotate([-90, 0, 0]) linear_extrude(l) offset(20 - o) square(thick - 40, center = true);
module motor() piece("servo", "bought", "#2f7fc4") translate([0, -5.5, 0]) { cube([12, 23, 29], center = true); translate([0, 5.5, 0]) cylinder(d = 8, h = 37, center = true); }
module seg(i) {
  piece("body piece", "printed plastic", i % 2 == 0 ? green : pale) difference() { translate([0, 11, 0]) body_(L - 22, 0); translate([0, 14, 0]) body_(L - 28, 3); }
  piece("lid", "printed plastic", red) translate([0, L/2, thick/2]) linear_extrude(2.5) polygon([[0, -L*0.32], [thick*0.27, 0], [0, L*0.32], [-thick*0.27, 0]]);
  if (i % 2 == 1) piece("battery pack", "bought", "#ffb21f") translate([0, 23, 0]) cube([40, 18, 34], center = true);
  for (k = [-1, 1]) piece("joint arm", "printed plastic", dark) translate([0, 0, k*17.5]) linear_extrude(4, center = true) hull() { circle(d = 16); translate([0, 12]) square([26, 3], center = true); }
  for (k = [-1, 1]) piece("wheel", "rubber", dark) translate([k*(thick/2 + 4), L/2, wheel/2 - zc]) rotate([0, 90, 0]) cylinder(d = wheel, h = 6, center = true);
  piece("axle", "steel", steel) translate([0, L/2, wheel/2 - zc]) rotate([0, 90, 0]) cylinder(d = 4, h = thick + 12, center = true);
  if (i < links - 1) translate([0, L, 0]) { motor(); opens([0, 0, 0], [0, 0, 1], by = 25) rotate(turn(i + 1)) seg(i + 1); }
  else piece("tail", "printed plastic", red) hull() { translate([0, L - 12, 0]) body_(1, 0); translate([0, L + 34, -4]) sphere(d = 14); }
}
translate([0, -L*links*0.42, zc]) { opens([0, 0, 0], [0, 0, 1], by = 25) seg(0);
  motor();
  piece("microcontroller board", "bought", "#1f7a55") translate([0, -nose + 30, 0]) cube([51, 8, 21], center = true);
  piece("switch", "bought", red) translate([0, -22, thick*0.46]) cube([14, 20, 9], center = true);
  piece("head", "printed plastic", green) difference() { hull() { translate([0, -12, 0]) body_(1, -1); translate([0, -nose*0.5, 2]) scale([1.32, 1, 0.92]) sphere(d = thick*0.94); translate([0, -nose + 14, -4]) scale([1.3, 1, 0.7]) sphere(d = 32); } translate([0, -nose + 4, -2]) rotate([90, 0, 0]) cylinder(d = 17, h = 30, center = true); }
  piece("camera", "bought", dark) translate([0, -nose + 14, -2]) { cube([25, 9, 24], center = true); rotate([90, 0, 0]) cylinder(d = 15, h = 17); }
  for (s = [-1, 1]) { piece("eye", "bought", "#ffd23f") translate([s*thick*0.4, -nose*0.58, thick*0.33]) sphere(d = 17); piece("pupil", "bought", dark) translate([s*thick*0.44, -nose*0.58 - 7, thick*0.37]) sphere(d = 7); }
  piece("tongue", "leather", red) translate([0, -nose - 1, -15]) linear_extrude(2) polygon([[-3, 14], [3, 14], [3, -10], [9, -22], [5, -23], [0, -13], [-5, -23], [-9, -22], [-3, -10]]); }
