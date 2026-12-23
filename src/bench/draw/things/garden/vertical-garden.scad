// Vertical garden
// also: living wall, green wall, wall planter, herb wall, pallet garden
// Troughs of soil one above the other between two uprights on a wall, so a small space grows a lot of herbs and salad.
place("wall");
width = 800;      // how wide it is
height = 1500;    // how high it is
tiers = 4;        // how many troughs there are
trough = 175;     // how high each trough is
deep = 170;       // how deep each trough is
plants = 3;       // how many plants there are in each trough
board = 22;       // how thick the boards are
inner = width - 2*board; step = (height - trough - 60)/(tiers - 1 + 0.001); greens = ["#4f8a3c", "#8cc152", "#3f8f6a", "#a3385a"];
for (s = [-1, 1]) piece("upright", "wood", "#8a5a34") translate([s*(width - board)/2, 0, height/2]) cube([board, deep, height], center = true);
for (t = [0 : tiers - 1]) translate([0, 0, 40 + t*step]) {
  piece("trough bottom", "wood", "#b98a57") translate([0, 0, board/2]) difference() { cube([inner, deep, board], center = true); for (i = [-1 : 1]) translate([i*inner/4, 0, 0]) cylinder(d = 9, h = 2*board, center = true); }
  piece("trough front", "wood", "#c79a63") translate([0, -deep/2 + board/2, (trough + board)/2]) cube([inner, board, trough - board], center = true);
  piece("trough back", "wood", "#b98a57") translate([0, deep/2 - board/2, (trough + board)/2]) cube([inner, board, trough - board], center = true);
  piece("soil", "soil", "#4a3626") translate([0, 0, (trough - 26 + board)/2]) cube([inner, deep - 2*board, trough - board - 26], center = true);
  for (i = [0 : plants - 1]) piece("herb plant", "bought", greens[(i + t) % 4]) translate([(i - (plants - 1)/2)*inner/plants, 0, trough - 24]) { translate([0, 0, -34]) cylinder(d = 24, h = 40, $fn = 6); for (k = [0 : 5]) rotate(k*60 + 30) rotate([38 + 26*(k % 2), 0, 0]) linear_extrude(4) polygon([[0, 0], [38, 62], [0, 135], [-38, 62]]); }
}
