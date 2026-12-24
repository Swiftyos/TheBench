// Coin purse
// also: kiss lock purse, clasp purse, change purse, clutch purse
// A round little purse on a metal frame. Two brass balls snap past each other to shut it.
place("desk");
width = 120;      // how wide the purse is
height = 100;     // how high the purse is
depth = 52;       // how fat it is, front to back
frame = 78;       // how wide the metal frame is
cloth = 2.5;      // how thick the cloth is
a = width/2; f = frame/2; top = height;
module belly(o) hull() { translate([0, 0, height*0.4]) scale([a + o, depth/2 + o, height*0.4 + o]) sphere(r = 1); translate([0, 0, top - 6]) scale([1, 0.16, 1]) cylinder(r = f - 3 + o, h = 6); }
piece("purse", "velvet", "#6a3d9a") difference() { belly(0); belly(-cloth); translate([-a, -2, top - 12]) cube([width, 4, 20]); }
module bow(o) hull() { translate([-f, -30]) square([frame, 1]); for (s = [-1, 1]) translate([s*(f - 10), 2]) circle(r = 10 + o); }
for (t = [-1, 1]) piece("frame", "bought", "#c9a227") translate([0, t*3.2, top - 8]) rotate([90, 0, 0]) linear_extrude(6, center = true) difference() { bow(3); bow(-3); translate([-width, -42]) square([2*width, 14]); }
for (t = [-1, 1]) piece("clasp ball", "bought", "#e0bf4a") translate([t*4, t*2, top + 14]) { sphere(d = 9); translate([t*-1, 0, -10]) cylinder(d = 4, h = 8); }
