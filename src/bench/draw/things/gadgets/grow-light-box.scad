// Grow light box
// also: grow box, plant grow light, seedling box, indoor greenhouse, grow cabinet, indoor garden
// Seedlings grow indoors under a bright pink light that switches itself on and off like the sun. A small fan keeps the air moving.
place("desk");
width = 480;      // how wide it is
height = 460;     // how high it is
depth = 300;      // how deep it is
board = 12;       // how thick the wood is
plants = 5;       // how many plants there are in a row
drop = 90;        // how far the light hangs below the roof
w = max(width, 380); h = max(height, 330); d = max(depth, 260); f = -d/2; iw = w - 2*board; p = (iw - 50)/plants; pot = min(p - 8, 66); zl = h - board - drop;
for (s = [-1, 1]) piece("side", "plywood", "#f5f2ea") translate([s*(w - board)/2, 0, 0]) rotate([90, 0, 90]) linear_extrude(board, center = true) difference() { translate([-d/2, 0]) square([d, h]); hull() for (y = [-1, 1], z = [92, h - board - 46]) translate([y*(d/2 - 56), z]) circle(r = 20); }
piece("roof", "plywood", "#2f8f8b") translate([0, 0, h - board/2]) cube([iw, d, board], center = true);
piece("floor", "plywood", "#2f8f8b") translate([0, 0, 20 + board/2]) cube([iw, d, board], center = true);
piece("back", "plywood", "#f5f2ea") translate([0, d/2 - 3, (h - board + 20 + board)/2]) cube([iw, 6, h - 2*board - 20], center = true);
piece("LED panel", "bought", "#ff7ae0") translate([0, -6, zl]) cube([iw - 70, d - 90, 10], center = true);
piece("light cover", "aluminium", "#c3c8cc") translate([0, -6, zl + 5 + 1.5]) cube([iw - 60, d - 80, 3], center = true);
for (x = [-1, 1], y = [-1, 1]) piece("chain", "bought", "#8a8d90") translate([x*(iw/2 - 60), -6 + y*(d/2 - 70), zl + 8]) cylinder(d = 5, h = h - board - zl - 8);
piece("tray", "plastic", "#26282c") translate([0, -4, 20 + board]) difference() { translate([0, 0, 17]) cube([iw - 30, d - 50, 34], center = true); translate([0, 0, 20]) cube([iw - 36, d - 56, 34], center = true); }
for (j = [0, 1], i = [0 : plants - 1]) translate([(i - (plants - 1)/2)*p, -4 + (j - 0.5)*(d - 60)*0.5, 20 + board + 3]) { k = 0.8 + 0.35*((i*7 + j*3)%5)/4;
  piece("pot", "bought", "#c8643a") difference() { cylinder(d1 = pot*0.72, d2 = pot, h = 54); translate([0, 0, 3]) cylinder(d1 = pot*0.72 - 4, d2 = pot - 4, h = 54); }
  piece("soil", "bought", "#4a3426") translate([0, 0, 3]) cylinder(d1 = pot*0.72 - 4, d2 = pot - 5.4, h = 43);
  piece("seedling", "bought", "#4faf4a") translate([0, 0, 45]) { cylinder(d = 5, h = 46*k); for (a = [0 : 90 : 270]) rotate(a + i*25) translate([0, 0, 40*k - (a%180)*0.06]) rotate([0, 58, 0]) scale([1, 0.62, 0.16]) translate([-14*k, 0, 0]) sphere(r = 17*k); } }
piece("fan", "bought", "#33373d") translate([iw*0.3, d/2 - 6 - 5, h*0.5]) rotate([90, 0, 0]) difference() { cube([40, 40, 10], center = true); difference() { cylinder(d = 37, h = 30, center = true); cylinder(d = 15, h = 40, center = true); for (a = [0 : 72 : 288]) rotate(a) translate([10, 0, 0]) cube([20, 2.4, 6], center = true); } }
translate([0, f, h - board]) { piece("timer box", "printed plastic", "#ffc53d") difference() { translate([0, 18, -26]) cube([150, 36, 52], center = true); translate([0, 20, -26]) cube([145, 36, 47], center = true); }
  piece("display", "bought", "#bfe6ff") translate([-28, 0, -26]) rotate([90, 0, 0]) difference() { translate([0, 0, -3]) cube([72, 30, 10], center = true); translate([0, -8, 0.8]) linear_extrude(4) text("16 H", size = 16, halign = "center"); }
  piece("knob", "bought", "#ff7a3d") translate([44, 0, -26]) rotate([90, 0, 0]) { translate([0, 0, -9]) cylinder(d = 7, h = 10); translate([0, 0, -14]) cylinder(d = 17, h = 11.5); difference() { cylinder(d = 28, h = 13); translate([0, 9, 13]) cube([2.6, 10, 4], center = true); } }
  piece("microcontroller board", "bought", "#1f6f4a") translate([-28, 21, -26]) cube([51, 26, 21], center = true); }
