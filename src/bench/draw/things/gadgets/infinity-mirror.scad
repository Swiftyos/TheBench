// Infinity mirror
// also: endless mirror, light tunnel, LED mirror, portal mirror
// Rings of coloured lights sit between a mirror and a see-through mirror. The light bounces to and fro, so it looks like a tunnel with no end.
place("wall");
across = 360;     // how wide the mirror is
depth = 50;       // how deep the frame is
rim = 22;         // how wide the rim is
gap = 16;         // how far apart the two mirrors are
rings = 5;        // how many rings of lights there are
R = across/2; r = R - rim; d = max(depth, gap + 32); zm = d - gap - 9; c = ["#ff4fa3", "#ff8a3d", "#ffe04a", "#4fe08a", "#3fb8ff", "#8a6bff"];
module at(z) translate([0, d/2 - z, R]) rotate([90, 0, 0]) children();
module ring(o, w, h) linear_extrude(h) difference() { circle(r = o, $fn = 60); circle(r = o - w, $fn = 60); }
piece("frame", "plywood", "#23252b") at(0) ring(R, rim, d);
piece("back", "plywood", "#c99a62") at(0) linear_extrude(6) difference() { circle(r = r, $fn = 60); translate([0, r*0.72]) circle(d = 14); }
piece("mirror", "bought", "#3a3f78") at(zm) cylinder(r = r, h = 5, $fn = 60);
for (i = [0 : rings - 1]) piece("LED strip", "bought", c[i % 6]) at(zm + 5) ring((r - 1)*pow(0.76, i), max(3, 10*pow(0.8, i)), 4);
piece("see-through mirror", "clear plastic", "#4a4a80") at(zm + 9 + gap - 5) cylinder(r = r, h = 3, $fn = 60);
piece("microcontroller board", "bought", "#1f6f4a") at(6) translate([-r*0.35, -10, 0]) cube([51, 21, 8]);
piece("USB socket", "bought", "#8a8d90") at(0) translate([-4.5, -r*0.8, 2]) cube([9, 8, 9]);
