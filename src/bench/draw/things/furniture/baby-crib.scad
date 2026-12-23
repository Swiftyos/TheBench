// Baby crib
// also: cot, baby bed, nursery cot, infant bed
// A small bed with bars all round. The bars are never more than 55 mm apart, so a baby can't slip through.
place("floor");
length = 1200;    // how long the mattress is
width = 600;      // how wide the mattress is
height = 900;     // how high the sides are
base = 300;       // how high the mattress sits
mattress = 100;   // how thick the mattress is
bar = 18;         // how thick the bars are
holds(20, "a child", "mattress board");
post = 44; rail = 27; low = 180; lx = length/2 + post/2; ly = width/2 + post/2; long = floor((length - 55)/(bar + 55)) + 1; short = floor((width - 55)/(bar + 55)) + 1; up = height - 50 - low - 60;
for (x = [-1, 1], y = [-1, 1]) piece(x < 0 ? "head post" : "foot post", "wood", "#f1ece0") translate([x*lx, y*ly, 0]) { linear_extrude(height) offset(6) square(post - 12, center = true); translate([0, 0, height]) sphere(d = post*1.02); }
for (y = [-1, 1]) {
  piece("top rail", "wood", "#d9a866") translate([0, y*ly, height - 25]) rotate([0, 90, 0]) linear_extrude(length, center = true) offset(9) square([32, rail - 18], center = true);
  piece("bottom rail", "wood", "#d9a866") translate([0, y*ly, low + 30]) cube([length, rail, 60], center = true);
  for (i = [1 : long]) piece("side bar", "wood", "#f1ece0") translate([i*length/(long + 1) - length/2, y*ly, low + 60]) cylinder(d = bar, h = up);
}
for (x = [-1, 1]) {
  piece("top rail", "wood", "#d9a866") translate([x*lx, 0, height - 25]) rotate([0, 90, 90]) linear_extrude(width, center = true) offset(9) square([32, rail - 18], center = true);
  piece("bottom rail", "wood", "#d9a866") translate([x*lx, 0, low + 30]) cube([rail, width, 60], center = true);
  for (i = [1 : short]) piece(x < 0 ? "head bar" : "foot bar", "wood", "#f1ece0") translate([x*lx, i*width/(short + 1) - width/2, low + 60]) cylinder(d = bar, h = up);
}
for (y = [-1, 1]) piece("bed rail", "wood", "#c08a4d") translate([0, y*(width/2 - 24), base - 18 - 34]) cube([length + 16, 27, 68], center = true);
piece("mattress board", "plywood", "#e2c08d") translate([0, 0, base - 9]) cube([length - 6, width - 6, 18], center = true);
piece("mattress", "foam", "#a9cbd0") translate([0, 0, base]) linear_extrude(mattress) offset(30) square([length - 80, width - 80], center = true);
