// Hinge
// also: door hinge, butt hinge, printed hinge, cabinet hinge, box hinge, pin hinge
// Two plates with knuckles that fit between each other, and one steel pin through them all. It's drawn half open.
place("desk");
long = 80;        // how long it is
leaf = 38;        // how wide each plate is
thick = 4;        // how thick the plates are
pin = 5;          // how thick the pin is
knuckles = 5;     // how many knuckles there are
holes = 3;        // how many screw holes there are in each plate
R = pin/2 + thick*0.75; s = long/knuckles; up = 70; r = 7;
module plate(odd) difference() {
  union() {
    linear_extrude(thick) hull() { for (x = [-1, 1]) translate([x*(long/2 - r), -leaf + r]) circle(r = r); translate([-long/2, -R - 1.8]) square([long, 1]); }
    for (i = [0 : knuckles - 1]) if (i % 2 == odd) translate([-long/2 + i*s + (i == 0 ? 0 : 0.2), 0, 0]) rotate([90, 0, 90]) linear_extrude(s - (i == 0 || i == knuckles - 1 ? 0.2 : 0.4)) { translate([0, R]) circle(r = R); translate([-R - 1.9, 0]) square([R + 1.9, thick]); }
  }
  translate([0, 0, R]) rotate([0, 90, 0]) cylinder(d = pin + (odd ? 0.4 : 0), h = long + 2, center = true);
  for (j = [0 : holes - 1]) translate([(j - (holes - 1)/2)*long/holes, -leaf*(j % 2 == 0 ? 0.66 : 0.5), 0]) { translate([0, 0, -1]) cylinder(d = 4.5, h = thick + 2); translate([0, 0, thick - 2.4]) cylinder(d1 = 4.5, d2 = 9.7, h = 2.6); }
}
piece("flat plate", "printed plastic", "#3f8f9c") plate(0);
opens([0, 0, R], [1, 0, 0], by = 170 - up) piece("swinging plate", "printed plastic", "#e07a3f") translate([0, 0, R]) rotate([up, 0, 0]) translate([0, 0, -R]) mirror([0, 1, 0]) plate(1);
piece("pin", "steel", "#c3cbd0") translate([0, 0, R]) rotate([0, 90, 0]) { cylinder(d = pin, h = long + 1, center = true); for (e = [-1, 1]) translate([0, 0, e*(long/2 + 1.5)]) cylinder(d = pin + 3.5, h = 2.8, center = true); }
