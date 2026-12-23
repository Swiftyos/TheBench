// Pull-up bar
// also: chin-up bar, pullup bar, exercise bar, gym bar, calisthenics bar
// A steel tube across two strong posts, high enough to hang from. The long feet and the braces stop it rocking.
place("outside");
width = 1300;     // how wide it is
height = 2250;    // how high the bar is
foot = 1400;      // how long the feet are
post = 100;       // how thick the posts are
tube = 40;        // how thick the bar is
brace = 520;      // how far up the braces reach
step = 450;       // how high the step is
holds(110, "a person", "bar");
X = (width - post)/2; f = "#a9743f";
module side(t) rotate([90, 0, 90]) linear_extrude(t, center = true) children();
for (s = [-1, 1]) {
  piece("foot", "wood", f) translate([s*X, 0, 50]) cube([post, foot, 100], center = true);
  piece("post", "wood", "#c08a50") translate([s*X, 0, 100 + (height + 165)/2]) cube([post, post, height + 165], center = true);
  for (y = [-1, 1]) piece("brace", "wood", f) translate([s*X, 0, 0]) side(75) polygon([[y*post/2, 100 + brace], [y*post/2, 100 + brace - 110], [y*(post/2 + brace - 110), 100], [y*(post/2 + brace), 100]]);
  piece("bar cap", "bought", "#2b2d30") translate([s*(width/2 + 5), 0, height]) rotate([0, 90, 0]) cylinder(d = tube + 26, h = 10, center = true);
}
piece("bar", "steel", "#3a3d40") translate([-width/2, 0, height]) rotate([0, 90, 0]) difference() { cylinder(d = tube, h = width); translate([0, 0, -1]) cylinder(d = tube - 6, h = width + 2); }
for (s = [-1, 1]) piece("foam grip", "bought", "#d9412f") translate([s*width*0.2 - 65, 0, height]) rotate([0, 90, 0]) difference() { cylinder(d = tube + 8, h = 130); translate([0, 0, -1]) cylinder(d = tube, h = 140); }
piece("low bar", "wood", f) translate([0, 0, 50]) cube([width - 2*post, 100, 100], center = true);
piece("top beam", "wood", f) translate([0, 0, height + 212]) cube([width - 2*post, 75, 100], center = true);
piece("step", "wood", "#e2c08d") translate([-X, -post/2 - 100, step]) cube([post + 94, 200, 47], center = true);
for (x = [-1, 1]) piece("step bracket", "wood", f) translate([-X + x*(post/2 + 23.5), 0, 0]) side(47) polygon([[post/2, step - 23.5], [-post/2 - 180, step - 23.5], [-post/2 - 180, step - 45], [-post/2, step - 170], [post/2, step - 170]]);
