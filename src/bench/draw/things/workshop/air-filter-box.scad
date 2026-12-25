// Air filter box
// also: DIY air purifier, box fan filter, air cleaner, workshop air filter, filter cube
// Four pleated filters make the sides of a box, and a fan on top pulls the air through them. It takes smoke, pollen and fine dust out of a room.
place("floor");
side = 500;       // how wide each filter is
thick = 44;       // how thick each filter is
pleats = 16;      // how many folds each filter has
fan = 100;        // how high the fan is
blades = 5;       // how many blades the fan has
foot = 30;        // how high the feet are
card = "#e8e3d6"; edge = "#2f6f7f"; dark = "#26292d"; white = "#f4f1ea"; brown = "#c9a27a"; red = "#cf3a2b"; W = side + thick; zc = foot + 7 + side/2; zt = foot + 7 + side; rim = 26; in = side - 2*rim; fr = side/2 - 24; zf = zt + 7;
module flat(z, t) translate([0, 0, z]) linear_extrude(t) children();
piece("bottom panel", "cardboard", brown) flat(foot, 7) offset(4) square(W + thick - 8, center = true);
for (x = [-1, 1], y = [-1, 1]) piece("foot", "rubber", dark) translate([x*side*0.42, y*side*0.42, 0]) cylinder(d1 = 40, d2 = 50, h = foot);
for (a = [0 : 90 : 270]) rotate(a) translate([-thick/2, -W/2, zc]) {
  piece("filter frame", "cardboard", card) difference() { cube([side, thick, side], center = true); cube([in, thick + 2, in], center = true); }
  piece("filter", "paper", white) translate([0, 0, -in/2]) linear_extrude(in) { p = in/pleats; polygon(concat([for (i = [0 : 2*pleats]) [-in/2 + i*p/2, i % 2 ? thick/2 - 4 : -thick/2 + 5]], [for (i = [2*pleats : -1 : 0]) [-in/2 + i*p/2, (i % 2 ? thick/2 - 4 : -thick/2 + 5) + 2.6]])); }
  piece("wire grille", "bought", "#b9bec4") for (i = [-2 : 2]) translate([i*in/5, -thick/2 + 2, 0]) cube([2, 3, in + 8], center = true);
  piece("arrow", "paper", edge) translate([side/2 - 70, -thick/2 - 0.5, side/2 - 13]) rotate([90, 0, 0]) linear_extrude(1, center = true) polygon([[-30, -3], [6, -3], [6, -8], [22, 0], [6, 8], [6, 3], [-30, 3]]);
}
piece("top panel", "cardboard", brown) flat(zt, 7) difference() { offset(4) square(W + thick - 8, center = true); circle(r = fr); }
piece("fan", "bought", dark) flat(zf, fan) difference() { offset(40) square(side + 10 - 80, center = true); circle(r = fr); }
piece("fan hub", "bought", dark) translate([0, 0, zf + 6]) { cylinder(d = 110, h = 22); for (a = [45 : 90 : 315]) rotate(a) translate([fr/2, 0, 5]) cube([fr + 4, 14, 10], center = true); }
turns([0, 0, zf], [0, 0, 1]) piece("fan blades", "bought", "#7fc4d9") translate([0, 0, zf + 29]) { cylinder(d = 100, h = 40); for (i = [0 : blades - 1]) rotate(i*360/blades) translate([40, 0, 20]) rotate([28, 0, 0]) linear_extrude(4, center = true) offset(16) offset(-16) polygon([[0, -30], [fr - 56, -64], [fr - 48, 58], [0, 34]]); }
piece("fan grille", "bought", "#b9bec4") translate([0, 0, zf + fan - 6]) { for (q = [0.18 : 0.2 : 1]) rotate_extrude() translate([fr*q, 0]) circle(d = 6); cylinder(d = 70, h = 8, center = true); for (a = [0 : 30 : 330]) rotate(a) translate([fr/2 + 10, 0, 0]) cube([fr - 14, 5, 5], center = true); }
piece("fan knob", "bought", red) translate([side/2 - 34, -side/2 + 34, zf + fan]) { cylinder(d = 38, h = 8); translate([0, 0, 8]) cube([32, 9, 16], center = true); }
for (x = [-1, 1], y = [-1, 1]) piece("corner tape", "bought", edge) translate([x*(W/2 + thick/2 - 29), y*(W/2 + thick/2 - 29), zc]) difference() { cube([60, 60, side], center = true); translate([-x*31, -y*31, 0]) cube([120, 120, side + 2], center = true); }
piece("fan handle", "bought", dark) translate([0, side/2 + 5, zf + fan*0.6]) sweep([[-60, -2, 0], [-60, 30, 0], [60, 30, 0], [60, -2, 0]], d = 14, bend = 14);
