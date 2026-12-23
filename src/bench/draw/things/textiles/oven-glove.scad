// Oven glove
// also: oven mitt, oven mitten, kitchen glove, pot mitt
// A thick padded mitten for hot dishes, quilted so the filling stays put, with a loop to hang it up.
place("hand");
high = 310;       // how high it is
wide = 168;       // how wide it is
thumb = 118;      // how long the thumb is
quilt = 46;       // how far apart the quilted lines are
edge = 16;        // how wide the bound edge is
cloth = 3;        // how thick the cloth is
w = wide*0.44; teal = "#2a8c82"; cream = "#fbf1dc"; coral = "#ee6c4d"; zt = high*0.34; x0 = wide*0.06;
module mitt(o) { hull() { translate([x0, 0, high - w]) scale([1, 0.5, 1]) sphere(r = w + o); translate([x0, 0, o < 0 ? -1 : 0]) scale([1, 0.56, 1]) cylinder(r = w*0.94 + o, h = 2); }
  hull() { translate([x0 - w*0.4, 0, zt]) sphere(r = w*0.46 + o); translate([x0 - w*0.94 - 4, 0, zt + thumb*0.62]) sphere(r = w*0.36 + o); } }
module low(z) translate([-300, -300, -5]) cube([600, 600, z + 5]);
module front() rotate([90, 0, 0]) linear_extrude(300) children();
module lines() for (t = [-1, 1], i = [-9 : 9]) rotate(t*45) translate([i*quilt, 0]) square([3.5, 1200], center = true);
piece("outside", "cotton", teal) difference() { mitt(0); mitt(-cloth); low(edge); }
piece("lining", "cotton", cream) difference() { mitt(-cloth); mitt(-2*cloth); low(edge); }
piece("quilted lines", "cotton", "#1d6a63") difference() { intersection() { mitt(1.4); front() lines(); } mitt(0); low(edge + 6); front() translate([x0, high*0.56]) circle(r = w*0.66); }
piece("bound edge", "cotton", coral) difference() { intersection() { mitt(1.5); low(edge); } mitt(-2*cloth); }
piece("round patch", "cotton", cream) difference() { intersection() { mitt(1.5); front() translate([x0, high*0.56]) circle(r = w*0.62); } mitt(0); }
module heart(s) polygon([for (t = [0 : 12 : 348]) s/34*[16*pow(sin(t), 3), 13*cos(t) - 5*cos(2*t) - 2*cos(3*t) - cos(4*t)]]);
piece("heart", "cotton", coral) difference() { intersection() { mitt(3); front() translate([x0, high*0.56]) heart(w*0.8); } mitt(1.5); }
piece("hanging loop", "cotton", coral) translate([x0 + w*0.94 + 1, 0, edge/2]) rotate([90, 0, 0]) linear_extrude(12, center = true) difference() { hull() { square([1, 8], center = true); translate([26, 0]) circle(r = 10); } hull() { translate([0.5, 0]) square([1, 3], center = true); translate([26, 0]) circle(r = 7.5); } }
