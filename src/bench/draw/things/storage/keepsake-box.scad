// Keepsake box
// also: memory box, wooden gift box, love letter box, finger joint box, small wooden box with a lid
// A small box with corners that lock together like fingers. A heart of darker wood is set into the lid.
place("desk");
width = 220;      // how wide it is
depth = 150;      // how deep it is
height = 80;      // how high the box is
board = 9;        // how thick the wood is
fingers = 5;      // how many fingers there are in each corner
heart = 70;       // how big the heart is
holds(3, "letters and photos", "bottom");
b = board; lid = 27; pitch = height/fingers; in = width - 2*b; wood = "#d9a35f"; dark = "#7a3f22";
module heart_shape(w) { rotate(45) square(w*0.52, center = true); for (s = [-1, 1]) translate([s*w*0.184, w*0.184]) circle(d = w*0.52); }
module cut(odd, h, n) for (i = [0 : n - 1]) if (i % 2 == odd) translate([-0.1, i*h/n]) square([b + 0.1, h/n]);
module wall(l, odd, h, n) linear_extrude(b, center = true) difference() { translate([-l/2, 0]) square([l, h]); translate([-l/2, 0]) cut(odd, h, n); translate([l/2, 0]) mirror([1, 0]) cut(odd, h, n); }
for (s = [-1, 1]) { piece(s < 0 ? "front" : "back", "plywood", wood) translate([0, s*(depth - b)/2, 0]) rotate([90, 0, 0]) wall(width, 0, height, fingers); piece("side", "plywood", "#c98f52") translate([s*(width - b)/2, 0, 0]) rotate([90, 0, 90]) wall(depth, 1, height, fingers); }
piece("bottom", "plywood", wood) translate([0, 0, 3]) cube([in, depth - 2*b, 6], center = true);
piece("felt lining", "felt", "#3f6f7f") translate([0, 0, 7]) cube([in, depth - 2*b, 2], center = true);
opens([0, depth/2, height], [1, 0, 0], by = -105) translate([0, 0, height]) {
  for (s = [-1, 1]) { piece("lid rail", "plywood", wood) translate([0, s*(depth - b)/2, 0]) rotate([90, 0, 0]) wall(width, 0, lid - 6, 2); piece("lid side", "plywood", "#c98f52") translate([s*(width - b)/2, 0, 0]) rotate([90, 0, 90]) wall(depth, 1, lid - 6, 2); }
  piece("lid top", "plywood", wood) translate([0, 0, lid - 6]) linear_extrude(6) difference() { offset(3) square([width - 6, depth - 6], center = true); heart_shape(heart); }
  piece("heart", "plywood", dark) translate([0, 0, lid - 6]) linear_extrude(6) heart_shape(heart);
  piece("clasp", "bought", "#c9a227") translate([0, -depth/2, 0]) rotate([90, 0, 0]) { linear_extrude(2) hull() { translate([0, 12]) square([18, 14], center = true); translate([0, -4]) circle(d = 14); } translate([0, -4, 2]) cylinder(d = 7, h = 4); }
}
