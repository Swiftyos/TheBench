// Foosball table
// also: table football, table soccer, foosball, bar football
// Eight steel rods run across the pitch with little players on them. Each side pushes, pulls and spins its own four to score.
place("floor");
length = 1300;    // how long the table is
width = 700;      // how wide the table is
height = 860;     // how high the table is
box = 280;        // how deep the box is
rod = 16;         // how thick the rods are
goal = 200;       // how wide the goals are
men_h = 105;      // how tall the players are
b = 18; il = length - 2*b; iw = width - 2*b; z0 = height - box; pz = z0 + 95; rz = pz + 9 + men_h*0.66 + 12; step = il/8; red = "#d9412f"; blue = "#2f6fb5"; w = "#8a5a34";
team = [[1, 0], [2, 0], [3, 1], [5, 0], [5, 1], [3, 0], [2, 1], [1, 1]];     // how many players on each rod, and whose they are
for (s = [-1, 1]) {
  piece("long side", "plywood", w) translate([0, s*(width - b)/2, z0]) rotate([90, 0, 0]) linear_extrude(b, center = true) difference() { translate([-length/2, 0]) square([length, box]); for (i = [0 : 7]) translate([(i - 3.5)*step, rz - z0]) circle(d = rod + 1); }
  piece("end", "plywood", w) translate([s*(length - b)/2, 0, z0]) rotate([90, 0, 90]) linear_extrude(b, center = true) difference() { translate([-iw/2, 0]) square([iw, box]); translate([-goal/2, pz + 9 - z0]) square([goal, 80]); }
  piece("goal box", "plywood", s < 0 ? red : blue) translate([s*(length/2 + 45), 0, pz + 40]) difference() { cube([90, goal + 40, 130], center = true); translate([-s*12, 0, 12]) cube([90, goal + 16, 118], center = true); }
  for (y = [-1, 1]) piece("leg", "wood", "#3a3d40") translate([s*(length/2 - b - 34.5), y*(width/2 - b - 34.5), (pz - 4)/2]) cube([69, 69, pz - 4], center = true);
  piece("leg rail", "wood", "#3a3d40") translate([s*(length/2 - b - 34.5), 0, 260]) cube([44, iw - 138, 69], center = true);
}
piece("foot rail", "wood", "#3a3d40") translate([0, 0, 260]) cube([il - 69 - 44, 44, 69], center = true);
piece("pitch", "plywood", "#3f9a52") translate([0, 0, pz + 0.5]) difference() { cube([il, iw, 9], center = true); translate([0, 60, 4]) cylinder(d = 20, h = 8, center = true); }
piece("white lines", "paper", "#f7f7f2") translate([0, 0, pz + 5]) linear_extrude(1) { difference() { square([il - 40, iw - 30], center = true); square([il - 48, iw - 38], center = true); } difference() { square([4, iw - 34], center = true); translate([0, 60]) circle(d = 24); } difference() { circle(d = 190); circle(d = 182); } for (s = [-1, 1]) translate([s*(il/2 - 90), 0]) difference() { square([144, goal + 100], center = true); square([136, goal + 92], center = true); } }
module man(x, y, c) piece("player", "printed plastic", c) translate([x, y, rz]) difference() { union() { rotate([90, 0, 0]) cylinder(d = rod + 10, h = 26, center = true, $fn = 16); translate([0, 0, 30]) sphere(d = 24, $fn = 12); hull() { cube([14, 30, 26], center = true); translate([0, 0, -men_h*0.4]) cube([12, 22, 8], center = true); } translate([0, 0, -men_h*0.55]) cube([18, 22, men_h*0.22], center = true); translate([0, 0, 16]) cube([12, 30, 12], center = true); } rotate([90, 0, 0]) cylinder(d = rod, h = 99, center = true, $fn = 16); }
for (i = [0 : 7]) { n = team[i][0]; t = team[i][1]; c = t == 0 ? red : blue; s = t == 0 ? -1 : 1; x = (i - 3.5)*step; gap = n == 1 ? 0 : min(iw/n, 210);
  turns([x, 0, rz], [0, 1, 0]) { piece("rod", "steel", "#c9ced3") translate([x, s*130, rz]) rotate([90, 0, 0]) difference() { cylinder(d = rod, h = width + 420, center = true, $fn = 16); cylinder(d = rod - 3, h = 3000, center = true, $fn = 16); }
    piece("handle", "rubber", "#2b2d30") translate([x, s*(width/2 + 275), rz]) rotate([90, 0, 0]) difference() { cylinder(d = 34, h = 120, center = true, $fn = 18); translate([0, 0, -s*0]) cylinder(d = rod, h = 300, center = true, $fn = 16); }
    for (k = [0 : n - 1]) man(x, (k - (n - 1)/2)*gap, c); } }
piece("loose ball", "bought", "#f2c230") translate([0, 60, pz + 5 + 13.7]) sphere(d = 34, $fn = 18);
