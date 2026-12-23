// Small programs for the two processors. Each says what it does, so the listing can be read beside the lights.
import { riscv, simple, type Program } from "./asm";
import type { Core } from "./cpu";

/** Prints the number in a0, then the letters at a1, on RISC-V. */
const PRINT = `
number: la   t0, tens         # print a0 by taking away tens of thousands, thousands and so on
        li   t3, 0            # have we printed a digit yet
digit:  lw   t1, 0(t0)
        beqz t1, words
        li   t2, 48           # the letter 0
take:   bltu a0, t1, taken
        sub  a0, a0, t1
        addi t2, t2, 1
        li   t3, 1
        j    take
taken:  li   t4, 1
        beq  t1, t4, put      # the last digit always shows
        beqz t3, skip
put:    lw   t4, 12(s0)       # wait for the serial port
        andi t4, t4, 1
        bnez t4, put
        sw   t2, 8(s0)
skip:   addi t0, t0, 4
        j    digit
words:  lbu  t2, 0(a1)        # print letters until a 0
        beqz t2, back
busy:   lw   t4, 12(s0)
        andi t4, t4, 1
        bnez t4, busy
        sw   t2, 8(s0)
        addi a1, a1, 1
        j    words
back:   ret
tens:   .word 1000000000, 100000000, 10000000, 1000000, 100000, 10000, 1000, 100, 10, 1, 0
`;
/** The same for the easy processor: the number is in r0, the letters at r1. */
const SHOW = `
number: set  r2, tens         ; print r0 by taking away tens of thousands, thousands and so on
        li   r3, 0            ; have we printed a digit yet
digit:  ld   r4, [r2]
        bz   r4, words
        set  r7, 48           ; the letter 0
take:   lt   r5, r0, r4
        bnz  r5, taken
        sub  r0, r0, r4
        addi r7, r7, 1
        li   r3, 1
        bnz  r4, take
taken:  addi r4, r4, -1
        bz   r4, put          ; the last digit always shows
        bz   r3, skip
put:    set  r5, 0xff00
        ld   r4, [r5 + 3]     ; wait for the serial port
        shr  r5, r4
        shl  r5, r5
        sub  r4, r4, r5
        bnz  r4, put
        set  r5, 0xff00
        st   r7, [r5 + 2]
skip:   addi r2, r2, 1
        bnz  r2, digit
words:  ld   r7, [r1]         ; print letters until a 0
        bz   r7, back
        set  r5, 0xff00
busy:   ld   r4, [r5 + 3]
        shr  r3, r4
        shl  r3, r3
        sub  r4, r4, r3
        bnz  r4, busy
        st   r7, [r5 + 2]
        addi r1, r1, 1
        bnz  r1, words
back:   jr   r6
tens:   .word 10000, 1000, 100, 10, 1, 0
`;
export type Job = "hello" | "fib" | "sort" | "blink";
export const JOBS: Record<Job, { name: string; says: string; code: Record<Core, string> }> = {
  hello: { name: "Hello", says: "prints a line on the serial port", code: {
    rv32: `# Says hello on the serial port, 115200 baud.
        li   s0, 0x10000000   # where the devices are
        la   a1, text
        call words
        ecall                 # stop
text:   .string "HELLO FROM A CHIP YOU MADE\\r\\n"
${PRINT}`, easy: `; Says hello on the serial port, 115200 baud.
        set  r1, text
        jal  r6, words
        halt
text:   .string "HELLO FROM A CHIP YOU MADE\\r\\n"
${SHOW}` } },
  fib: { name: "Fibonacci", says: "prints numbers, each the sum of the two before", code: {
    rv32: `# Each number is the sum of the two before it.
        li   s0, 0x10000000   # where the devices are
        li   s1, 0
        li   s2, 1
        li   s3, 48           # how many: the 47th still fits in 32 bits
next:   mv   a0, s1
        la   a1, line
        call number
        sw   s1, 0(s0)        # show the low bits on the lights
        add  t0, s1, s2
        mv   s1, s2
        mv   s2, t0
        addi s3, s3, -1
        bnez s3, next
        ecall                 # stop
line:   .string "\\r\\n"
${PRINT}`, easy: `; Each number is the sum of the two before it.
next:   set  r1, first
        ld   r0, [r1]
        set  r5, 0xff00
        st   r0, [r5]         ; show the low bits on the lights
        set  r1, line
        jal  r6, number
        set  r1, first
        ld   r2, [r1]
        ld   r3, [r1 + 1]
        add  r2, r2, r3
        st   r3, [r1]
        st   r2, [r1 + 1]
        ld   r0, [r1 + 2]     ; one fewer to go
        addi r0, r0, -1
        st   r0, [r1 + 2]
        bnz  r0, next
        halt
first:  .word 0, 1            ; the two numbers
        .word 24              ; how many are left: the 23rd still fits
line:   .string "\\r\\n"
${SHOW}` } },
  sort: { name: "Sorting", says: "puts twelve numbers in order and prints them", code: {
    rv32: `# Insertion sort: lift each number out and slide the bigger ones up.
        li   s0, 0x10000000   # where the devices are
        call list
        la   s1, data         # where the numbers start
        li   s2, 1            # the one being placed
        li   s3, 12
each:   slli t0, s2, 2
        add  t0, t0, s1
        lw   t1, 0(t0)        # lift it out
slide:  beq  t0, s1, drop
        lw   t2, -4(t0)
        bge  t1, t2, drop
        sw   t2, 0(t0)        # the one before is bigger, so it moves up
        addi t0, t0, -4
        j    slide
drop:   sw   t1, 0(t0)
        addi s2, s2, 1
        blt  s2, s3, each
        call list
        ecall                 # stop
list:   mv   s7, ra           # print all twelve on a line
        la   s4, data
        li   s5, 12
show:   lw   a0, 0(s4)
        la   a1, gap
        call number
        addi s4, s4, 4
        addi s5, s5, -1
        bnez s5, show
        la   a1, line
        call words
        jr   s7
gap:    .string " "
line:   .string "\\r\\n"
data:   .word 170, 45, 75, 90, 802, 24, 2, 66, 5000, 31, 7, 311
${PRINT}`, easy: `; Bubble sort: go along swapping neighbours until nothing moves.
        jal  r6, list
again:  set  r1, data
        li   r2, 11           ; pairs to look at
        li   r7, 0            ; did anything move
pair:   ld   r3, [r1]
        ld   r4, [r1 + 1]
        lt   r5, r4, r3
        bz   r5, fine
        st   r4, [r1]         ; the wrong way round, so swap them
        st   r3, [r1 + 1]
        li   r7, 1
fine:   addi r1, r1, 1
        addi r2, r2, -1
        bnz  r2, pair
        bnz  r7, again
        jal  r6, list
        halt
list:   set  r1, home         ; print all twelve on a line
        st   r6, [r1]
        set  r0, data
        st   r0, [r1 + 1]
        li   r0, 12
        st   r0, [r1 + 2]
show:   set  r1, home
        ld   r0, [r1 + 1]
        addi r2, r0, 1
        st   r2, [r1 + 1]
        ld   r0, [r0]
        set  r1, gap
        jal  r6, number
        set  r1, home
        ld   r0, [r1 + 2]
        addi r0, r0, -1
        st   r0, [r1 + 2]
        bnz  r0, show
        set  r1, line
        jal  r6, words
        set  r1, home
        ld   r6, [r1]
        jr   r6
home:   .word 0, 0, 0
gap:    .string " "
line:   .string "\\r\\n"
data:   .word 170, 45, 75, 90, 802, 24, 2, 66, 5000, 31, 7, 311
${SHOW}` } },
  blink: { name: "Running light", says: "one light runs up and down the row; hold a button and it hurries", code: {
    rv32: `# One light runs up and down the row. Hold any button and it hurries.
        .equ LAST, 128        # the light at the far end
        li   s0, 0x10000000   # where the devices are
        li   s1, 1            # the light that is on
        li   s2, 0            # 0 going up, 1 going down
loop:   sw   s1, 0(s0)
        li   t2, 80           # thousandths of a second to wait
        lw   t0, 4(s0)        # buttons
        beqz t0, calm
        li   t2, 25
calm:   lw   t0, 16(s0)       # the time now
rest:   lw   t1, 16(s0)
        sub  t1, t1, t0
        slli t1, t1, 16       # the clock is 16 bits, so drop the rest
        srli t1, t1, 16
        bltu t1, t2, rest
        bnez s2, down
        slli s1, s1, 1
        li   t0, LAST
        blt  s1, t0, loop
        li   s2, 1
        j    loop
down:   srli s1, s1, 1
        li   t0, 1
        bne  s1, t0, loop
        li   s2, 0
        j    loop
`, easy: `; One light runs up and down the row. Hold any button and it hurries.
        .equ LAST, 128        ; the light at the far end
        set  r5, 0xff00       ; where the devices are
        li   r0, 1            ; the light that is on
        li   r7, 0            ; 0 going up, 1 going down
loop:   st   r0, [r5]
        li   r2, 80           ; thousandths of a second to wait
        ld   r1, [r5 + 1]     ; buttons
        bz   r1, calm
        li   r2, 25
calm:   ld   r1, [r5 + 4]     ; the time now
rest:   ld   r3, [r5 + 4]
        sub  r3, r3, r1
        lt   r3, r3, r2
        bnz  r3, rest
        bnz  r7, down
        shl  r0, r0
        li   r1, LAST
        sub  r1, r0, r1
        bnz  r1, loop
        li   r7, 1
        bnz  r5, loop
down:   shr  r0, r0
        addi r1, r0, -1
        bnz  r1, loop
        li   r7, 0
        bnz  r5, loop
` } },
};
export const compile = (core: Core, code: string): Program => (core === "rv32" ? riscv : simple)(code);
