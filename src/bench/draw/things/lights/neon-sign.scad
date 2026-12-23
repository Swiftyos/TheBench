// Neon sign
// also: LED neon sign, open sign, glowing word sign, bar sign
// Soft LED tube bent into a word and a frame, on a dark board. It looks like glass neon, but it stays cool and runs from a USB plug.
place("wall");
width = 460;      // how wide it is
height = 230;     // how high it is
letter = 100;     // how high the letters are
tube = 10;        // how thick the tube is
board = 6;        // how thick the board is
word = "OPEN"; round_ = 40;
module plate(in) offset(round_ - in) square([width - 2*round_, height - 2*round_], center = true);
module front(t) translate([0, 0, height/2]) rotate([90, 0, 0]) translate([0, 0, t]) children();
piece("dark board", "plywood", "#17181d") front(0) linear_extrude(board) difference() { plate(0); for (s = [-1, 1]) translate([s*(width/2 - 14), 0]) circle(d = 7); }
piece("blue LED tube", "bought", "#25c8ff") front(board) linear_extrude(tube) difference() { plate(24); plate(24 + tube); }
for (i = [0 : len(word) - 1]) piece("pink LED tube", "bought", "#ff2e7e") front(board) translate([(i - (len(word) - 1)/2)*letter*0.86, -letter/2, 0]) linear_extrude(tube) offset((tube - letter*0.17)/2) text(word[i], size = letter, halign = "center");
for (s = [-1, 1]) piece("hanging peg", "bought", "#c3c7cb") front(-14) translate([s*(width/2 - 14), 0, 0]) { cylinder(d = 14, h = 14); cylinder(d = 7, h = 14 + board); translate([0, 0, 14 + board]) cylinder(d = 14, h = 3); }
piece("USB socket", "bought", "#c3c7cb") translate([width*0.3, 4, 20]) cube([9, 8, 4], center = true);
piece("switch", "bought", "#f4f4f0") translate([width*0.3 - 40, 3, 22]) cube([20, 6, 12], center = true);
