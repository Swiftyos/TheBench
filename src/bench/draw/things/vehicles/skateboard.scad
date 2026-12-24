// Skateboard
// also: skate board, trick skateboard, street skateboard
// A thin deck of maple plywood, curved up at both ends, on two trucks with four wheels. You lean, and the trucks steer.
place("outside");
length = 800;     // how long the deck is
width = 205;      // how wide the deck is
ply = 12;         // how thick the deck is
wheel = 54;       // how big the wheels are
base = 380;       // how far apart the trucks are
kick = 48;        // how far up the ends curve
holds(90, "a rider", "truck");
zd = wheel/2 + 55; flat_ = base/2 + 62; e = length/2; n = 8;
function Z(y) = y <= flat_ ? 0 : kick*pow((y - flat_)/(e - flat_), 1.4);
function track(o) = concat([for (i = [n : -1 : 0]) let (y = flat_ + (e - flat_)*i/n) [-y, Z(y) + o]], [for (i = [0 : n]) let (y = flat_ + (e - flat_)*i/n) [y, Z(y) + o]]);
module outline(g) hull() for (s = [-1, 1]) translate([0, s*(e - width*0.5)]) scale([1, 1]) circle(d = width - g);
module layer(a, b, g) intersection() { rotate([90, 0, 90]) linear_extrude(width + 10, center = true) polygon(concat(track(a), [for (i = [len(track(b)) - 1 : -1 : 0]) track(b)[i]])); translate([0, 0, -20]) linear_extrude(200) outline(g); }
translate([0, 0, zd]) { piece("deck", "plywood", "#d9924a") layer(0, ply, 0); piece("grip tape", "paper", "#2b2d30") layer(ply, ply + 1, 6); }
for (s = [-1, 1]) translate([0, s*base/2, 0]) {
  piece("truck", "bought", "#c9ced3") { translate([0, 0, zd - 5]) cube([58, 82, 10], center = true); translate([0, 0, wheel/2 + 28]) cylinder(d1 = 34, d2 = 40, h = 24); hull() { translate([0, 0, wheel/2 + 2]) rotate([0, 90, 0]) cylinder(d = 20, h = width - 90, center = true); translate([0, s*4, wheel/2 + 22]) cube([44, 40, 14], center = true); } translate([0, 0, wheel/2]) rotate([0, 90, 0]) cylinder(d = 8, h = width + 6, center = true); }
  turns([0, s*base/2, wheel/2], [1, 0, 0]) for (x = [-1, 1]) piece("wheel", "bought", "#e4572e") translate([x*(width/2 - 22), 0, wheel/2]) rotate([0, 90, 0]) difference() { union() { cylinder(d = wheel, h = 22, center = true); cylinder(d = wheel - 10, h = 34, center = true); } cylinder(d = 8, h = 60, center = true); }
}
