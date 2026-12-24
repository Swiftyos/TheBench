// Ladder shelf
// also: leaning shelf, ladder bookcase, leaning ladder shelf, plant ladder
// Two frames joined at the top like a step ladder, with shelves that get deeper towards the floor.
place("floor");
width = 640;      // how wide it is
height = 1500;    // how high it is
depth = 480;      // how deep it is at the floor
shelves = 4;      // how many shelves there are
leg = 40;         // how wide the legs are
board = 18;       // how thick the shelves are
holds(12, "plants and books", "shelf");
t = 27; back = depth/2 - leg/2; front = -depth/2 + leg/2; top = height - leg/2; low = 170; step = (top - low - 60)/max(1, shelves - 0.35); ty = back - 30; in = width - 2*t;
function fy(z) = front + (ty - front)*(z - leg/2)/(top - leg/2);
function by(z) = back + (ty - back)*(z - leg/2)/(top - leg/2);
module bar(p, q, w) rotate([90, 0, 90]) linear_extrude(t, center = true) hull() { translate(p) circle(d = w); translate(q) circle(d = w); }
for (s = [-1, 1]) translate([s*(width/2 - t/2), 0, 0]) {
  piece("front leg", "wood", "#e2b877") bar([front, leg/2], [ty, top], leg);
  piece("back leg", "wood", "#e2b877") translate([-s*t, 0, 0]) bar([back, leg/2], [ty, top], leg);
}
piece("top bar", "wood", "#e2b877") translate([0, ty, top]) rotate([0, 90, 0]) cylinder(d = 18, h = width - 4, center = true);
for (i = [0 : shelves - 1]) { z = low + i*step; y0 = fy(z) - 6; y1 = by(z) + 8; for (s = [-1, 1]) piece("shelf rail", "wood", "#c08a4d") translate([s*(in/2 - t - 10), (y0 + y1)/2, z - 17]) cube([20, y1 - y0, 34], center = true); piece("shelf", "wood", i % 2 ? "#5a9e8f" : "#4f8b7e") translate([0, (y0 + y1)/2, z + board/2]) cube([in - 1, y1 - y0 + 20, board], center = true); }
