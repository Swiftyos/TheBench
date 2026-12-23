// Hanging planter
// also: hanging pot, hanging basket, plant hanger, hanging flower pot
// A bowl for a trailing plant, hung by cords that go through holes in its rim and meet at a ring.
place("hung");
across = 240;     // how wide the bowl is
deep = 130;       // how deep the bowl is
drop = 520;       // how long the cords are, from the ring to the bowl
cords = 4;        // how many cords there are
wall = 8;         // how thick the bowl is
trail = 6;        // how many shoots hang over the edge
r = across/2; top = deep + drop; hole = deep - 14;
module line(a, b, d) { v = b - a; translate(a) rotate([0, acos(v[2]/norm(v)), atan2(v[1], v[0])]) cylinder(d = d, h = norm(v)); }
module leaves(n, l, up) for (i = [0 : n - 1]) rotate(i*360/n) rotate([up, 0, 0]) linear_extrude(3) polygon([[0, 0], [l*0.26, l*0.45], [0, l], [-l*0.26, l*0.45]]);
function arc(q, h, up) = [for (a = [20 : 14 : 90]) [q*sin(a), up + h*(1 - cos(a))]];
piece("bowl", "clay", "#e9e2d0") difference() {
  rotate_extrude() polygon(concat([[7, 0]], arc(r, deep, 0), [[r, deep]], [for (i = [5 : -1 : 0]) arc(r - wall, deep - wall, wall)[i]], [[7, wall]]));
  for (i = [0 : cords - 1]) rotate(i*360/cords + 45) translate([r - wall/2, 0, hole]) rotate([0, 90, 0]) cylinder(d = 5, h = 40, center = true);
}
piece("soil", "soil", "#4a3626") rotate_extrude() polygon(concat([[0, wall]], [for (p = arc(r - wall, deep - wall, wall)) if (p[1] < deep - 40) p], [[(r - wall)*0.93, deep - 34], [0, deep - 34]]));
for (i = [0 : cords - 1]) piece("cord", "rope", "#c9a56b") rotate(i*360/cords + 45) { line([r - wall - 6, 0, hole], [r + 6, 0, hole], 5); line([r + 4, 0, hole], [15, 0, top - 12], 5); }
piece("ring", "bought", "#c9a227") translate([0, 0, top]) rotate([90, 0, 0]) rotate_extrude() translate([18, 0]) circle(d = 7);
piece("leafy plant", "bought", "#4f8a3c") translate([0, 0, deep - 30]) { translate([0, 0, -34]) cylinder(d = 24, h = 38, $fn = 6); leaves(7, 175, 38); leaves(5, 165, 66); }
for (i = [0 : trail - 1]) piece("trailing plant", "bought", "#7fb35a") rotate(i*360/trail + 12) { l = deep*(1.1 + 0.5*(i % 3));
  line([r*0.42, 0, deep - 54], [r + 6, 0, deep + 10], 6); line([r + 4, 0, deep + 12], [r + 12, 0, deep - l], 6);
  for (k = [0.15 : 0.21 : 1]) translate([r + 5 + 8*k, 0, deep + 6 - l*k]) rotate(k*700) rotate([0, 28, 0]) linear_extrude(3) polygon([[-2, -3], [17, -14], [38, 0], [17, 14], [-2, 3]]); }
