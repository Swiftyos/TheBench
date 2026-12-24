// Storage bench
// also: hall bench, shoe bench, ottoman bench, blanket box, window seat, chest bench
// A bench with a box under the seat. The seat is a lid on hinges, with a cushion on it, and the ends rise up as low arms.
place("floor");
width = 940;      // how wide it is
depth = 420;      // how deep it is
seat = 440;       // how high the lid is
arm = 170;        // how far the arms rise above the lid
board = 20;       // how thick the boards are
lid = 27;         // how thick the lid is
cushion = 50;     // how thick the cushion is
panels = 3;       // how many panels there are in the front
holds(180, "two people", "lid");
inner = width - 2*board; f = -depth/2; feet = 70; body = seat - lid - feet; st = 55; pw = (inner - (panels + 1)*st)/panels;
for (s = [-1, 1]) piece("end", "wood", "#f1ece0") translate([s*(width - board)/2 - board/2, 0, 0]) rotate([90, 0, 90]) linear_extrude(board) difference() {
  hull() { translate([f, 0]) square([depth, seat]); translate([f + 45, seat + arm - 45]) circle(r = 45); translate([depth/2 - 45, seat + arm - 45]) circle(r = 45); }
  hull() { translate([0, -1]) square([depth*0.62, 2], center = true); translate([0, feet*0.6]) square([depth*0.4, 1], center = true); }
}
for (z = [st/2, body - st/2]) piece("front rail", "wood", "#f1ece0") translate([0, f + 12 + board/2, feet + z]) cube([inner, board, st], center = true);
for (i = [0 : panels]) piece("front stile", "wood", "#f1ece0") translate([-inner/2 + st/2 + i*(pw + st), f + 12 + board/2, feet + body/2]) cube([st, board, body - 2*st], center = true);
for (i = [0 : panels - 1]) piece("front panel", "plywood", "#7f9fae") translate([-inner/2 + st + pw/2 + i*(pw + st), f + 12 + board/2 + 3, feet + body/2]) cube([pw, 6, body - 2*st], center = true);
piece("back", "plywood", "#e2c08d") translate([0, depth/2 - 6 - 6, feet + body/2]) cube([inner, 12, body], center = true);
piece("bottom", "plywood", "#e2c08d") translate([0, 10, feet + 9]) cube([inner, depth - 44 - board, 12], center = true);
for (y = [-1, 1]) piece("bottom ledge", "wood", "#c08a4d") translate([0, y*(depth/2 - 60), feet - 9]) cube([inner, 30, 24], center = true);
opens([0, depth/2 - 4, seat - lid/2], [1, 0, 0], by = -80) {
  piece("lid", "wood", "#c08a4d") translate([0, 0, seat - lid/2]) cube([inner - 6, depth - 8, lid], center = true);
  piece("cushion", "foam", "#d9654f") translate([0, 0, seat]) linear_extrude(cushion) offset(16) square([inner - 50, depth - 60], center = true);
}
