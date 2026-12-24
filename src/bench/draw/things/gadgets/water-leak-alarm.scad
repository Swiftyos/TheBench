// Water leak alarm
// also: leak detector, flood alarm, water sensor, washing machine leak alarm, damp alarm
// A drop-shaped puck that lies on the floor by the washing machine. When water joins the metal feet under it, it beeps and flashes.
place("floor");
across = 96;      // how wide it is
height = 34;      // how high it is
tail = 64;        // how far the point of the drop reaches
wall = 2.4;       // how thick the walls are
feet = 4;         // how high the metal feet are
r = max(across, 84)/2; h = max(height, 32); t = max(tail, 40);
module drop(o) hull() { circle(r = r + o); translate([0, r + t*0.45]) circle(r = r*0.36 + o); translate([0, r + t]) circle(r = 4 + o); }
rotate([0, 0, 24]) translate([0, 0, feet]) {
  piece("case", "printed plastic", "#2f8fc4") difference() { linear_extrude(h - 3) drop(0); translate([0, 0, wall]) linear_extrude(h) drop(-wall); }
  piece("lid", "printed plastic", "#eaf4fa") difference() { union() { translate([0, 0, h - 3]) linear_extrude(3) drop(0); translate([0, 0, h - 6]) linear_extrude(3) drop(-wall - 0.3); } translate([0, 0, h - 7]) linear_extrude(4.6) drop(-2*wall); for (a = [0 : 45 : 315]) rotate(a) translate([13, 0, h]) cylinder(d = 5, h = 12, center = true); translate([0, 0, h]) cylinder(d = 6, h = 12, center = true); }
  piece("buzzer", "bought", "#2b2e33") translate([0, 0, h - 2.4 - 10]) cylinder(d = 30, h = 10);
  piece("LED", "bought", "#ff4a3d") translate([0, r*1.02, h - 5]) { cylinder(d = 8, h = 5); translate([0, 0, 5]) sphere(d = 8); }
  piece("battery box", "bought", "#26282c") translate([-r*0.32, 0, wall + 8]) cube([31, 58, 16], center = true);
  piece("microcontroller board", "bought", "#1f6f4a") translate([r*0.45, 0, wall + 4]) cube([21, 51, 8], center = true);
  piece("water sensor", "bought", "#c9a227") translate([0, r*1.02, wall + 2]) cube([24, 20, 4], center = true);
  for (p = [[-r*0.62, -r*0.45], [r*0.62, -r*0.45], [0, r*1.02]]) piece("metal foot", "brass", "#d8b43a") translate([p[0], p[1], -feet]) cylinder(d = 12, h = feet + wall);
}
