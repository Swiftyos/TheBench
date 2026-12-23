// Pop-up card
// also: birthday card, greeting card, pop up birthday card, folding card
// Open the card and a paper cake stands up in the middle. Each step is a strip of card with three folds, so that it lies flat again when you shut the card.
place("desk");
width = 190;      // how wide the card is
height = 135;     // how high each half is
steps = 3;        // how many layers there are
layer = 27;       // how high the layers are
deep = 23;        // how deep each step is
cake = 130;       // how wide the cake is
t = 1; n = steps; pinks = ["#f27a9b", "#fbe3a2", "#8ed1c6", "#c9a3e0"]; W = width; H = height; top = n*layer;
function wide(i) = cake*(1 - 0.27*i);
piece("card", "card", "#fdf6ea") { translate([-W/2, -H, 0]) cube([W, H, t]); translate([-W/2, 0, 0]) cube([W, t, H]); }
piece("sky", "paper", "#4fa8d8") translate([0, 0, t]) rotate([90, 0, 0]) linear_extrude(0.5) translate([-W/2 + 7, 0]) square([W - 14, H - 8]);
piece("table", "paper", "#e4372e") translate([-W/2 + 7, -H + 7, t]) cube([W - 14, H - 7.6, 0.5]);
for (i = [0 : n - 1]) translate([0, -0.6, t + 0.6 + i*layer]) {
  w = wide(i); d = (n - i)*deep; drops = round(w/15);
  piece("cake layer", "card", pinks[i % 4]) translate([-w/2, 0, 0]) { translate([0, -d, 0]) cube([w, t, layer]); translate([0, -d, layer - t]) cube([w, d, t]); }
  piece("icing", "card", "#ffffff") translate([0, -d, layer]) rotate([90, 0, 0]) linear_extrude(0.8) { translate([-w/2, -6]) square([w, 6]); for (k = [0 : drops - 1]) { x = -w/2 + (k + 0.5)*w/drops; hull() { translate([x, -6]) circle(d = w/drops*0.96); translate([x, -7 - 5*(k % 2)]) circle(d = w/drops*0.96); } } }
}
for (x = [-1, 0, 1]) translate([x*wide(n - 1)*0.31, -0.6 - deep, t + 0.6 + top]) rotate([90, 0, 0]) { piece("tall strip", "card", x == 0 ? "#2f7fd0" : "#e4372e") translate([-3, -12]) translate([0, 0, 0.8]) linear_extrude(0.8) square([6, 34]); piece("yellow tip", "card", "#ffb01f") translate([0, 0, 1.6]) linear_extrude(0.8) hull() { translate([0, 24]) circle(r = 5); translate([0, 35]) circle(r = 0.6); } }
for (i = [0 : 8]) { u = (i - 4)/4; piece("flag", "card", ["#ffcf33", "#ff7a59", "#ffffff"][i % 3]) translate([u*(W/2 - 18), 0.4, H - 16 - 12*(1 - u*u)]) rotate([90, 0, 0]) linear_extrude(0.9) polygon([[-8, 0], [8, 0], [0, -17]]); }
piece("letters", "card", "#ffffff") translate([0, -H + 15, t + 0.5]) linear_extrude(0.6) text("HAPPY BIRTHDAY", size = 14, halign = "center");
