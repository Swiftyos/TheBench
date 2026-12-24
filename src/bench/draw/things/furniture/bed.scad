// Bed
// also: bed frame, double bed, platform bed, slatted bed
// A double bed: slats lie across two long rails and a beam down the middle, between a tall headboard and a low foot.
place("floor");
width = 1400;        // how wide the mattress is
length = 2000;       // how long the mattress is
height = 320;        // how high the slats are
headboard = 1050;    // how high the headboard is
slats = 16;          // how many slats there are
post = 69;           // how thick the posts are
mattress = 200;      // how thick the mattress is
holds(220, "two people", "slat");
rail = 27; tall = 150; w = width + 20; l = length + 30; slat_t = 20; top = height; hx = w/2 + rail/2; yh = l/2 + 16; panel = headboard - top - 60;
for (s = [-1, 1]) piece("side rail", "wood", "#c08a4d") translate([s*hx, 0, top - 10]) cube([rail, l, tall], center = true);
for (s = [-1, 1]) piece("slat ledge", "wood", "#e2c08d") translate([s*(w/2 - 14), 0, top - slat_t - 16]) cube([28, l, 32], center = true);
for (s = [-1, 1]) piece("head post", "wood", "#8f5a30") translate([s*(hx + rail/2 - post/2 + 10), yh + 16, 0]) linear_extrude(headboard) offset(6) square(post - 12, center = true);
for (s = [-1, 1]) piece("foot post", "wood", "#8f5a30") translate([s*(hx + rail/2 - post/2 + 10), -yh - 16, 0]) linear_extrude(top + 130) offset(6) square(post - 12, center = true);
in = 2*(hx + rail/2 + 10 - post);
for (i = [0 : 4]) piece("headboard panel", "wood", i % 2 ? "#d9a866" : "#cf9d5d") translate([(i - 2)*in/5, yh + 16, top + 30 + panel/2]) cube([in/5, 22, panel], center = true);
piece("headboard cap", "wood", "#8f5a30") translate([0, yh + 16, headboard + 14]) cube([2*hx + rail + 50, post + 24, 28], center = true);
piece("headboard rail", "wood", "#8f5a30") translate([0, yh + 16, top - 20]) cube([in, 32, 100], center = true);
piece("footboard", "wood", "#c08a4d") translate([0, -yh - 16, top + 15]) cube([in, 32, 180], center = true);
piece("middle beam", "wood", "#c08a4d") translate([0, 0, top - slat_t - 45]) cube([45, l, 90], center = true);
for (y = [-0.3, 0.3]) piece("beam foot", "wood", "#8f5a30") translate([0, y*l, 0]) cylinder(d = 50, h = top - slat_t - 90);
for (i = [0 : slats - 1]) piece("slat", "wood", "#e2c08d") translate([0, (i - (slats - 1)/2)*(l - 90)/max(1, slats - 1), top - slat_t/2]) cube([w - 4, 80, slat_t], center = true);
piece("mattress", "foam", "#f4f1ea") translate([-width/2 + 30, -length/2 + 30, top]) linear_extrude(mattress) offset(30) square([width - 60, length - 60]);
for (s = [-1, 1]) piece("pillow", "foam", "#7fa6bf") translate([s*width*0.24, length/2 - 230, top + mattress + 54]) scale([1, 1, 0.36]) hull() { for (x = [-1, 1], y = [-1, 1]) translate([x*width*0.16, y*130, 0]) sphere(d = 80); scale([1.5, 1, 0.9]) sphere(d = 300); }
