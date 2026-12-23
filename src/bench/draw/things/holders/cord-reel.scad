// Cord reel
// also: cable reel, extension cord reel, hose reel, cable drum, cord winder
// A drum in a wooden frame. Turn the handle and the cable winds up without a tangle. The bar on top is for carrying it.
place("floor");
disc = 300;       // how big the discs are
drum = 170;       // how wide the drum is
core = 110;       // how thick the core is
cable = 10;       // how thick the cable is
layers = 5;       // how many layers of cable there are
board = 18;       // how thick the frame is
holds(8, "thirty metres of cable", "drum end");
zc = disc/2 + 45; d = 12; in = drum + 2*d + 8; lx = in/2 + board/2; top = zc + disc/2 + 50; turns_n = floor(drum/cable); rc = core/2 + layers*cable*0.87;
for (s = [-1, 1]) piece("side", "plywood", "#3f7f8c") translate([s*lx, 0, 0]) rotate([90, 0, 90]) linear_extrude(board, center = true) offset(-15) offset(15) difference() { union() { hull() { translate([0, zc]) circle(d = 90); translate([0, top]) circle(d = 54); } for (e = [-1, 1]) hull() { translate([0, zc]) circle(d = 70); translate([e*(disc/2 - 5), 0]) translate([-22, 0]) square([44, 14]); } } translate([0, zc - 105 - disc*0.1]) circle(d = 20); }
piece("carrying bar", "wood", "#e2b877") translate([0, 0, top]) rotate([0, 90, 0]) cylinder(d = 25, h = in + 2*board + 20, center = true);
for (s = [-1, 1]) piece("stretcher", "wood", "#e2b877") translate([0, s*(disc/2 - 5), 18]) rotate([0, 90, 0]) cylinder(d = 18, h = in + board, center = true);
turns([0, 0, zc], [1, 0, 0]) translate([0, 0, zc]) rotate([90, 0, 90]) {
  piece("axle", "wood", "#c98f52") cylinder(d = 25, h = in + 2*board + 34, center = true);
  piece("core", "wood", "#c98f52") difference() { cylinder(d = core, h = drum, center = true); cylinder(d = 25, h = drum + 2, center = true); }
  for (s = [-1, 1]) piece("drum end", "plywood", "#e2c08d") translate([0, 0, s*(drum + d)/2]) difference() { cylinder(d = disc, h = d, center = true); cylinder(d = 25, h = 40, center = true); for (a = [0 : 60 : 300]) rotate(a) translate([disc*0.36, 0, 0]) cylinder(d = disc*0.15, h = 40, center = true); }
  piece("cable", "bought", "#f08a1d") rotate_extrude() polygon(concat([[core/2, drum/2], [core/2, -drum/2]], [for (i = [0 : turns_n - 1], a = [-60 : 40 : 60]) [rc + cable/2*cos(a), -drum/2 + (i + 0.5)*drum/turns_n + drum/turns_n/2*sin(a)*1.1]]));
  piece("crank", "plywood", "#c8553d") translate([0, 0, in/2 + board + 2 + 6]) linear_extrude(12, center = true) hull() { circle(d = 54); translate([0, disc*0.36]) circle(d = 40); }
  piece("crank handle", "wood", "#e2b877") translate([0, disc*0.36, in/2 + board - 4]) { cylinder(d = 18, h = 90); translate([0, 0, 20]) cylinder(d = 30, h = 70); }
}
