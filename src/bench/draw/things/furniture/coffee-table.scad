// Coffee table
// also: low table, living room table, sofa table, cocktail table
// A low table for in front of the sofa: a thick top on four tapered legs, with a slatted shelf underneath for magazines.
place("floor");
length = 1100;    // how long it is
depth = 600;      // how deep it is
height = 430;     // how high the top is
top = 27;         // how thick the top is
leg = 40;         // how thick the legs are
shelf = 130;      // how high the shelf is off the floor
slats = 7;        // how many slats there are in the shelf
holds(40, "books and a tray", "top");
apron = height*0.17; rail = 22; under = height - top; lx = length/2 - leg*1.3; ly = depth/2 - leg*1.3; foot = leg*0.6;
piece("top", "hardwood", "#c98f52") translate([0, 0, under]) linear_extrude(top) offset(20) square([length - 40, depth - 40], center = true);
for (x = [-1, 1], y = [-1, 1]) piece("leg", "hardwood", "#8f5a30") translate([x*lx, y*ly, 0]) {
  translate([-leg/2, -leg/2, under - apron - 6]) cube([leg, leg, apron + 6]);
  hull() { translate([-leg/2, -leg/2, under - apron - 7]) cube([leg, leg, 1]); translate([x*(leg - foot)/2 - foot/2, y*(leg - foot)/2 - foot/2, 0]) cube([foot, foot, 1]); }
}
for (y = [-1, 1]) piece("long apron", "hardwood", "#a56c3a") translate([0, y*(ly + leg/2 - 5 - rail/2), under - apron/2]) cube([2*lx - leg, rail, apron], center = true);
for (x = [-1, 1]) piece("end apron", "hardwood", "#a56c3a") translate([x*(lx + leg/2 - 5 - rail/2), 0, under - apron/2]) cube([rail, 2*ly - leg, apron], center = true);
for (x = [-1, 1]) piece("shelf rail", "hardwood", "#8f5a30") translate([x*lx, 0, shelf - 20]) cube([26, 2*ly - leg*0.5, 40], center = true);
run = 2*ly - leg*0.9; w = run/slats*0.78;
for (i = [0 : slats - 1]) piece("shelf slat", "hardwood", "#c98f52") translate([0, (i - (slats - 1)/2)*(run - w)/max(1, slats - 1), shelf + 7]) cube([2*lx + 26, w, 14], center = true);
