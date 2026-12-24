// Dollhouse
// also: dolls' house, doll house, miniature house, house for dolls
// A wooden house that's open at the front, so a child can move the dolls and the furniture about in every room.
place("floor");
wide = 580;       // how wide the house is
deep = 260;       // how deep the house is
storey = 200;     // how high each room is
floors = 2;       // how many floors there are under the roof
roof = 230;       // how high the roof is
window = 74;      // how big the windows are
board = 9;        // how thick the wood is
W = wide/2; D = deep/2; b = board; zA = floors*storey; X = W + 24; t = b*norm([X, roof])/X; white = "#fdf8ee"; plain = "#e3b878"; teal = "#2f8f9d"; pink = "#ef8fa8";
papers = ["#ffe39a", "#bfe3d6", "#f9c6cf", "#c4dcf2"]; module front(y, h) translate([0, y, 0]) rotate([90, 0, 0]) linear_extrude(h) children();
run = storey*0.86; xs = W - b - run - 14; steps = 8;
for (i = [0 : floors - 1]) let(z = i*storey, xp = (i%2 ? 1 : -1)*W*0.06) {
  piece("floor", "plywood", plain) difference() { translate([-W + b, -D, z]) cube([wide - 2*b, deep - b, b]); if (i == 1) translate([xs + run*0.2, D - b - 78, z - 1]) cube([run*0.8, 70, 99]); }
  piece("inner wall", "plywood", white) translate([xp - b/2, -D + 60, z + b]) cube([b, deep - b - 60, storey - b]);
  for (k = [0, 1]) let(x0 = k ? xp + b/2 : -W + b, x1 = k ? W - b : xp - b/2) piece("wallpaper", "paper", papers[(2*i + k)%4]) translate([x0, D - b - 1, z + b]) cube([x1 - x0, 1, storey - b]);
}
piece("back wall", "plywood", white) translate([-W + b, D - b, 0]) cube([wide - 2*b, b, zA]);
for (s = [-1, 1]) {
  piece("side wall", "plywood", pink) { translate([s*(W - b/2), 0, zA/2]) cube([b, deep, zA], center = true); for (i = [0 : floors - 1]) cut() translate([s*W, 0, i*storey + storey*0.54]) cube([99, window, window*1.2], center = true); }
  for (i = [0 : floors - 1]) piece("window frame", "plywood", white) translate([s*(W + 1.5), 0, i*storey + storey*0.54]) difference() { cube([3, window + 20, window*1.2 + 20], center = true); for (u = [-1, 1], v = [-1, 1]) translate([0, u*window*0.25, v*window*0.3]) cube([9, window*0.5 - 6, window*0.6 - 6], center = true); }
  piece("roof", "plywood", teal) front(D, deep + 26) polygon([[s*X, zA + b], [0, zA + b + roof], [0, zA + b + roof - t], [s*(X - t*X/roof), zA + b]]);
}
piece("attic floor", "plywood", plain) translate([-X, -D - 26, zA]) cube([2*X, deep + 26, b]);
piece("gable", "plywood", white) front(D, b) difference() { polygon([[-X + t*X/roof, zA + b], [0, zA + b + roof - t], [X - t*X/roof, zA + b]]); translate([0, zA + roof*0.45]) circle(d = window*0.8); }
piece("stack", "wood", "#c0553a") front(30, 44) difference() { translate([W*0.42, zA + b]) square([44, roof*0.85]); polygon([[-X, zA + b], [0, zA + b + roof], [X, zA + b]]); }
if (floors > 1) piece("stairs", "wood", "#c98d4b") front(D - b - 12, 56) translate([xs, b]) polygon(concat([[0, 0]], [for (j = [0 : steps - 1], k = [0, 1]) [(j + k)*run/steps, (j + 1)*storey/steps]], [[run, storey*0.7], [run*0.3, 0]]));
/* Some furniture: a table with two stools downstairs, a bed and a wardrobe upstairs, a rug under the roof. */
translate([-W*0.5, 0, b]) { piece("table", "wood", plain) { cylinder(d = 48, h = 5); cylinder(d = 12, h = 58); translate([0, 0, 54]) cylinder(d = 104, h = 6); } for (s = [-1, 1]) piece("stool", "wood", "#e4572e") translate([s*46, -34, 0]) cylinder(d1 = 40, d2 = 34, h = 36); }
if (floors > 1) translate([0, D - b - 1, storey + b]) {
  piece("bed", "wood", teal) translate([-W + b + 12, -76, 0]) { cube([150, 70, 26]); cube([7, 70, 62]); }
  piece("pillow", "cotton", white) translate([-W + b + 21, -70, 26]) { cube([34, 58, 11]); fillet(4); }
  piece("blanket", "felt", "#ffcf3f") translate([-W + b + 60, -76, 26]) cube([102, 70, 5]);
  piece("wardrobe", "wood", "#c98d4b") translate([W*0.06 + b, -46, 0]) { cube([66, 42, 128]); cut(2, "front") translate([32, 8]) square([2, 112]); }
}
piece("rug", "felt", "#e4572e") translate([0, -D*0.2, zA + b]) scale([1.6, 1]) cylinder(d = 110, h = 3);
piece("toy chest", "wood", "#ffcf3f") translate([-34, D*0.3, zA + b]) cube([68, 42, 40]);
