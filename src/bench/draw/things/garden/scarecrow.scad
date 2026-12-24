// Scarecrow
// also: straw man, garden scarecrow, bird scarer
// Old clothes stuffed with straw, hung on a cross of two poles. Its loose sleeves and hat move in the wind and keep birds off the seeds.
place("ground");
height = 1650;    // how high the top of the hat is
arms = 1300;      // how far the arms reach
chest = 380;      // how wide the shirt is
head = 220;       // how big the head is
hat = 460;        // how wide the hat brim is
pole = 47;        // how thick the poles are
s = height/1650; zh = height - 190; za = zh - head*0.62; zb = za - 480*s; shirt = "#c8452f"; blue = "#3b5f8f"; straw = "#e3bd5a"; sack = "#d9b98a"; brown = "#8a5a34"; y0 = pole/2 + 11; r = chest/2;
module soft(a, b) hull() { translate(a[0]) scale(a[1]) sphere(d = 100, $fn = 12); translate(b[0]) scale(b[1]) sphere(d = 100, $fn = 12); }
module tuft(n, l, w) for (i = [0 : n - 1]) rotate(i*360/n) rotate([0, 16 + 12*(i % 3), 0]) cylinder(d1 = 9, d2 = 3, h = l*(0.8 + 0.2*(i % 2)), $fn = 5);
piece("post spike", "bought", "#3a3d40") difference() { translate([0, 0, 75]) cube([pole + 6, pole + 6, 150], center = true); translate([0, 0, 504]) cube([pole, pole, 1000], center = true); }
piece("pole", "wood", brown) translate([0, 0, (zh + 4)/2]) cube([pole, pole, zh - 4], center = true);
piece("cross pole", "wood", brown) translate([0, -y0, za - 40]) cube([arms, 22, pole], center = true);
module poles() { translate([0, 0, height/2]) cube([pole, pole, height*2], center = true); translate([0, -y0, za - 40]) cube([arms + 9, 22, pole], center = true); }
piece("shirt", "cloth", shirt) difference() { union() { hull() { translate([0, -8, za - 60]) scale([chest/100, 1.9, 1.2]) sphere(d = 100, $fn = 16); translate([0, -8, zb]) scale([chest/112, 1.9, 0.5]) sphere(d = 100, $fn = 16); }
    for (x = [-1, 1]) hull() { translate([x*r*0.6, -y0, za - 45]) rotate([0, 90, 0]) cylinder(d = 150, h = 10, center = true, $fn = 12); translate([x*(arms/2 - 130), -y0, za - 60]) rotate([0, 90, 0]) cylinder(d = 130, h = 10, center = true, $fn = 12); } } poles(); }
piece("patch", "cloth", "#f2c230") translate([-r*0.45, -108, zb + 190*s]) rotate([92, 0, 0]) linear_extrude(12, center = true) square([80, 80], center = true);
for (x = [-1, 1]) { piece("straw hand", "bought", straw) difference() { translate([x*(arms/2 - 128), -y0, za - 60]) rotate([0, x*90, 0]) tuft(12, 190); poles(); }
  piece("trouser leg", "cloth", blue) difference() { hull() { translate([x*r*0.42, -6, zb - 10]) scale([1, 1, 0.4]) cylinder(d = chest*0.52, h = 60, center = true, $fn = 14); translate([x*r*0.55, -6, 330*s]) cylinder(d = chest*0.42, h = 10, center = true, $fn = 14); } translate([0, 0, 500]) cube([pole, pole, 3000], center = true); }
  piece("straw foot", "bought", straw) translate([x*r*0.55, -6, 334*s]) rotate([180, 0, 0]) tuft(12, 150); piece("button eye", "bought", "#2b2d30") translate([x*head*0.2, -head*0.46, zh + head*0.1]) rotate([90, 0, 0]) cylinder(d = 26, h = 14, center = true); }
piece("rope belt", "rope", straw) translate([0, -8, zb + 6]) scale([chest/112, 1.9, 1]) rotate_extrude($fn = 20) translate([47, 0]) circle(d = 14);
piece("sack head", "cloth", sack) difference() { translate([0, 0, zh]) scale([1, 1, 1.12]) sphere(d = head, $fn = 20); translate([0, 0, zh - head]) cube([pole, pole, head*2], center = true); }
piece("nose", "felt", "#ee8a2a") translate([0, -head*0.44, zh - head*0.06]) rotate([90, 0, 0]) cylinder(d1 = 40, d2 = 6, h = 74, $fn = 12);
piece("stitched mouth", "bought", "#2b2d30") translate([0, -head*0.33, zh - head*0.26]) rotate([90, 0, 0]) linear_extrude(head*0.13) difference() { circle(d = head*0.5); translate([0, 12]) circle(d = head*0.53); }
translate([0, 0, zh + head*0.34]) rotate([-6, 5, 0]) { piece("straw hat", "bought", straw) difference() { union() { cylinder(d1 = hat, d2 = hat*0.94, h = 12, $fn = 28); cylinder(d1 = head*1.12, d2 = head*0.8, h = 125, $fn = 24); } translate([0, 0, -head*0.34]) scale([1, 1, 1.12]) sphere(d = head, $fn = 20); } piece("hat band", "cloth", shirt) translate([0, 0, 12]) difference() { cylinder(d1 = head*1.12 + 5, d2 = head*1.02 + 5, h = 32, $fn = 24); translate([0, 0, -0.1]) cylinder(d1 = head*1.093, d2 = head*1.01, h = 34, $fn = 24); } }
