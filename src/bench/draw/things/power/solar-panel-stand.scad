// Solar panel stand
// also: solar panel frame, tilting solar mount, garden solar panel, ground mount, sun-facing panel
// Loosen the props to tip the panel to face the sun: flatter in summer, steeper in winter. The box underneath keeps the battery dry.
place("outside");
panel = 680;      // how wide the panel is
length = 1000;    // how long the panel is
tilt = 35;        // how far it leans back, degrees
beam = 44;        // how thick the wood is
feet = 180;       // how much longer the base is than the shadow
B = length*cos(tilt) + feet; f = -B/2; y0 = f + 70; z0 = beam*1.5; x1 = panel/2 - 100; x2 = x1 - beam; k = 0.74; P = [y0 + length*k*cos(tilt), z0 + length*k*sin(tilt)]; Q = [P[0] + (P[1] - beam)*0.18, beam];
module lying(x, l, y) translate([x, y, beam/2]) cube([beam, l, beam], center = true);
for (s = [-1, 1]) { piece("base beam", "wood", "#c99a62") lying(s*x1, B, 0);
  opens([0, y0, z0], [1, 0, 0], by = -tilt) piece("panel beam", "wood", "#d8ac74") translate([s*x2, y0, z0]) rotate([tilt, 0, 0]) translate([0, length*0.5 - 20, 0]) cube([beam, length - 40, beam], center = true);
  piece("prop", "wood", "#e4572e") translate([s*x1, 0, 0]) rotate([90, 0, 90]) linear_extrude(beam, center = true) intersection() { hull() { translate(P) circle(d = beam); translate(Q) circle(d = beam); } translate([-5*B, beam]) square([10*B, 10*B]); }
  piece("hinge pin", "bought", "#8a8d90") translate([s*(x1 + x2)/2, y0, z0]) rotate([0, 90, 0]) cylinder(d = 12, h = 2*beam + 12, center = true);
  piece("wing bolt", "bought", "#26282c") translate([s*(x1 + x2)/2, P[0], P[1]]) rotate([0, 90, 0]) { cylinder(d = 10, h = 2*beam + 20, center = true); translate([0, 0, s*(beam + 12)]) cylinder(d = 42, h = 16, center = true); }
  piece("hinge block", "wood", "#c99a62") translate([s*x1, y0, beam + beam/2]) difference() { cube([beam, 90, beam], center = true); } }
for (y = [f + beam/2 + 160, -f - beam/2]) piece("cross beam", "wood", "#c99a62") translate([0, y, beam/2]) cube([2*x1 - beam, beam, beam], center = true);
translate([0, y0, z0]) rotate([tilt, 0, 0]) translate([0, length*0.5 - 20, beam/2]) { piece("solar panel", "bought", "#24407c") translate([0, 0, 17]) cube([panel, length, 34], center = true);
  piece("panel frame", "bought", "#dfe3e6") translate([0, 0, 34]) linear_extrude(1.5) { difference() { square([panel, length], center = true); square([panel - 40, length - 40], center = true); } for (i = [1 : 3]) translate([(i/4 - 0.5)*(panel - 40), 0]) square([4, length - 39], center = true); for (i = [1 : 5]) translate([0, (i/6 - 0.5)*(length - 40)]) square([panel - 39, 4], center = true); } }
translate([0, -f - beam - 120, beam]) { piece("box floor", "plywood", "#c99a62") translate([0, 10, 6]) cube([2*x1 + beam, 210, 12], center = true);
  piece("battery box", "bought", "#3a3f47") translate([-60, 0, 12 + 85]) { cube([230, 170, 170], center = true); translate([0, 0, 88]) cube([242, 182, 14], center = true); translate([0, 0, 100]) cube([90, 26, 12], center = true); }
  piece("charger board", "bought", "#f5f2ea") translate([125, -20, 12 + 60]) cube([110, 60, 120], center = true);
  piece("LED", "bought", "#7be07b") translate([100, -50, 12 + 100]) rotate([90, 0, 0]) { translate([0, 0, -8]) cylinder(d = 8, h = 8); sphere(d = 8); } }
