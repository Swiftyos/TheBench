// Name plate
// also: name sign, wooden name, name letters, desk name plate, child's name sign
// Thick wooden letters stand in a groove along a strip of oak. Paint each letter a different colour.
place("desk");
high = 92;        // how high the letters are
thick = 18;       // how thick the letters are
fat = 9;          // how thick the strokes are
base = 22;        // how thick the base is
depth = 70;       // how deep the base is
word = "ALEX"; n = len(word); step = high*0.86; L = n*step + 34; groove = 6; c = ["#e4372e", "#2f8fe0", "#ffc21f", "#2fae54", "#b05cc8"];
piece("base", "hardwood", "#b9783f") difference() {
  hull() { translate([-L/2, -depth/2, 0]) cube([L, depth, base - 5]); translate([-L/2 + 5, -depth/2 + 5, 0]) cube([L - 10, depth - 10, base]); }
  translate([-L/2 + 12, -thick/2, base - groove]) cube([L - 24, thick, base]);
}
for (i = [0 : n - 1]) translate([(i - (n - 1)/2)*step, thick/2, base - groove]) rotate([90, 0, 0]) piece("letter", "wood", c[i % 5]) linear_extrude(thick) intersection() { translate([0, fat*0.55]) offset(fat*0.5, $fn = 12) text(word[i], size = high, halign = "center"); translate([-high, 0]) square([2*high, 3*high]); }
for (i = [0 : n - 1]) piece("wooden strip", "wood", "#8a4f26") translate([(i - (n - 1)/2)*step, 0, 0]) translate([step*0.5 - (i == n - 1 ? 0 : 0) - 3, -thick/2, base - groove]) cube([i == n - 1 ? 0.01 : 6, thick, groove]);
