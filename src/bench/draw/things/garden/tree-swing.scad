// Tree swing
// also: rope swing, wooden swing, plank swing, garden swing
// A plank with two ropes under it and up to a strong branch. Each rope goes down one hole, under the seat and up the other.
place("hung");
width = 620;      // how wide the seat is
deep = 230;       // how deep the seat is
seat = 27;        // how thick the seat is
long = 2200;      // how long the ropes are
rope = 14;        // how thick the ropes are
join = 520;       // how far above the seat the two halves of each rope meet
holds(100, "a person", "seat");
hx = width/2 - 45; hy = deep/2 - 40;
module line(a, b, d) { v = b - a; translate(a) rotate([0, acos(v[2]/norm(v)), atan2(v[1], v[0])]) cylinder(d = d, h = norm(v)); }
piece("seat", "hardwood", "#c0392b") difference() {
  linear_extrude(seat) offset(30) square([width - 60, deep - 60], center = true);
  for (x = [-1, 1], y = [-1, 1]) translate([x*hx, y*hy, -1]) cylinder(d = rope + 2, h = seat + 2);
}
for (x = [-1, 1]) {
  piece("rope", "rope", "#e6d3a3") { for (y = [-1, 1]) { line([x*hx, y*hy, -rope/2], [x*hx, y*hy, seat + 4], rope); line([x*hx, y*hy, seat], [x*hx, 0, seat + join], rope); }
    line([x*hx, -hy - rope/2, -rope/2], [x*hx, hy + rope/2, -rope/2], rope); translate([x*hx, 0, seat + join - 40]) cylinder(d = 2.6*rope, h = 90); line([x*hx, 0, seat + join], [x*hx, 0, long], rope); translate([x*hx, 0, long - 130]) cylinder(d = 2.2*rope, h = 90);
    translate([x*hx, 0, long + 28]) rotate([90, 0, 0]) rotate_extrude() translate([28 + rope/2, 0]) circle(d = rope); }
  piece("swing hook", "bought", "#8d9298") translate([x*hx, 0, long + 80]) { rotate([0, 90, 0]) rotate([90, 0, 0]) rotate([0, 0, 0]) rotate_extrude() translate([24, 0]) circle(d = 10); translate([0, 0, 22]) cylinder(d = 12, h = 40); translate([0, 0, 56]) cylinder(d = 80, h = 8); }
}
