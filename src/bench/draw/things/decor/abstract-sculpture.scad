// Twisted sculpture
// also: abstract sculpture, modern sculpture, wooden sculpture, spiral sculpture, desk sculpture
// The same strip of wood, cut again and again and threaded on a steel rod. Turn each one a little more than the last, and the stack twists.
place("desk");
strips = 26;      // how many strips there are
strip = 15;       // how thick the strips are
long = 230;       // how long the strips are
wide = 34;        // how wide the strips are
twist = 8;        // how far each strip is turned, degrees
base = 150;       // how wide the base is
n = strips; t = strip; b = 40;
function mix(u) = let (s = u*3, i = min(2, floor(s)), f = s - i, c = [[23, 42, 92], [214, 48, 92], [255, 138, 40], [255, 222, 90]]) c[i]*(1 - f) + c[i + 1]*f;
hexes = "0123456789abcdef";
function two(v) = let (x = round(max(0, min(255, v)))) str(hexes[floor(x/16)], hexes[x % 16]);
function paint(u) = let (c = mix(u)) str("#", two(c[0]), two(c[1]), two(c[2]));
piece("base", "hardwood", "#1d1f24") difference() { translate([-base/2, -base/2, 0]) cube([base, base, b]); translate([0, 0, 10]) cylinder(d = 12, h = b); }
piece("steel rod", "steel", "#b9bec5") translate([0, 0, 10]) cylinder(d = 12, h = b - 10 + n*t + 8);
for (i = [0 : n - 1]) piece("strip", "hardwood", paint(i/max(1, n - 1))) translate([0, 0, b + i*t]) rotate(i*twist) linear_extrude(t) difference() { L = long*(0.62 + 0.38*sin(i*180/(n - 1))); offset(wide*0.3) square([L - wide*0.6, wide*0.4], center = true); circle(d = 12); }
piece("round nut", "bought", "#e0b23c") translate([0, 0, b + n*t]) rotate_extrude() polygon([[6, 0], [13, 0], [13, 6], [9, 10], [6, 10]]);
