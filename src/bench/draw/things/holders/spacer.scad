// Spacer
// also: standoff, stand-off, bushing, sleeve, distance piece, screw spacer, tube spacer
// A short tube with a wide foot. It keeps two things a set distance apart, and a screw goes down through the middle.
place("desk");
height = 28;      // how high the spacer is
width = 16;       // how wide the tube is
hole = 5.3;       // how big the hole is
foot = 32;        // how wide the foot is
rim = 4;          // how thick the foot is
ribs = 4;         // how many ribs there are
$fn = 72; r = width/2; f = foot/2; w = min(3, width/5);
piece("spacer", "printed plastic", "#e07a3f") difference() {
  union() {
    rotate_extrude() polygon([[0, 0], [f - 0.8, 0], [f, 0.8], [f, rim - 0.8], [f - 0.8, rim], [r + 1.5, rim], [r, rim + 1.5], [r, height - 1], [r - 1, height], [0, height]]);
    for (i = [0 : ribs - 1]) rotate(i*360/ribs) rotate([90, 0, 0]) linear_extrude(w, center = true) polygon([[r - 1, rim - 0.5], [f - 2, rim - 0.5], [f - 2, rim + 1], [r + 0.4, height*0.72], [r - 1, height*0.72]]);
  }
  translate([0, 0, -1]) cylinder(d = hole, h = height + 2);
  translate([0, 0, height - 0.8]) cylinder(d1 = hole, d2 = hole + 2, h = 1);
  translate([0, 0, -0.2]) cylinder(d1 = hole + 2, d2 = hole, h = 1);
}
