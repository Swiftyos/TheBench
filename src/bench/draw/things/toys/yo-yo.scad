// Yo-yo
// also: yoyo, wooden yo-yo, return top, string toy
// Two wooden halves on a short peg. The string round the peg lets it run down, then climb back up to your finger.
place("hung");
wide = 60;        // how wide the yo-yo is
half = 18;        // how thick each half is
gap = 4;          // how wide the gap for the string is
drop = 170;       // how far the string hangs down
loop = 27;        // how big the loop for your finger is
star = 36;        // how big the star is
cord = 2.4;       // how thick the string is
r = wide/2; z = r; rw = r*0.52; red = "#e23b3b"; yellow = "#ffcf3f";
turns([0, 0, z], [1, 0, 0]) translate([0, 0, z]) {
  for (s = [-1, 1]) rotate([0, s*90, 0]) {
    piece("half", "hardwood", s < 0 ? red : "#2f7fd1") { translate([0, 0, gap/2]) cylinder(d = wide, h = half); fillet(half*0.42, "top"); fillet(2, "bottom"); cut() translate([0, 0, -1]) cylinder(d = 8, h = 1 + gap/2 + half*0.6); }
    piece("ring", "plywood", "#ffffff") translate([0, 0, gap/2 + half]) linear_extrude(3) difference() { circle(d = star + 8); circle(d = star + 1); }
    piece("star", "plywood", yellow) translate([0, 0, gap/2 + half]) linear_extrude(3) polygon([for (i = [0 : 9]) (i%2 ? 0.22 : 0.5)*star*[-cos(i*36), sin(i*36)]]);
  }
  piece("peg", "wood", "#d9b382") rotate([0, 90, 0]) cylinder(d = 8, h = gap + half*1.2, center = true);
}
/* The string is wound round the peg, then goes straight up to the loop. */
zl = z + drop; piece("string", "rope", "#f5ead0") {
  translate([0, 0, z]) rotate([0, 90, 0]) difference() { cylinder(r = rw, h = cord, center = true); cylinder(d = 8.4, h = 9, center = true); }
  translate([0, cord/2 - rw, z]) cylinder(d = cord, h = drop);
  translate([0, -rw + cord/2, zl + loop/2]) rotate([0, 90, 0]) rotate_extrude() translate([loop/2 + cord/2, 0]) circle(d = cord);
  translate([0, cord/2 - rw, zl - 3]) sphere(d = cord*2.6);
}
