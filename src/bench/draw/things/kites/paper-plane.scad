// Paper plane
// also: paper aeroplane, paper dart, paper airplane, folded plane
// One sheet of paper, folded down the middle and out again to make two wings. A paper clip on the nose makes it fly straighter.
place("hand");
length = 290;     // how long the plane is
span = 170;       // how wide the wings are
body = 38;        // how deep the body is
tilt = 10;        // how far the wings tilt up, degrees
flick = 9;        // how far the back edges bend up
L = length/2; w = span/2; white = "#fbfbf7"; blue = "#2f8fc4"; red = "#e4472e";
translate([0, 0, body]) {
  piece("folded sheet", "card", white) { for (s = [-1, 1]) { rotate([0, s*2.2, 0]) translate([s*0.5, 0, 0]) rotate([90, 0, 90]) linear_extrude(1, center = true) polygon([[-L, 0], [L, 0], [L, -body], [L*0.55, -body]]);
      translate([s*0.9, 0, -0.5]) rotate([0, -s*tilt, 0]) { linear_extrude(1) polygon([[0, -L], [s*w, L*0.86], [s*w, L - 14], [0, L - 14]]); translate([0, L - 14, 0]) rotate([flick*2, 0, 0]) linear_extrude(1) polygon([[s*w*0.25, 0], [s*w, 0], [s*w, 14], [s*w*0.25, 14]]); translate([0, L - 14, 0]) linear_extrude(1) polygon([[0, 0], [s*w*0.25, 0], [s*w*0.25, 14], [0, 14]]); } } }
  for (s = [-1, 1]) translate([s*0.9, 0, -0.5]) rotate([0, -s*tilt, 0]) translate([0, 0, 1]) { piece("coloured stripe", "paper", s < 0 ? red : blue) linear_extrude(0.4) polygon([[s*w*0.7, L*0.31], [s*w*0.94, L*0.75], [s*w*0.94, L - 16], [s*w*0.7, L - 16]]); }
}
piece("paper clip", "bought", "#c9ced3") translate([0, -L*0.18, body - 9]) rotate([90, 0, 90]) for (r = [5, 3]) linear_extrude(4.4, center = true) difference() { hull() for (x = [-9, 9]) translate([x, 0]) circle(r = r + 1); hull() for (x = [-9, 9]) translate([x, 0]) circle(r = r); }
