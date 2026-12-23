// Line follower robot
// also: line following robot, line tracking robot, two wheeled robot, robot car
// A little car that follows a black line: sensors under its nose tell the board which wheel to slow down.
place("floor");
length = 180;     // how long the body is
width = 130;      // how wide the body is
wheel = 66;       // how big the wheels are across
deck = 3;         // how thick the plate is
gap = 6;          // how far the line sensor is off the ground
axle_y = length*0.22;
deck_z = wheel/2 + 13;
module plate() linear_extrude(deck) difference() {
  hull() { translate([0, length/2 - 20]) square([width - 30, 40], center = true); for (s = [-1, 1]) translate([s*(width/2 - 34), -length/2 + 18]) circle(d = 36); }
  for (s = [-1, 1]) translate([s*(width - 22)/2, axle_y]) square([30, wheel + 12], center = true);
}
piece("deck", "clear plastic", "#9fd3e6") translate([0, 0, deck_z]) plate();
for (s = [-1, 1]) {
  piece("gear motor", "bought", "#f2c230") translate([s*(width/2 - 36), axle_y - 10, deck_z - 11.5]) cube([19, 64, 22.5], center = true);
  turns([s*width/2, axle_y, wheel/2], [1, 0, 0]) {
    piece("wheel", "printed plastic", "#f4f1e8") translate([s*(width/2 - 11), axle_y, wheel/2]) rotate([0, 90, 0]) difference() { cylinder(d = wheel - 10, h = 24, center = true); for (a = [0 : 60 : 300]) rotate(a) translate([wheel*0.26, 0, 0]) cylinder(d = wheel*0.17, h = 30, center = true); }
    piece("tyre", "rubber", "#23262a") translate([s*(width/2 - 11), axle_y, wheel/2]) rotate([0, 90, 0]) rotate_extrude() translate([wheel/2 - 5, 0]) square([10, 24], center = true);
  }
}
piece("caster post", "printed plastic", "#e9e2cc") translate([0, -length/2 + 42, 16]) cylinder(d = 16, h = deck_z - 16);
piece("ball caster", "bought", "#b9bdc2") translate([0, -length/2 + 42, 8]) { sphere(d = 16); translate([0, 0, 2]) cylinder(d = 22, h = 6); }
piece("sensor arm", "printed plastic", "#e9e2cc") translate([0, -length/2 + 12, (deck_z + gap + 8)/2]) cube([30, 8, deck_z - gap - 8], center = true);
piece("line sensor", "bought", "#1f6f4a") translate([0, -length/2 + 12, gap + 4]) cube([70, 14, 8], center = true);
piece("microcontroller board", "bought", "#1c5d99") translate([0, -length/2 + 62, deck_z + deck + 7]) cube([54, 70, 14], center = true);
piece("battery box", "bought", "#26282c") translate([0, length/2 - 38, deck_z + deck + 10]) cube([62, 60, 20], center = true);
piece("motor driver", "bought", "#b5302b") translate([0, length/2 - 38, deck_z - 7]) cube([26, 24, 14], center = true);
