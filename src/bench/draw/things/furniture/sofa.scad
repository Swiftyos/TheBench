// Sofa
// also: couch, settee, three seater, loveseat, lounge sofa
// A sofa made from boards: two solid ends with arms, a slatted base between them, a leaning back, and loose foam cushions in covers.
place("floor");
seats = 3;        // how many people it seats: how many cushions there are
cushion = 600;    // how wide each cushion is
depth = 820;      // how deep it is
seat = 280;       // how high the slats are
arm = 580;        // how high the arms are
back = 790;       // how high the back is
thick = 150;      // how thick the cushions are
holds(270, "three people", "slat");
board = 40; inner = seats*cushion; f = -depth/2; b = depth/2; lean = 12; up = (back - seat + 30)/cos(lean);
for (s = [-1, 1]) piece("end", "wood", "#c08a4d") translate([s*(inner + board)/2 - board/2, 0, 0]) rotate([90, 0, 90]) linear_extrude(board) difference() {
  hull() { translate([f, 0]) square([depth, 10]); translate([f + 60, arm - 60]) circle(r = 60); translate([b - 40, arm - 40]) circle(r = 40); }
  hull() { translate([0, -1]) square([depth*0.72, 2], center = true); translate([0, 70]) square([depth*0.6, 40], center = true); }
}
for (y = [f + 60, 0, b - 95]) piece("long rail", "wood", "#a9713b") translate([0, y, seat - 65]) cube([inner, 36, 110], center = true);
n = seats*5; for (i = [0 : n - 1]) piece("slat", "wood", "#e2c08d") translate([(i + 0.5)*inner/n - inner/2, -12, seat]) cube([inner/n*0.62, depth - 120, 20], center = true);
translate([0, b - 150, seat - 10]) rotate([-lean, 0, 0]) {
  for (z = [0.14, 0.5, 0.92]) piece("back rail", "wood", "#a9713b") translate([0, 18, up*z]) cube([inner, 28, 80], center = true);
  for (i = [0 : seats]) piece("back upright", "wood", "#e2c08d") translate([(i - seats/2)*(inner - 60)/seats, -5, up*0.53]) cube([60, 18, up*0.92], center = true);
}
for (i = [0 : seats - 1]) {
  piece("seat cushion", "foam", "#e0a33c") translate([(i - (seats - 1)/2)*cushion, f + 20 + (depth - 180)/2, seat + 10]) linear_extrude(thick) offset(28) square([cushion - 62, depth - 236], center = true);
  piece("back cushion", "foam", "#eab558") translate([(i - (seats - 1)/2)*cushion, b - 150, seat - 10]) rotate([-lean, 0, 0]) translate([0, -14 - thick*0.45, thick + 24 + (up - thick)*0.52]) rotate([90, 0, 0]) linear_extrude(thick*0.9, center = true) offset(50) square([cushion - 110, up - thick - 100], center = true);
}
