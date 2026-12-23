// Toy garage
// also: toy car park, parking garage, multi-storey car park toy, garage for toy cars
// A wooden car park for toy cars. They go up in the lift, park on the decks and race down the ramps.
place("floor");
wide = 460;       // how wide the garage is
deep = 240;       // how deep the decks are
storey = 118;     // how high each floor is
decks = 2;        // how many decks there are above the ground
ramp = 76;        // how wide the ramps are
post = 18;        // how thick the posts are
board = 9;        // how thick the boards are
W = wide/2; D = deep/2; b = board; run = wide - 2*92; red = "#e23b3b"; yellow = "#ffcf3f"; blue = "#2f7fd1"; grey = "#8b949e"; plain = "#e8c793"; dark = "#33373d"; green = "#37a65e"; tilt = atan2(storey, run); xl = -W - 46;
/* Each deck reaches forward at one end to meet the ramps: left, then right. */
piece("ground floor", "plywood", grey) linear_extrude(b) { translate([-W - 96, -D - ramp - 14]) square([wide + 110, deep + ramp + 28]); fillet(16); }
for (i = [1 : decks]) let(z = b + i*storey, s = i%2 ? -1 : 1) {
  piece("deck", "plywood", plain) translate([0, 0, z - b]) linear_extrude(b) { translate([-W, -D]) square([wide, deep]); translate([s < 0 ? -W : W - 92, -D - ramp]) square([92, ramp + 1]); }
  piece("ramp", "plywood", i%2 ? red : blue) translate([s*run/2, -D - ramp/2, z]) rotate([0, s*tilt, 0]) translate([-s*norm([run, storey])/2, 0, -b/2]) { cube([norm([run, storey]) - b, ramp - 4, b], center = true); for (k = [-1, 1]) translate([0, k*(ramp/2 - 6), b/2 + 4]) cube([norm([run, storey]) - b - 8, 8, 8.5], center = true); }
  piece("kerb", "wood", yellow) translate([0, D - 5, z + 6]) cube([wide, 10, 12], center = true);
  for (x = [-1, 1], y = [-1, 1]) piece("post", "wood", yellow) translate([x*(W - 16), y*(D - 18), z - storey]) cylinder(d = post, h = storey - b);
  for (k = [-1 : 1]) piece("white line", "felt", "#ffffff") translate([k*wide*0.2, D*0.32, z]) cube([4, deep*0.44, 2], center = true);
}
/* Three little cars. */
module car(p, a, colour) piece("toy car", "bought", colour) translate(p) rotate(a) { translate([0, 0, 11]) { cube([30, 66, 14], center = true); fillet(4); } translate([0, 5, 21]) hull() { cube([26, 40, 1], center = true); translate([0, 1, 10]) cube([21, 24, 1], center = true); } for (x = [-1, 1], y = [-21, 21]) translate([x*13, y, 7]) rotate([0, 90, 0]) cylinder(d = 14, h = 7, center = true); }
car([wide*0.1, D*0.3, b], 0, yellow); car([-wide*0.1, D*0.3, b + storey], 180, green); car([wide*0.3, D*0.3, b + decks*storey], 0, red);
/* The lift runs up the side between two posts, on a cord from the wheel on top. */
hl = decks*storey + 78; for (y = [-1, 1]) piece("lift post", "wood", blue) translate([xl, y*48, b]) cylinder(d = post, h = hl);
piece("lift top", "wood", blue) { translate([xl, 0, b + hl + 9]) cube([44, 128, 18], center = true); fillet(6, "upright"); cut() translate([xl + 13, 0, 0]) cylinder(d = 6, h = 999); }
slides([0, 0, 1], by = decks*storey) { piece("lift floor", "plywood", red) { translate([xl + 4, 0, b + b/2]) cube([80, 76, b], center = true); }
  piece("lift hoop", "plywood", red) translate([xl + 13, 0, 2*b]) rotate([90, 0, 90]) linear_extrude(6, center = true) difference() { translate([-38, 0]) square([76, 70]); translate([-31, -1]) square([62, 64]); }
  piece("lift cord", "rope", "#f5ead0") translate([xl + 13, 0, 2*b + 70]) cylinder(d = 3, h = hl - 70 - b); }
turns([xl, -64, b + hl + 38], [0, 1, 0]) translate([xl, 0, b + hl + 38]) rotate([90, 0, 0]) { piece("winding shaft", "wood", plain) translate([0, 0, -60]) cylinder(d = 8, h = 138); piece("crank", "plywood", yellow) translate([0, 0, 64]) linear_extrude(b) { hull() { circle(d = 22); translate([34, 0]) circle(d = 16); } hole(8); } piece("handle", "wood", red) translate([34, 0, 64 + b]) cylinder(d = 12, h = 24); }
for (y = [-1, 1]) piece("shaft holder", "wood", blue) { translate([xl, y*48, b + hl + 18 + 16]) cube([26, 14, 32], center = true); cut() translate([xl, 0, b + hl + 38]) rotate([90, 0, 0]) cylinder(d = 8.6, h = 400, center = true); }
/* The sign on the top deck, and a petrol pump by the way in. */
piece("sign", "plywood", blue) translate([0, D - 14, b + decks*storey + 12]) rotate([90, 0, 0]) linear_extrude(b) { translate([-wide*0.3, 0]) square([wide*0.6, 62]); fillet(14); }
piece("sign letters", "plywood", "#ffffff") translate([0, D - 14 - b, b + decks*storey + 43]) rotate([90, 0, 0]) linear_extrude(3) text("PARKING", size = wide*0.066, halign = "center", valign = "center");
piece("petrol pump", "wood", red) translate([W - 30, -D - ramp*0.5, b]) { translate([0, 0, 34]) cube([30, 22, 68], center = true); fillet(5, "top, upright"); }
piece("pump dial", "plywood", "#ffffff") translate([W - 30, -D - ramp*0.5 - 11, b + 48]) rotate([90, 0, 0]) cylinder(d = 20, h = 3);
piece("pump hose", "rubber", dark) sweep([[W - 15, -D - ramp*0.5, b + 40], [W - 6, -D - ramp*0.5, b + 34], [W - 5, -D - ramp*0.5, b + 14], [W - 15, -D - ramp*0.5, b + 10]], d = 4, smooth = true);
