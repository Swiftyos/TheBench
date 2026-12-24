// Footstool
// also: ottoman, padded stool, foot rest, pouffe, vanity stool
// A soft padded top on four short legs that lean out. Put your feet on it, or sit on it.
place("floor");
width = 480;      // how wide it is
depth = 380;      // how deep it is
height = 400;     // how high it is
pad = 80;         // how thick the padding is
leg = 40;         // how thick the legs are
splay = 45;       // how far the legs lean out
rail = 80;        // how deep the rails are
holds(100, "a person", "seat board");
board = 18; under = height - pad - board; lx = width/2 - leg/2 - 22; ly = depth/2 - leg/2 - 22;
piece("padding", "foam", "#c8553d") translate([0, 0, under + board]) hull() { linear_extrude(pad*0.55) offset(50) square([width - 100, depth - 100], center = true); translate([0, 0, pad*0.72]) scale([1, 1, 0.2]) for (x = [-1, 1], y = [-1, 1]) translate([x*(width/2 - 90), y*(depth/2 - 90), 0]) sphere(d = pad*1.75 > 110 ? 110 : pad*1.75); }
piece("button", "cloth", "#8f3626") translate([0, 0, height - pad*0.13]) scale([1, 1, 0.4]) sphere(d = 34);
piece("seat board", "plywood", "#d8b27a") translate([0, 0, under]) linear_extrude(board) offset(48) square([width - 100, depth - 100], center = true);
for (x = [-1, 1], y = [-1, 1]) piece("leg", "hardwood", "#a9713b") hull() { translate([x*lx, y*ly, under - rail]) translate([0, 0, rail/2]) cube([leg, leg, rail], center = true); translate([x*(lx + splay), y*(ly + splay), 0]) cylinder(d = leg*0.6, h = 1); }
for (y = [-1, 1]) piece("long rail", "hardwood", "#8f5a30") translate([0, y*ly, under - rail/2]) cube([2*lx - leg, 22, rail], center = true);
for (x = [-1, 1]) piece("end rail", "hardwood", "#8f5a30") translate([x*lx, 0, under - rail/2]) cube([22, 2*ly - leg, rail], center = true);
