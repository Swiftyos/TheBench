// Handheld scanner
// also: scanner, detector, handheld detector, hand scanner, distance meter, infrared thermometer, gas detector, stud finder, sensor with a grip
// Hold the grip, point the head at something and press the button. The sensor in the nose looks at it, and the display shows what it found.
place("hand");
length = 126;     // how long the head is
width = 62;       // how wide the head is
height = 46;      // how high the head is
grip = 106;       // how long the grip is
lean = 14;        // how far the grip leans, degrees
wall = 2.4;       // how thick the walls are
screen = 48;      // how wide the display is
L = max(length, screen + 70, 114); w = max(width, 58, screen*0.7 + 14); h = max(height, 42); g = max(grip, 94); zh = g + h/2; xg = L*0.16; xb = xg + g*tan(lean); xs = L/2 - screen/2 - 10; nose = 6;
module soft(w, h, c) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(w/2 - c), y*(h/2 - c)]) circle(r = c, $fn = 32);
piece("case", "printed plastic", "#f1ece0") {
  translate([-L/2 - wall, 0, zh]) rotate([90, 0, 90]) linear_extrude(L + wall) soft(w, h, 14);
  fillet(6, "right");
  hull() { translate([xg, 0, g + 9]) linear_extrude(1) soft(38, 36, 13); translate([xb, 0, -wall]) linear_extrude(1) soft(44, 38, 13); }
  shell(wall, open = false);
  cut() { translate([-L/2 - 50, 0, zh]) cube([100, 200, 200], center = true); translate([0, 0, -50]) cube([600, 200, 100], center = true); }
  cut("wall", "top") translate([xs, 0]) square([screen - 3, screen*0.7 - 3], center = true);
}
piece("nose", "printed plastic", "#2f8f8b") translate([-L/2, 0, zh]) rotate([90, 0, -90]) { linear_extrude(nose) soft(w, h, 14); fillet(4, "top"); }
piece("distance sensor", "bought", "#dfe3e6") translate([-L/2, 0, zh]) rotate([90, 0, -90]) { translate([0, 0, -1.5]) cube([45, 20, 3], center = true); for (s = [-1, 1]) translate([s*13, 0, 0]) difference() { cylinder(d = 17, h = nose + 5); translate([0, 0, nose + 3]) difference() { cylinder(d = 14, h = 5); cylinder(d = 9, h = 5); } } }
piece("display", "bought", "#bfe6ff") translate([xs, 0, g + h - wall - 2.5]) difference() { cube([screen, screen*0.7, 5], center = true); translate([screen*0.16, 0, 1.4]) rotate(90) linear_extrude(4) text("142", size = screen*0.22, halign = "center"); }
piece("button", "bought", "#ff7a3d") translate([xg + 22*tan(lean) - 20, 0, g - 22]) rotate([0, -90 - lean, 0]) { translate([0, 0, -7]) cylinder(d = 14, h = 9); translate([0, 0, -0.5]) cylinder(d = 20, h = 4.5); }
piece("LED", "bought", "#7be07b") translate([xs - screen/2 - 12, 0, g + h]) { translate([0, 0, -7]) cylinder(d = 5, h = 7); sphere(d = 5); }
piece("grip cap", "printed plastic", "#2f8f8b") translate([xb, 0, -4]) { linear_extrude(4) soft(44, 38, 13); fillet(3, "bottom"); }
piece("battery box", "bought", "#26282c") translate([xb - 1, 0, 0]) rotate([0, -lean, 0]) translate([0, 0, 31.2]) cube([16, 31, 58], center = true);
piece("microcontroller board", "bought", "#1f6f4a") translate([-L/2 + 34, 0, g + wall + 4]) cube([51, 21, 8], center = true);
piece("buzzer", "bought", "#33373d") translate([-L/2 + 16, -19, g + wall]) cylinder(d = 12, h = 9);
piece("power switch", "bought", "#c8372d") translate([-L*0.12, -w/2, zh]) { translate([0, 4, 0]) cube([14, 10, 7], center = true); translate([2, -2, 0]) cube([5, 4, 4], center = true); }
