// Picket fence
// also: fence, garden fence, wooden fence, white fence, fence panel
// Pointed pickets on two rails between posts. The posts stand in metal sockets on spikes hammered into the ground, so the wood stays dry.
place("ground");
bay = 1800;       // how far apart the posts are
bays = 2;         // how many gaps there are between posts
height = 1000;    // how high the pickets are
picket = 75;      // how wide the pickets are
gap = 50;         // how big the gaps between the pickets are
thick = 22;       // how thick the pickets are
post = 100;       // how thick the posts are
n = floor((bay - post)/(picket + gap)); pitch = (bay - post)/n; tall = height + 70;
for (i = [0 : bays]) translate([(i - bays/2)*bay, 0, 0]) {
  piece("post", "wood", "#f4f1e8") translate([0, 0, 4 + tall/2]) cube([post, post, tall], center = true);
  piece("post cap", "wood", "#7fa7b8") translate([0, 0, tall + 4]) { linear_extrude(22) square(post + 24, center = true); translate([0, 0, 22]) linear_extrude(34, scale = 0.15) square(post + 4, center = true); }
  piece("post spike", "bought", "#5b6066") difference() { translate([0, 0, 75]) cube([post + 6, post + 6, 150], center = true); translate([0, 0, 4 + tall/2]) cube([post, post, tall], center = true); }
}
for (b = [0 : bays - 1]) translate([(b - (bays - 1)/2)*bay, 0, 0]) {
  for (z = [0.24, 0.76]) piece("rail", "wood", "#f4f1e8") translate([0, 0, height*z]) cube([bay - post, 47, 75], center = true);
  for (i = [0 : n - 1]) piece("picket", "wood", "#f4f1e8") translate([(i - (n - 1)/2)*pitch, -23.5 - thick/2, 0]) rotate([90, 0, 0]) linear_extrude(thick, center = true) polygon([[-picket/2, 60], [picket/2, 60], [picket/2, height - picket*0.6], [0, height], [-picket/2, height - picket*0.6]]);
}
