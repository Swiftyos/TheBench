// Christmas tree
// also: xmas tree, table christmas tree, paper christmas tree, craft tree
// Cones of folded green card slide onto a pole, each one smaller than the last. Baubles hang from the points and a star sits on top.
place("desk");
height = 460;     // how high it is
across = 300;     // how wide the tree is
tiers = 5;        // how many cones there are
folds = 14;       // how many folds there are
pole = 15;        // how thick the pole is
star = 80;        // how wide the star is
first = height*0.17; rise = (height - first - star*0.75)/(tiers + 0.55);
function wide(i) = across/2*(1 - i*0.8/tiers);
module cone_(r, h) linear_extrude(h, scale = 0.1) polygon([for (i = [0 : 2*folds - 1]) let (q = i % 2 == 0 ? r : r*0.76) [q*cos(i*180/folds), q*sin(i*180/folds)]]);
piece("base", "hardwood", "#7a4326") rotate_extrude() polygon([[0, 0], [across*0.26, 0], [across*0.26, 10], [across*0.22, 22], [0, 22]]);
piece("pole", "wood", "#8a5a34") translate([0, 0, 2]) cylinder(d = pole, h = first + rise*(tiers + 0.45));
for (i = [0 : tiers - 1]) translate([0, 0, first + i*rise]) rotate(i*180/folds) {
  piece("card cone", "card", i % 2 == 0 ? "#2a7a43" : "#37935a") difference() { cone_(wide(i), rise*1.55); translate([0, 0, -2.5]) cone_(wide(i), rise*1.55); }
  for (k = [0 : 4]) rotate(floor(k*folds/5)*360/folds) piece("bauble", "bought", ["#d8262c", "#f2b632", "#3f7fd0"][(i + k) % 3]) translate([wide(i) - 3, 0, -11]) sphere(d = 22);
}
piece("star", "plywood", "#f7c52e") translate([0, 3, first + rise*(tiers + 0.45) + star*0.2 + pole*0.35 + 1.5]) rotate([90, 0, 0]) linear_extrude(6) polygon([for (i = [0 : 9]) let (r = i % 2 == 0 ? star/2 : star*0.2) [r*sin(i*36), r*cos(i*36)]]);
