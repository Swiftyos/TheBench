// Record crate
// also: LP crate, vinyl crate, record box, vinyl storage, album crate
// A slatted crate just wide enough for twelve-inch records, so you can flip through them from the front.
place("floor");
width = 366;      // how wide it is
depth = 420;      // how deep it is
height = 260;     // how high it is
records = 16;     // how many records there are in it
slats = 3;        // how many slats there are on each side
board = 18;       // how thick the ends are
holds(18, "sixty records", "floor slat");
side = 9; in = width - 2*side; pitch = height/slats; cols = ["#d1495b", "#edae49", "#3a8fb7", "#66a182", "#2e4057", "#e8e0cf", "#8f5aa0"]; run = (depth - 2*board - 40)/records; lp = 315;
for (s = [-1, 1]) piece("end", "wood", "#e2b877") translate([0, s*(depth - board)/2, 0]) rotate([90, 0, 0]) linear_extrude(board, center = true) difference() { translate([-in/2, 0]) square([in, height]); hull() for (e = [-1, 1]) translate([e*42, height - 60]) circle(d = 32); }
for (s = [-1, 1], i = [0 : slats - 1]) piece("side slat", "wood", "#d9a866") translate([s*(width - side)/2, 0, (i + 0.5)*pitch]) cube([side, depth, pitch*0.78], center = true);
for (i = [0 : 3]) piece("floor slat", "wood", "#d9a866") translate([(i - 1.5)*in/4, 0, 4.5]) cube([in/4 - 8, depth - 2*board, 9], center = true);
for (i = [0 : records - 1]) piece("loose record", "card", cols[(i*3 + 1) % 7]) translate([(i % 3 - 1)*4, -depth/2 + board + 22 + i*run, 9 + lp/2]) cube([lp, 4, lp], center = true);
piece("record picture", "paper", "#f4f1ea") translate([-4, -depth/2 + board + 19.5, 9 + lp*0.62]) rotate([90, 0, 0]) difference() { cylinder(d = 170, h = 1); cylinder(d = 120, h = 3, center = true); }
piece("record picture", "paper", "#f4f1ea") translate([-4, -depth/2 + board + 19.5, 9 + lp*0.62]) rotate([90, 0, 0]) cylinder(d = 60, h = 1);
