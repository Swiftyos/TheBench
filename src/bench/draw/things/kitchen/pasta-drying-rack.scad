// Pasta drying rack
// also: pasta rack, noodle drying rack, spaghetti rack, pasta tree
// Fresh pasta hangs over wooden arms until it is dry. The arms pull out of the post, so that the rack fits in a drawer.
place("desk");
height = 340;     // how high it is
arms = 8;         // how many arms there are
reach = 180;      // how long the arms are
base = 200;       // how wide the base is
post = 40;        // how thick the post is
hang = 190;       // how long the pasta is
z = height - 26; r = post/2;
piece("base", "hardwood", "#7a4326") rotate_extrude() polygon([[0, 0], [base/2 - 4, 0], [base/2, 4], [base/2, 14], [base/2 - 8, 20], [0, 20]]);
piece("post", "hardwood", "#c08a50") rotate_extrude() { translate([0, 12]) polygon([[0, 0], [12, 0], [12, 8], [r, 8], [r, 18], [r*0.6, 28], [r*0.55, height*0.35], [r*0.75, height*0.6], [r, z - 44], [r, z + 6], [r*0.6, z + 14], [0, z + 16]]); }
for (i = [0 : arms - 1]) rotate(i*360/arms) translate([0, 0, z - i%2*20]) {
  piece("arm", "wood", "#e0b878") translate([r - 14, 0, 0]) rotate([0, 90, 0]) cylinder(d = 10, h = reach - r + 14);
  for (k = [0 : 3]) piece("pasta", "bought", "#f3d27c") translate([reach*(0.5 + k*0.14), 0, 0]) rotate([90, 0, 90]) linear_extrude(7, center = true) { long = hang*(0.86 + 0.14*((i*3 + k*5) % 4)/3) - i%2*10; difference() { circle(d = 14); circle(d = 10); translate([-10, -10]) square([20, 10]); } for (s = [-1, 1]) translate([s*6 - 1, -long]) square([2, long]); }
}
