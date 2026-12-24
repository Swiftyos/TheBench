// Delta kite
// also: triangle kite, wing kite, delta wing kite
// A wide triangle like a wing. The fin under the middle keeps it pointing into the wind, so it flies steeply even in a light breeze.
place("hand");
span = 1500;      // how wide the kite is
height = 760;     // how tall the kite is
stick = 12;       // how thick the sticks are
fin = 200;        // how deep the fin underneath is
tails = 3;        // how many ribbons there are
ribbon = 700;     // how long the ribbons are
bands = 4;        // how many bands of colour there are
W = span/2; wood = "#d9b27c"; low = height*0.14; col = ["#e4472e", "#f58a2c", "#f5c32c", "#2f8fc4", "#5b4fa0", "#3f9f58"]; zs = height*0.42; lean = 28;
module rod(p, q, d) { v = q - p; translate(p) rotate([0, acos(v[2]/norm(v)), atan2(v[1], v[0])]) cylinder(d = d, h = norm(v), $fn = 12); }
module flat(t) rotate([90, 0, 0]) linear_extrude(t) children();          // a sheet seen from the front, its back at y = 0
function edge(z) = W*(1 - z/height);                                      // the slanting front edge at that height
rotate([-lean, 0, 0]) {
  for (i = [0 : bands - 1]) { a = height*(1 - (i + 1)/bands); b = height*(1 - i/bands); piece("sail band", "cloth", col[i % 6]) flat(2) intersection() { polygon([[0, height], [W, 0], [0, low], [-W, 0]]); translate([-W, a]) square([span, b - a]); } }
  piece("middle stick", "wood", wood) translate([0, stick/2, low]) cylinder(d = stick, h = height - low - 14);
  for (s = [-1, 1]) { piece("edge stick", "wood", wood) rod([s*18, stick/2, height - 26], [s*edge(height*0.1) - s*10, stick/2, height*0.1], stick); piece("stick clip", "bought", "#2b2d30") translate([s*(edge(zs) - 9), stick*0.9, zs]) cube([30, stick*2, 26], center = true); }
  piece("spreader", "wood", wood) translate([0, stick*1.5, zs]) rotate([0, 90, 0]) cylinder(d = stick, h = 2*edge(zs) - 30, center = true);
  piece("nose cap", "leather", "#2b2d30") flat(4) translate([0, 0]) polygon([[0, height + 6], [W*0.06, height*0.935], [-W*0.06, height*0.935]]);
  piece("fin", "cloth", "#f7f3e6") translate([0, -2, 0]) rotate([90, 0, 90]) linear_extrude(2, center = true) polygon([[0, height*0.82], [0, height*0.3], [-fin, height*0.56]]);
  piece("ring", "bought", "#c9ced3") translate([0, -fin - 4, height*0.56]) rotate([0, 90, 0]) rotate_extrude() translate([8, 0]) circle(d = 3); }
for (i = [0 : tails - 1]) { x = tails < 2 ? 0 : (2*i/(tails - 1) - 1)*W*0.86; z = abs(x) < 1 ? low : max(edge(0)*0, low*(1 - abs(x)/W)); piece("ribbon", "cloth", col[(i*2) % 6]) translate([x, -2*cos(lean) + z*sin(lean), z*cos(lean) + 8]) for (k = [0 : 7]) hull() for (j = [k, k + 1]) translate([24*sin(j*70 + i*90), j*16, -ribbon*j/8]) cube([34, 2, 2], center = true); }
E = [0, -(fin + 14)*cos(lean) + height*0.56*sin(lean), height*0.56*cos(lean) + (fin + 14)*sin(lean)]; F = E + [0, -400, -430];
piece("kite string", "rope", "#f4efe2") rod(E, F, 3);
translate(F) rotate([45, 0, 0]) { piece("winder", "plywood", "#d9a566") linear_extrude(12, center = true) difference() { square([90, 150], center = true); for (s = [-1, 1]) translate([0, s*75]) circle(d = 56); } piece("wound string", "rope", "#e4572e") linear_extrude(24, center = true) difference() { square([100, 44], center = true); square([90, 60], center = true); } }
