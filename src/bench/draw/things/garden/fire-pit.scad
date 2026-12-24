// Fire pit
// also: campfire ring, garden fire pit, fire ring, brick fire pit
// Rings of brick round a steel liner. The gaps in the bottom ring let air in, so the fire burns well and smokes less.
place("outside");
inside = 640;     // how wide the fire is
rings = 5;        // how many rings of bricks there are
bricks = 12;      // how many bricks there are in a ring
high = 67;        // how high each brick is
thick = 102;      // how thick the wall is
logs = 6;         // how many logs lean together
r1 = inside/2 + 4; r2 = r1 + thick; a = 360/bricks; col = ["#a9563c", "#b9674a", "#9a4a34"];
module block(g) { h = a/2 - g; linear_extrude(high) polygon(concat([for (i = [-1 : 1]) [r1*cos(i*h), r1*sin(i*h)]], [for (i = [1 : -1 : -1]) [r2*cos(i*h*0.985), r2*sin(i*h*0.985)]])); }
for (k = [0 : rings - 1], i = [0 : bricks - 1]) piece("fire brick", "brick", col[(i*2 + k) % 3]) translate([0, 0, k*high]) rotate((i + k/2)*a) block(k == 0 ? 3.6 : 0.35);
piece("steel liner", "steel", "#4a4d50") translate([0, 0, 30]) difference() { cylinder(d = inside, h = rings*high - 30, $fn = 48); translate([0, 0, -1]) cylinder(d = inside - 6, h = rings*high, $fn = 48); }
piece("steel rim", "steel", "#3a3d40") translate([0, 0, rings*high]) difference() { cylinder(d = inside + 90, h = 3, $fn = 48); translate([0, 0, -1]) cylinder(d = inside - 6, h = 9, $fn = 48); }
piece("gravel", "bought", "#8d8478") cylinder(d = inside - 8, h = 45, $fn = 32);
module lean(i) rotate(i*360/logs) translate([inside*0.36, 0, 50]) rotate([0, -56, 0]) children();
piece("embers", "bought", "#ff7a1a") translate([0, 0, 45]) difference() { cylinder(d1 = inside*0.7, d2 = inside*0.34, h = 50, $fn = 11); for (i = [0 : logs - 1]) translate([0, 0, -45]) lean(i) translate([0, 0, -80]) cylinder(d = 77, h = 700, $fn = 10); }
for (i = [0 : logs - 1]) piece("firewood", "bought", i % 2 == 0 ? "#8a5a34" : "#b07f4c") difference() { lean(i) cylinder(d = 76, h = inside*0.62 + (i % 3)*30, $fn = 10); translate([0, 0, 20]) cube([2000, 2000, 50], center = true); for (j = [0 : i - 1]) lean(j) translate([0, 0, -80]) cylinder(d = 77, h = 900, $fn = 10); }
