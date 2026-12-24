// Hammock
// also: hanging bed, garden hammock, camping hammock, rope hammock
// Strips of strong cloth sewn into a bed. The bars hold it open, and all the cords at each end meet in one ring that hangs from a tree.
place("hung");
length = 1950;    // how long the bed is
width = 900;      // how wide the bed is
sag = 330;        // how far it hangs down in the middle
cords = 9;        // how many cords there are at each end
reach = 620;      // how far the rings are from the bars
bar = 30;         // how thick the bars are
stripes = 5;      // how many strips of cloth there are
holds(110, "somebody", "cloth strip");
L = length/2; n = 12; w = width/stripes; col = ["#e4472e", "#f7f0dc", "#2f8fa0", "#f2b824", "#2f8fa0"]; slope = 4*sag/length/2;
function z(x) = sag*(x/L)*(x/L);                                           // how high the cloth is, from its middle
rise = reach*0.62;
for (j = [0 : stripes - 1]) piece("cloth strip", "cloth", col[j % 5]) translate([0, (j - (stripes - 1)/2)*w, 0]) for (i = [0 : n - 1]) hull() for (k = [i, i + 1]) { x = L*(2*k/n - 1); translate([x, 0, z(x)]) cube([1, w, 3], center = true); }
for (s = [-1, 1]) { piece("spreader bar", "hardwood", "#a5713f") translate([s*(L + bar/2 - 2), 0, sag + 6]) rotate([90, 0, 0]) cylinder(d = bar, h = width + 90, center = true);
  for (e = [-1, 1]) piece("bar end", "bought", "#c9ced3") translate([s*(L + bar/2 - 2), e*(width/2 + 45), sag + 6]) rotate([90, 0, 0]) cylinder(d = bar + 6, h = 12, center = true);
  for (i = [0 : cords - 1]) { y = ((i + 0.5)/cords - 0.5)*width; p = [s*(L + bar - 6), y, sag + 10]; q = [s*(L + reach - 14), y*0.03, sag + rise - 8]; piece("cord", "rope", "#f2ead8") hull() { translate(p) sphere(d = 8, $fn = 6); translate(q) sphere(d = 8, $fn = 6); } }
  piece("ring", "bought", "#c9ced3") translate([s*(L + reach), 0, sag + rise]) rotate([90, 0, 0]) rotate_extrude($fn = 24) translate([26, 0]) circle(d = 14, $fn = 10);
  piece("hanging rope", "rope", "#f2ead8") hull() { translate([s*(L + reach + 24), 0, sag + rise + 14]) sphere(d = 16, $fn = 8); translate([s*(L + reach + 330), 0, sag + rise + 260]) sphere(d = 16, $fn = 8); }
  piece("tree strap", "bought", "#3f7d58") translate([s*(L + reach + 338), 0, sag + rise + 268]) { cube([60, 60, 60], center = true); translate([s*20, 0, 40]) cube([10, 60, 120], center = true); } }
piece("pillow", "cloth", "#f7f0dc") { x = -L*0.62; translate([x, 0, z(x) + 1.5]) rotate([0, atan(2*sag*0.62/L), 0]) translate([0, 0, 38]) scale([1, 1.7, 0.32]) sphere(d = 260, $fn = 20); }
