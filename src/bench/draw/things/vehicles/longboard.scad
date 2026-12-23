// Longboard
// also: long board, cruiser board, pintail longboard, carving board
// A long springy deck with a pointed tail and big soft wheels, for rolling along and leaning into wide turns.
place("outside");
length = 1050;    // how long the deck is
width = 240;      // how wide the deck is
ply = 12;         // how thick the deck is
wheel = 70;       // how big the wheels are
base = 720;       // how far apart the trucks are
bow = 16;         // how far the middle curves up
holds(90, "a rider", "truck");
zd = wheel/2 + 58; e = length/2; n = 16; w = width/2;
function wide(t) = t < 0 ? w*sqrt(max(0, 1 - pow(-t, 3.2))) : w*(1 - pow(t, 2.3)*0.93);     // half as wide as the deck is there, t from the nose to the tail
function up(y) = bow*(1 - (y/e)*(y/e));
half = [for (i = [0 : 24]) let (t = -1 + i/12) [wide(t), t*e]];
module outline(k) offset(-k - 0.1) polygon(concat(half, [for (i = [24 : -1 : 0]) [-half[i][0], half[i][1]]]));
module layer(a, b, k) intersection() { rotate([90, 0, 90]) linear_extrude(width + 10, center = true) polygon(concat([for (i = [0 : n]) let (y = e*(2*i/n - 1)) [y, up(y) + a]], [for (i = [n : -1 : 0]) let (y = e*(2*i/n - 1)) [y, up(y) + b]])); translate([0, 0, -30]) linear_extrude(200) children(); }
translate([0, 0, zd]) { piece("deck", "plywood", "#c98a4b") layer(0, ply, 0) outline(0);
  piece("grip tape", "paper", "#2b2d30") layer(ply, ply + 1, 0) difference() { outline(14); square([width*0.34, length*0.9], center = true); }
  for (s = [-1, 1]) piece("stripe", "paper", s < 0 ? "#2f8fb5" : "#f2c230") layer(ply, ply + 1, 0) translate([s*width*0.075, 0]) square([width*0.09, length*0.78], center = true); }
for (s = [-1, 1]) translate([0, s*base/2, 0]) {
  piece("truck", "bought", "#3a3d40") { translate([0, 0, zd + up(base/2)/2 - 5]) cube([60, 90, 10 + up(base/2)], center = true); translate([0, 0, wheel/2 + 28]) cylinder(d1 = 34, d2 = 42, h = 28); hull() { translate([0, 0, wheel/2 + 2]) rotate([0, 90, 0]) cylinder(d = 20, h = width - 116, center = true); translate([0, s*4, wheel/2 + 22]) cube([46, 42, 14], center = true); } translate([0, 0, wheel/2]) rotate([0, 90, 0]) cylinder(d = 8, h = width + 4, center = true); }
  turns([0, s*base/2, wheel/2], [1, 0, 0]) for (x = [-1, 1]) piece("wheel", "bought", "#e4572e") translate([x*(width/2 - 28), 0, wheel/2]) rotate([0, 90, 0]) difference() { union() { cylinder(d = wheel, h = 34, center = true); cylinder(d = wheel - 12, h = 50, center = true); } cylinder(d = 8, h = 90, center = true); }
}
