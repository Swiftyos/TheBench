// Mini golf hole
// also: miniature golf, crazy golf, putt putt, mini golf windmill, putting green
// Putt the ball through the tunnel of the windmill and into the cup by the flag. Boards round the green felt keep the ball in.
place("outside");
length = 2400;    // how long it is
width = 600;      // how wide it is
mill = 780;       // how high the windmill is
tunnel = 130;     // how wide the tunnel is
blades = 4;       // how many blades the windmill has
cup = 108;        // how big the hole is
rail = 100;       // how high the edge is
b = 22; W = width; L = length; zf = 47 + 12; top = zf + 4; my = L*0.08; m0 = 330; hub = top + mill*0.72; cy = L/2 - 300; red = "#d9412f"; yh = my - m0*0.36;
module face(t) rotate([90, 0, 0]) linear_extrude(t, center = true) children();
for (s = [-1, 1]) { piece("long edge", "wood", "#c79a63") translate([s*(W + b)/2, 0, rail/2]) cube([b, L + 2*b, rail], center = true); piece("end edge", "wood", "#c79a63") translate([0, s*(L + b)/2, rail/2]) cube([W, b, rail], center = true); }
for (i = [0 : 4]) piece("cross batten", "wood", "#8a6a45") translate([0, (i - 2)*(L - 47)/4, 23.5]) cube([W, 47, 47], center = true);
piece("base board", "plywood", "#d9b382") translate([0, 0, 47]) linear_extrude(12) difference() { square([W, L], center = true); translate([0, cy]) circle(d = cup); }
piece("green felt", "felt", "#3f9a52") translate([0, 0, zf]) linear_extrude(4) difference() { square([W, L], center = true); translate([0, cy]) circle(d = cup); }
piece("cup", "bought", "#f4f4ef") translate([0, cy, 3]) difference() { cylinder(d = cup, h = zf); translate([0, 0, 3]) cylinder(d = cup - 5, h = zf + 9); }
piece("flag pole", "wood", "#f4f4ef") translate([0, cy, 6]) cylinder(d = 10, h = 620);
piece("flag", "cloth", red) translate([5, cy, 480]) face(2) polygon([[0, 0], [190, 62], [0, 125]]);
piece("windmill tower", "plywood", "#f4efe2") translate([0, my, top]) difference() { linear_extrude(mill*0.78, scale = 0.62) square(m0, center = true); translate([0, 0, -1]) linear_extrude(mill*0.78 - 12, scale = 0.6) square(m0 - 28, center = true); face(900) { translate([-tunnel/2, -1]) square([tunnel, tunnel*0.6]); translate([0, tunnel*0.6 - 1]) circle(d = tunnel); } }
for (s = [-1, 1]) piece("tunnel wall", "plywood", red) translate([s*(tunnel/2 + 6), my, top + 35]) cube([12, m0 - 60, 70], center = true);
piece("windmill roof", "plywood", red) translate([0, my, top + mill*0.78]) linear_extrude(mill*0.24, scale = 0.05) square(m0*0.62 + 60, center = true);
piece("window", "paper", "#3a6f9a") translate([0, my - m0*0.5 + 0.19*m0*0.42/0.78 - 1, top + mill*0.42]) rotate([-atan(0.19*m0/(mill*0.78)), 0, 0]) face(1) square([60, 80], center = true);
turns([0, yh, hub], [0, 1, 0]) { piece("axle", "steel", "#8d9298") translate([0, yh + 60, hub]) rotate([90, 0, 0]) cylinder(d = 10, h = 130);
  piece("hub", "wood", red) translate([0, yh - 45, hub]) rotate([90, 0, 0]) cylinder(d = 70, h = 22, center = true);
  for (i = [0 : blades - 1]) translate([0, yh - 45 - 11 - 4.5, hub]) rotate([0, i*360/blades + 25, 0]) piece("blade", "plywood", i % 2 == 0 ? "#f2c230" : "#3f8fb5") face(9) difference() { polygon([[-10, 0], [10, 0], [10, mill*0.14], [70, mill*0.14], [70, mill*0.46], [-10, mill*0.46]]); for (k = [0 : 2]) translate([16, mill*(0.165 + 0.095*k)]) square([44, mill*0.07]); } }
piece("start mat", "rubber", "#2b2d30") translate([0, -L/2 + 170, top]) difference() { linear_extrude(8) offset(20) square([W*0.7, 180], center = true); cylinder(d = 28, h = 20, center = true); }
piece("loose golf ball", "bought", "#f7f7f2") translate([0, -L/2 + 170, top + 24.2]) sphere(d = 43, $fn = 24);
