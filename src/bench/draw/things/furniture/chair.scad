// Chair
// also: dining chair, kitchen chair, wooden chair, ladder back chair, side chair
// A dining chair. The back legs run on up into a leaning back, and rails under the seat hold all four together.
place("floor");
width = 440;        // how wide it is
depth = 440;        // how deep the seat is
seat_height = 455;  // how high the seat is
back = 870;         // how high the back is
leg = 34;           // how thick the legs are
lean = 90;          // how far the back leans back
slats = 3;          // how many slats there are in the back
holds(110, "a person", "seat");
seat = 20; rail = 20; under = seat_height - seat; apron = 62; yb = depth/2 - leg; lx = (width - leg)/2; a = atan(lean/(back - seat_height)); up = (back - seat_height)/cos(a);
piece("seat", "wood", "#e0a24f") translate([0, 0, under]) linear_extrude(seat) difference() { translate([0, -8]) offset(16) square([width - 20, depth - 22], center = true); for (s = [-1, 1]) translate([s*lx, depth/2 - leg/2 + 10]) square([leg + 0.6, leg + 20.6], center = true); translate([-width, depth/2 - 8]) square([2*width, 60]); }
for (s = [-1, 1]) piece("front leg", "wood", "#7a4e2d") translate([s*lx, -depth/2 + leg/2, 0]) hull() { translate([-leg/2, -leg/2, under - apron - 5]) cube([leg, leg, apron + 5]); translate([-leg*0.34, -leg*0.34, 0]) cube([leg*0.68, leg*0.68, 1]); }
for (s = [-1, 1]) piece("back leg", "wood", "#7a4e2d") translate([s*lx - leg/2, 0, 0]) rotate([90, 0, 90]) linear_extrude(leg) polygon([[yb + lean*0.5, 0], [yb + lean*0.5 + leg*0.75, 0], [yb + leg, under - apron - 30], [yb + leg, seat_height + 20], [yb + leg*0.72 + lean, back], [yb + lean, back + 4], [yb, seat_height], [yb, under - apron - 30]]);
piece("front rail", "wood", "#7a4e2d") translate([0, -depth/2 + 5 + rail/2, under - apron/2]) cube([width - 2*leg, rail, apron], center = true);
piece("back rail", "wood", "#7a4e2d") translate([0, yb + leg - 5 - rail/2, under - apron/2]) cube([width - 2*leg, rail, apron], center = true);
for (s = [-1, 1]) piece("side rail", "wood", "#7a4e2d") translate([s*(width/2 - 5 - rail/2), 0, under - apron/2]) cube([rail, depth - 2*leg, apron], center = true);
for (s = [-1, 1]) piece("side stretcher", "wood", "#7a4e2d") translate([s*lx, lean*0.1, under*0.36]) cube([16, depth - leg*1.2, 26], center = true);
piece("cross stretcher", "wood", "#7a4e2d") translate([0, 0, under*0.36]) cube([2*lx - 16, 16, 26], center = true);
translate([0, yb, seat_height]) rotate([-a, 0, 0]) for (i = [1 : slats]) piece("back slat", "wood", "#e0a24f") translate([0, 13, up*(i + 0.42)/(slats + 0.75)]) cube([width - 2*leg, 13, up*0.17], center = true);
