// Bookends
// also: book ends, book stopper, book support, a pair of bookends
// Two heavy L shapes. Each base slides under the first few books, so the books hold down what holds them up.
place("desk");
width = 110;      // how wide each bookend is
height = 170;     // how high each bookend is
foot = 120;       // how long the foot under the books is
board = 22;       // how thick the wood is
books = 7;        // how many books there are
slope = 60;       // how wide the brace is
holds(8, "a row of heavy books", "foot");
b = board; th = [34, 24, 42, 28, 36, 22, 30, 26, 38]; hs = [210, 190, 230, 205, 180, 220, 195]; cols = ["#d1495b", "#2e4057", "#edae49", "#66a182", "#8f5aa0", "#3a8fb7", "#e07a3f"];
function run(i) = i <= 0 ? 0 : run(i - 1) + th[(i - 1) % 9]; full = run(books); t = 3;
for (s = [-1, 1]) translate([s*full/2, 0, 0]) scale([s, 1, 1]) {
  piece("upright", "hardwood", "#a9713b") translate([b/2, 0, height/2]) rotate([90, 0, 90]) linear_extrude(b, center = true) intersection() { square([width, height], center = true); translate([0, -height*0.12]) scale([1, 1.25]) circle(d = height); }
  piece("brace", "hardwood", "#c98f52") translate([b, 0, 0]) rotate([90, 0, 0]) linear_extrude(b, center = true) difference() { square([slope, height*0.62]); translate([slope + 14, height*0.62 + 14]) scale([1, 1.6]) circle(r = slope*0.96); }
  piece("foot", "steel", "#33383d") translate([b/2 - min(foot, full/2 - 2)/2, 0, t/2]) cube([min(foot, full/2 - 2) + b, width - 16, t], center = true);
}
for (i = [0 : books - 1]) { w = th[i % 9]; h = hs[i % 7]; translate([-full/2 + run(i) + w/2, (h - 230)*-0.12, t]) { piece("loose book", "bought", cols[i % 7]) difference() { translate([0, 0, h/2]) cube([w - 0.3, h*0.7, h], center = true); translate([0, 4, h/2]) cube([w - 6, h*0.7 + 4 - 4, h + 2], center = true); }
  piece("pages", "bought", "#fbf7ea") translate([0, 1, h/2]) cube([w - 6.2, h*0.7 - 8, h - 8], center = true); piece("title band", "bought", "#f4e3b0") translate([0, -h*0.35 - 0.4, h*0.72]) cube([w*0.8, 0.8, h*0.14], center = true); } }
