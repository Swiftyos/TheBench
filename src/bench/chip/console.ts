// A games console on one chip: the processor runs a game, tells the graphics part what to draw and the sound part what to play.
import { TILE } from "./gpu";
import { FINE } from "./scene";
import { note, pitch, tell } from "./sound";

const half = (w: number[]) => `        .half ${w.map((x) => "0x" + x.toString(16).padStart(4, "0")).join(", ")}, 0xffff\n        .align 2`;

/** Bricks, in RISC-V assembly. The game is worked out on 320 by 240 pixels. A big screen shows the bricks at twice the size, and the ball, the paddle and the score drawn finer. */
export function bricks(w: 320 | 640, rate: number): string {
  const T = tell(rate), big = w === 640, bass = "A2 - A2 E2 A2 - C3 - F2 - F2 C3 G2 - G2 B2".split(" "), tune = "E4 - A4 - C5 B4 A4 - F4 - A4 - G4 - B4 D5 E5 - C5 - A4 - E4 - F4 G4 A4 F4 G4 - - -".split(" "), row = (l: string[]) => l.map((n) => (n === "-" ? 0 : pitch(note(n), rate)));
  return `# Bricks. Left and right move the paddle; left alone for five seconds, it plays by itself.
        .equ DOTS,  ${big ? 2 : 1}          # dots to a pixel of the game
        .equ SHIFT, ${big ? 7 : 8}          # turns 1/256 of a pixel into dots
        .equ TILES, ${big ? "0x7800" : "0x7000"}     # draw the tile map${big ? ", twice the size" : ""}
        .equ BALL,  0x5000 + ${big ? FINE.ball : 24}
        .equ PADDLE, 0x5000 + ${big ? FINE.paddle : 25}
        .equ TOP,   ${big ? 4 : 0}          # how far down the score is
main:   li   s0, 0x10000000     # where the devices are
        la   a1, voices
        call play
new:    li   s6, 0              # score, in tens
        li   s7, 3              # balls
        li   s5, 148            # left end of the paddle
        li   s9, 300            # play by itself until a button is pressed
        call build
serve:  addi t0, s5, 8          # put the ball above the paddle; places are in 1/256 of a pixel
        slli s1, t0, 8
        li   s2, 200 * 256
        li   s3, 170            # speed to the right, and down
        li   s4, -440
loop:   lw   t0, 24(s0)         # wait for the next picture to start
        beq  t0, s10, loop
        lw   t1, 12(s0)         # and for room to send another
        andi t1, t1, 4
        beqz t1, loop
        mv   s10, t0
        call keys
        call move
        call draw
        call tune
        sw   s8, 0(s0)          # the lights count the bricks left
        beqz s8, clear
        li   t0, 236 * 256
        blt  s2, t0, loop
        la   a1, lost           # it fell past the paddle
        call play
        addi s7, s7, -1
        bnez s7, serve
        j    new
clear:  call build
        j    serve

keys:   lw   t0, 4(s0)          # bit 0 is left, bit 1 is right
        li   t1, 300
        beqz t0, alone
        li   s9, 0
        j    slide
alone:  bge  s9, t1, self
        addi s9, s9, 1
        ret
self:   srai t1, s1, 8          # nobody is playing, so follow the ball, aiming a little to one side
        andi t2, s6, 15
        add  t1, t1, t2
        addi t1, t1, -15
        li   t0, 1
        addi t2, s5, -2
        blt  t1, t2, slide
        li   t0, 2
        addi t2, s5, 2
        bgt  t1, t2, slide
        ret
slide:  andi t1, t0, 1
        beqz t1, right
        addi s5, s5, -3
right:  andi t1, t0, 2
        beqz t1, stay
        addi s5, s5, 3
stay:   li   t1, 8
        bge  s5, t1, inside
        mv   s5, t1
inside: li   t1, 288
        ble  s5, t1, ready
        mv   s5, t1
ready:  ret

move:   mv   gp, ra
        add  s1, s1, s3         # sideways first; look just ahead of the ball
        srai a0, s1, 8
        addi a0, a0, 1
        bltz s3, side
        addi a0, a0, 6
side:   srai a1, s2, 8
        addi a1, a1, 4
        call probe
        beqz a0, rise
        sub  s1, s1, s3
        neg  s3, s3
rise:   add  s2, s2, s4         # then up or down
        srai a1, s2, 8
        addi a1, a1, 1
        bltz s4, above
        addi a1, a1, 6
above:  srai a0, s1, 8
        addi a0, a0, 4
        call probe
        beqz a0, bat
        sub  s2, s2, s4
        neg  s4, s4
bat:    bltz s4, moved          # coming down on the paddle?
        srai t0, s2, 8
        li   t1, 212
        blt  t0, t1, moved
        li   t1, 218
        bge  t0, t1, moved
        srai t0, s1, 8
        sub  t0, t0, s5
        li   t1, -8
        ble  t0, t1, moved
        li   t1, 24
        bge  t0, t1, moved
        neg  s4, s4
        addi t0, t0, -8         # the further from the middle, the flatter it leaves
        slli s3, t0, 4
        slli t1, t0, 3
        add  s3, s3, t1
        la   a1, knock
        call play
moved:  jr   gp

probe:  srai a0, a0, 3          # what is at a0 across, a1 down? 0 if nothing; a brick is taken away
        srai a1, a1, 3
        slli a1, a1, 6
        add  a1, a1, a0
        la   t1, wall
        add  t1, t1, a1
        lbu  a0, 0(t1)
        beqz a0, empty
        li   t0, 22
        blt  a0, t0, brick
        la   a1, knock
        j    play
brick:  andi t0, a0, 1          # a brick is two tiles; step back to its left half
        sub  a1, a1, t0
        sub  t1, t1, t0
        sb   zero, 0(t1)
        sb   zero, 1(t1)
        li   t0, 0x9002         # clear both tiles on the screen
        sw   t0, 20(s0)
        li   t0, 0x800
        add  t0, t0, a1
        sw   t0, 20(s0)
        sw   zero, 20(s0)
        sw   zero, 20(s0)
        addi s8, s8, -1
        li   t0, 22             # 30 points for the top rows, then 20, then 10
        andi t1, a0, 30
        sub  t0, t0, t1
        srli t0, t0, 1
        add  s6, s6, t0
        la   a1, chirp
        j    play
empty:  ret

build:  la   a2, wall           # put every brick back: 64 tiles by 32, though only 40 by 30 show
        li   s8, 0
        li   a3, 0
across: li   t0, 0x9040
        sw   t0, 20(s0)
        slli t0, a3, 6
        li   t1, 0x800
        add  t0, t0, t1
        sw   t0, 20(s0)
        li   a4, 0
square: li   t3, 0
        beqz a3, put            # the score goes in the top row
        li   t0, 39
        bgt  a4, t0, put
        li   t3, 22             # stone round the edge
        beq  a4, t0, put
        beqz a4, put
        li   t0, 1
        beq  a3, t0, put
        li   t3, 0
        addi t0, a3, -5         # six rows of bricks
        li   t1, 6
        bgeu t0, t1, put
        addi t1, a4, -2         # eighteen to a row
        li   t2, 36
        bgeu t1, t2, put
        andi t3, t0, 6
        andi t1, a4, 1
        add  t3, t3, t1
        addi t3, t3, 16
        bnez t1, put
        addi s8, s8, 1
put:    sw   t3, 20(s0)
        sb   t3, 0(a2)
        addi a2, a2, 1
        addi a4, a4, 1
        li   t0, 64
        blt  a4, t0, square
        addi a3, a3, 1
        li   t0, 32
        blt  a3, t0, across
        ret

draw:   mv   gp, ra
        li   t0, 0x1080         # clear to black, then the bricks
        sw   t0, 20(s0)
        li   t0, TILES
        sw   t0, 20(s0)
        sw   zero, 20(s0)
        sw   zero, 20(s0)
        li   a0, PADDLE         # the paddle is three pieces
        slli a1, s5, 8 - SHIFT
        li   a2, 220 * DOTS
        li   a3, 3
paddle: call piece
        addi a3, a3, -1
        bnez a3, paddle
        li   a0, BALL           # the ball, to the nearest dot
        srai a1, s1, SHIFT
        srai a2, s2, SHIFT
        call piece
        li   a1, 304 * DOTS     # and one for each still to come
        li   a2, 0
        mv   a3, s7
spare:  li   a0, BALL
        call piece
        addi a1, a1, -18 * DOTS # each piece moves on 8 pixels
        addi a3, a3, -1
        bnez a3, spare
        li   t0, 0x690a         # eleven letters: SCORE and five digits
        sw   t0, 20(s0)
        li   t0, 8 * DOTS
        sw   t0, 20(s0)
        li   t0, TOP
        sw   t0, 20(s0)
        la   t3, score
        lhu  t0, 0(t3)
        sw   t0, 20(s0)
        lhu  t0, 2(t3)
        sw   t0, 20(s0)
        lhu  t0, 4(t3)
        sw   t0, 20(s0)
        mv   t4, s6             # four digits by taking away thousands, hundreds, tens and ones
        la   t5, tens
digit:  lhu  t1, 0(t5)
        li   t2, 48
take:   bltu t4, t1, taken
        sub  t4, t4, t1
        addi t2, t2, 1
        j    take
taken:  sb   t2, 6(t3)
        addi t3, t3, 1
        addi t5, t5, 2
        li   t0, 1
        bne  t1, t0, digit
        lhu  t0, 2(t3)
        sw   t0, 20(s0)
        lhu  t0, 4(t3)
        sw   t0, 20(s0)
        lhu  t0, 6(t3)
        sw   t0, 20(s0)
        li   t0, 0x8000         # show it
        sw   t0, 20(s0)
        jr   gp
${big ? `piece:  li   t0, 2              # draws four tiles from a0 up, as a square at a1 across and a2 down, and moves a0 and a1 on
pair:   sw   a0, 20(s0)
        sw   a1, 20(s0)
        sw   a2, 20(s0)
        addi a0, a0, 1
        addi a1, a1, 8
        sw   a0, 20(s0)
        sw   a1, 20(s0)
        sw   a2, 20(s0)
        addi a0, a0, 1
        addi a1, a1, -8
        addi a2, a2, 8
        addi t0, t0, -1
        bnez t0, pair
        addi a1, a1, 16
        addi a2, a2, -16
        ret` : `piece:  sw   a0, 20(s0)         # draws tile a0 at a1 across and a2 down, and moves a0 and a1 on
        sw   a1, 20(s0)
        sw   a2, 20(s0)
        addi a0, a0, 1
        addi a1, a1, 8
        ret`}

tune:   addi s11, s11, -1       # a step every eighth of a second
        bgtz s11, hush
        li   s11, 8
        li   a2, 2              # the bass is voice 2
        la   t0, bass
        andi t1, a6, 15
        slli t1, t1, 2
        add  t0, t0, t1
        lw   a5, 0(t0)
        mv   gp, ra
        call sing
        li   a2, 3              # and the tune is voice 3
        la   t0, song
        slli t1, a6, 2
        add  t0, t0, t1
        lw   a5, 0(t0)
        call sing
        addi a6, a6, 1
        andi a6, a6, 31
        jr   gp
sing:   beqz a5, hush           # strike voice a2 at pitch a5
        sw   a2, 64(s0)
        sw   a5, 68(s0)
        srli a5, a5, 12
        sw   a5, 72(s0)
        li   t0, 256 + 120
        sw   t0, 84(s0)
hush:   ret

play:   lhu  t0, 0(a1)          # sends a list of words to the sound part: register in the top four bits
        srli t1, t0, 12
        li   t2, 15
        beq  t1, t2, hush
        slli t1, t1, 2
        add  t1, t1, s0
        sw   t0, 64(t1)
        addi a1, a1, 2
        j    play

tens:   .half 1000, 100, 10, 1
score:  .byte 83, 67, 79, 82, 69, 32, 48, 48, 48, 48, 48, 32
voices:
${half([...T.voice(0), ...T.shape("pulse", 0.5), ...T.pace(0.006, 0.05, 0.05), ...T.hold(0), ...T.voice(1), ...T.shape("pulse", 0.25), ...T.pace(0.006, 0.12, 0.05), ...T.hold(0), ...T.voice(2), ...T.shape("saw"), ...T.pace(0.006, 0.2, 0.05), ...T.hold(0), ...T.voice(3), ...T.shape("triangle"), ...T.pace(0.01, 0.35, 0.05), ...T.hold(0), ...T.filter("low", 3200, 0.8)])}
knock:
${half([...T.voice(0), ...T.tone(note("A3")), ...T.strike(0.5)])}
chirp:
${half([...T.voice(1), ...T.tone(note("E6")), ...T.strike(0.7)])}
lost:
${half([...T.voice(0), ...T.tone(note("A1")), ...T.strike(1)])}
        .word 0
bass:   .word ${row(bass).join(", ")}
song:   .word ${row(tune).join(", ")}
wall:   .space ${TILE.across * TILE.down}
`;
}
