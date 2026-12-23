// Keypad safe
// also: safe, combination safe, lock box, money box with a code, electronic safe
// Type the secret number, and when it's right the lock inside lets go, so you can turn the wheel and open the door. For keeping treats and pocket money in.
place("desk");
width = 320;      // how wide it is
height = 300;     // how high it is
depth = 270;      // how deep it is
board = 18;       // how thick the wood is
wheel = 110;      // how big the wheel is
spokes = 5;       // how many spokes there are
foot = 14;        // how high the feet are
w = max(width, 290); h = max(height, 240); d = max(depth, 200); f = -d/2; dw = w - 2*board - 3; dh = h - 2*board - 3; zc = foot + h/2; yd = f + board; xk = -dw/2 + 62; xw = dw/2 - 14 - wheel/2;
module front(x, z) translate([x, f, z]) rotate([90, 0, 0]) children();
translate([0, 0, foot]) { for (z = [board/2, h - board/2]) piece(z < h/2 ? "bottom" : "top", "plywood", "#2f8f8b") translate([0, 0, z]) cube([w, d, board], center = true);
  for (s = [-1, 1]) piece("side", "plywood", "#2f8f8b") translate([s*(w - board)/2, 0, h/2]) cube([board, d, h - 2*board], center = true);
  piece("back", "plywood", "#2f8f8b") translate([0, d/2 - board/2, h/2]) cube([w - 2*board, board, h - 2*board], center = true); }
for (x = [-1, 1], y = [-1, 1]) piece("foot", "rubber", "#26282c") translate([x*(w/2 - 34), y*(d/2 - 34), 0]) cylinder(d1 = 28, d2 = 34, h = foot);
opens([-dw/2, f, zc], [0, 0, 1], by = -100) {
  piece("door", "plywood", "#f1ece0") translate([0, f + board/2, zc]) cube([dw, board, dh], center = true);
  piece("door trim", "printed plastic", "#2b3a55") front(0, zc) linear_extrude(3) difference() { square([dw - 14, dh - 14], center = true); square([dw - 30, dh - 30], center = true); }
  piece("keypad", "bought", "#26282c") front(xk, zc - 14) { translate([0, 0, 4]) cube([69, 77, 8], center = true); }
  piece("keys", "bought", "#dfe3e6") front(xk, zc - 14) translate([0, 0, 8]) { linear_extrude(0.8) square([60, 66], center = true); for (i = [-1 : 1], j = [0 : 3]) translate([i*20, 25 - j*16.6, 2.4]) difference() { cube([15, 13, 4], center = true); translate([0, -4, 1]) linear_extrude(4) text(j < 3 ? str(j*3 + i + 2) : i == 0 ? "0" : i < 0 ? "-" : "#", size = 8, halign = "center"); } }
  piece("display", "bought", "#bfe6ff") front(xk, zc + 52) difference() { translate([0, 0, 5]) cube([80, 32, 10], center = true); translate([0, -7, 8.6]) linear_extrude(4) text("- - - -", size = 13, halign = "center"); }
  piece("LED", "bought", "#ff4a3d") front(xw - wheel*0.36, zc + dh/2 - 34) { translate([0, 0, -7]) cylinder(d = 8, h = 7); sphere(d = 8); }
  turns([xw, f, zc], [0, 1, 0]) piece("wheel", "bought", "#ffc53d") front(xw, zc) { translate([0, 0, -board - 14]) cylinder(d = 12, h = board + 16); cylinder(d = 34, h = 26); translate([0, 0, 14]) { difference() { cylinder(d = wheel, h = 12, $fn = 48); translate([0, 0, -1]) cylinder(d = wheel - 20, h = 20, $fn = 48); } for (a = [0 : spokes - 1]) rotate(90 + a*360/spokes) { translate([wheel/4, 0, 6]) cube([wheel/2 - 6, 8, 8], center = true); translate([wheel/2 + 8, 0, 6]) sphere(d = 17); translate([wheel/2, 0, 6]) rotate([0, 90, 0]) cylinder(d = 9, h = 14, center = true); } } }
  piece("lock bar", "steel", "#8a8d90") translate([xw, yd + 10, zc]) difference() { cube([34, 8, dh*0.5], center = true); rotate([90, 0, 0]) cylinder(d = 12, h = 30, center = true); }
  piece("solenoid", "bought", "#4f9be0") translate([xw, yd + 14, zc - dh*0.25 - 22]) cube([28, 28, 40], center = true);
  piece("microcontroller board", "bought", "#1f6f4a") translate([xk, yd + 7, zc + 20]) cube([54, 14, 70], center = true);
  piece("battery box", "bought", "#26282c") translate([xk, yd + 8, zc - 58]) cube([62, 16, 58], center = true); }
for (z = [-1, 1]) piece("hinge", "bought", "#c3c8cc") translate([-dw/2 - 0.7, f - 4, zc + z*dh*0.32]) { cylinder(d = 11, h = 48, center = true); translate([0, 3, 0]) cube([34, 2, 48], center = true); }
