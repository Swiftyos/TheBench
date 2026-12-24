// Spool holder
// also: filament holder, filament spool stand, wire spool rack, reel stand, thread reel holder
// Two side plates with a slot at the top hold a round bar. The spool turns on it as the filament or wire is pulled off.
place("desk");
spool = 200;      // how big the spool is
wide = 68;        // how wide the spool is
board = 12;       // how thick the plates are
bar = 25;         // how thick the bar is
stand = 190;      // how deep the stand is
clear = 30;       // how much room there is under the spool
holds(2, "a full spool", "bar");
hole = 54; zb = spool/2 + clear; zs = zb - (hole - bar)/2; in = wide + 16; full = spool*0.86; turn_n = 14;
for (s = [-1, 1]) piece("side plate", "plywood", "#3f7f8c") translate([s*(in + board)/2, 0, 0]) rotate([90, 0, 90]) linear_extrude(board, center = true) difference() {
  offset(10) offset(-10) hull() { translate([-stand/2, 0]) square([stand, 34]); translate([0, zb + 6]) circle(d = 62); }
  hull() { translate([0, zb]) circle(d = bar + 0.4); translate([0, zb + 80]) circle(d = bar + 6); }
  offset(8) offset(-8) polygon([[-stand*0.3, 40], [stand*0.3, 40], [12, zb - 44], [-12, zb - 44]]);
}
for (s = [-1, 1]) piece("cross rail", "plywood", "#e2c08d") translate([0, s*(stand/2 - 26), 17]) cube([in, board, 34], center = true);
turns([0, 0, zb], [1, 0, 0]) translate([0, 0, zb]) rotate([90, 0, 90]) piece("bar", "wood", "#e2b877") cylinder(d = bar, h = in + 2*board + 24, center = true);
turns([0, 0, zs], [1, 0, 0]) translate([0, 0, zs]) rotate([90, 0, 90]) {
  piece("loose spool", "bought", "#33383d") { for (s = [-1, 1]) translate([0, 0, s*(wide/2 - 2.5)]) difference() { cylinder(d = spool, h = 5, center = true); cylinder(d = hole, h = 9, center = true); for (a = [0 : 60 : 300]) rotate(a) hull() { translate([hole/2 + 20, 0, 0]) cylinder(d = 16, h = 9, center = true); translate([spool/2 - 28, 0, 0]) cylinder(d = 30, h = 9, center = true); } } difference() { cylinder(d = hole + 12, h = wide, center = true); cylinder(d = hole, h = wide + 2, center = true); } }
  piece("filament", "bought", "#f05a28") rotate_extrude() polygon(concat([[hole/2 + 6, wide/2 - 5], [hole/2 + 6, -wide/2 + 5]], [for (i = [0 : turn_n - 1], a = [-60 : 60 : 60]) [full/2 + 1.5*cos(a), -wide/2 + 5 + (i + 0.5 + 0.5*sin(a))*(wide - 10)/turn_n]]));
}
