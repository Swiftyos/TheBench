// Pot holder
// also: potholder, hot pad, quilted hot mat, pan holder
// A thick quilted square to hold a hot pan with. It hangs from a loop at one corner.
place("hung");
size = 200;       // how wide it is
corner = 22;      // how round the corners are
binding = 13;     // how wide the binding is
squares = 4;      // how many squares there are across
wadding = 8;      // how thick the wadding is
loop = 62;        // how long the hanging loop is
cloth = 2;        // how thick the cloth is
in = size - 2*binding; p = in/squares; mid = size*0.6; t = wadding/2;
module mat(o) offset(max(1, corner - o)) square(size - 2*max(o + 1, corner), center = true);
module layer(y, h) translate([0, y, mid]) rotate([90, 45, 0]) linear_extrude(h) children();
piece("wadding", "foam", "#f7f2e4") layer(t, wadding) mat(cloth);
piece("back", "cotton", "#3a6ea5") layer(t + cloth, cloth) mat(binding);
piece("binding", "cotton", "#d1495b") difference() { layer(t + cloth, wadding + 2*cloth) mat(0); layer(t, wadding) mat(cloth); layer(99, 200) mat(binding); }
for (i = [0 : squares - 1], j = [0 : squares - 1]) piece("patch", "cotton", ["#f4b942", "#fbf3df", "#3a6ea5", "#fbf3df"][(i + 2*j)%4]) translate([0, -t, mid]) rotate([90, 45, 0]) translate([-in/2 + i*p, -in/2 + j*p, 0]) intersection() { hull() { cube([p, p, cloth*0.6]); translate([4, 4, 0]) cube([p - 8, p - 8, cloth + 1]); } translate([in/2 - i*p, in/2 - j*p, -1]) linear_extrude(20) mat(binding); }
r = loop*0.2; top = mid + size*0.7071 - corner*0.4142;
piece("hanging loop", "ribbon", "#d1495b") translate([0, 0, top - 0.5]) rotate([90, 0, 0]) linear_extrude(9, center = true) difference() { hull() { circle(r = 5); translate([0, loop - r]) circle(r = r); } hull() { translate([0, 6]) circle(r = 2.6); translate([0, loop - r]) circle(r = r - 2.4); } }
