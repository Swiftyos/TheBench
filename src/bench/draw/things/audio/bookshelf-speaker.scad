// Bookshelf speaker
// also: hi-fi speaker, loudspeaker, speaker box, stereo speaker, monitor speaker
// A stiff wooden box with a small speaker for the high notes and a big one for the low notes. The round hole at the bottom lets the bass out.
place("desk");
width = 186;      // how wide the box is
height = 306;     // how high the box is
depth = 220;      // how deep the box is
board = 15;       // how thick the wood is
woofer = 132;     // how big the big speaker is
tweeter = 66;     // how big the small speaker is
w = max(width, woofer + 2*board + 10); h = max(height, woofer + tweeter + 82 + 2*board); d = max(depth, 150); f = -d/2; iw = w - 2*board; ih = h - 2*board; zw = board + 56 + woofer/2; zt = zw + woofer/2 + tweeter/2 + 12;
for (s = [-1, 1]) { piece("side", "plywood", "#d8ac74") translate([s*(w - board)/2, 0, h/2]) cube([board, d, h], center = true); piece("top and bottom", "plywood", "#c99a62") translate([0, 0, h/2 + s*(h - board)/2]) cube([iw, d, board], center = true); }
module front(z, y) translate([0, y, z]) rotate([90, 0, 0]) children();
piece("front", "plywood", "#f5f2ea") difference() { translate([0, f + 6 + board/2, h/2]) cube([iw, board, ih], center = true); front(zw, f) cylinder(d = woofer - 14, h = 90, center = true); front(zt, f) cylinder(d = tweeter - 14, h = 90, center = true); front(board + 28, f) cylinder(d = 40, h = 90, center = true); }
module cone(D, deep) difference() { union() { cylinder(d = D, h = 5); translate([0, 0, -deep]) cylinder(d1 = D*0.45, d2 = D - 16, h = deep); translate([0, 0, 5]) difference() { cylinder(d = D*0.86, h = 2.4); cylinder(d = D*0.78, h = 9, center = true); } } translate([0, 0, -deep*0.45]) cylinder(d1 = D*0.3, d2 = D*0.76, h = deep*0.45 + 5.1); }
piece("bass speaker", "bought", "#2b2e33") front(zw, f + 6) { cone(woofer, woofer*0.42); translate([0, 0, -woofer*0.21]) scale([1, 1, 0.5]) sphere(d = woofer*0.36); }
piece("treble speaker", "bought", "#2b2e33") front(zt, f + 6) { difference() { cylinder(d = tweeter, h = 4); translate([0, 0, 1]) cylinder(d1 = tweeter*0.42, d2 = tweeter*0.7, h = 3.1); } translate([0, 0, -20]) cylinder(d = tweeter - 16, h = 21); translate([0, 0, 1]) scale([1, 1, 0.7]) sphere(d = tweeter*0.36); }
piece("bass tube", "PVC pipe", "#2b2e33") front(board + 28, f + 5) difference() { translate([0, 0, -board - 60]) cylinder(d = 40, h = board + 61); translate([0, 0, -200]) cylinder(d = 36, h = 300); }
piece("back", "plywood", "#c99a62") translate([0, d/2 - board/2, h/2]) cube([iw, board, ih], center = true);
piece("filter board", "bought", "#1f6f4a") translate([0, d/2 - board - 8, h*0.42]) cube([90, 16, 60], center = true);
for (s = [-1, 1]) piece("speaker terminal", "bought", s < 0 ? "#c8372d" : "#26282c") translate([s*14, d/2, h*0.22]) rotate([-90, 0, 0]) { translate([0, 0, -board - 4]) cylinder(d = 6, h = board + 6); cylinder(d = 14, h = 13); }
for (x = [-1, 1], y = [-1, 1]) piece("foot", "rubber", "#2b2e33") translate([x*(w/2 - 22), y*(d/2 - 22), -5]) cylinder(d = 24, h = 5);
