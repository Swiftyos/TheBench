// Lumber rack
// also: timber rack, wood rack, plank rack, wood storage rack, lumber storage
// Arms reach out from tall posts on the wall to hold long planks. They slope up a little towards the front, so nothing slides off.
place("wall");
width = 1500;     // how wide it is
height = 1300;    // how high the posts are
posts = 3;        // how many posts there are
levels = 3;       // how many levels there are
arm = 340;        // how long the arms are
planks = 3;       // how many planks there are on each level
tilt = 4;         // how far the arms slope up, degrees
holds(120, "a stack of planks", "arm");
t = 44; deep = 69; g = 12; rail = 20; f = -rail - deep; low = 170; gap = (height - low - 250)/max(1, levels - 1); cols = ["#e2b877", "#a9713b", "#d9a866", "#8f5a30", "#f0d9a8"];
for (z = [55, height - 50]) piece("wall rail", "wood", "#c08a4d") translate([0, -rail/2, z]) cube([width, rail, 95], center = true);
for (i = [0 : posts - 1]) translate([(posts < 2 ? 0 : i/(posts - 1) - 0.5)*(width - 200), 0, 0]) {
  piece("post", "wood", "#3f7f8c") translate([0, -rail - deep/2, height/2]) cube([t, deep, height], center = true);
  for (k = [0 : levels - 1]) translate([0, f, low + k*gap]) {
    piece("arm", "wood", "#e07a3f") rotate([90, 0, -90]) linear_extrude(t, center = true) difference() { rotate(tilt) translate([-20, 0]) square([arm + 20, deep]); translate([-60, -20]) square([60, 200]); }
    for (s = [-1, 1]) piece("gusset", "plywood", "#e2c08d") translate([s*(t + g)/2, 0, 0]) rotate([90, 0, -90]) linear_extrude(g, center = true) polygon([[-deep, -95], [0, -95], [arm*0.55, arm*0.55*tan(tilt)], [arm*0.55, arm*0.55*tan(tilt) + deep*0.8], [0, deep*0.95], [-deep, deep*0.95]]);
  }
}
for (k = [0 : levels - 1]) translate([0, f, low + k*gap]) rotate([-tilt, 0, 0]) for (j = [0 : planks - 1]) { w = 95 + ((j + k) % 3)*18; piece("loose plank", "bought", cols[(j*2 + k) % 5]) translate([(j % 2 ? 1 : -1)*(30 + k*20), -66 - j*(arm - 90)/max(1, planks - 1)*0.92, deep/cos(0) + 13.5]) cube([width + 260 - j*120, min(w, (arm - 40)/planks), 27], center = true); }
