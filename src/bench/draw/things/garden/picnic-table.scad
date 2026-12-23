// Picnic table
// also: garden table with benches, a-frame table, beer garden table, park table
// A table and two benches in one. The slanting legs carry both, and stand wider than the benches so it doesn't tip.
place("outside");
length = 1800;    // how long it is
deep = 750;       // how deep the table top is
height = 740;     // how high the table is
bench = 440;      // how high the benches are
bench_deep = 300; // how deep the benches are
gap = 95;         // how far the benches are from the table
boards = 5;       // how many boards there are in the top
thick = 47;       // how thick the wood is
holds(100, "a person", "bench board");
beam = 100; out = deep/2 + gap + bench_deep; X = length/2 - 360; under = height - thick; low = bench - thick - beam; w = 100;
module side(t) rotate([90, 0, 90]) linear_extrude(t) children();
for (i = [0 : boards - 1]) piece("table board", "wood", "#d9a566") translate([0, (i - (boards - 1)/2)*deep/boards, under + thick/2]) cube([length, deep/boards - 7, thick], center = true);
for (s = [-1, 1], i = [0, 1]) piece("bench board", "wood", "#d9a566") translate([0, s*(deep/2 + gap + bench_deep*(0.25 + 0.5*i)), bench - thick/2]) cube([length, bench_deep/2 - 7, thick], center = true);
for (e = [0, 180]) rotate(e) {
  for (s = [-1, 1]) piece("leg", "wood", "#b07a45") translate([X, 0, 0]) side(thick) polygon([[s*(out - 25), 0], [s*(out - 25 - w), 0], [s*(deep/2 - 110 - w), under], [s*(deep/2 - 110), under]]);
  piece("top beam", "wood", "#b07a45") translate([X - thick, 0, under - beam/2]) translate([thick/2, 0, 0]) cube([thick, deep - 40, beam], center = true);
  piece("bench beam", "wood", "#b07a45") translate([X - thick/2, 0, low + beam/2]) cube([thick, 2*out - 30, beam], center = true);
  piece("brace", "wood", "#b07a45") rotate([90, 0, 0]) linear_extrude(thick, center = true) polygon([[X - thick, low], [X - thick, low + 100], [X - thick - (under - low) + 100, under], [X - thick - (under - low), under]]);
}
