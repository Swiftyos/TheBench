// Cork board
// also: pin board, notice board, bulletin board, message board, memo board
// Thin cork glued on plywood, in a wooden frame. Pin up notes, photos and tickets.
place("wall");
width = 600;      // how wide it is
height = 420;     // how high it is
frame = 34;       // how wide the frame is
deep = 20;        // how deep the frame is
cork = 6;         // how thick the cork is
note = 76;        // how wide the notes are
W = width; H = height; b = 6; f = -b - cork; q = note; pw = q*2.3 - 16; ph = q*1.65 - 32; pins = ["#e4372e", "#2f7fd0", "#ffcf33", "#2f9e5a"];
piece("back", "plywood", "#c89f6a") translate([-W/2 + frame - 10, -b, frame - 10]) cube([W - 2*frame + 20, b, H - 2*frame + 20]);
piece("cork", "cork", "#c8955c") translate([-W/2 + frame, f, frame]) cube([W - 2*frame, cork, H - 2*frame]);
module rail(L) rotate([90, 0, 0]) linear_extrude(deep) polygon([[-L/2, 0], [L/2, 0], [L/2 - frame, frame], [-L/2 + frame, frame]]);
module notched() difference() { children(); translate([-W/2 + frame - 10, -b, frame - 10]) cube([W - 2*frame + 20, b + 1, H - 2*frame + 20]); }
piece("bottom of the frame", "wood", "#f2ede2") notched() rail(W);
piece("top of the frame", "wood", "#f2ede2") notched() translate([0, 0, H]) mirror([0, 0, 1]) rail(W);
for (s = [-1, 1]) piece("side of the frame", "wood", "#f2ede2") notched() translate([s*W/2, 0, H/2]) rotate([0, -s*90, 0]) rail(H);
module pinned(x, z, a, w, h, c, k) translate([x*(W/2 - frame), f, H/2 + z*(H/2 - frame)]) rotate([0, a, 0]) { piece("note", "paper", c) translate([-w/2, -0.6, -h*0.86]) cube([w, 0.6, h]); translate([0, -0.6, -h*0.86 + 7]) children(); translate([0, -0.6, 0]) rotate([90, 0, 0]) piece("pin", "bought", pins[k]) rotate_extrude() polygon([[0, 0], [2, 0], [2, 5], [6, 7], [6, 9], [3.4, 11], [4.4, 18], [6, 19], [6, 21], [0, 22]]); }
module lines(w, n) for (i = [0 : n - 1]) piece("writing", "paper", "#3b4a63") translate([-w/2 + 8, -0.4, 8 + i*11]) cube([(w - 16)*(i == 0 ? 0.6 : 1), 0.4, 2.4]);
pinned(-0.7, 0.72, -5, q, q, "#ffe45c", 0) lines(q, 4);
pinned(-0.34, 0.62, 4, q, q, "#ff8fb0", 1) piece("heart", "paper", "#c4122f") translate([0, 0, q*0.3]) rotate([90, 0, 0]) linear_extrude(0.4) { rotate(45) square(q*0.32, center = true); for (s = [-1, 1]) translate([s*q*0.113, q*0.113]) circle(d = q*0.32); }
pinned(-0.66, -0.18, 3, q, q, "#8fd8f5", 2) lines(q, 5);
pinned(0.42, 0.7, 2, q*2.3, q*1.65, "#ffffff", 3) { piece("photo sky", "paper", "#66b7ea") translate([-pw/2, -0.4, 8]) cube([pw, 0.4, ph]); piece("photo sun", "paper", "#ffd42e") translate([pw*0.26, -0.4, ph*0.82]) rotate([90, 0, 0]) cylinder(d = q*0.3, h = 0.4); piece("photo hills", "paper", "#3f9a4a") translate([0, -0.4, 8]) rotate([90, 0, 0]) linear_extrude(0.4) polygon([[-pw/2, 0], [pw/2, 0], [pw/2, ph*0.35], [pw*0.2, ph*0.6], [0, ph*0.3], [-pw*0.22, ph*0.75], [-pw/2, ph*0.3]]); }
pinned(0.06, -0.34, -3, q*1.15, q*1.5, "#fdfdf6", 0) lines(q*1.15, 8);
pinned(0.66, -0.4, 5, q, q, "#b6ec7d", 1) lines(q, 4);
