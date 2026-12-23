// Cube shelf
// also: cube storage, cubby shelf, cube bookcase, record shelf, cubbies, box shelf
// Square holes in rows, from boards that slot into each other. Two of them have a pull-out box.
place("floor");
across = 3;       // how many cubes there are side by side
up = 2;           // how many cubes there are on top of each other
cube_size = 330;  // how wide each cube is inside
depth = 380;      // how deep it is
board = 18;       // how thick the boards are
feet = 90;        // how high the feet are
holds(20, "books and records", "top");
p = cube_size + board; w = across*p + board; h = up*p + board; box = cube_size - 14;
for (z = [0, h - board]) piece(z ? "top" : "bottom", "wood", "#f1ece0") translate([-w/2, -depth/2, feet + z]) cube([w, depth, board]);
for (x = [0, w - board]) piece("side", "wood", "#f1ece0") translate([-w/2 + x, -depth/2, feet + board]) cube([board, depth, h - 2*board]);
if (up > 1) for (j = [1 : up - 1]) piece("shelf", "wood", "#f1ece0") difference() { translate([-w/2 + board, -depth/2 + 3, feet + j*p]) cube([w - 2*board, depth - 9, board]); if (across > 1) for (i = [1 : across - 1]) translate([-w/2 + i*p, -depth/2, feet + j*p - 1]) cube([board, depth/2, board + 2]); }
if (across > 1) for (i = [1 : across - 1]) piece("upright", "wood", "#f1ece0") difference() { translate([-w/2 + i*p, -depth/2 + 3, feet + board]) cube([board, depth - 9, h - 2*board]); if (up > 1) for (j = [1 : up - 1]) translate([-w/2 + i*p - 1, 0, feet + j*p]) cube([board + 2, depth/2 + 1, board]); }
piece("back", "plywood", "#d9c9a8") translate([-w/2, depth/2 - 6 + 6, feet]) cube([w, 6, h]);
for (x = [-1, 1], y = [-1, 1]) piece("foot", "hardwood", "#a9713b") translate([x*(w/2 - 60), y*(depth/2 - 55), 0]) cylinder(d1 = 24, d2 = 40, h = feet);
for (n = [0, 1]) if (n < across*up) { i = n ? across - 1 : 0; j = n && up > 1 ? 1 : 0; translate([-w/2 + board + i*p + cube_size/2, -depth/2 + 6, feet + board + j*p + 1]) slides([0, -1, 0], by = depth*0.7) {
  piece("box front", "plywood", n ? "#e07a3f" : "#3f7f8c") translate([0, 9, box/2]) rotate([90, 0, 0]) linear_extrude(9, center = true) difference() { square(box, center = true); hull() for (s = [-1, 1]) translate([s*35, box/2 - 55]) circle(d = 28); }
  piece("box back", "plywood", "#e2c08d") translate([-box/2, depth - 40, 0]) cube([box, 9, box]);
  for (s = [-1, 1]) piece("box side", "plywood", n ? "#e07a3f" : "#3f7f8c") translate([s*(box/2 - 4.5) - 4.5, 13.5, 0]) cube([9, depth - 53.5, box]);
  piece("box bottom", "plywood", "#e2c08d") translate([-box/2 + 9, 13.5, 0]) cube([box - 18, depth - 53.5, 9]);
} }
