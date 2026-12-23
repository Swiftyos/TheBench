// Placemat
// also: place mat, table mat, dinner mat, woven mat
// A mat for one plate, woven from wide strips of cloth, with a sewn edge and a short fringe at both sides.
place("desk");
wide = 420;       // how wide it is
deep = 300;       // how deep it is
strips = 9;       // how many strips there are across
edge = 14;        // how wide the sewn edge is
fringe = 22;      // how long the fringe is
cloth = 2;        // how thick the cloth is
w = (wide - 2*edge)/strips; rows = max(2, round((deep - 2*edge)/w)); d = (deep - 2*edge)/rows; g = 1.2;
module mat(o, h) translate([o - wide/2, o - deep/2, 0]) cube([wide - 2*o, deep - 2*o, h]);
piece("backing", "cotton", "#fbf3df") mat(0, cloth);
piece("edge", "cotton", "#c8553d") translate([0, 0, cloth]) difference() { mat(0, cloth); translate([0, 0, -1]) mat(edge, 9); }
/* Over and under: each strip shows as pads where it passes over the others. */
module pad(x, y) hull() { cube([x, y, cloth]); translate([x > y ? 5 : 1, x > y ? 1 : 5, 0]) cube([x - (x > y ? 10 : 2), y - (x > y ? 2 : 10), cloth + 1.4]); }
for (i = [0 : strips - 1]) for (j = [0 : rows - 1]) translate([edge - wide/2 + i*w, edge - deep/2 + j*d, cloth])
  if ((i + j)%2) piece("strip across", "linen", "#2a7f8e") translate([g/2, g*1.5, 0]) pad(w - g + 0.6, d - 3*g); else piece("strip along", "linen", i%4 < 2 ? "#f2b134" : "#f7dfa5") translate([g*1.5, g/2, 0]) pad(w - 3*g, d - g + 0.6);
n = floor(deep/9);
for (s = [0, 1]) piece("fringe", "yarn", "#fbf3df") rotate(s*180) translate([wide/2, 0, 0]) linear_extrude(cloth) { translate([0, -deep/2]) square([3, deep]); for (i = [0 : n - 1]) translate([0, -deep/2 + (i + 0.25)*deep/n]) square([fringe, deep/n*0.5]); }
