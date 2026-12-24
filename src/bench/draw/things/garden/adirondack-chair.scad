// Adirondack chair
// also: muskoka chair, deck chair, garden armchair, cape cod chair
// A low garden chair with a tall fan-shaped back, a seat that slopes down to the back, and arms wide enough for a drink.
place("outside");
width = 560;      // how wide the seat is
front = 390;      // how high the front of the seat is
arm = 550;        // how high the arms are
back = 880;       // how long the back is
fall = 17;        // how much the seat slopes, degrees
recline = 27;     // how far the back leans back, degrees
slats = 7;        // how many slats there are in the back
board = 22;       // how thick the boards are
holds(100, "a person", "seat slat");
y0 = -360; hv = 115/cos(fall); yg = y0 + (front - hv)/tan(fall); ye = yg + 90; deep = 450; yb = y0 + deep*cos(fall); zb = front - deep*sin(fall);
pitch = (width - 2*board - 44)/slats; half = (slats - 1)/2; fan = 1.3; wb = pitch - 6; wt = pitch + back*sin(fan) - 8; c = "#2f8f8a";
function yr(z) = yb + (z - zb + board*sin(recline))*tan(recline) + board*cos(recline);
module side(t) rotate([90, 0, 90]) linear_extrude(t, center = true) children();
for (s = [-1, 1]) {
  piece("side rail", "wood", "#277a76") translate([s*(width - board)/2, 0, 0]) side(board) polygon([[y0, front], [y0, front - hv], [yg, 0], [ye, 0], [ye, front - (ye - y0)*tan(fall)]]);
  piece("front leg", "wood", c) translate([s*(width + board)/2, y0 + 70, arm/2]) cube([board, 100, arm], center = true);
  piece("arm bracket", "wood", c) translate([s*(width/2 + board), y0 + 70, arm]) rotate([90, 0, 0]) linear_extrude(board, center = true) polygon([[0, 0], [s*95, 0], [s*95, -20], [s*20, -150], [0, -150]]);
  piece("arm", "wood", c) translate([0, 0, arm]) linear_extrude(board) hull() { translate([s*(width/2 + 36), y0 - 14]) circle(r = 36); translate([s*(width/2 + 100), y0 - 4]) circle(r = 46); translate([s*(width/2 + 45), yr(arm) + 5]) square([90, 60], center = true); }
}
piece("front board", "wood", c) translate([0, y0 - board/2, front - 57]) cube([width, board, 110], center = true);
translate([0, y0, front]) rotate([-fall, 0, 0]) for (i = [0 : 5]) piece("seat slat", "wood", c) translate([0, -14 + (deep + 8)*(i + 0.5)/6, board/2]) cube([width, (deep + 8)/6 - 8, board], center = true);
translate([0, yb, zb]) rotate([-recline, 0, 0]) {
  for (i = [0 : slats - 1]) { k = i - half; piece("back slat", "wood", c) translate([k*pitch, board, 0]) rotate([0, k*fan, 0]) rotate([90, 0, 0]) linear_extrude(board) hull() { translate([-wb/2, -80]) square([wb, 1]); translate([0, back - 90 - k*k*back*0.018]) circle(d = wt); } }
  piece("low back rail", "wood", "#277a76") translate([0, 1.5*board, -45]) cube([width - 2*board, board, 75], center = true);
}
piece("arm rail", "wood", "#277a76") side(width + 180) polygon([[yr(arm - 90), arm - 90], [yr(arm), arm], [yr(arm) + 30, arm], [yr(arm - 90) + 30, arm - 90]]);
