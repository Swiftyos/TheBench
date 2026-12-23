// Pergola
// also: garden pergola, patio cover, arbour, shade frame
// Four posts carry two pairs of beams, and rafters with shaped ends lie across them. Braces in the corners keep it from swaying.
place("outside");
width = 3200;     // how wide it is between the outsides of the posts
depth = 2600;     // how deep it is between the outsides of the posts
height = 2300;    // how high the beams are on top
post = 100;       // how thick the posts are
beam = 150;       // how high the beams are
rafters = 8;      // how many rafters there are
over = 350;       // how far the beams and rafters stick out past the posts
t = 47; brace = 500; under = height - beam;
module ended(l, h) translate([0, 0, 0]) rotate([90, 0, 0]) linear_extrude(t, center = true) polygon([[-l/2, h], [l/2, h], [l/2, h*0.62], [l/2 - h*0.35, h*0.5], [l/2 - h*0.75, 0], [-l/2 + h*0.75, 0], [-l/2 + h*0.35, h*0.5], [-l/2, h*0.62]]);
module brace_() rotate([90, 0, 0]) linear_extrude(t, center = true) polygon([[0, -brace], [0, -brace + 110], [brace - 110, 0], [brace, 0]]);
for (x = [-1, 1], y = [-1, 1]) translate([x*(width - post)/2, y*(depth - post)/2, 0]) {
  piece("post", "wood", "#a9713f") translate([0, 0, 40 + (height - 40)/2]) cube([post, post, height - 40], center = true);
  piece("post shoe", "bought", "#3a3d40") { translate([0, 0, 4]) cube([180, 180, 8], center = true); translate([0, 0, 24]) cube([60, 60, 32], center = true); for (s = [-1, 1]) translate([s*(post/2 + 3), 0, 84]) cube([6, 70, 152], center = true); translate([0, 0, 37]) cube([post + 12, 70, 6], center = true); }
  piece("brace", "wood", "#a9713f") rotate(x > 0 ? 180 : 0) translate([post/2, 0, under]) brace_();
}
for (y = [-1, 1], s = [-1, 1]) piece("beam", "wood", "#b98a57") translate([0, y*(depth - post)/2 + s*(post + t)/2, under]) ended(width + 2*over, beam);
for (i = [0 : rafters - 1]) piece("rafter", "wood", "#c79a63") translate([(i - (rafters - 1)/2)*(width + 2*over - 300)/(rafters - 1), 0, height]) rotate(90) ended(depth + 2*over, 150);
