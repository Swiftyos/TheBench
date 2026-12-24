// Toy car
// also: wooden car, toy automobile, push-along car, wooden toy car, toy racing car
// A chunky wooden car to push along, on four wheels that turn. Two wooden people look out through the windows.
place("floor");
long = 190;       // how long the car is
cabin = 42;       // how high the cabin is above the bonnet
wheel = 42;       // how big the wheels are
tyre = 18;        // how thick the wheels are
middle = 44;      // how thick the middle of the car is
side = 9;         // how thick the coloured sides are
rounded = 5;      // how much the edges are rounded
L = long/2; ya = long*0.29; za = wheel/2; z0 = wheel*0.32; zw = wheel + 16; top = zw + cabin; x1 = middle/2; x2 = x1 + 1 + tyre; red = "#e23b3b"; yellow = "#ffcf3f";
module flat(w) rotate([90, 0, 90]) linear_extrude(w, center = true) children();
/* The car seen from the side, with a hole right through for each window. */
piece("body", "hardwood", "#fbf0d8") {
  flat(middle) { polygon([[-L, z0], [-L, zw - 9], [-long*0.2, zw], [-long*0.1, top], [long*0.22, top], [long*0.34, zw], [L, zw - 6], [L, z0]]); fillet(9);
    cut() { polygon([[-long*0.14, zw + 4], [-long*0.06, top - 9], [long*0.04, top - 9], [long*0.04, zw + 4]]); fillet(4); }
    cut() { polygon([[long*0.09, zw + 4], [long*0.09, top - 9], [long*0.19, top - 9], [long*0.27, zw + 4]]); fillet(4); } }
  fillet(rounded, "left outline, right outline"); hole(9, [[-ya, za], [ya, za]], from = "left");
}
for (y = [-long*0.03, long*0.15]) piece(y < 0 ? "driver" : "passenger", "wood", y < 0 ? "#2f7fd1" : "#37b36b") translate([0, y, zw + 4]) { cylinder(d = cabin*0.36, h = cabin*0.26); translate([0, 0, cabin*0.38]) sphere(d = cabin*0.36); }
for (s = [-1, 1]) {
  piece("side", "plywood", red) { translate([s*(x1 + side/2), 0, 0]) flat(side) { translate([4 - L, z0 + 2]) square([long - 8, zw - z0 - 8]); fillet(8); for (y = [-ya, ya]) cut() translate([y, za]) circle(d = wheel + 8); } }
  translate([s*(x1 + side), 0, (z0 + zw)/2 - 2]) rotate([90, 0, s*90]) { piece("number disc", "plywood", "#ffffff") cylinder(d = 28, h = 3); piece("number", "felt", "#26282b") translate([0, 0, 3]) linear_extrude(2) text("7", size = 17, halign = "center", valign = "center"); }
  piece("headlight", "wood", yellow) translate([s*x1*0.5, -L, (z0 + zw)/2]) rotate([90, 0, 0]) cylinder(d = 11, h = 5);
}
piece("bumper", "wood", "#8d949c") translate([0, -L - 5, z0 + 5]) { cube([middle - 6, 10, 10], center = true); fillet(4, "front"); }
for (y = [-ya, ya]) turns([0, y, za], [1, 0, 0]) translate([0, y, za]) rotate([0, 90, 0]) {
  piece("axle", "wood", "#d9b382") cylinder(d = 8, h = 2*x2, center = true);
  for (s = [-1, 1]) {
    piece("wheel", "hardwood", "#33373d") translate([0, 0, s*(x2 - tyre/2)]) { cylinder(d = wheel, h = tyre, center = true); fillet(3, "outline"); hole(8); }
    piece("hub cap", "plywood", yellow) translate([0, 0, s*(x2 + 2)]) cylinder(d = wheel*0.42, h = 4, center = true);
  }
}
