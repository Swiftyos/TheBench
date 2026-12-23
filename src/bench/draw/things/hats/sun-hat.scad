// Sun hat
// also: straw hat, summer hat, beach hat, floppy hat, garden hat
// A hat with a wide brim of plaited straw, sewn round and round, and a ribbon with a bow. The brim shades the face and neck.
place("body");
round = 580;      // how far it is round the head
crown = 105;      // how high the crown is
brim = 120;       // how wide the brim is
droop = 34;       // how far the edge of the brim hangs down
rows = 7;         // how many rows of plait the brim has
ribbon = 30;      // how wide the ribbon is
r = round/2/PI; w = brim/rows; t = 4;
function fall(i) = -droop*pow(i/rows, 1.7);
for (i = [0 : rows - 1]) piece("brim plait", "straw cloth", i%2 ? "#d9b56a" : "#efd394") scale([0.92, 1.08, 1]) rotate_extrude() polygon([[r + i*w, fall(i)], [r + (i + 1)*w, fall(i + 1)], [r + (i + 1)*w, fall(i + 1) + t], [r + (i + 0.5)*w, (fall(i) + fall(i + 1))/2 + t + 1.5], [r + i*w, fall(i) + t]]);
c = [[r, 0], [r*0.99, crown*0.33], [r*0.96, crown*0.62], [r*0.85, crown*0.85], [r*0.62, crown*0.96], [r*0.3, crown], [0, crown]];
for (i = [0 : 5]) piece("crown plait", "straw cloth", i%2 ? "#efd394" : "#d9b56a") scale([0.92, 1.08, 1]) rotate_extrude() polygon([c[i], c[i + 1], [max(0, c[i + 1][0] - t), c[i + 1][1] - (i < 2 ? 0 : t)], [c[i][0] - t, c[i][1] - (i < 3 ? 0 : t)]]);
piece("ribbon", "ribbon", "#e4572e") scale([0.92, 1.08, 1]) translate([0, 0, t]) difference() { cylinder(r = r + 2.5, h = ribbon); translate([0, 0, -1]) cylinder(r1 = r, r2 = r*0.99, h = ribbon + 2); }
piece("bow", "ribbon", "#e4572e") rotate(-28) translate([-r*0.94 - 6, 0, t + ribbon/2]) rotate(-90) {
  for (s = [-1, 1]) { hull() { sphere(r = 7); translate([s*36, 0, 7]) scale([0.45, 0.45, 1]) sphere(r = ribbon*0.62); } hull() { translate([0, 3, 0]) cube([8, 3, 8], center = true); translate([s*30, -22 - ribbon*0.3, -ribbon*0.5 - 1]) cube([ribbon*0.6, 16, 3], center = true); } }
  scale([1, 0.8, 1.2]) sphere(r = 10); }
