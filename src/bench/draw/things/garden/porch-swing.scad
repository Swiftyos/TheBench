// Porch swing
// also: swing bench, hanging bench, veranda swing, swing seat
// A bench for two hung from the ceiling by chains. The rails under the seat stick out at the ends, and the chains go to those ends.
place("hung");
width = 1300;     // how wide the seat is
deep = 540;       // how deep the frame is
back = 520;       // how high the back is
drop = 1500;      // how far it hangs under the ceiling
slats = 5;        // how many slats there are in the seat
board = 47;       // how thick the slats are
lean = 14;        // how far the back leans back, degrees
holds(180, "two people", "seat slat");
b = 47; h = 100; x = width/2 + 50; r = deep/2 - b/2; ring_z = 0.6*drop; py = deep/2 - 2*b; pitch = (py + deep/2 - 8)/slats; rows = floor((back - 60)/90); wood = "#8a5a34"; white = "#f1ece0";
module line(a, c) { v = c - a; translate(a) rotate([0, acos(v[2]/norm(v)), atan2(v[1], v[0])]) children(); }
module chain(l) { n = ceil(l/46); for (i = [0 : n - 1]) translate([0, 0, (i + 0.5)*l/n]) rotate(i % 2*90) cube([17, 5, l/n + 5], center = true); }
module eye(z) translate([0, 0, z]) rotate([90, 0, 0]) rotate_extrude() translate([12, 0]) circle(d = 8);
for (y = [-1, 1]) piece("long rail", "wood", wood) translate([0, y*r, h/2]) cube([width + 160, b, h], center = true);
for (i = [-1, 0, 1]) { piece("bearer", "wood", wood) translate([i*(width - b)/2, 0, h/2]) cube([b, deep - 2*b, h], center = true);
  piece("back post", "wood", wood) translate([i*(width/2 - 1.5*b) + (i == 0 ? b : 0), 0, 0]) rotate([90, 0, 90]) linear_extrude(b, center = true) polygon([[py, 0], [py + b, 0], [py + b, h], [py + b + back*tan(lean), h + back], [py + back*tan(lean), h + back], [py, h]]); }
for (i = [0 : slats - 1]) piece("seat slat", "wood", white) translate([0, -deep/2 + pitch*(i + 0.5), h + board/2]) cube([width, pitch - 10, board], center = true);
for (i = [0 : rows - 1]) translate([0, py, h]) rotate([-lean, 0, 0]) piece("back slat", "wood", white) translate([0, -11, board + 80 + 90*i]) cube([width, 22, 75], center = true);
for (s = [-1, 1]) { for (y = [-r + b/2 + 37.5, py - 55]) piece("arm post", "wood", wood) translate([s*(width/2 + 11), y, 170]) cube([22, 75, 340], center = true);
  piece("arm", "wood", white) translate([s*(width/2 + 5), 0, 351]) cube([100, deep, 22], center = true);
  for (y = [-1, 1]) { piece("eye bolt", "bought", "#8d9298") translate([s*x, y*r, 0]) { translate([0, 0, -8]) cylinder(d = 10, h = h + 20); eye(h + 24); }
    piece("chain", "bought", "#a3a8ad") line([s*x, y*r, h + 36], [s*x, 0, ring_z]) chain(norm([r, ring_z - h - 36])); }
  piece("long chain", "bought", "#a3a8ad") translate([s*x, 0, ring_z - 4]) chain(drop - ring_z - 20);
  piece("ceiling hook", "bought", "#5b6066") translate([s*x, 0, drop - 26]) { eye(0); translate([0, 0, 12]) cylinder(d = 10, h = 12); translate([0, 0, 20]) cylinder(d = 60, h = 6); }
}
