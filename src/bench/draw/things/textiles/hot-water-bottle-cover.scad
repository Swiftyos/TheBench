// Hot water bottle cover
// also: hot water bottle, bottle cosy, hottie cover, knitted hot water bottle cover
// A knitted jacket for a rubber hot water bottle. The bottle goes in through the soft roll neck, and the wool keeps it from burning you.
place("hand");
wide = 205;       // how wide it is
high = 265;       // how high the wide part is
fat = 62;         // how fat it is when the bottle is full
neck = 88;        // how high the roll neck is
stripe = 26;      // how high each stripe is
knit = 3;         // how thick the knitting is
a = wide/2; c = 42; rn = wide*0.2; ry = fat*0.36; red = "#c8323c"; cream = "#f7ead0"; zn = high + 34;
module body(o) { hull() { for (s = [-1, 1], z = [c, high - c]) translate([s*(a - c), 0, z]) scale([1, fat*0.62/c, 1]) sphere(r = c + o); translate([0, 0, high*0.5]) scale([1.25, 0.5, 1.5]) sphere(r = fat + o); }
  hull() { translate([0, 0, high - c]) scale([1, 0.5, 0.8]) sphere(r = a*0.62 + o); translate([0, 0, zn]) scale([1, ry/rn, 1]) cylinder(r = rn + o, h = 1 + (o < 0 ? 1 : 0)); } }
module zone(p, q) translate([-300, -300, p]) cube([600, 600, q - p]);
m = high*0.5; bands = [[-10, m - 1.5*stripe, red], [m - 1.5*stripe, m - stripe*0.9, cream], [m - stripe*0.9, m + stripe*0.9, "#2f7f86"], [m + stripe*0.9, m + 1.5*stripe, cream], [m + 1.5*stripe, zn + 9, red]];
for (b = bands) piece(b[2] == red ? "cover" : "stripe", "wool", b[2]) difference() { intersection() { body(0); zone(b[0], b[1]); } body(-knit); }
module heart(s) polygon([for (t = [0 : 12 : 348]) s/34*[16*pow(sin(t), 3), 13*cos(t) - 5*cos(2*t) - 2*cos(3*t) - cos(4*t)]]);
for (i = [-2 : 2]) piece("heart", "wool", cream) difference() { intersection() { body(1.5); translate([i*wide*0.185, 0, m]) rotate([90, 0, 0]) linear_extrude(200) heart(stripe); } body(0); }
/* The neck folds over: a ribbed tube outside another one, joined at the top. */
module rib(o, h) linear_extrude(h) polygon([for (i = [0 : 79]) let(q = o + (i%4 < 2 ? 1.5 : -0.5)) [(rn + q)*cos(i*4.5), (ry + q)*sin(i*4.5)]]);
module oval(o, h) linear_extrude(h) scale([1, (ry + o)/(rn + o)]) circle(r = rn + o);
piece("roll neck", "wool", cream) translate([0, 0, zn + 1]) difference() { union() { rib(0, neck*0.6); translate([0, 0, neck*0.08]) rib(8, neck*0.52); } translate([0, 0, -1]) oval(-knit, neck); difference() { translate([0, 0, -1]) oval(4.5, neck*0.6 - knit + 1); oval(0.5, neck); } }
piece("rubber bottle", "bought", "#3f4f63") { body(-knit - 1); translate([0, 0, zn - 1]) oval(-knit - 0.4, neck*0.6 + 14); translate([0, 0, zn + neck*0.6 + 12]) { hull() { oval(-knit, 1); translate([0, 0, 16]) oval(4, 6); } } }
piece("stopper", "bought", "#e9f0f2") translate([0, 0, zn + neck*0.6 + 34]) { cylinder(d = 24, h = 6); hull() for (s = [-1, 1]) translate([s*12, 0, 10]) sphere(d = 11); }
