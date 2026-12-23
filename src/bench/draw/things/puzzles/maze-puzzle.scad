// Maze puzzle
// also: marble maze, ball maze, labyrinth game, tilt maze
// Tilt the board and roll the steel ball from one corner to the red spot in the other, without letting it drop into a hole.
place("desk");
cell = 34;        // how wide the paths are
wall = 6;         // how thick the walls are
high = 15;        // how high the walls are
ball = 14;        // how big the ball is
frame = 18;       // how thick the frame is
n = 7; floor_ = 6; W = n*cell + wall;   // a square of 7 by 7 paths
across = [[0, 1, 2], [3, 1, 1], [5, 1, 2], [1, 2, 1], [4, 2, 2], [0, 3, 1], [2, 3, 2], [6, 3, 1], [1, 4, 1], [3, 4, 1], [5, 4, 1], [2, 5, 1], [4, 5, 2], [0, 6, 1], [3, 6, 1]];   // walls that run from left to right: where they start, and how long
along = [[1, 2, 1], [2, 0, 1], [2, 4, 1], [2, 5, 1], [3, 2, 1], [4, 0, 1], [4, 3, 1], [5, 1, 1], [5, 5, 2], [6, 1, 1], [6, 4, 1], [1, 4, 1], [3, 5, 1], [1, 6, 1]];     // and from front to back
holes = [[1, 1], [4, 2], [0, 4], [3, 3], [5, 5], [2, 6]];
module at(x, y) translate([x*cell - n*cell/2, y*cell - n*cell/2, 0]) children();
piece("floor", "plywood", "#e9d3a6") difference() { translate([-W/2, -W/2, 0]) cube([W, W, floor_]); for (h = holes) at(h[0] + 0.5, h[1] + 0.5) translate([0, 0, -1]) cylinder(d = ball*1.35, h = floor_ + 2); }
for (s = [-1, 1]) { piece("frame", "hardwood", "#8a4f26") translate([-W/2 - frame, s*(W + frame)/2 - frame/2, 0]) cube([W + 2*frame, frame, floor_ + high + 6]); piece("short frame", "hardwood", "#8a4f26") translate([s*(W + frame)/2 - frame/2, -W/2, 0]) cube([frame, W, floor_ + high + 6]); }
for (w = across) piece("wall", "plywood", "#2f7fd0") at(w[0], w[1]) translate([-wall/2, -wall/2, floor_]) cube([w[2]*cell + wall, wall, high]);
for (w = along) piece("wall", "plywood", "#2f7fd0") { a = w[1] == 0 ? 0 : wall; b = w[1] + w[2] == n ? 0 : wall; at(w[0], w[1]) translate([-wall/2, a - wall/2, floor_]) cube([wall, w[2]*cell + wall - a - b, high]); }   // these fit between the others
piece("steel ball", "bought", "#d5dade") at(0.5, 0.5) translate([0, 0, floor_ + ball/2]) sphere(d = ball);
piece("finish", "paper", "#d8342c") at(n - 0.5, n - 0.5) translate([0, 0, floor_]) cylinder(d = cell*0.66, h = 0.6);
