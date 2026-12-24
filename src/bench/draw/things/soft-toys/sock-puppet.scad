// Sock puppet
// also: sock monster, talking sock, puppet, sock creature
// An old striped sock with a felt mouth sewn in, big pom-pom eyes and a tuft of yarn hair. Your hand makes it talk.
place("hand");
arm = 250;        // how long the part over your arm is
wide = 88;        // how wide the sock is
stripe = 26;      // how high each stripe is
gape = 30;        // how far the mouth opens, degrees
eye = 38;         // how big the eyes are
knit = 3;         // how thick the sock is
r = wide/2; n = ceil(arm/stripe); jaw = wide*1.15;
module upper(o) hull() { sphere(r = r + o); translate([0, -jaw, 8]) scale([0.94, 0.8, 0.72]) sphere(r = r*0.92 + o); }
module lower(o) translate([0, 0, -10]) rotate([gape, 0, 0]) hull() { translate([0, 0, -r*0.18]) scale([1, 1, 0.7]) sphere(r = r*0.9 + o); translate([0, -jaw*0.84, -r*0.22]) scale([0.9, 0.8, 0.5]) sphere(r = r*0.84 + o); }
module over() translate([-200, -400, 1.5]) cube([400, 400 + r*0.4, 300]);
module under() translate([0, 0, -10]) rotate([gape, 0, 0]) translate([-200, -400, -300]) cube([400, 400 + r*0.2, 298.5]);
for (i = [0 : n - 1]) piece("stripe", "knitted cloth", i%2 ? "#f4d35e" : "#2a9d8f") translate([0, 0, i*arm/n]) difference() { cylinder(r = r, h = arm/n); translate([0, 0, -1]) cylinder(r = r - knit, h = arm/n + 2); }
translate([0, 0, arm]) {
  piece("head", "knitted cloth", "#2a9d8f") difference() { union() { sphere(r = r); intersection() { upper(0); over(); } } translate([0, 0, -200]) cube(400, center = true); upper(-knit); }
  piece("jaw", "knitted cloth", "#2a9d8f") difference() { intersection() { lower(0); under(); } lower(-knit); cylinder(r = r, h = 100); translate([0, 0, -300]) cylinder(r = r, h = 300); }
  piece("roof of the mouth", "felt", "#d1344b") translate([0, 0, -0.5]) intersection() { translate([0, 0, 0.5]) linear_extrude(1.5) projection_(); translate([-200, -400, 0]) cube([400, 400, 9]); }
  piece("tongue", "felt", "#f28ca0") translate([0, 0, -10]) rotate([gape, 0, 0]) translate([0, -r, -1.5]) linear_extrude(3) hull() { circle(r = 13); translate([0, -jaw*0.62]) circle(r = 17); }
  for (s = [-1, 1]) { piece("eye", "yarn", "#fbf7ee") translate([s*eye*0.52, -r*0.62, r*0.92 + eye*0.24]) sphere(d = eye); piece("pupil", "bought", "#1f1f22") translate([s*eye*0.5, -r*0.62 - eye*0.42, r*0.92 + eye*0.36]) sphere(d = eye*0.4); }
  piece("hair", "yarn", "#e4572e") translate([0, r*0.12, r*0.92]) for (i = [0 : 8]) rotate([0, 0, i*40]) rotate([0, i ? 48 : 0, 0]) hull() { sphere(d = 11); translate([0, 0, 46]) sphere(d = 8); }
}
module projection_() hull() { circle(r = r - 4); translate([0, -jaw]) scale([1, 0.86]) circle(r = r*0.78); }
