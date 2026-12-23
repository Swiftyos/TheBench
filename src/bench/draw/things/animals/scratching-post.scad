// Cat scratching post
// also: scratching post, cat scratcher, cat scratch pole, sisal post
// A post wound with rough rope on a heavy base, tall enough for a cat to stretch right up. A ball hangs from the arm.
place("floor");
height = 700;     // how high the post is
base = 420;       // how wide the base is
post = 69;        // how thick the wood inside is
rope = 8;         // how thick the rope is
board = 27;       // how thick the base is
arm = 170;        // how far the arm reaches
d = post*1.0; n = round((height - 60)/rope/1.6); h = height - 60;
piece("base", "wood", "#7a5a3c") linear_extrude(board) offset(40) square(base - 80, center = true);
piece("carpet", "felt", "#8fb0a9") translate([0, 0, board]) linear_extrude(4) difference() { offset(34) square(base - 80, center = true); circle(d = d); }
piece("post", "wood", "#c79a63") translate([0, 0, board]) cylinder(d = d, h = height - board);
piece("rope", "rope", "#d8b987") translate([0, 0, board + 4]) rotate_extrude() polygon(concat([[d/2, 0]], [for (i = [0 : 2*n]) [d/2 + (i % 2 == 0 ? rope*0.62 : rope), i*(h - board)/2/n]], [[d/2, h - board]]));
piece("top", "wood", "#7a5a3c") translate([0, 0, height]) { cylinder(d = 150, h = 18); }
piece("arm", "wood", "#7a5a3c") translate([0, 0, height + 18]) linear_extrude(18) hull() { circle(d = 90); translate([arm, 0]) circle(d = 40); }
piece("cord", "rope", "#f4efe2") translate([arm, 0, height - 150]) cylinder(d = 4, h = 178);
piece("ball", "felt", "#d9534f") translate([arm, 0, height - 175]) sphere(d = 60, $fn = 20);
