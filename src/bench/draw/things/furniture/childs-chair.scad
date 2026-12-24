// Child's chair
// also: kids chair, toddler chair, nursery chair, little chair, child's table and chairs
// A small chair cut from plywood. The two sides are the legs, and the back has a heart cut in it that's also the handle.
place("floor");
width = 320;      // how wide it is
depth = 300;      // how deep the seat is
seat = 280;       // how high the seat is
back = 560;       // how high the back is
lean = 8;         // how far the back leans, degrees
board = 18;       // how thick the boards are
heart = 90;       // how big the heart is
holds(45, "a child", "seat");
in = width - 2*board; yb = depth/2 - 14;
module heart_shape(w) { rotate(45) square(w*0.52, center = true); for (s = [-1, 1]) translate([s*w*0.184, w*0.184]) circle(d = w*0.52); }
for (s = [-1, 1]) piece("side", "plywood", "#3a8fb7") translate([s*(width - board)/2, 0, 0]) rotate([90, 0, 90]) linear_extrude(board, center = true) offset(12) offset(-12) difference() {
  union() { polygon([[-depth/2 - 10, 0], [depth/2 + 45, 0], [depth/2, seat], [-depth/2, seat]]); translate([yb, seat - 20]) rotate(-lean) translate([-60, 0]) square([72, (back - seat)*0.62]); translate([-depth/2, seat - 5]) square([depth, 30]); }
  hull() { translate([-depth*0.16, -1]) circle(d = depth*0.36); translate([depth*0.2, -1]) circle(d = depth*0.36); translate([0, seat*0.45]) circle(d = depth*0.3); }
}
piece("seat", "plywood", "#ffd166") translate([0, -8, seat - board/2]) cube([in, depth - 34, board], center = true);
piece("front rail", "plywood", "#ef6f6c") translate([0, -depth/2 + 50, seat - board - 35]) cube([in, board, 70], center = true);
translate([0, yb, seat - 20]) rotate([-lean, 0, 0]) piece("backrest", "plywood", "#ef6f6c") translate([0, -board/2 - 8, 45]) rotate([90, 0, 0]) linear_extrude(board, center = true) difference() {
  hull() { translate([-in/2, 0]) square([in, 40]); for (s = [-1, 1]) translate([s*(in/2 - 60), back - seat - 85]) circle(d = 120); }
  translate([0, (back - seat)*0.5]) heart_shape(heart);
}
