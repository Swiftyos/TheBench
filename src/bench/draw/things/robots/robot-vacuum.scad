// Robot vacuum
// also: robot vacuum cleaner, automatic vacuum, vacuuming robot, floor cleaning robot
// A flat round robot that sweeps dust into a box while it drives round the room. The turret on top measures how far the walls are, and the front gives way when it bumps into something.
place("floor");
across = 330;     // how wide it is
height = 84;      // how high the body is
lift = 9;         // how far the body is off the floor
wheel = 66;       // how big the wheels are across
bumper = 9;       // how thick the bumper is
wall = 3;         // how thick the shell is
R = across/2; gap = 1.5; wx = R*0.68; bz = lift + 3; brush = 44; by = -R*0.4;
module rim(o, z0, z1) translate([0, 0, z0]) rotate_extrude() polygon([[0, 0], [R - o, 0], [R - o, z1 - z0 - 12], [R - o - 4, z1 - z0 - 4], [R - o - 12, z1 - z0], [0, z1 - z0]]);
module front(o) rotate([0, 0, 180]) translate([-R*2, 0, 0]) cube([R*4, R*2, height*2]);
piece("base plate", "printed plastic", "#2b2e33") translate([0, 0, lift]) linear_extrude(3) difference() { circle(r = R - bumper - gap); for (s = [-1, 1]) translate([s*wx, 0]) square([32, wheel + 10], center = true); translate([0, by]) square([190, brush + 8], center = true); translate([0, -R*0.76]) circle(d = 34); }
piece("shell", "printed plastic", "#f7f5ef") difference() {
  union() { intersection() { rim(0, bz, height); translate([-R, 0, 0]) cube([2*R, R, height*2]); } rim(bumper + gap, bz, height); }
  rim(bumper + gap + wall, bz - 1, height - wall);
  translate([0, R*0.62, height]) cube([R*0.9, R*0.5, 9], center = true);
}
slides([0, 1, 0], by = 4) piece("bumper", "printed plastic", "#2f3b4a") difference() { rim(0, bz, height - 10); translate([0, 0, 0]) cylinder(r = R - bumper, h = height*2); translate([-R*2, -gap, 0]) cube([R*4, R*4, height*2]); }
opens([0, R*0.62 + R*0.25, height], [1, 0, 0], by = -75) piece("dust box lid", "printed plastic", "#e2e0d8") translate([0, R*0.62, height - 2]) linear_extrude(2) difference() { square([R*0.9 - 1, R*0.5 - 1], center = true); translate([0, -R*0.16]) scale([1, 0.35]) circle(d = 50); }
turns([0, -R*0.12, height], [0, 0, 1]) piece("distance sensor", "bought", "#2f3b4a") translate([0, -R*0.12, height]) difference() { cylinder(d = 78, h = 20); translate([0, -30, 11]) cube([44, 30, 8], center = true); }
piece("start button", "bought", "#33c3a5") translate([0, -R*0.62, height - 1]) cylinder(d = 26, h = 3);
piece("LED", "bought", "#ffd23f") translate([R*0.22, -R*0.62, height - 1]) cylinder(d = 7, h = 3);
for (s = [-1, 1]) {
  piece("gear motor", "bought", "#e8e4d8") translate([s*(wx - 28), 20, wheel/2]) cube([20, 60, 22], center = true);
  turns([s*wx, 0, wheel/2], [1, 0, 0]) piece("wheel", "rubber", "#23262a") translate([s*wx, 0, wheel/2]) rotate([0, 90, 0]) linear_extrude(22, center = true) difference() { union() { circle(d = wheel - 5); for (a = [0 : 15 : 345]) rotate(a) translate([wheel/2 - 2.5, 0]) square([5, 4], center = true); } circle(d = 8); }
  piece("wheel axle", "steel", "#b9bdc2") translate([s*(wx - 6), 0, wheel/2]) rotate([0, 90, 0]) cylinder(d = 8, h = 32, center = true);
}
turns([0, by, brush/2 + 1], [1, 0, 0]) piece("brush roller", "bought", "#33c3a5") translate([0, by, brush/2 + 1]) rotate([0, 90, 0]) linear_extrude(180, center = true, twist = 60) { circle(d = 22); for (a = [0 : 60 : 300]) rotate(a) translate([14, 0]) square([16, 3], center = true); }
turns([-R*0.7, -R*0.5, 6], [0, 0, 1]) piece("side brush", "bought", "#33c3a5") translate([-R*0.7, -R*0.5, 2]) { cylinder(d = 24, h = lift - 2); for (a = [0 : 120 : 240]) rotate(a + 20) translate([32, 0, 1.5]) cube([64, 7, 3], center = true); }
piece("caster", "bought", "#8a8d90") translate([0, -R*0.76, 10]) { sphere(d = 20); cylinder(d = 32, h = 14); }
piece("back skid", "printed plastic", "#2b2e33") translate([0, R*0.78, 0]) { translate([0, 0, 8]) sphere(d = 16); translate([0, 0, 5]) cylinder(d = 16, h = lift - 5); }
piece("dust box", "clear plastic", "#9fb8c4") translate([0, R*0.5, bz + 20]) difference() { cube([R*0.8, R*0.42, 40], center = true); translate([0, 0, 3]) cube([R*0.8 - 5, R*0.42 - 5, 40], center = true); }
piece("battery pack", "bought", "#26282c") translate([0, -R*0.02, bz + 14]) cube([80, 40, 28], center = true);
piece("microcontroller board", "bought", "#1f7a55") translate([0, -R*0.02, bz + 28 + 7]) cube([70, 40, 14], center = true);
