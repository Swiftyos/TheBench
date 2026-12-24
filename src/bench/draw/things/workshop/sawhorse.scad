// Sawhorse
// also: trestle, saw horse, work trestle, table trestle, carpenter's horse
// A low beam on four spread legs. Two of them hold a plank while you saw it, or a board to make a table.
place("floor");
width = 900;      // how wide it is
height = 740;     // how high it is
spread = 480;     // how far apart the feet are, front to back
beam = 94;        // how wide the boards are
thick = 27;       // how thick the boards are
shelf = 210;      // how high the shelf is
holds(120, "timber and somebody leaning on it", "top");
zt = height - thick; w = thick/2; f = spread/2; k = (f - thick*1.1 - w)/(zt - 62); lx = width/2 - 95;
function out(z) = f - k*z;
module profile(t) rotate([90, 0, 90]) linear_extrude(t, center = true) children();
piece("top", "wood", "#dcb277") translate([0, 0, zt + w]) { cube([width, beam + 20, thick], center = true); fillet(5, "top"); }
piece("beam", "wood", "#c08a50") translate([0, 0, zt - beam/2]) cube([width, thick, beam], center = true);
for (x = [-1, 1], s = [-1, 1]) piece("leg", "wood", "#dcb277") translate([x*lx, 0, 0]) profile(beam) polygon([[s*(f - thick*1.1), 0], [s*f, 0], [s*out(zt), zt], [s*w, zt], [s*w, zt - 62]]);
for (x = [-1, 1]) {
  piece("gusset", "plywood", "#e8cfa0") translate([x*(lx + beam/2 + 6), 0, 0]) profile(12) polygon([[-out(zt - beam - 20), zt - beam - 20], [out(zt - beam - 20), zt - beam - 20], [out(zt - beam - 150), zt - beam - 150], [-out(zt - beam - 150), zt - beam - 150]]);
  piece("cross bar", "wood", "#c08a50") translate([x*(lx - beam/2 - 9), 0, 0]) profile(18) polygon([[-out(shelf - 70), shelf - 70], [out(shelf - 70), shelf - 70], [out(shelf), shelf], [-out(shelf), shelf]]);
}
for (i = [-1, 0, 1]) piece("shelf board", "wood", "#dcb277") translate([0, i*(beam + 14), shelf + 9]) cube([2*lx - beam, beam, 18], center = true);
