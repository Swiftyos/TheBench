// Burr puzzle
// also: six piece burr, wooden cross puzzle, interlocking puzzle, brain teaser
// Six wooden sticks with notches, locked together in a cross. Push the red stick out lengthways and the other five come apart one by one.
place("hand");
stick = 22;       // how thick the sticks are
length = 100;     // how long the sticks are
play = 0.3;       // how loose the sticks are
bevel = 2;        // how wide the bevels on the ends are
u = stick/2; L = length/u/2;   // everything is measured in half sticks, u
module bar(at, turn) translate(at*u) rotate(turn) hull() { cube([stick - play, stick - play, length - 2*bevel], center = true); cube([stick - play - 2*bevel, stick - play - 2*bevel, length], center = true); }
module notch(a, b) translate(a*u - [1, 1, 1]*play/2) cube((b - a)*u + [1, 1, 1]*play);   // cut from corner a to corner b
translate([0, 0, length/2]) {
  slides([1, 0, 0], by = length*1.1) piece("key stick", "hardwood", "#d8342c") bar([0, -1, 0], [0, 90, 0]);
  piece("stick along", "hardwood", "#8a4f26") difference() { bar([0, 1, 0], [0, 90, 0]); notch([-2, -1, -1], [0, 1, 1]); notch([1, -1, -1], [2, 1, 1]); }
  for (s = [0, 1]) mirror([0, 0, s]) piece("stick across", "hardwood", "#e0b878") difference() { bar([0, 0, -1], [90, 0, 0]); notch([-2, -2, -1], [2, 0, 1]); notch([-2, 1, -1], [2, 2, 1]); notch([0, -1, -3], [2, 1, 1]); }
  piece("left upright stick", "hardwood", "#b9783f") difference() { bar([-1, 0, 0], [0, 0, 0]); notch([-3, -2, -1], [-1, 0, 1]); notch([-1, -2, -2], [1, 2, 2]); }
  piece("right upright stick", "hardwood", "#b9783f") difference() { bar([1, 0, 0], [0, 0, 0]); notch([-1, -2, -1], [1, 2, 1]); notch([1, -2, -1], [3, 0, 1]); }
}
