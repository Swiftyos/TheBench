// Card holder
// also: card wallet, slim wallet, credit card holder, business card holder
// A thin leather sleeve for a few cards. Each slot sits a little lower than the one behind, with a notch for the thumb.
place("hand");
width = 104;      // how wide it is
height = 80;      // how high it is
slots = 3;        // how many slots there are on each side
step = 13;        // how far each slot sits below the last
leather = 2;      // how thick the leather is
notch = 26;       // how wide the notch for the thumb is
colours = ["#2f6f73", "#e0a458", "#c8553d", "#f1e3c6"];
module panel(h, cut) rotate([90, 0, 0]) linear_extrude(leather, center = true) difference() { hull() { for (s = [-1, 1]) { translate([s*(width/2 - 8), 8]) circle(r = 8); translate([s*(width/2 - 3), h - 3]) circle(r = 3); } } if (cut) translate([0, h + notch*0.18]) circle(d = notch); }
piece("middle", "leather", "#23484a") panel(height, false);
for (t = [-1, 1], i = [1 : slots]) piece("slot", "leather", colours[(i - 1)%4]) translate([0, t*leather*i, 0]) panel(height - step*i, true);
