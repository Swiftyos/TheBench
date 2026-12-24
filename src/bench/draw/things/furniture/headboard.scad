// Headboard
// also: padded headboard, upholstered headboard, bed head, bed back
// A padded board for the head of a bed: foam rolls covered in cloth, in a wooden frame, on two legs that stand behind the mattress.
place("wall");
width = 1500;     // how wide it is
height = 1150;    // how high it is
padded = 620;     // how high the padded part is
rolls = 9;        // how many padded rolls there are
pad = 60;         // how thick the padding is
frame = 34;       // how wide the frame is
legs = 100;       // how wide the legs are
board = 18; in = width - 2*frame; low = height - padded; r = in/rolls; deep = pad + board;
piece("back board", "plywood", "#d8b27a") translate([0, -board/2, low + padded/2]) cube([in, board, padded - 2*frame], center = true);
for (i = [0 : rolls - 1]) piece("padded roll", "foam", i % 2 ? "#3f6f7f" : "#4a7f90") translate([(i - (rolls - 1)/2)*r, -board, low + frame]) intersection() { scale([1, pad/r*1.55, 1]) cylinder(d = r*1.12, h = padded - 2*frame); translate([-r/2, -2*pad, 0]) cube([r, 2*pad, padded]); }
for (s = [-1, 1]) piece("frame side", "wood", "#a9713b") translate([s*(width - frame)/2, -deep/2 + 8, low + padded/2]) cube([frame, deep + 16, padded], center = true);
for (z = [low + frame/2, height - frame/2]) piece("frame rail", "wood", "#a9713b") translate([0, -deep/2 + 8, z]) cube([in, deep + 16, frame], center = true);
for (s = [-1, 1]) piece("leg", "wood", "#a9713b") translate([s*(width/2 - 220), 8 + 13.5, (low + 240)/2]) cube([legs, 27, low + 240], center = true);
