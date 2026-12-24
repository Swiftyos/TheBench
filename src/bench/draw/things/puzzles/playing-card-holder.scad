// Playing card holder
// also: card holder, card rack, playing card stand, card stand for children
// A curved block of wood with slots that hold a fan of cards upright. Good for small hands, and for hands that tire easily.
place("desk");
length = 300;     // how long it is
depth = 66;       // how deep it is
high = 27;        // how high it is
rows = 2;         // how many rows of cards there are
cards = 6;        // how many cards there are in a row
lean = 14;        // how far the cards lean back, degrees
R = length*0.85; card = [58, 88]; slot = 14; a = 2*asin(length/2/R);
module arc(r1, r2) intersection() { difference() { circle(r = r2); circle(r = r1); } polygon([[0, 0], for (t = [-a/2 : a/8 : a/2 + 0.1]) 2*R*[sin(t), -cos(t)]]); }
faces = ["A", "K", "Q", "J", "10", "9", "8", "7", "6", "5", "4", "3"];
module suit(k) if (k == 0) { circle(r = 5); translate([0, 6]) circle(r = 5); } else polygon([[0, -10], [7, 0], [0, 10], [-7, 0]]);
translate([0, R - depth/2, 0]) {
  piece("holder", "hardwood", "#8a4f26") difference() { linear_extrude(high) arc(R - depth/2, R + depth/2);
    for (j = [0 : rows - 1], i = [0 : cards - 1]) rotate((i - (cards - 1)/2)*a*0.8/max(1, cards - 1)) translate([0, -R + ((j + 0.5)/rows - 0.5)*depth*0.86, high - slot]) rotate([-lean, 0, 0]) translate([-card[0]/2 - 5, -0.8, 0]) cube([card[0] + 10, 1.8, 40]); }
  for (j = [0 : rows - 1], i = [0 : cards - 1]) { n = i + (j*cards); red = (i + j) % 2 == 0;
    rotate((i - (cards - 1)/2)*a*0.8/max(1, cards - 1)) translate([0, -R + ((j + 0.5)/rows - 0.5)*depth*0.86, high - slot + 0.4]) rotate([-lean, 0, 0]) rotate([0, (i - (cards - 1)/2)*0.1, 0]) translate([0, (i % 2)*0.05, 0]) {
      piece("playing card", "card", "#fdfdf8") rotate([90, 0, 0]) linear_extrude(0.6) translate([0, card[1]/2]) offset(4) square([card[0]*0.72 - 8, card[1] - 8], center = true);
      piece("print", "paper", red ? "#d8262c" : "#1f2126") translate([0, -0.6, 0]) rotate([90, 0, 0]) linear_extrude(0.4) { translate([-card[0]*0.24, card[1]*0.8]) text(faces[n % 12], size = 11, halign = "center"); }
      piece("print", "paper", red ? "#d8262c" : "#1f2126") translate([0, -0.6, 0]) rotate([90, 0, 0]) linear_extrude(0.4) translate([0, card[1]*0.5]) scale(1.3) suit(1);
    } }
}
