// Coasters
// also: drink coasters, cup mats, coaster set, beer mats
// Round wooden discs with cork in the middle, to keep cold wet glasses off the table. The set lives in a little rack.
place("desk");
across = 96;      // how wide the coasters are
thick = 9;        // how thick the coasters are
coasters = 6;     // how many coasters there are
cork = 3;         // how thick the cork is
post = 12;        // how thick the posts are
R = across/2; gap = 1; stack = coasters*(thick + gap); base = 12; colours = ["#d8342c", "#f2b632", "#2f9e5a", "#2f7fd0", "#8e44ad", "#f27a12"];
piece("rack base", "hardwood", "#7a4326") cylinder(r = R + post + 6, h = base);
for (i = [0 : 2]) rotate(30 + i*120) piece("post", "wood", "#7a4326") translate([R + post/2 + 0.6, 0, 2]) cylinder(d = post, h = base + stack + 8);
for (i = [0 : coasters - 1]) translate([0, 0, base + i*(thick + gap)]) {
  piece("coaster", "plywood", colours[i % 6]) difference() { rotate_extrude() polygon([[0, 0], [R - 1.5, 0], [R, 1.5], [R, thick - 1.5], [R - 1.5, thick], [0, thick]]); translate([0, 0, thick - cork + gap]) cylinder(r = R - 9, h = thick); }
  piece("cork middle", "cork", "#d9a866") translate([0, 0, thick - cork + gap]) cylinder(r = R - 9.2, h = cork);
}
