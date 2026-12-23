// Swing set
// also: garden swings, swing frame, children's swings, playground swing, a-frame swing
// A strong beam on two A-shaped frames, with swings hung from it on chains.
place("outside");
width = 3400;     // how wide it is
height = 2200;    // how high the beam is
spread = 1900;    // how far apart the feet are
swings = 2;       // how many swings there are
seat = 450;       // how high the seats hang
post = 100;       // how thick the posts are
holds(100, "a person", "beam");
beam = 150; e = 62; X = width/2 - 160; cross = height*0.6; w = post*1.12; k = (spread/2 - post/2 - e)/height; colours = ["#e4572e", "#2f7fb5", "#f2c230"];
module side(t) rotate([90, 0, 90]) linear_extrude(t) children();
module chain(l) { n = ceil(l/56); for (i = [0 : n - 1]) translate([0, 0, (i + 0.5)*l/n]) rotate(i % 2*90) cube([18, 5, l/n + 5], center = true); }
function at(z) = spread/2 - w/2 - k*z;
piece("beam", "wood", "#b07a45") translate([0, 0, height - beam/2]) cube([width, post, beam], center = true);
for (r = [0, 180]) rotate(r) {
  for (s = [-1, 1]) piece("leg", "wood", "#c08a50") translate([X, 0, 0]) side(post) polygon([[s*spread/2, 0], [s*(spread/2 - w), 0], [s*post/2, (spread/2 - w - post/2)/k], [s*post/2, height], [s*(post/2 + e), height]]);
  piece("cross bar", "wood", "#c08a50") translate([X - 23.5, 0, cross]) cube([47, 2*at(cross) + w, post], center = true);
  piece("brace", "wood", "#c08a50") rotate([90, 0, 0]) linear_extrude(47, center = true) polygon([[X - 47, cross - 40], [X - 47, cross + 50], [X - 47 - (height - beam - cross - 50)*0.6, height - beam], [X - 47 - (height - beam - cross + 40)*0.6 - 20, height - beam]]);
}
for (i = [0 : swings - 1]) translate([(i - (swings - 1)/2)*(width - 1500)/max(1, swings - 0.6), 0, 0]) opens([0, 0, height - beam - 20], [1, 0, 0], by = 40) {
  piece("swing seat", "rubber", colours[i % 3]) translate([0, 0, seat]) difference() { cube([440, 170, 27], center = true); for (s = [-1, 1]) translate([s*195, 0, 0]) cylinder(d = 14, h = 40, center = true); }
  for (s = [-1, 1]) { piece("chain", "bought", "#8d9298") translate([s*195, 0, seat + 20]) chain(height - beam - seat - 60);
    piece("seat bolt", "bought", "#5b6066") translate([s*195, 0, seat - 22]) { cylinder(d = 14, h = 46); cylinder(d = 26, h = 8.5); translate([0, 0, 35.5]) cylinder(d = 26, h = 8); }
    piece("swing hook", "bought", "#5b6066") translate([s*195, 0, height - beam - 48]) { cylinder(d = 26, h = 40); cylinder(d = 14, h = 48); } }
}
