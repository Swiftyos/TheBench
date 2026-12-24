// Mirror
// also: standing mirror, full length mirror, cheval mirror, dressing mirror, floor mirror
// A tall mirror with a round top, held between two posts. It tips to and fro on two knobs, and they hold it where it's left.
place("floor");
width = 460;      // how wide the mirror is
tall = 1400;      // how tall the mirror is
frame = 50;       // how wide the frame is
height = 1580;    // how high the top of the mirror is
foot = 520;       // how long the feet are
leg = 40;         // how thick the posts are
lean = 6;         // how far the mirror leans back, degrees
t = 22; r = width/2 + frame; full = tall + 2*frame; mid = height - full*0.42; px = r + 12 + leg/2; ph = mid + 130;
module arch(w, h) { translate([0, h - w/2]) circle(d = w); translate([-w/2, 0]) square([w, h - w/2]); }
turns([0, 0, mid], [1, 0, 0]) translate([0, 0, mid]) rotate([-lean, 0, 0]) translate([0, 0, -full*0.58]) {
  piece("frame", "hardwood", "#a9713b") difference() {
    rotate([90, 0, 0]) linear_extrude(t, center = true) arch(2*r, full);
    translate([0, 0, frame]) rotate([90, 0, 0]) linear_extrude(t + 2, center = true) arch(width, tall);
    translate([0, t/2 + 1, frame - 12]) rotate([90, 0, 0]) linear_extrude(t - 5) arch(width + 24, tall + 24);
  }
  piece("safety glass mirror", "mirror", "#cfe3ea") translate([0, -t/2 + 6 + 4, frame - 11]) rotate([90, 0, 0]) linear_extrude(4) arch(width + 22, tall + 22);
  piece("back", "plywood", "#d8b27a") translate([0, -t/2 + 10 + 6, frame - 11]) rotate([90, 0, 0]) linear_extrude(6) arch(width + 22, tall + 22);
}
for (s = [-1, 1]) {
  piece("post", "hardwood", "#8f5a30") translate([s*px, 0, 62]) { linear_extrude(ph - 62) offset(5) square(leg - 10, center = true); translate([0, 0, ph - 62]) rotate_extrude() polygon([[0, 0], [15, 0], [9, 8], [17, 22], [13, 38], [0, 46]]); }
  piece("foot", "hardwood", "#8f5a30") translate([s*px, 0, 0]) rotate([90, 0, 90]) linear_extrude(leg, center = true) difference() { hull() { for (e = [-1, 1]) translate([e*(foot/2 - 20), 0]) translate([-20, 0]) square([40, 26]); translate([-45, 0]) square([90, 62]); } translate([-foot/2 + 80, -1]) square([foot - 160, 15]); }
  piece("tilt knob", "bought", "#c9a227") translate([s*(px + leg/2), 0, mid]) rotate([0, s*90, 0]) { cylinder(d = 12, h = 8); translate([0, 0, 8]) cylinder(d = 38, h = 18); translate([0, 0, -leg - 32]) cylinder(d = 8, h = leg + 33); }
}
piece("stretcher", "hardwood", "#8f5a30") translate([0, 0, 105]) cube([2*px - leg, 22, 70], center = true);
