// Child's table
// also: kids table, play table, toddler table, child's table and chairs, art table, drawing table for kids
// A low table with round corners. A roll of paper hangs at one end and runs over the top, so there's always a clean sheet to draw on.
place("floor");
width = 800;      // how wide the top is
depth = 520;      // how deep the top is
height = 500;     // how high the top is
leg = 44;         // how thick the legs are
paper = 380;      // how wide the paper is
corner = 60;      // how round the corners are
holds(35, "a child leaning on it", "top");
top = 18; rail = 20; under = height - top; lx = width/2 - 95; ly = depth/2 - 60; roll = 80;
piece("top", "plywood", "#ffd166") translate([0, 0, under]) linear_extrude(top) offset(corner) square([width - 2*corner, depth - 2*corner], center = true);
for (x = [-1, 1], y = [-1, 1]) piece("leg", "wood", x*y > 0 ? "#ef6f6c" : "#3a8fb7") translate([x*lx, y*ly, 0]) hull() { translate([0, 0, under - 100]) cylinder(d = leg, h = 100); cylinder(d = leg*0.75, h = 1); }
for (y = [-1, 1]) piece("long rail", "wood", "#f4ead2") translate([0, y*ly, under - 40]) cube([2*lx - leg + 8, rail, 80], center = true);
for (x = [-1, 1]) piece("end rail", "wood", "#f4ead2") translate([x*lx, 0, under - 40]) cube([rail, 2*ly - leg + 8, 80], center = true);
for (y = [-1, 1]) piece("roll bracket", "plywood", "#ef6f6c") translate([-lx - leg/2 - 40, y*(paper/2 + 18), under]) rotate([90, 0, 0]) linear_extrude(12, center = true) difference() { hull() { translate([-32, -8]) square([64, 8]); translate([0, -62]) circle(d = 40); } translate([0, -62]) circle(d = 19); }
turns([-lx - leg/2 - 40, 0, under - 62], [0, 1, 0]) {
  piece("roll bar", "wood", "#e2b877") translate([-lx - leg/2 - 40, 0, under - 62]) rotate([90, 0, 0]) cylinder(d = 18, h = paper + 70, center = true);
  piece("roll of paper", "bought", "#fdfcf6") translate([-lx - leg/2 - 40, 0, under - 62]) rotate([90, 0, 0]) difference() { cylinder(d = roll, h = paper, center = true); cylinder(d = 19, h = paper + 2, center = true); }
}
piece("sheet of paper", "paper", "#fdfcf6") translate([0, 0, height + 0.5]) cube([width - 8, paper, 1], center = true);
for (x = [-1, 1]) piece("paper bar", "wood", "#3a8fb7") translate([x*(width/2 - 50), 0, height + 6]) cube([27, paper + 60, 12], center = true);
