// Spinning top
// also: wooden top, peg top, twirler, finger top
// A turned wooden top in bright rings. Twirl the stem between your fingers, and it spins on its point in the dish.
place("desk");
wide = 84;        // how wide the top is
rings = 5;        // how many coloured rings there are
ring = 8;         // how thick each ring is
point = 26;       // how long the point is
stem = 58;        // how long the stem is
dish = 160;       // how wide the dish is
R = dish/2; w = wide/2; z1 = 9 + point; hb = rings*ring; colours = ["#2f7fd1", "#37b3a6", "#ffcf3f", "#f28c28", "#e23b3b", "#8a5cc2"]; plain = "#e8c793";
/* How wide the top is on the way up: out quickly, then in slowly. */
function wide_(t) = w*(t < 0.4 ? 0.7 + 0.3*sin(t*225) : 1 - 0.72*pow((t - 0.4)/0.6, 1.7));
piece("dish", "hardwood", "#8a5a34") rotate_extrude() { polygon(concat([[0, 0], [R - 16, 0], [R, 16], [R, 24], [R - 7, 24]], [for (i = [9 : -1 : 0]) [(R - 9)*i/10, 9 + 12*pow(i/10, 2)]])); }
turns([0, 0, 9], [0, 0, 1]) {
  piece("point", "hardwood", plain) translate([0, 0, 9]) rotate_extrude() polygon(concat([[0, 0], [2.5, 0]], [for (t = [0.2 : 0.2 : 1]) [2.5 + (w*0.7 - 2.5)*pow(t, 0.8), point*t]], [[0, point]]));
  for (i = [0 : rings - 1]) piece("ring", "hardwood", colours[i%6]) translate([0, 0, z1 + i*ring]) rotate_extrude() polygon(concat([[0, 0]], [for (k = [0 : 4]) [wide_((i + k/4)/rings), ring*k/4]], [[0, ring]]));
  piece("stem", "hardwood", plain) translate([0, 0, z1 + hb]) { rotate_extrude() polygon([[0, 0], [w*0.27, 0], [w*0.2, 4], [5, 10], [4, stem*0.6], [5, stem - 8], [7, stem - 3], [4, stem], [0, stem]]); }
}
