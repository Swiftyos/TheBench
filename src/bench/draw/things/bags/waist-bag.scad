// Waist bag
// also: bum bag, fanny pack, belt bag, hip bag, running belt
// A small zipped bag on a belt. It sits on the front of the waist and clips shut at the back.
place("body");
waist = 860;      // how far it is round the waist
width = 230;      // how wide the bag is
height = 130;     // how high the bag is
depth = 75;       // how far the bag sticks out
belt = 38;        // how wide the belt is
cloth = 3;        // how thick the cloth is
rx = waist/2/PI*1.13; ry = waist/2/PI*0.86; z0 = height*0.62;
module oval(o) scale([1, (ry + o)/(rx + o)]) circle(r = rx + o);
module body(o) linear_extrude(3*height, center = true) oval(o);
module bag(o) hull() for (s = [-1, 1]) { translate([s*(width/2 - 22), -ry + 34, height - 22]) sphere(r = 20 + o); translate([s*(width/2 - 42), -ry + 30, 26]) sphere(r = 24 + o); translate([s*(width/2 - 48), -ry - depth + 24, height - 28]) sphere(r = 22 + o); translate([s*(width/2 - 66), -ry - depth + 32, 30]) sphere(r = 24 + o); }
piece("bag", "nylon cloth", "#ff6b35") difference() { bag(0); bag(-cloth); body(4); translate([0, 0, height*0.72]) cube([4*width, 6*ry, 9], center = true); }
piece("back", "cloth", "#23262a") intersection() { bag(0); difference() { body(4); body(1); } }
piece("zip", "bought", "#23262a") difference() { intersection() { bag(-0.5); translate([0, 0, height*0.72]) cube([4*width, 6*ry, 9], center = true); } bag(-cloth); body(4); }
piece("zip pull", "bought", "#f4f1e8") translate([-width/2 + 74, -ry - depth - 4, height*0.72 - 12]) hull() { cube([9, 5, 14], center = true); translate([0, 0, -12]) cube([6, 4, 4], center = true); }
piece("belt", "webbing cloth", "#23262a") translate([0, 0, z0 - belt/2]) linear_extrude(belt) difference() { oval(1); oval(-2); translate([-22, ry - 30]) square([44, 60]); }
piece("buckle", "bought", "#3c4046") translate([0, ry - 1, z0]) { cube([50, 11, belt + 10], center = true); for (s = [-1, 1]) translate([s*17, 0, 0]) cube([9, 13, belt + 16], center = true); }
