// Chisel rack
// also: chisel holder, chisel storage, wall rack for chisels
// Chisels drop into slots in a ledge, handles up. A clear guard over the lower half keeps fingers off the sharp ends.
place("wall");
chisels = 5;      // how many chisels there are
pitch = 62;       // how far apart they are
ledge = 60;       // how deep the ledge is
blade = 130;      // how long the blades are
handle = 125;     // how long the handles are
board = 18;       // how thick the back board is
holds(3, "a set of chisels", "ledge");
width = chisels*pitch + 40; lt = 27; low = 40; zl = low + blade - 20; back = zl + lt + handle*0.75; y = -board - ledge*0.45; wide = [32, 25, 18, 12, 8, 6, 5];
piece("back board", "hardwood", "#c98f52") translate([0, 0, back/2]) rotate([90, 0, 0]) linear_extrude(board) offset(12) square([width - 24, back - 24], center = true);
piece("ledge", "hardwood", "#8f5a30") translate([0, -board - ledge/2, zl]) linear_extrude(lt) difference() { square([width, ledge], center = true); for (i = [0 : chisels - 1]) translate([(i - (chisels - 1)/2)*pitch, 0]) { translate([-wide[i % 7]/2 - 1.5, ledge*0.05 - 5]) square([wide[i % 7] + 3, 10]); translate([-5.5, -ledge/2 - 1]) square([11, ledge/2 + 3]); } }
for (s = [-1, 1]) piece("guard block", "hardwood", "#8f5a30") translate([s*(width/2 - 12), -board - ledge/2, (low + zl)/2 - 10]) cube([24, ledge, zl - low + 20], center = true);
piece("clear guard", "clear plastic", "#cfe6ea") translate([0, -board - ledge - 1.5, (low + zl)/2 - 10]) cube([width, 3, zl - low + 20], center = true);
for (i = [0 : chisels - 1]) translate([(i - (chisels - 1)/2)*pitch, y, zl + lt]) { w = wide[i % 7];
  piece("chisel handle", "bought", "#d9a24a") rotate_extrude() polygon([[0, 14], [9, 14], [13, 30], [11, handle*0.45], [15, handle*0.75], [14, handle - 6], [11, handle], [0, handle]]);
  piece("ferrule", "bought", "#c9a227") cylinder(d = 21, h = 15);
  piece("chisel blade", "bought", "#c3cbd0") { translate([0, 0, -lt - 6]) cylinder(d = 9, h = lt + 7); translate([0, 0, -lt - blade + 24]) rotate([90, 0, 90]) linear_extrude(w, center = true) polygon([[-2.5, 0], [2.5, 9], [2.5, blade - 24], [-2.5, blade - 24]]); }
}
