// Rain barrel
// also: water butt, rainwater barrel, rain collector, rain tank
// Rain from the roof runs down the pipe and into the barrel. It stands on blocks, so a watering can fits under the tap.
place("outside");
barrel = 560;     // how wide the barrel is
height = 820;     // how high the barrel is
stand = 420;      // how high the stand is
pipe = 50;        // how thick the pipe from the roof is
drop = 750;       // how much of the pipe there is above the barrel
staves = 18;      // how many staves the barrel has
holds(200, "a full barrel", "paving slab");
r1 = barrel/2; r0 = r1*0.84; S = barrel*1.04; oak = "#a5713f"; steel = "#8d9298"; zt = stand; bh = (stand - 40)/2;
function rad(t) = r0 + (r1 - r0)*(1 - (2*t - 1)*(2*t - 1));                 // how wide the barrel is, t from its bottom to its top
for (k = [0, 1], i = [0 : 3]) piece("concrete block", "concrete", "#b9b4aa") translate([0, 0, bh*(k + 0.5)]) mirror([k, 0, 0]) rotate(i*90) translate([-S*0.16, -S*0.33, 0]) cube([S*0.66, S*0.32, bh], center = true);       // two rings of four, laid so the joints don't line up
piece("paving slab", "stone", "#d2c7b4") translate([0, 0, zt - 20]) linear_extrude(40, center = true) offset(6) square(S + 20, center = true);
translate([0, 0, zt]) {
  piece("oak barrel", "bought", oak) difference() { rotate_extrude($fn = 36) polygon(concat([[0, 0], [rad(0), 0]], [for (i = [1 : 10]) [rad(i/10), height*i/10]], [[rad(1) - 22, height], [rad(1) - 22, height - 22], [0, height - 22]])); for (i = [0 : staves - 1]) rotate(i*360/staves) translate([r1 + 3, 0, height/2]) cube([barrel*0.25, 5, height + 9], center = true); }
  for (t = [0.06, 0.27, 0.73, 0.94]) { w = 40/height/2; piece("hoop", "steel", steel) translate([0, 0, height*(t - w)]) difference() { cylinder(r1 = rad(t - w) + 2, r2 = rad(t + w) + 2, h = 40, $fn = 36); translate([0, 0, -0.1]) cylinder(r1 = rad(t - w), r2 = rad(t + w), h = 40.2, $fn = 36); } }
  piece("round top", "hardwood", "#c79a63") translate([0, 0, height - 22]) difference() { cylinder(r = rad(1) - 23, h = 22, $fn = 36); translate([0, r0*0.4, 0]) cylinder(d = pipe + 40, h = 60, center = true); }
  piece("leaf catcher", "bought", "#2b2d30") translate([0, r0*0.4, height - 22]) difference() { union() { cylinder(d = pipe + 40, h = 24); translate([0, 0, 22]) cylinder(d = pipe + 60, h = 10); cylinder(d1 = pipe + 36, d2 = pipe + 10, h = 60); } translate([0, 0, 4]) cylinder(d = pipe, h = 80); }
  piece("downpipe", "PVC pipe", "#eceae2") translate([0, r0*0.4, height - 18]) difference() { cylinder(d = pipe, h = drop); translate([0, 0, -1]) cylinder(d = pipe - 4, h = drop + 2); }
  piece("tap", "bought", "#d8a63c") translate([0, -rad(0.13) - 1, height*0.13]) { rotate([90, 0, 0]) { cylinder(d = 38, h = 6, $fn = 6); cylinder(d = 20, h = 60); } translate([0, -52, -36]) cylinder(d = 20, h = 48); translate([0, -52, 0]) { cylinder(d = 12, h = 30); translate([0, 0, 32]) cube([54, 12, 8], center = true); } }
  piece("overflow pipe", "bought", "#eceae2") translate([rad(0.86) - 4, 0, height*0.86]) { rotate([0, 90, 0]) cylinder(d = 32, h = 60); translate([60, 0, 0]) sphere(d = 32); translate([60, 0, -110]) cylinder(d = 32, h = 110); } }
