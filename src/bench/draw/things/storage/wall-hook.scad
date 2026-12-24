// Wall hook
// also: coat hook, hook, towel hook, single hook, door hook, utility hook, hat hook
// One printed hook on a round-cornered plate, with two sunk holes for screws. The tip turns up so nothing slides off.
place("wall");
height = 95;      // how high the plate is
width = 36;       // how wide the plate is
reach = 48;       // how far the hook sticks out
thick = 14;       // how thick the hook is
plate = 6;        // how thick the plate is
screw = 5;        // how big the screw holes are
holds(5, "a heavy coat", "hook");
d = thick; z0 = height*0.52; low = 22; r = (reach - plate - d)/2 + d*0.1; yc = -plate - r - d*0.25;
path = concat([[0, -plate + d*0.3, z0 + 4]], [for (a = [0 : 15 : 185]) [0, yc + r*cos(a), low + d/2 - r*sin(a)*0.9]], [[0, yc - r - 2.5, low + d/2 + 12], [0, yc - r - 5, low + d/2 + 20]]);
piece("hook", "printed plastic", "#e07a3f") difference() {
  union() {
    rotate([90, 0, 0]) translate([0, height/2, 0]) { linear_extrude(plate - 1.5) offset(12) square([width - 24, height - 24], center = true); translate([0, 0, plate - 1.6]) linear_extrude(1.6, scale = 0.93) offset(12) square([width - 24, height - 24], center = true); }
    for (i = [0 : len(path) - 2]) hull() { translate(path[i]) sphere(d = d*(i > 11 ? 0.94 : 1), $fn = 20); translate(path[i + 1]) sphere(d = d*(i > 11 ? 0.9 : 1), $fn = 20); }
    translate(path[len(path) - 1]) sphere(d = d*1.25, $fn = 24);
  }
  for (z = [height - 13, height*0.72 + 0]) translate([0, 0.1, z]) rotate([90, 0, 0]) { cylinder(d = screw, h = 40); translate([0, 0, plate - screw*0.5]) cylinder(d1 = screw, d2 = screw*2.1, h = screw*0.55); }
  translate([-50, 0, -100]) cube([100, 50, 400]);
}
