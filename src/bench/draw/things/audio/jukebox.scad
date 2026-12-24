// Jukebox
// also: music machine, tabletop jukebox, retro music player, coin music player
// Press a button and it plays the song you picked. Bands of coloured light run round the arch, and a record turns behind the window for show.
place("desk");
width = 360;      // how wide it is
height = 540;     // how high it is
depth = 230;      // how deep it is
board = 12;       // how thick the front and the back are
songs = 8;        // how many song buttons there are
glow = 22;        // how wide the bands of light are
w = max(width, 320); H = max(height, w/2 + 300); d = max(depth, 180); f = -d/2; r = w/2; zc = H - r; r1 = r - 8 - glow; r2 = r1 - 5 - glow; rw = r2 - 8; n = 60; zp = zc - r2 - 26; sp = min(zp - 66, 190);
module arch(o, low = 0) { translate([0, zc]) circle(r = r + o, $fn = n); translate([-r - o, low]) square([2*(r + o), zc - low]); }
module front(z = 0) translate([0, f - z, 0]) rotate([90, 0, 0]) children();
module bow(a, b, low) intersection() { difference() { arch(a - r, 0); arch(b - r, -9); } translate([-r, low]) square([2*r, H]); }
piece("front", "plywood", "#8a2f2a") front(-board) linear_extrude(board) difference() { arch(0); translate([0, zc]) circle(r = rw, $fn = n); for (i = [-4 : 4]) translate([i*20, 30 + sp/2]) square([10, sp - 14 - abs(i)*9], center = true); }
piece("back", "plywood", "#c99a62") translate([0, d/2, 0]) rotate([90, 0, 0]) linear_extrude(board) arch(-3);
piece("bent side", "plywood", "#a8433a") translate([0, d/2, 0]) rotate([90, 0, 0]) linear_extrude(d - board) difference() { arch(0); translate([0, zc]) circle(r = r - 3, $fn = n); translate([-r + 3, -1]) square([2*r - 6, zc + 1]); }
piece("bottom", "plywood", "#c99a62") translate([0, 0, board/2]) cube([2*r - 6, d - 2*board, board], center = true);
piece("LED strip", "bought", "#ffb03d") front() linear_extrude(9) bow(r - 6, r1, zp + 24);
piece("LED strip", "bought", "#ff4fa0") front() linear_extrude(9) bow(r1 - 5, r2, zp + 24);
piece("window ring", "bought", "#ffd98a") front() linear_extrude(6) translate([0, zc]) difference() { circle(r = r2 - 2, $fn = n); circle(r = rw, $fn = n); }
piece("shelf", "plywood", "#c99a62") translate([0, f + board + (d - 2*board)/2, zc - rw - 20]) cube([2*r - 6, d - 2*board, board], center = true);
turns([0, f, zc], [0, 1, 0]) piece("record", "bought", "#1b1c20") front(-board - 6) translate([0, zc, 0]) difference() { cylinder(r = rw - 6, h = 3, $fn = n); for (q = [0.5, 0.62, 0.74, 0.86]) translate([0, 0, 2.2]) difference() { cylinder(r = rw*q, h = 3, $fn = n); cylinder(r = rw*q - 1.4, h = 9, center = true, $fn = n); } }
turns([0, f, zc], [0, 1, 0]) piece("label", "bought", "#ff8a3d") front(-board - 3) translate([0, zc, 0]) { cylinder(r = rw*0.36, h = 1.4, $fn = 40); translate([0, 0, 1.4]) cylinder(r = 5, h = 3); }
piece("gear motor", "bought", "#ffd23d") translate([0, f + board + 9 + 11, zc]) { cube([64, 22, 19], center = true); rotate([90, 0, 0]) translate([0, 0, 10]) cylinder(d = 5, h = 5); }
piece("motor block", "wood", "#c99a62") translate([0, f + board + 20, (zc - rw - 14 + zc - 9.5)/2]) cube([40, 30, rw + 4.5], center = true);
piece("song panel", "printed plastic", "#f5f2ea") front() translate([0, zp, 2]) cube([w - 60, 44, 4], center = true);
for (i = [0 : songs - 1]) piece("button", "bought", ["#e4372e", "#ffc53d", "#46b857", "#3f8fe0"][i%4]) front(4) translate([(i - (songs - 1)/2)*(w - 80)/songs, zp, 0]) { translate([0, 0, -14]) cylinder(d = 10, h = 15); cylinder(d = 19, h = 5); }
for (s = [-1, 1]) piece("speaker", "bought", "#4a4f57") translate([s*42, f + board, 30 + sp/2]) rotate([-90, 0, 0]) cylinder(d = 77, h = 35, $fn = 40);
piece("microcontroller board", "bought", "#1f6f4a") translate([-70, d/2 - board - 40, board + 7]) cube([70, 54, 14], center = true);
piece("amplifier board", "bought", "#1f6f4a") translate([50, d/2 - board - 40, board + 7]) cube([80, 54, 14], center = true);
piece("power socket", "bought", "#26282c") translate([w*0.3, d/2 - 9, 36]) cube([14, 20, 14], center = true);
