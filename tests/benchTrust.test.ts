// What a model may do once the person has had their say.
import { beforeEach, expect, it, vi } from "vitest";
import { levelFor } from "../src/bench/studio/levels";
import { chosen, trust, trusted } from "../src/bench/studio/trust";

const small = { baseUrl: "http://127.0.0.1:9931/v1", model: "LFM3-1.7B" }, big = { baseUrl: "http://127.0.0.1:9931/v1", model: "Qwen4-35B-A3B" }, pen = { model: big.model, name: "Qwen4 35B", sees: true };
beforeEach(() => { const kept = new Map<string, string>(); vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) }); });
it("leaves things as the Bench found them until somebody says otherwise", () => { const d = { baseUrl: big.baseUrl, now: pen }; expect(chosen(big.model)).toBeUndefined(); expect(trusted(big, d)).toBe(d); });
it("never draws when it's guided, not even with a bigger one nearby", () => { trust(big, "guided"); expect(trusted(big, { baseUrl: big.baseUrl, now: pen, could: pen })).toEqual({ baseUrl: big.baseUrl }); });
it("lets any model draw when it's trusted with everything", () => { trust(small, "full"); expect(trusted(small, { baseUrl: small.baseUrl, could: pen }).now?.model).toBe(small.model); expect(trusted(small, { baseUrl: small.baseUrl, could: pen }).could).toBeUndefined(); });
it("lets go of the choice when it's what the Bench would pick", () => { const own = levelFor(big.model, big); expect(own).not.toBe("guided"); trust(big, "full"); trust(big, own); expect(chosen(big.model)).toBeUndefined(); });
it("keeps guided for a small one too, so a bigger one that's loaded next to it doesn't draw", () => { const d = { baseUrl: small.baseUrl, now: pen }; expect(trusted(small, d).now).toBe(pen); trust(small, "guided"); expect(chosen(small.model)).toBe("guided"); expect(trusted(small, d).now).toBeUndefined(); trust(small, "tuned"); expect(trusted(small, d).now).toBe(pen); });
it("reads what's kept as if anybody could have written it", () => { localStorage.setItem("bench.trust", "[1"); expect(chosen("x")).toBeUndefined(); localStorage.setItem("bench.trust", '{"x":"all"}'); expect(chosen("x")).toBeUndefined(); });
