// Pipe clamp
// also: pipe bracket, tube clamp, pipe clip, hose clamp bracket, tube holder
// Two halves close round a pipe and are pulled together by two bolts. The flat back is screwed to a wall or a frame.
place("wall");
pipe = 40;        // how thick the pipe is
wide = 30;        // how wide the clamp is
wall = 6;         // how thick the clamp is round the pipe
ear = 24;         // how long the ears are
off = 45;         // how far the pipe is from the wall
gap = 3;          // how wide the gap between the halves is
length = 200;     // how long the piece of pipe is
r = pipe/2; bx = r + wall + ear/2; plate = 10;
module half(s) difference() { union() { circle(r = r + wall); translate([-bx - ear/2, 0]) square([2*bx + ear, 12]); translate([-r - wall, -1]) square([2*(r + wall), 2]); } circle(r = r); translate([-100, -200 + gap/2]) square([200, 200]); }
translate([0, -off, 0]) {
  piece("pipe", "PVC pipe", "#b9bfc4") translate([0, 0, length/2]) difference() { cylinder(d = pipe, h = length, center = true); cylinder(d = pipe - 4, h = length + 2, center = true); }
  piece("back half", "printed plastic", "#2f7fb8") translate([0, 0, length/2]) difference() {
    translate([0, 0, -wide/2]) linear_extrude(wide) { half(1); difference() { hull() { translate([-r - wall - 4, off - plate]) square([2*(r + wall + 4), plate]); translate([-r*0.7, r*0.6]) square([r*1.4, 2]); } circle(r = r + 0.1); } translate([-bx - ear/2 - 4, off - plate]) square([2*bx + ear + 8, plate]); }
    for (s = [-1, 1]) translate([s*bx, 0, 0]) rotate([-90, 0, 0]) cylinder(d = 6.4, h = 100);
  }
  piece("front half", "printed plastic", "#f0a030") translate([0, 0, length/2 - wide/2]) linear_extrude(wide) mirror([0, 1]) half(1);
  for (s = [-1, 1]) piece("bolt", "bought", "#8a9196") translate([s*bx, 0, length/2]) rotate([90, 0, 0]) { translate([0, 0, -12 - 8]) cylinder(d = 6, h = 34); translate([0, 0, 12]) cylinder(d = 11, h = 6, $fn = 6); translate([0, 0, -12 - 6]) cylinder(d = 11.5, h = 6, $fn = 6); }
}
