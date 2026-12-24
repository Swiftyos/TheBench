// Diamond kite
// also: kite, classic kite, eddy kite, kite with a tail
// Two crossed sticks stretch a four-sided sail. The tail keeps its point down, and the string from the front holds it tilted into the wind.
place("hand");
height = 900;     // how tall the kite is
width = 760;      // how wide the kite is
stick = 12;       // how thick the sticks are
tail = 800;       // how long the tail is
bows = 5;         // how many bows are on the tail
string = 620;     // how much string is let out
zc = height*0.7; W = width/2; wood = "#d9b27c"; lean = 24; Q = [0, -230, height*0.6];
module cord(n, k, d, p) piece(n, "rope", k) for (i = [0 : len(p) - 2]) hull() { translate(p[i]) sphere(d = d, $fn = 8); translate(p[i + 1]) sphere(d = d, $fn = 8); }
module flat(t) rotate([90, 0, 0]) linear_extrude(t) children();          // a sheet seen from the front, its back at y = 0
rotate([-lean, 0, 0]) {
  piece("top left panel", "cloth", "#e4472e") flat(2) polygon([[0, zc], [-W, zc], [0, height]]); piece("top right panel", "cloth", "#f5c32c") flat(2) polygon([[0, zc], [W, zc], [0, height]]);
  piece("low left panel", "cloth", "#2f8fc4") flat(2) polygon([[0, zc], [-W, zc], [0, 0]]); piece("low right panel", "cloth", "#e4472e") flat(2) polygon([[0, zc], [W, zc], [0, 0]]);
  piece("long stick", "wood", wood) translate([0, stick/2, 0]) cylinder(d = stick, h = height); piece("cross stick", "wood", wood) translate([0, stick*1.5, zc]) rotate([0, 90, 0]) cylinder(d = stick, h = width, center = true);
  piece("lashing", "rope", "#f4efe2") translate([0, stick, zc]) { rotate([0, 45, 0]) cube([stick*2.4, stick*2 + 4, 6], center = true); rotate([0, -45, 0]) cube([stick*2.4, stick*2 + 4, 6], center = true); }
  cord("edge cord", "#ffffff", 5, [[0, 0, height], [W, 0, zc], [0, 0, 0], [-W, 0, zc], [0, 0, height]]);
  cord("bridle", "#f4efe2", 3, [[0, -2, zc], Q, [0, -2, height*0.16]]); piece("ring", "bought", "#c9ced3") translate(Q + [0, -7, 0]) rotate([0, 90, 0]) rotate_extrude() translate([8, 0]) circle(d = 3); }
function wave(t) = [70*sin(500*t), 90*t, -tail*t];
cord("tail", "#f4efe2", 4, [for (i = [0 : 16]) wave(i/16)]);
for (i = [1 : bows]) piece("bow", "cloth", i % 2 == 0 ? "#f5c32c" : "#2f8fc4") translate(wave(i/bows)) { sphere(d = 12); for (s = [-1, 1]) flat(3) polygon([[0, 0], [s*52, 26], [s*52, -26]]); }
E = [0, Q[1]*cos(lean) + Q[2]*sin(lean) - 14, Q[2]*cos(lean) - Q[1]*sin(lean)]; F = E + string*[0, -0.7, -0.714];
cord("kite string", "#f4efe2", 3, [E, (E + F)/2 + [0, 0, -string*0.05], F]);
translate(F) rotate([45, 0, 0]) { piece("winder", "plywood", "#d9a566") linear_extrude(12, center = true) difference() { square([90, 150], center = true); for (s = [-1, 1]) translate([0, s*75]) circle(d = 56); } piece("wound string", "rope", "#e4572e") linear_extrude(24, center = true) difference() { square([100, 44], center = true); square([90, 60], center = true); } }
