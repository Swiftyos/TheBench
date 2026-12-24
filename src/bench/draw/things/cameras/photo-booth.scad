// Photo booth
// also: selfie station, party photo booth, picture kiosk, photo kiosk
// Stand in front, look at yourself on the screen and hit the big red button. The ring lights up, the camera takes four pictures, and a printed strip comes out of the slot.
place("floor");
width = 470;      // how wide it is
height = 1500;    // how high it is
depth = 340;      // how deep it is
board = 18;       // how thick the wood is
ring = 300;       // how big the ring of light is
sign = 130;       // how high the sign on top is
w = max(width, ring + 90); h = max(height, 1240); d = max(depth, 280); f = -d/2; iw = w - 2*board; q = min(ring, w - 90); zr = h - q/2 - 60; zs = zr - q/2 - 150; zb = zs - 190; zp = zb - 130;
module front(x, z) translate([x, f, z]) rotate([90, 0, 0]) children();
piece("foot board", "plywood", "#2b3a55") translate([0, 0, board/2]) cube([w + 70, d + 120, board], center = true);
for (s = [-1, 1]) piece("side", "plywood", "#ff6b5a") translate([s*(w - board)/2, 0, board + h/2 - board/2]) cube([board, d, h - board], center = true);
for (z = [board + board/2, h - board/2]) piece("shelf", "plywood", "#c99a62") translate([0, 0, z]) cube([iw, d, board], center = true);
piece("front", "plywood", "#fbf8f0") difference() { translate([0, f + board/2, h/2 + board/2]) cube([iw, board, h - 3*board], center = true); front(0, zs) cube([300, 190, 90], center = true); front(0, zr) cylinder(d = 58, h = 90, center = true); front(0, zp) cube([130, 26, 90], center = true); }
piece("LED ring", "bought", "#fff0b8") front(0, zr) linear_extrude(12) difference() { circle(d = q, $fn = 60); circle(d = q - 70, $fn = 60); }
piece("camera", "bought", "#26282c") front(0, zr) { difference() { translate([0, 0, -20]) cylinder(d = 58, h = 30, $fn = 32); translate([0, 0, 3]) cylinder(d1 = 30, d2 = 50, h = 8); } translate([-62, -40, -70]) cube([124, 80, 52]); }
piece("lens glass", "bought", "#5aa0e0") front(0, zr) translate([0, 0, 2]) scale([1, 1, 0.4]) sphere(d = 29);
piece("display", "bought", "#8fc7e8") difference() { front(0, zs) translate([0, 0, -board - 7]) cube([320, 210, 14], center = true); front(0, zs) translate([0, 0, -board - 2.4]) linear_extrude(9) { for (x = [-1, 1]) translate([x*52, -40]) { translate([0, 44]) circle(d = 62); difference() { translate([0, -40]) circle(d = 116); translate([-100, -200]) square([200, 144]); } } } }
piece("arcade button", "bought", "#e4372e") front(0, zb) { translate([0, 0, -60]) cylinder(d = 40, h = 62); cylinder(d = 104, h = 12, $fn = 40); translate([0, 0, 12]) scale([1, 1, 0.34]) sphere(d = 84); }
piece("photo printer", "bought", "#3a3f47") translate([0, f + board + 80, zp - 30]) cube([180, 160, 110], center = true);
piece("printer shelf", "plywood", "#c99a62") translate([0, 0, zp - 85 - board/2]) cube([iw, d - 2*board, board], center = true);
piece("photo strip", "paper", "#fdfdfb") front(-18, zp) translate([0, -52, 1]) difference() { cube([54, 150, 1.4], center = true); for (i = [0 : 3]) translate([0, 52 - i*35, 0.4]) cube([42, 28, 1], center = true); }
piece("computer board", "bought", "#1f6f4a") translate([iw/2 - 10, 30, zs]) cube([20, 60, 90], center = true);
piece("power supply", "bought", "#8a8d90") translate([-iw*0.25, 30, 2*board + 25]) cube([110, 90, 50], center = true);
piece("back door", "plywood", "#fbf8f0") translate([0, d/2 - board/2, h/2 + board/2]) cube([iw, board, h - 3*board], center = true);
piece("sign", "plywood", "#2b3a55") translate([0, f + 30, h + sign/2]) cube([w, board, sign], center = true);
for (i = [0 : 4]) piece("letter", "printed plastic", "#ffd23d") translate([(i - 2)*w*0.18, f + 30 - board/2, h + sign*0.22]) rotate([90, 0, 0]) linear_extrude(8) text("PHOTO"[i], size = sign*0.56, halign = "center");
