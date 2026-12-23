import { afterEach, describe, expect, it, vi } from "vitest";
import { searchWeb } from "../src/agent/research";

const wiki = (search: unknown[]) => Response.json({ query: { search } });
const papers = (items: unknown[]) => Response.json({ message: { items } });
const article = { title: "Solar &amp; wind", pageid: 42, snippet: '<span>Sun</span>  power' };
const paper = { title: ["Solar cells"], DOI: "10.1234/abc.1", abstract: "<jats:p>Light</jats:p>" };
const pending = (_url: string, { signal }: { signal: AbortSignal }) => new Promise<Response>((_, reject) => {
  signal.addEventListener("abort", () => reject(signal.reason));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("Pi research providers", () => {
  it("filters standards and includes publisher metadata", async () => {
    const fetch = vi.fn().mockResolvedValue(papers([{ ...paper, publisher: "BSI" }]));
    vi.stubGlobal("fetch", fetch);
    const hits = await searchWeb("robot safety", undefined, "search_standards");
    expect(new URL(fetch.mock.calls[0][0]).searchParams.get("filter")).toBe("type:standard");
    expect(hits[0].snippet).toContain("BSI");
  });

  it("restricts maker links to each publication and strips markup", async () => {
    const post = (link: string) => ({ link, title: { rendered: "Maker&#8217;s guide" }, excerpt: { rendered: "<p>Build</p>" } });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(Response.json([post("https://hackaday.com/test"), post("https://hackaday.com.example/")]))
      .mockResolvedValueOnce(Response.json([post("https://makezine.com/test")])));
    const hits = await searchWeb("solar", undefined, "search_projects");
    expect(hits.map(h => h.url)).toEqual(["https://hackaday.com/test", "https://makezine.com/test"]);
    expect(hits[0]).toMatchObject({ title: "Maker’s guide", snippet: "Build" });
  });

  it("rejects unsafe web links and preserves attribution", async () => {
    const results = ["javascript:alert(1)", "https://example.org/solar"].map(url => ({ url, title: "Solar", description: "Cells" }));
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(Response.json({ results })).mockResolvedValueOnce(wiki([])).mockResolvedValueOnce(papers([])));
    const hits = await searchWeb("solar", undefined, "web_search");
    expect(hits).toHaveLength(1);
    expect(hits[0].title).toContain("Marginalia");
    expect(hits[0].url).toBe("https://example.org/solar");
  });
});

describe("searchWeb", () => {
  it("uses only anonymous API requests and builds links from validated IDs", async () => {
    const fetch = vi.fn()
      .mockResolvedValueOnce(wiki([article, { ...article, pageid: "//evil.example" }]))
      .mockResolvedValueOnce(papers([{ ...paper, URL: "javascript:alert(1)" }, { ...paper, DOI: "10.1234/../bad" }]));
    vi.stubGlobal("fetch", fetch);
    expect(await searchWeb("solar & wind")).toEqual([
      { title: "Solar & wind", url: "https://en.wikipedia.org/?curid=42", snippet: "Sun power" },
      { title: "Solar cells", url: "https://doi.org/10.1234/abc.1", snippet: "Light" },
    ]);
    expect(fetch).toHaveBeenCalledTimes(2);
    const urls = fetch.mock.calls.map(([url, options]) => {
      expect(options).toMatchObject({ credentials: "omit", referrerPolicy: "no-referrer", redirect: "error" });
      return new URL(url);
    });
    expect(urls.map(url => url.origin)).toEqual(["https://en.wikipedia.org", "https://api.crossref.org"]);
    expect(urls[0].searchParams.get("srsearch")).toBe("solar & wind");
    expect(urls[1].searchParams.get("query.bibliographic")).toBe("solar & wind");
  });

  it("bounds the query and results even when one source fails", async () => {
    const fetch = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(papers(
      Array.from({ length: 20 }, () => ({ ...paper, title: ["x".repeat(500)], abstract: "y".repeat(900) })),
    ));
    vi.stubGlobal("fetch", fetch);
    const hits = await searchWeb("x".repeat(900));
    expect(new URL(fetch.mock.calls[0][0]).searchParams.get("srsearch")).toHaveLength(256);
    expect(hits).toHaveLength(3);
    expect(hits[0].title).toHaveLength(180);
    expect(hits[0].snippet).toHaveLength(400);
  });

  it("distinguishes no matches from unavailable services", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(wiki([])).mockResolvedValueOnce(papers([]))
      .mockResolvedValueOnce(Response.json({ error: {} })).mockResolvedValueOnce(new Response(null, { status: 429 })));
    expect(await searchWeb("solar")).toEqual([]);
    await expect(searchWeb("solar")).rejects.toThrow("unavailable");
  });

  it("makes no requests for blank or cancelled searches", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    expect(await searchWeb("  ")).toEqual([]);
    await expect(searchWeb("solar", AbortSignal.abort())).rejects.toMatchObject({ name: "AbortError" });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("propagates caller cancellation to both sources", async () => {
    vi.stubGlobal("fetch", pending);
    const controller = new AbortController();
    const result = searchWeb("solar", controller.signal);
    controller.abort();
    await expect(result).rejects.toMatchObject({ name: "AbortError" });
  });

  it("keeps completed results at the deadline", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", vi.fn(pending).mockResolvedValueOnce(wiki([article])));
    const result = searchWeb("solar");
    await vi.advanceTimersByTimeAsync(8000);
    expect(await result).toHaveLength(1);
    expect(vi.getTimerCount()).toBe(0);
  });
});
