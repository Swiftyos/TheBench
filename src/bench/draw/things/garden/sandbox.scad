// Sandbox
// also: sandpit, sand pit, children's sand box, sand play area
// Two rows of boards make a square, with a seat across each corner. Cloth under the sand keeps weeds out and lets the rain through.
place("outside");
side = 1500;      // how wide it is
height = 300;     // how high the sides are
boards = 2;       // how many boards there are up each side
thick = 47;       // how thick the boards are
seat = 420;       // how big the corner seats are
sand = 190;       // how deep the sand is
holds(60, "a child", "corner seat");
b = height/boards; in = side - 2*thick;
module tower(d, h) { cylinder(d1 = d, d2 = d*0.86, h = h); for (a = [0 : 60 : 300]) rotate(a) translate([d*0.33, 0, h - 1]) cube([d*0.16, d*0.2, d*0.2], center = true); }
for (i = [0 : boards - 1], s = [-1, 1]) { piece("long board", "wood", "#c79a63") translate([0, s*(side - thick)/2, b*(i + 0.5)]) cube([side, thick, b - 2], center = true); piece("short board", "wood", "#c79a63") translate([s*(side - thick)/2, 0, b*(i + 0.5)]) cube([thick, in, b - 2], center = true); }
for (a = [0 : 90 : 270]) rotate(a) { piece("corner post", "wood", "#8a6a45") translate([(in - 75)/2, (in - 75)/2, height/2]) cube([75, 75, height], center = true);
  piece("corner seat", "wood", a % 180 == 0 ? "#e4572e" : "#2f8fb5") translate([side/2 + 15, side/2 + 15, height]) linear_extrude(22) polygon([[0, 0], [-seat, 0], [0, -seat]]); }
piece("ground cloth", "cloth", "#3a3d40") translate([0, 0, 1]) cube([in, in, 2], center = true);
piece("sand", "sand", "#e3c98f") translate([0, 0, 2]) linear_extrude(sand) difference() { square(in, center = true); for (x = [-1, 1], y = [-1, 1]) translate([x*in/2, y*in/2]) square(150, center = true); }
translate([-side*0.06, -side*0.04, sand + 2]) { piece("sand castle", "sand", "#d9b56f") { for (x = [-1, 1], y = [-1, 1]) translate([x*130, y*130, 0]) tower(110, 150); for (a = [0 : 90 : 270]) rotate(a) translate([0, 130, 50]) cube([200, 50, 100], center = true); tower(150, 220); }
  piece("flag", "bought", "#e4372e") translate([0, 0, 200]) { cylinder(d = 5, h = 150); translate([0, 0, 105]) rotate([90, 0, 0]) linear_extrude(2) polygon([[0, 0], [70, 20], [0, 42]]); } }
translate([side*0.24, -side*0.2, sand + 2]) { piece("bucket", "printed plastic", "#f2c230") difference() { cylinder(d1 = 110, d2 = 150, h = 140); translate([0, 0, 3]) cylinder(d1 = 105, d2 = 145.5, h = 140); }
  piece("bucket handle", "bought", "#e4372e") translate([0, 0, 128]) rotate([0, 90, 0]) rotate([0, 0, 90]) rotate_extrude(angle = 180) translate([75, 0]) circle(d = 7); }
