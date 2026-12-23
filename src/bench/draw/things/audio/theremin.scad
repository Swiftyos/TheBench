// Theremin
// also: touch-free instrument, air instrument, spooky instrument, wave-your-hand synthesizer
// You play it without touching it. One hand near the tall rod changes how high the note is, and the other near the loop changes how loud.
place("desk");
width = 380;      // how wide the box is
height = 92;      // how high the box is
depth = 170;      // how deep the box is
rod = 420;        // how long the rod is
loop = 150;       // how long the loop is
board = 9;        // how thick the wood is
knobs = 4;        // how many knobs there are
w = max(width, 300); h = max(height, 86); d = max(depth, 130); f = -d/2; foot = 8; z = foot + h; iw = w - 2*board; xr = w/2 - 40; lt = 12;
module front(x, z) translate([x, f, z]) rotate([90, 0, 0]) children();
for (s = [-1, 1]) piece("side", "hardwood", "#8a4a26") translate([s*(w - 18)/2, 0, foot + h/2]) cube([18, d, h], center = true);
piece("front", "plywood", "#f1e2c4") difference() { translate([0, f + board/2, foot + h/2]) cube([w - 36, board, h], center = true); for (q = [0 : 6]) front(-w*0.27, foot + h/2) rotate(q*60) translate([q == 6 ? 0 : 14, 0, 0]) cylinder(d = 9, h = 40, center = true); }
piece("back", "plywood", "#f1e2c4") translate([0, d/2 - board/2, foot + h/2]) cube([w - 36, board, h], center = true);
piece("bottom", "plywood", "#c99a62") translate([0, 0, foot + 3]) cube([w - 36, d - 2*board, 6], center = true);
piece("top", "plywood", "#c96a35") translate([0, 0, z + board/2]) cube([w + 12, d + 12, board], center = true);
for (x = [-1, 1], y = [-1, 1]) piece("foot", "rubber", "#26282c") translate([x*(w/2 - 30), y*(d/2 - 26), 0]) cylinder(d1 = 20, d2 = 24, h = foot);
piece("rod antenna", "bought", "#dfe3e6") translate([xr, 0, z + board]) { translate([0, 0, -board - 12]) cylinder(d = 9, h = rod + board + 12); translate([0, 0, rod]) sphere(d = 15); }
piece("rod socket", "bought", "#ffc53d") translate([xr, 0, z + board]) difference() { cylinder(d1 = 34, d2 = 22, h = 16); translate([0, 0, -1]) cylinder(d = 9, h = 40); }
piece("loop antenna", "bought", "#dfe3e6") translate([-w/2, 0, foot + h*0.5]) rotate([0, 0, 180]) { for (s = [-1, 1]) translate([-22, s*30, 0]) rotate([0, 90, 0]) cylinder(d = 10, h = loop - 8); translate([loop - 30, 0, 0]) rotate(-90) rotate_extrude(angle = 180, $fn = 40) translate([30, 0]) circle(d = 10); }
for (s = [-1, 1]) piece("loop socket", "bought", "#ffc53d") translate([-w/2, s*30, foot + h*0.5]) rotate([0, -90, 0]) difference() { cylinder(d1 = 26, d2 = 18, h = 10); translate([0, 0, -1]) cylinder(d = 10, h = 20); }
for (i = [0 : knobs - 1]) piece("knob", "bought", ["#2f8f8b", "#ffc53d", "#e4572e", "#2b3a55"][i%4]) front(w*0.02 + i*min(48, w*0.42/max(knobs, 1)), foot + h*0.56) { translate([0, 0, -board - 1]) cylinder(d = 7, h = board + 2); translate([0, 0, -board - 14]) cylinder(d = 17, h = 14); difference() { cylinder(d1 = 34, d2 = 29, h = 17); rotate(50 - i*35) translate([0, 10, 17]) cube([3, 12, 4], center = true); } }
piece("LED", "bought", "#ff4a3d") front(-w*0.1, foot + h*0.56) { translate([0, 0, -board]) cylinder(d = 7, h = board); sphere(d = 7); }
piece("speaker", "bought", "#4a4f57") translate([-w*0.27, f + board, foot + h/2]) rotate([-90, 0, 0]) cylinder(d = 57, h = 26, $fn = 40);
piece("sound board", "bought", "#1f6f4a") translate([w*0.12, 24, foot + 6 + 8]) cube([110, 76, 16], center = true);
piece("audio socket", "bought", "#33373d") translate([w*0.18, d/2 - 8, foot + h*0.5]) cube([14, 18, 14], center = true);
piece("power socket", "bought", "#26282c") translate([w*0.3, d/2 - 8, foot + h*0.5]) cube([14, 18, 14], center = true);
