// Hobby horse
// also: stick horse, horse on a stick, stick pony, toy horse head
// A stuffed horse's head on a wooden stick, with a woolly mane and reins to hold. You stand astride it and gallop.
place("hand");
long = 900;       // how long the whole thing is
head = 250;       // how long the head is
neck = 230;       // how long the neck is
stick = 25;       // how thick the stick is
mane = 9;         // how many tufts there are in the mane
ear = 62;         // how long the ears are
cloth = 3;        // how thick the cloth is
k = head/250; c = neck/230; z1 = long - 90*k; z0 = z1 - 190*c - 40*k; brown = "#a8693a"; cream = "#f7ead0"; red = "#d1344b"; dark = "#3a2417";
/* Seen from the side the horse looks towards the front. Each part is a hull of two or three balls. */
module neck_(o) { hull() { translate([0, 30, z0]) scale([0.86, 1.1, 1]) cylinder(r = 66*k + o, h = 1 - (o < 0 ? o : 0)); translate([0, 12, z0 + 110*c]) scale([0.84, 1, 1]) sphere(r = 70*k + o); } hull() { translate([0, 12, z0 + 110*c]) scale([0.84, 1, 1]) sphere(r = 70*k + o); translate([0, 0, z1]) scale([0.86, 1, 1]) sphere(r = 64*k + o); } }
module skull(o) hull() { translate([0, 0, z1]) scale([0.86, 1, 1]) sphere(r = 64*k + o); translate([0, -96*k, z1 - 62*k]) scale([0.86, 1, 1]) sphere(r = 50*k + o); }
module nose(o) hull() { translate([0, -96*k, z1 - 62*k]) scale([0.86, 1, 1]) sphere(r = 50*k + o); translate([0, -158*k, z1 - 112*k]) scale([1, 1, 0.92]) sphere(r = 42*k + o); }
module inside() { neck_(-cloth); skull(-cloth); nose(-cloth); }
module rod() translate([0, 24, 0]) cylinder(d = stick, h = z1);
piece("stick", "wood", "#d9b380") rod();
piece("stuffing", "foam", "#fdfbf6") difference() { inside(); rod(); }
piece("head", "felt", brown) difference() { union() { neck_(0); skull(0); } inside(); rod(); nose(0); }
piece("nose", "felt", cream) difference() { nose(0); inside(); }
for (s = [-1, 1]) {
  piece("ear", "felt", brown) difference() { translate([s*30*k, 14, z1 + 50*k]) rotate([-8, s*14, 0]) hull() { scale([1, 0.5, 0.6]) sphere(r = 22*k); translate([0, 0, ear*0.4]) scale([1, 0.4, 1]) sphere(r = 17*k); translate([0, 0, ear + 8]) sphere(r = 4); } skull(0); }
  piece("eye", "bought", "#17171a") difference() { translate([s*50*k, -40*k, z1 + 4*k]) sphere(r = 13*k); skull(0); }
  piece("nostril", "felt", dark) difference() { translate([s*24*k, -190*k, z1 - 98*k]) sphere(r = 8*k); nose(0); }
  /* The reins go from the ring at the mouth to the back of the neck. */
  piece("bridle ring", "bought", "#d9b13b") translate([s*(47*k + 2), -128*k, z1 - 92*k]) rotate([0, 90, 0]) rotate_extrude() translate([13*k, 0]) circle(d = 5);
  piece("rein", "ribbon", red) for (i = [0 : 7]) hull() for (q = [i, i + 1]) let(t = q/8) translate([s*(49*k + 34*k*sin(t*180) - 36*k*t*t), -118*k + 235*k*t, z1 - 92*k - 105*k*sin(t*180) - 60*k*t]) cube([3, 5, 14], center = true);
}
module strap(p, a, r) translate(p) rotate([a, 0, 0]) cylinder(r = r, h = 15, center = true);
piece("nose strap", "ribbon", red) difference() { intersection() { nose(3); strap([0, -124*k, z1 - 84*k], 42, 200); } nose(0); skull(0); }
piece("head strap", "ribbon", red) difference() { intersection() { union() { skull(3); neck_(3); } strap([0, -34*k, z1 - 20*k], 40, 200); } skull(0); neck_(0); nose(0); }
piece("patch", "felt", cream) difference() { intersection() { skull(2); translate([0, -52*k, z1 + 60*k]) rotate([44, 0, 0]) scale([0.7, 1.5, 1]) cylinder(r = 22*k, h = 90, center = true); } skull(0); nose(0); }
/* The mane: fat tufts of yarn from between the ears to the bottom of the neck. */
for (i = [0 : mane - 1]) let(t = i/(mane - 1), y = 22*k + 58*k*pow(t, 0.7), z = z1 + 64*k - (z1 - z0 + 36*k)*t) piece("mane tuft", "yarn", i%2 ? "#e9b949" : "#f7d774") difference() { hull() { translate([0, y - 12, z]) sphere(r = 15*k); translate([0, y + 34*k, z - 14*k]) sphere(r = 19*k); } skull(0); neck_(0); }
piece("neck band", "felt", red) translate([0, 30, z0 - 22]) scale([0.86, 1.1, 1]) difference() { cylinder(r = 66*k, h = 22); translate([0, -6/1.1, -1]) scale([1/0.86, 1/1.1, 1]) cylinder(d = stick, h = 30); }
piece("knob", "wood", red) difference() { translate([0, 24, 0]) sphere(d = stick*1.9); rod(); }
