// Beanie
// also: knitted hat, woolly hat, bobble hat, winter hat, toque
// A stretchy knitted hat with a turned-up ribbed edge and a fluffy pom-pom.
place("body");
round = 560;      // how far it is round the head
height = 210;     // how high it is without the pom-pom
cuff = 65;        // how high the turned-up edge is
ribs = 36;        // how many ribs the edge has
pompom = 80;      // how big the pom-pom is
knit = 4;         // how thick the knitting is
r = round/2/PI;
module dome(o) scale([0.92, 1.08, 1]) rotate_extrude() polygon(concat([[0, min(0, o)], [r + o, min(0, o)]], [for (t = [0 : 6 : 90]) [(r + o)*pow(cos(t), 0.75) + 0.01, height*0.35 + (height*0.65 + o)*sin(t)]], [[0, height + o]]));
piece("hat", "wool", "#e4572e") difference() { dome(0); dome(-knit); }
piece("ribbed edge", "wool", "#f3c623") scale([0.92, 1.08, 1]) linear_extrude(cuff) difference() { polygon([for (i = [0 : ribs*4 - 1]) (r + (i%4 < 2 ? 8 : 5))*[cos(i*90/ribs), sin(i*90/ribs)]]); circle(r = r); }
piece("pom-pom", "yarn", "#f4efe2") translate([0, 0, height + pompom*0.4]) { sphere(d = pompom*0.86); for (a = [0 : 30 : 330], b = [-60, -20, 20, 60]) rotate([0, b, a + b]) translate([pompom*0.36, 0, 0]) sphere(d = pompom*0.26); }
