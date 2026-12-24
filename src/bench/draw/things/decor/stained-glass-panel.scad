// Stained glass panel
// also: stained glass window, suncatcher, leaded glass, glass flower panel
// Pieces of coloured glass held together by dark metal strips, in a round frame. Hang it in a window and the sun throws the colours into the room.
place("hung");
across = 320;     // how wide the panel is
petals = 8;       // how many petals there are
heart = 62;       // how wide the middle is
lead = 5;         // how wide the metal strips are
panes = 16;       // how many panes there are round the edge
glass = 4;        // how thick the glass is
R = across/2; h = heart/2; q = R*0.74; n = petals; reds = ["#e3252b", "#f58a1f"]; o = lead/2;
module petal() { L = q - h; w = min(tan(180/n)*(h + L*0.55)*0.95, L*0.5); k = (L*L/4 + w*w)/(2*w); translate([h + L/2, 0]) intersection() { translate([0, k - w]) circle(r = k); translate([0, w - k]) circle(r = k); } }
module slice(a, r) polygon([[0, 0], for (i = [0 : 4]) 1.2*r*[cos(a*(i/4 - 0.5)), sin(a*(i/4 - 0.5))]]);
module cell(kind) offset(-o) if (kind == 0) circle(r = h); else if (kind == 1) petal(); else if (kind == 2) difference() { rotate(180/n) slice(360/n, q); circle(r = (h + q)/2); petal(); rotate(360/n) petal(); difference() { circle(r = 3*q); circle(r = q); } } else intersection() { slice(360/panes, R); difference() { circle(r = R - 4); circle(r = q); } }
rotate([90, 0, 0]) translate([0, 0, -glass/2]) {
  piece("middle glass", "glass", "#ffcf1f") linear_extrude(glass) cell(0);
  for (i = [0 : n - 1]) rotate(i*360/n) { piece("petal glass", "glass", reds[i % 2]) linear_extrude(glass) cell(1); piece("blue glass", "glass", "#1f6fd0") linear_extrude(glass) cell(2); }
  for (i = [0 : panes - 1]) rotate((i + 0.5)*360/panes) piece("edge glass", "glass", i % 2 == 0 ? "#2a9d4a" : "#7ecb5f") linear_extrude(glass) cell(3);
  piece("metal strips", "bought", "#3b3f45") translate([0, 0, -1]) linear_extrude(glass + 2) difference() { circle(r = R - 2); cell(0); for (i = [0 : n - 1]) rotate(i*360/n) { cell(1); cell(2); } for (i = [0 : panes - 1]) rotate((i + 0.5)*360/panes) cell(3); }
  piece("rim", "bought", "#5a4632") translate([0, 0, -3.5]) linear_extrude(glass + 7) difference() { circle(r = R + 3); circle(r = R - 2); }
  for (s = [-1, 1]) { a = 90 - s*32; piece("ring", "bought", "#8b7a4a") translate([(R + 9)*cos(a), (R + 9)*sin(a), glass/2]) rotate_extrude() translate([6, 0]) circle(d = 3); }
  for (s = [-1, 1]) { a = 90 - s*32; p = [(R + 14)*cos(a), (R + 14)*sin(a)]; piece("chain", "bought", "#8b7a4a") translate([0, 0, glass/2]) hull() { translate(p) sphere(d = 3.4); translate([0, R + 95]) sphere(d = 3.4); } }
  piece("top ring", "bought", "#8b7a4a") translate([0, R + 104, glass/2]) rotate_extrude() translate([10, 0]) circle(d = 4);
}
