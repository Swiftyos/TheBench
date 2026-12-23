// Snowshoes
// also: snow shoes, snow walkers, wooden snowshoes
// A bent wooden hoop with a net of cord inside spreads your weight, so you don't sink into deep snow. The straps hold only the toes, so your heel can lift.
place("outside");
length = 760;     // how long the hoop is
width = 230;      // how wide the hoop is
tail = 190;       // how long the tail is
wood = 22;        // how thick the wood is
net = 34;         // how wide the holes in the net are
cord = 4;         // how thick the cord is
holds(90, "somebody", "cross bar");
ash = "#c98a4b"; rope_ = "#f2ead8"; red = "#c0392b"; L = length/2; w = width/2; steel = "#c9ced3"; toe = -L*0.28;
module shape(g) offset(0.01 - g) { hull() { translate([0, -L + w*0.9]) scale([1, 0.9]) circle(r = w, $fn = 40); translate([0, -L*0.05]) circle(r = w*0.98, $fn = 40); translate([0, L*0.55]) circle(r = w*0.4, $fn = 24); translate([0, L]) circle(r = wood, $fn = 16); } }
module inside(a, b) intersection() { shape(wood - 4); translate([-w, a]) square([width, b - a]); children(); }
for (s = [-1, 1]) translate([s*(w + 45), 0, 0]) {
  piece("bent hoop", "hardwood", ash) translate([0, 0, 0]) linear_extrude(wood) { difference() { shape(0); shape(wood); } translate([-wood, L - 10]) square([2*wood, tail]); }
  for (y = [toe - 60, L*0.36]) piece("cross bar", "hardwood", ash) translate([0, 0, wood/2 - 6]) linear_extrude(12) intersection() { shape(wood); translate([-w, y - 14]) square([width, 28]); }
  piece("cord net", "rope", rope_) translate([0, 0, wood/2 - cord/2]) linear_extrude(cord) { k = net*1.414; for (r = [[-L - 40, toe - 74], [toe - 5, L*0.36 - 14], [L*0.36 + 14, L]]) inside(r[0], r[1]) for (d = [-45, 45], i = [-14 : 14]) rotate(d) translate([i*net - cord/2, -L*1.5]) square([cord, L*3]); }
  piece("rope toe bar", "rope", red) translate([0, toe - 5 + 8, wood/2]) rotate([0, 90, 0]) intersection() { cylinder(d = 12, h = width - 2*wood + 4, center = true); }
  piece("foot plate", "leather", "#6b4a2e") translate([0, toe + 35, wood/2 + cord/2 + 4]) linear_extrude(4) hull() { translate([0, -50]) circle(d = 80); translate([0, 60]) circle(d = 66); }
  piece("toe strap", "leather", red) translate([0, toe + 5, wood/2 + cord/2 + 8]) rotate([90, 0, 0]) linear_extrude(50, center = true) difference() { scale([1, 1.25]) circle(d = 96, $fn = 28); scale([1, 1.25]) circle(d = 90, $fn = 28); translate([-90, -200]) square([180, 200]); }
  piece("heel strap", "leather", red) translate([0, toe + 40, wood/2 + cord/2 + 8]) linear_extrude(22) difference() { hull() { translate([0, 0]) circle(d = 84, $fn = 24); translate([0, 150]) circle(d = 70, $fn = 24); } hull() { translate([0, 0]) circle(d = 78, $fn = 24); translate([0, 150]) circle(d = 64, $fn = 24); } translate([-90, -120]) square([180, 100]); }
  piece("buckle", "bought", steel) translate([s*42, toe + 80, wood/2 + cord/2 + 19]) cube([8, 34, 28], center = true); }
