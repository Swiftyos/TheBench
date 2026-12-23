// Beaded bracelet
// also: bead bracelet, stretchy bracelet, friendship bracelet, beaded anklet, wooden bead bracelet
// Round beads on a loop of stretchy cord, with a little star hanging from it. It slips over the hand, so it needs no clasp.
place("body");
wrist = 170;      // how far it is round the inside
bead = 10;        // how big each bead is
between = 3;      // how many plain beads there are between the bright ones
cord = 1.4;       // how thick the cord is
star = 20;        // how wide the star is
n = floor(180/asin(bead/2/(wrist/2/PI + bead/2))); r = bead/2/sin(180/n); groups = max(1, round(n/(between + 1)));
function bright(i) = floor(i*groups/n) > floor((i - 1)*groups/n);
translate([0, 0, bead/2]) {
  module bead_() rotate([90, 0, 0]) difference() { sphere(d = bead); cylinder(d = cord*1.25, h = 2*bead, center = true); }
  for (i = [1 : n - 1]) rotate(i*360/n - 90) translate([r, 0, 0]) if (bright(i)) piece("bright bead", "bought", i%2 ? "#e4572e" : "#f3a712") bead_(); else piece("wooden bead", "wood", bright(i - 1) || bright(i + 1) ? "#f2dfb8" : "#2a9d8f") bead_();
  piece("elastic cord", "rope", "#f4f1e8") rotate_extrude() translate([r, 0]) circle(d = cord);
  piece("star charm", "bought", "#d9b13b") translate([0, -r, 0]) {
    rotate([0, 90, 0]) difference() { cylinder(d = bead*0.5, h = bead*0.86, center = true); cylinder(d = cord*1.25, h = 2*bead, center = true); }
    translate([0, -bead*0.42, 0]) cube([2.4, bead*0.42, 2.4], center = true);
    translate([0, -bead*0.5 - star*0.5, -1]) linear_extrude(2) polygon([for (k = [0 : 9]) (k%2 ? star*0.23 : star*0.52)*[sin(k*36), cos(k*36)]]); }
}
