// Hair clip
// also: hair bow, bow clip, hair slide, barrette, hair grip
// A double ribbon bow on a springy metal clip. Squeeze the end of the clip, and it opens to grip the hair.
place("hand");
wide = 98;        // how wide the bow is
high = 50;        // how high the bow is
puff = 17;        // how puffed out the bow is
tail = 44;        // how long the tails are
clip = 62;        // how long the clip is
ribbon = 2;       // how thick the ribbon is
mid = high*0.3; pink = "#ef476f"; pale = "#ffd6e0";
/* One loop of the bow: narrow at the knot, wide at the end, open above and below. */
module loop(s, a, h, p, o) hull() { translate([s*mid*0.3, 0, 0]) cube([1, 5 + 2*o, h*0.42 + (o < 0 ? 40 : 0)], center = true); translate([s*a*0.66, 0, 0]) cube([1, p + 2*o, h*0.92 + (o < 0 ? 40 : 0)], center = true); translate([s*(a - 5), 0, 0]) scale([0.45, 1, 1]) cylinder(d = p*0.7 + 2*o, h = h + (o < 0 ? 40 : 0), center = true); }
module bow(a, h, p, col, name) for (s = [-1, 1]) piece(name, "ribbon", col) difference() { loop(s, a, h, p, 0); loop(s, a, h, p, -ribbon); cube([mid, 99, 99], center = true); if (name == "big bow") both(); hull() { translate([s*mid*0.4, -p*0.3, 0]) sphere(d = 4); translate([s*a*0.5, -p*0.56, 0]) sphere(d = 3); } }
/* The small bow sits half sunk in the front of the big one. */
d = puff*0.5; module small() translate([0, -d, 0]) children();
module both() for (s = [-1, 1]) small() loop(s, wide*0.35, high*0.7, puff*0.66, 0.01);
bow(wide/2, high, puff, pink, "big bow");
small() bow(wide*0.35, high*0.7, puff*0.66, pale, "small bow");
piece("knot", "ribbon", pink) difference() { translate([-mid/2, -d - 7, -high*0.2]) cube([mid, d + 12, high*0.4]); translate([-mid/2 - 1, -d - 7 + ribbon, -high*0.2 + ribbon]) cube([mid + 2, d + 12 - 2*ribbon, high*0.4 - 2*ribbon]); }
/* The knot is a loop of ribbon round a little padding. */
piece("padding", "foam", "#fdf4f6") translate([-mid/2, -d - 7 + ribbon, -high*0.2 + ribbon]) cube([mid, d + 12 - 2*ribbon, high*0.4 - 2*ribbon]);
for (s = [-1, 1]) piece("tail", "ribbon", pink) translate([0, 3, -high*0.2]) rotate([90, 0, 0]) linear_extrude(ribbon, center = true) polygon([[0, 0], [s*mid*0.5, 0], [s*(tail*0.62 + 9), -tail], [s*tail*0.5, -tail + 6], [s*(tail*0.62 - 14), -tail]]);
piece("clip", "bought", "#c9ced4") translate([0, 5, 0]) { translate([-clip/2, 0, -4.5]) cube([clip, 1.2, 9]); hull() { translate([-clip/2, 6, -4]) cube([1, 1.2, 8]); translate([clip/2 - 14, 3, -4]) cube([14, 1.2, 8]); } translate([clip/2 - 12, 1.2, -5.5]) cube([4, 3, 11]); for (i = [0 : 5]) translate([-clip/2 + 4 + i*4, 1.2, -3.5]) cube([1.2, 2, 7]); }
