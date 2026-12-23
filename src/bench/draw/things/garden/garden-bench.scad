// Garden bench
// also: park bench, outdoor bench, patio bench, wooden bench with a back
// A slatted seat and back between two end frames with arms. The gaps between the slats let the rain through.
place("outside");
width = 1500;     // how wide it is
depth = 560;      // how deep it is
seat = 430;       // how high the seat is
height = 900;     // how high the back is
slats = 5;        // how many slats there are in the seat
leg = 75;         // how thick the legs are
board = 47;       // how thick the seat slats are
lean = 100;       // how far the back leans back at the top
holds(120, "a person", "seat slat");
thin = 22; inner = width - 2*leg; fy = -depth/2; by = depth/2 - leg; a = atan(lean/(height - seat)); long = (height - seat)/cos(a); arm = seat + 210; pale = floor(inner/140); pitch = (by - fy + 6)/slats;
module side(t) rotate([90, 0, 90]) linear_extrude(t, center = true) children();
for (s = [-1, 1]) {
  piece("front leg", "wood", "#4f7f6a") translate([s*(width - leg)/2, fy + leg/2, arm/2]) cube([leg, leg, arm], center = true);
  piece("back leg", "wood", "#4f7f6a") translate([s*(width - leg)/2, 0, 0]) side(leg) polygon([[by, 0], [by + leg, 0], [by + leg, seat], [by + lean + 44, height], [by + lean, height], [by, seat]]);
  piece("arm", "wood", "#4f7f6a") translate([s*(width - leg)/2, 0, 0]) side(leg + 14) polygon([[fy - 30, arm + 6], [fy - 24, arm], [by + lean*(arm - seat)/(height - seat), arm], [by + lean*(arm + thin - seat)/(height - seat), arm + thin], [fy - 24, arm + thin], [fy - 30, arm + thin - 6]]);
  piece("low rail", "wood", "#4f7f6a") translate([s*(width - leg)/2, (fy + leg + by)/2, 120]) cube([47, by - fy - leg, 47], center = true);
}
for (y = [fy + 23.5, by + leg - 23.5]) piece("long rail", "wood", "#4f7f6a") translate([0, y, seat - board - 37.5]) cube([inner, 47, 75], center = true);
for (x = [-1 : 1]) piece("seat bearer", "wood", "#4f7f6a") translate([x*(inner - 47)/2, (fy + by + leg)/2, seat - board - 37.5]) cube([47, by + leg - fy - 94, 75], center = true);
for (i = [0 : slats - 1]) piece("seat slat", "wood", "#c79a63") translate([0, fy - 12 + pitch*(i + 0.5), seat - board/2]) cube([inner, pitch - 8, board], center = true);
translate([0, by, seat]) rotate([-a, 0, 0]) {
  piece("low back rail", "wood", "#4f7f6a") translate([0, thin/2, 95]) cube([inner, thin, 75], center = true);
  piece("top rail", "wood", "#4f7f6a") translate([0, thin, long - 80]) rotate([90, 0, 0]) linear_extrude(thin) polygon(concat([[-inner/2, 0], [inner/2, 0]], [for (i = [0 : 12]) [inner/2 - inner*i/12, 70 + 45*sin(15*i)]]));
  for (i = [0 : pale - 1]) piece("back slat", "wood", "#c79a63") translate([(i - (pale - 1)/2)*inner/pale, thin/2, (132.5 + long - 80)/2]) cube([inner/pale - 55, thin, long - 212.5], center = true);
}
