// Robot dog
// also: quadruped robot, four-legged robot, walking robot dog, robotic dog
// It walks on four legs with three servos in each: one swings the leg sideways, one swings it forward, and one bends the knee.
place("floor");
length = 380;     // how long the body is
width = 116;      // how wide the body is
deep = 74;        // how high the body is from belly to back
thigh = 128;      // how long the upper legs are
shin = 132;       // how long the lower legs are
bend = 40;        // how far the upper legs lean back, degrees
foot = 28;        // how big the feet are
b = asin(thigh*sin(bend)/shin); hip = foot/2 + thigh*cos(bend) + shin*cos(b); hy = length/2 - 40; hx = width/2 + 2; lx = hx + 46;
module shell(o) hull() for (e = [-1, 1]) { translate([0, e*(length/2 - 20 - o), hip]) rotate([90, 0, 0]) linear_extrude(2, center = true) offset(14 - o) square([width - 46, deep - 44], center = true); translate([0, e*(length/2 - 62), hip]) rotate([90, 0, 0]) linear_extrude(2, center = true) offset(16 - o) square([width - 32, deep - 32], center = true); }
module yz(x, t) translate([x, 0, 0]) rotate([90, 0, 90]) linear_extrude(t, center = true) children();
piece("body", "printed plastic", "#f4f1e8") difference() { shell(0); shell(3); translate([0, 0, hip + deep/2]) cube([width - 44, length - 190, 20], center = true); }
piece("back cover", "printed plastic", "#ff6b3d") translate([0, 0, hip + deep/2 - 3]) linear_extrude(5) offset(8) square([width - 62, length - 208], center = true);
piece("battery pack", "bought", "#26282c") translate([0, 40, hip - deep/2 + 3 + 17]) cube([70, 120, 34], center = true);
piece("microcontroller board", "bought", "#1f7a55") translate([0, -70, hip - deep/2 + 3 + 7]) cube([54, 70, 14], center = true);
piece("face", "printed plastic", "#1b1e23") translate([0, -length/2 + 14, hip]) rotate([90, 0, 0]) linear_extrude(10) offset(12) square([width - 46, deep - 46], center = true);
for (s = [-1, 1]) piece("LED", "bought", "#5fe3f0") translate([s*width*0.17, -length/2 + 6, hip + 6]) rotate([90, 0, 0]) cylinder(d = 15, h = 5);
piece("camera", "bought", "#c9ccd0") translate([0, -length/2 + 6, hip - 9]) rotate([90, 0, 0]) cylinder(d = 11, h = 5);
for (s = [-1, 1], e = [-1, 1]) { y = e*hy; K = [y + thigh*sin(bend), hip - thigh*cos(bend)]; F = [K[0] - shin*sin(b), foot/2];
  piece("hip servo", "bought", "#2f343b") translate([s*(hx + 11), y, hip]) rotate([90, 0, 0]) cylinder(d = 48, h = 44, center = true);
  opens([s*lx, y, hip], [1, 0, 0], by = -30) {
    piece("leg servo", "bought", "#4a5058") translate([s*(hx + 37), y, hip]) rotate([0, 90, 0]) cylinder(d = 54, h = 14, center = true);
    piece("upper leg", "printed plastic", "#ff6b3d") difference() { yz(s*(lx + 11), 26) hull() { translate([y, hip]) circle(d = 54); translate(K) circle(d = 32); } yz(s*(lx + 11), 12) translate(K) circle(d = 42); }
    piece("knee pin", "steel", "#c9ccd0") translate([s*(lx + 11), K[0], K[1]]) rotate([0, 90, 0]) cylinder(d = 8, h = 30, center = true);
    opens([s*lx, K[0], K[1]], [1, 0, 0], by = 35) {
      piece("lower leg", "printed plastic", "#f4f1e8") yz(s*(lx + 11), 11) hull() { translate(K) circle(d = 30); translate(F) circle(d = 14); }
      piece("foot", "rubber", "#23262a") translate([s*(lx + 11), F[0], F[1]]) rotate([0, 90, 0]) hull() { cylinder(d = foot, h = 14, center = true); cylinder(d = foot - 8, h = 22, center = true); }
    }
  }
}
