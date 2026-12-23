// Garden arch
// also: rose arch, garden arbour, arbor, wedding arch, archway
// Two ladder-like sides joined by a round top, wide enough to walk through, for roses to climb over a path.
place("outside");
width = 1300;     // how wide it is
depth = 600;      // how deep it is
height = 2200;    // how high it is
post = 75;        // how thick the posts are
rungs = 5;        // how many rungs there are up each side
bars = 6;         // how many bars there are over the top
r = width/2; rm = r - post/2; foot = 100; spring = height - r; py = (depth - post)/2; hoop = 18; w = "#f4f1e8";
module rose() { piece("climbing rose plant", "bought", "#4f8a3c") linear_extrude(4) for (a = [0 : 72 : 288]) rotate(a) polygon([[0, 0], [52, 80], [0, 170], [-52, 80]]);
  piece("rose flower", "bought", "#e85d8a") translate([0, 0, 4]) cylinder(d1 = 90, d2 = 40, h = 34, $fn = 8); }
for (x = [-1, 1]) {
  piece("foot", "wood", "#b98a57") translate([x*rm, 0, foot/2]) cube([200, depth + 300, foot], center = true);
  for (y = [-1, 1]) piece("post", "wood", w) translate([x*rm, y*py, (spring + foot)/2]) cube([post, post, spring - foot], center = true);
  for (i = [1 : rungs]) piece("rung", "wood", w) translate([x*rm, 0, foot + i*(spring - foot)/(rungs + 0.6)]) cube([22, depth - 2*post, 47], center = true);
}
for (y = [-1, 1]) piece("hoop", "plywood", w) translate([0, y*py, spring]) rotate([90, 0, 0]) linear_extrude(hoop, center = true) difference() { circle(r = r); circle(r = r - post); translate([-2*r, -4*r]) square(4*r); }
for (i = [1 : bars]) piece("top bar", "wood", w) translate([0, 0, spring]) rotate([0, -i*180/(bars + 1), 0]) translate([rm, 0, 0]) cube([22, 2*py - hoop, 47], center = true);
for (k = [0 : 4]) translate([-r, (k % 2 - 0.5)*2*py, foot + 100 + k*(spring - foot - 80)/4.4]) rotate([0, -90, 0]) rotate(k*25) rose();
for (k = [0 : 6]) translate([0, (k % 2 - 0.5)*2*py, spring]) rotate([0, k*22 - 82, 0]) translate([0, 0, r]) rotate(k*31) rose();
