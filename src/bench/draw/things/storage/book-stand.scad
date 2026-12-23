// Book stand
// also: cookbook stand, recipe book holder, reading stand, cookbook holder, music stand for a table
// A board that leans back on a hinged leg, with a ledge for the book and two pegs that hold its pages open.
place("desk");
width = 330;      // how wide it is
height = 250;     // how high the board is
lean = 22;        // how far it leans back, degrees
ledge = 45;       // how deep the ledge is
board = 12;       // how thick the wood is
book = 215;       // how high the book is
holds(3, "a heavy cookbook", "ledge");
b = board; bw = min(width - 20, 300); la = 24; zo = b*tan(lean); zl = zo + height*0.68; pz = zl*cos(lean) - b*sin(lean); long = pz/cos(la);
function G(y, z) = [y*cos(lean) + z*sin(lean), z*cos(lean) - y*sin(lean)];
translate([0, -30, 0]) rotate([-lean, 0, 0]) translate([0, 0, zo]) {
  piece("back board", "plywood", "#e2b877") translate([0, b/2, 0]) rotate([90, 0, 0]) linear_extrude(b, center = true) difference() { offset(14) offset(-14) { translate([-width/2, 0]) square([width, height - 30]); translate([-width*0.3, 0]) square([width*0.6, height]); } hull() for (s = [-1, 1]) translate([s*35, height - 32]) circle(d = 26); }
  piece("ledge", "hardwood", "#a9713b") translate([0, -ledge/2, 9]) cube([width, ledge, 18], center = true);
  piece("lip", "hardwood", "#a9713b") translate([0, -ledge - 7.5, 15]) cube([width, 15, 30], center = true);
  for (s = [-1, 1]) turns([s*(width/2 - 28), -ledge - 15, 20], [0, 1, 0]) piece("page peg", "hardwood", "#3f7f8c") translate([s*(width/2 - 28), -ledge - 15, 20]) rotate([90, 0, 0]) linear_extrude(9) hull() { circle(d = 18); translate([0, 40]) circle(d = 12); }
  piece("book cover", "bought", "#c8553d") translate([0, -1.6, 18 + book/2 + 3]) cube([bw + 8, 3, book + 6], center = true);
  for (s = [-1, 1]) piece("loose book", "bought", "#fbf7ea") translate([0, -3.1, 18]) linear_extrude(book) polygon([[0, 0], [s*bw/2, 0], [s*bw/2, -5], [s*bw*0.32, -14], [s*bw*0.12, -17], [0, -9]]);
}
for (s = [-1, 1]) piece("front foot", "hardwood", "#a9713b") translate([s*(width/2 - 60), -30, 0]) rotate([90, 0, 90]) linear_extrude(27, center = true) polygon([G(-ledge - 15, zo), G(-6, zo), [G(-6, zo)[0], 0], [G(-ledge - 15, zo)[0], 0]]);
translate([0, -30 + G(b, zl)[0], G(b, zl)[1]]) opens([0, 0, 0], [1, 0, 0], by = -la - lean - 2) rotate([la, 0, 0]) piece("leg", "plywood", "#c98f52") translate([0, b/2 + 0.3, 0]) rotate([90, 0, 0]) linear_extrude(b, center = true) offset(6) offset(-6) polygon([[-38, 0], [38, 0], [60, -long], [-60, -long]]);
