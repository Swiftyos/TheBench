// Floating shelf
// also: hidden bracket shelf, floating shelves, invisible shelf, picture shelf
// A shelf with no brackets to be seen. It's hollow, and slides over a frame of arms that's screwed to the wall.
place("wall");
width = 700;      // how wide the shelf is
depth = 220;      // how deep the shelf is
thick = 51;       // how thick the shelf is
arms = 4;         // how many arms there are inside
batten = 27;      // how thick the wall batten is
holds(12, "books and a plant", "top board");
ply = 12; gap = 0.5; in = thick - 2*ply; reach = depth - 60;
piece("wall batten", "wood", "#e2c08d") translate([0, -batten/2, thick/2]) cube([width - 46, batten, in - 2*gap], center = true);
for (i = [0 : arms - 1]) piece("arm", "wood", "#e2c08d") translate([(arms < 2 ? 0 : i/(arms - 1) - 0.5)*(width - 90), -batten - reach/2, thick/2]) cube([44, reach, in - 2*gap], center = true);
slides([0, -1, 0], by = depth*0.8) {
  piece("top board", "plywood", "#3f8f9c") translate([0, -depth/2, thick - ply/2]) cube([width, depth, ply], center = true);
  piece("bottom board", "plywood", "#3f8f9c") translate([0, -depth/2, ply/2]) cube([width, depth, ply], center = true);
  piece("front edge", "wood", "#4fa0ad") translate([0, -depth + 10, thick/2]) cube([width, 20, in], center = true);
  for (s = [-1, 1]) piece("end edge", "wood", "#4fa0ad") translate([s*(width/2 - 10), -(depth - 20)/2, thick/2]) cube([20, depth - 20, in], center = true);
}
