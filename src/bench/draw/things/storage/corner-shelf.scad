// Corner shelf
// also: corner shelves, corner unit, corner bookcase, corner rack
// Quarter-round shelves that sit in the corner of a room, on two side boards with a wavy front edge.
place("wall");
size = 280;       // how wide each side is
height = 900;     // how high it is
shelves = 4;      // how many shelves there are
board = 18;       // how thick the boards are
waist = 70;       // how much the sides curve in between the shelves
holds(8, "plants and books", "shelf");
step = (height - 60 - board)/max(1, shelves - 1); w = size/cos(45);
module side(len) difference() {
  square([len, height]);
  for (i = [0 : shelves - 2]) if (shelves > 1) translate([size + step*0.42*0.42 - waist + 50, 30 + board/2 + (i + 0.5)*step]) scale([0.42, 1]) circle(d = step*0.84);
  for (e = [0, 1]) translate([size - 40, e*height]) rotate(45) square(34, center = true);
}
translate([0, -size*sin(45) - board, 0]) rotate(45) {
  piece("left side", "plywood", "#d9a866") translate([0, size, 0]) rotate([90, 0, 0]) translate([size, 0, 0]) mirror([1, 0, 0]) translate([0, 0, -board]) linear_extrude(board) side(size);
  piece("right side", "plywood", "#d9a866") translate([size, size, 0]) rotate([90, 0, -90]) translate([0, 0, -board]) linear_extrude(board) side(size);
  for (i = [0 : shelves - 1]) piece("shelf", "plywood", i % 2 ? "#5a9e8f" : "#f1ece0") translate([size, size, 30 + i*step]) linear_extrude(board) intersection() { translate([-size, -size]) square(size); circle(r = size - 12); }
}
