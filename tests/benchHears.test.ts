// Words are heard where somebody says them, not where they happen to sit inside another word.
import { expect, it } from "vitest";
import { spoken } from "../src/bench/things/thing";
it.each([["a box using scrap wood", /sing/], ["a clock", /lock/], ["electronics on a strong frame", /tron/], ["a light switch for yourself", /witch|elf/], ["something recycled and complicated", /cycl(e)?|cat/], ["wire it all around during the design", /round|ring|sign/], ["headphones on a tripod", /phone|ipod/]])("doesn't hear it in %s", (ask, re) => { expect(spoken(ask, re)).toBeNull(); });
it.each([["it sings when you're using it", /sing/, "sing"], ["a lock for a clock", /lock/, "lock"], ["a stand for my iPhone", /phone/, "phone"], ["cut from plywood", /wood/, "wood"], ["a round ring", /ring/, "ring"], ["2 mm holes", /\d+ ?mm/, "2 mm"], ["a birdhouse", /house/, "house"]])("hears it in %s", (ask, re, word) => { expect(spoken(ask, re)).toBe(word); });
