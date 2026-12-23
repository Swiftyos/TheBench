import { expect, it } from "vitest";
import { budget } from "../src/agent/planning";
import { validateArtifact } from "../src/agent/validate";
import { renderPage, pageTarget, processOverview } from "../src/agent/page";

it("keeps the request and latest result under the context budget", () => {
  const turns = budget([{ role: "system", content: "s".repeat(12000) }, { role: "user", content: "question" },
    { role: "assistant", content: "a".repeat(9000) }, { role: "user", content: "result".repeat(9000) }], 1);
  expect(turns.map(t => t.content).join("").length).toBeLessThanOrEqual(9400);
  expect(turns[1].content).toBe("question");
  expect(turns.at(-1)?.content).toMatch(/^result/);
});
it("requires explicit creation and a complete page", () => {
  expect(processOverview("Build a static HTML page about the engineering design process in guide.html")).toContain("<article>");
  expect(processOverview("Create a static HTML page in guide.html about wind turbines")).toBeUndefined();
  expect(pageTarget("Explain static HTML in example.html")).toBeUndefined();
  expect(pageTarget("Create static HTML in a.html and b.html")).toBeUndefined();
  expect(renderPage("Title\nA | First\nB | Last")).toContain("<h2>B</h2>");
  expect(renderPage("Title\nA | First\nB |")).toBeUndefined();
});
it("checks format before saving", () => {
  validateArtifact("data.csv", 'a,b\n"one,two",three');
  validateArtifact("data.json", '{"a": 1}');
  expect(() => validateArtifact("broken.json", "{")).toThrow();
  expect(() => validateArtifact("broken.csv", "a,b\n1")).toThrow();
  expect(() => validateArtifact("broken.html", "<html><body>Incomplete")).toThrow();
  expect(() => validateArtifact("bad.html", "<script>alert(1)</script><p>Test</p>")).toThrow();
});

it("accepts named pages, fenced HTML and structured responses but rejects scripts", () => {
  expect(pageTarget("Save that as concepts.html")).toBe("concepts.html");
  expect(pageTarget("Create ../private.html")).toBeUndefined();
  expect(renderPage("~~~html\n<h1>Drive</h1><p>Belts</p>\n~~~")).toContain("<style>");
  expect(renderPage('<p onclick="bad()">Unsafe</p>')).toBeUndefined();
  expect(renderPage('{"title":"Drive","sections":[{"heading":"Belt","body":"Cheap & quiet"}]}')).toContain("Cheap &amp; quiet");
  expect(renderPage("# Drives\n## Belts\nCheck tension.")).toContain("<h2>Belts</h2>");
});
