import { expect, test } from "vitest";
import { drawPal, initial, parts, type Build } from "../src/palArt";

test("each Pal option changes the exported artwork", () => {
  for (const key of Object.keys(parts) as (keyof Build)[]) {
    const variants = parts[key].map((_, i) => drawPal({ ...initial, [key]: i }, "", ""));
    expect(new Set(variants).size).toBe(parts[key].length);
  }
});

test("slogans stay text and QR input is only rendered as modules", () => {
  const plain = drawPal(initial, "<logo> & pals", "");
  expect(plain).toContain("&lt;logo&gt; &amp; pals");
  expect(plain).not.toContain("translate(4 4)");
  const text = "https://example.org/stickers?name=Pal";
  const coded = drawPal(initial, "", text);
  expect(coded).toContain("translate(4 4)");
  expect(coded).not.toContain(text);
  expect(coded).not.toEqual(drawPal(initial, "", text + "2"));
});

test("Hidden QR preserves the slogan and chosen face", () => {
  const text = "https://example.org/pal";
  const hidden = drawPal(initial, "Hi", text);
  expect(hidden).toContain(">Hi</text>");
  expect(hidden).not.toEqual(drawPal({ ...initial, Face: 1 }, "Hi", text));
});
