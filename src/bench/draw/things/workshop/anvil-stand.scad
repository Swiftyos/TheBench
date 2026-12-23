// Anvil stand
// also: anvil base, anvil block, blacksmith's anvil, anvil on a stand
// Thick posts standing on end, held tight by two steel bands, so that the anvil on top doesn't bounce or walk away. The hammer hangs on the side.
place("floor");
wide = 300;       // how wide the stand is
deep = 400;       // how deep the stand is
height = 520;     // how high the stand is
post = 100;       // how thick each post is
band = 50;        // how wide the steel bands are
anvil = 560;      // how long the anvil is
holds(30, "hammering", "anvil");
steel = "#5b6166"; dark = "#2f3338"; pale = "#c3c8cd"; nx = max(2, round(wide/post)); ny = max(2, round(deep/post)); px = wide/nx; py = deep/ny; a = anvil/560; wood = ["#c08a50", "#cf9b60", "#b57f48"];
module block(x, y, z) cube([x, y, z], center = true);
module ringed(w, d, t) difference() { square([w + 2*t, d + 2*t], center = true); square([w, d], center = true); }
for (i = [0 : nx - 1], j = [0 : ny - 1]) piece("post", "wood", wood[(i + 2*j) % 3]) translate([(i - (nx - 1)/2)*px, (j - (ny - 1)/2)*py, height/2]) { block(px, py, height); chamfer(4, "top"); }
for (z = [70, height - 110]) piece("steel band", "steel", dark) translate([0, 0, z]) linear_extrude(band) ringed(wide, deep, 4);
for (z = [70, height - 110], x = [-1, 1], y = [-1, 1]) piece("bolt head", "bought", pale) translate([x*wide*0.33, y*(deep/2 + 4), z + band/2]) rotate([-y*90, 0, 0]) cylinder(d = 20, h = 9, $fn = 6);
piece("anvil", "steel", steel) translate([0, 0, height]) rotate([0, 0, 90]) scale(a) {
  hull() { translate([0, 0, 12]) block(270, 220, 24); translate([0, 0, 40]) block(190, 140, 4); }
  hull() { translate([0, 0, 40]) block(190, 140, 4); translate([0, 0, 80]) block(140, 76, 4); } hull() { translate([0, 0, 80]) block(140, 76, 4); translate([-10, 0, 120]) block(150, 80, 4); } hull() { translate([-10, 0, 120]) block(150, 80, 4); translate([-30, 0, 165]) block(270, 104, 4); }
  translate([-30, 0, 190]) block(270, 104, 50);
  hull() { translate([-165, 0, 208]) block(4, 104, 14); translate([-240, 0, 208]) block(4, 104, 14); translate([-160, 0, 176]) block(4, 104, 20); }
  translate([120, 0, 180]) block(56, 90, 46);
  hull() { translate([146, 0, 178]) scale([0.2, 1, 0.9]) sphere(d = 86); translate([210, 0, 188]) scale([1, 1, 0.9]) sphere(d = 56); translate([300, 0, 206]) sphere(d = 16); }
}
piece("hammer hook", "steel", dark) for (s = [-1, 1]) sweep([[wide/2 + 2, s*17 - 60, height - 60], [wide/2 + 62, s*17 - 60, height - 60], [wide/2 + 62, s*17 - 60, height - 42]], d = 8);
piece("hammer handle", "bought", "#a9713b") translate([wide/2 + 36, -60, height - 330]) scale([0.75, 1, 1]) cylinder(d1 = 30, d2 = 22, h = 330);
piece("hammer head", "bought", dark) translate([wide/2 + 36, -60, height - 38]) { block(38, 116, 36); chamfer(6, "all"); }
