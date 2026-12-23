// Wallet
// also: billfold, bifold wallet, leather wallet, folding wallet
// A leather wallet that folds in half: slots for cards on both sides, and one long pocket behind them for notes.
place("desk");
width = 112;      // how wide it is when it's shut
height = 92;      // how high it is
slots = 3;        // how many card slots there are on each side
step = 12;        // how far each card slot sits below the last
leather = 2;      // how thick the leather is
open = 115;       // how far open it stands, degrees
module page(w, h, t) rotate([90, 0, 0]) linear_extrude(t) hull() { square([1, h]); for (z = [6, h - 6]) translate([w - 6, z]) circle(r = 6); }
module slot(w, h, t) difference() { page(w, h, t); translate([w*0.5, 0, h + 8]) rotate([90, 0, 0]) cylinder(r = 15, h = 3*t, center = true); }
for (s = [-1, 1]) mirror([s < 0 ? 1 : 0, 0, 0]) rotate([0, 0, open/2 - 90]) {
  piece("cover", "leather", "#5b3a21") translate([0, leather, 0]) page(width, height, leather);
  piece("note pocket", "leather", "#e08a2e") page(width - 3, height - 7, leather);
  for (i = [0 : slots - 1]) piece("card slot", "leather", i%2 ? "#7a4a26" : "#935c33") translate([4, -leather*(i + 1), 0]) slot(width - 9, height - 7 - step*(i + 1), leather);
}
