import { diagnostic } from "./diagnostics";
type Result = { title: string; url: string; snippet: string; provider?: "Marginalia" };
const limit = 3;

// Wikipedia highlights and Crossref JATS are untrusted. Never parse them into a DOM.
function plain(value: unknown, length: number): string {
  if (typeof value !== "string") return "";
  return value.slice(0, 8192)
    .replace(/&lt;/gi, "<").replace(/&gt;/gi, ">")
    .replace(/<[^<>]*>/g, " ")
    .replace(/&#(\d{1,7});/g, (_, n) => +n <= 0x10ffff ? String.fromCodePoint(+n) : " ")
    .replace(/&quot;/gi, '"').replace(/&(?:apos|#39);/gi, "'").replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&")
    .replace(/[<>\p{Cc}\p{Cf}]/gu, " ").replace(/\s+/g, " ").trim().slice(0, length);
}

async function request(endpoint: string, params: Record<string, string>, signal: AbortSignal, headers?: HeadersInit) {
  const response = await fetch(endpoint + "?" + new URLSearchParams(params), {
    signal, headers, credentials: "omit", referrerPolicy: "no-referrer", redirect: "error",
  });
  if (!response.ok) throw new Error("Search request failed: HTTP " + response.status);
  return response.json();
}

async function wikipedia(query: string, signal: AbortSignal): Promise<Result[]> {
  const data = await request("https://en.wikipedia.org/w/api.php", {
    action: "query", list: "search", format: "json", origin: "*", srnamespace: "0",
    srlimit: String(limit), srprop: "snippet", srsearch: query,
  }, signal);
  const rows = data?.query?.search;
  if (!Array.isArray(rows)) throw new Error("Invalid Wikipedia response");
  return rows.slice(0, limit).flatMap(row => {
    const title = plain(row?.title, 180);
    if (!title || !Number.isSafeInteger(row.pageid) || row.pageid <= 0) return [];
    return [{ title, url: "https://en.wikipedia.org/?curid=" + row.pageid, snippet: plain(row.snippet, 400) }];
  });
}

async function crossref(query: string, signal: AbortSignal, standards = false): Promise<Result[]> {
  const data = await request("https://api.crossref.org/works", {
    "query.bibliographic": query, rows: String(limit), select: "DOI,title,abstract,container-title,issued,publisher",
    ...(standards ? { filter: "type:standard" } : {}),
  }, signal);
  const rows = data?.message?.items;
  if (!Array.isArray(rows)) throw new Error("Invalid Crossref response");
  return rows.slice(0, limit).flatMap(row => {
    const doi = row?.DOI;
    const title = Array.isArray(row?.title) ? plain(row.title[0], 180) : "";
    if (!title || typeof doi !== "string" || doi.length > 240 || !/^10\.\d{4,9}\/[-._;()/:a-z0-9]+$/i.test(doi)) return [];
    if (doi.split("/").some(part => !part || part === "." || part === "..")) return [];
    const journal = plain(row["container-title"]?.[0] ?? row.publisher, 120);
    const year = row.issued?.["date-parts"]?.[0]?.[0];
    const snippet = [journal, Number.isInteger(year) ? year : "", plain(row.abstract, 400)].filter(Boolean).join(" · ").slice(0, 400);
    return [{ title, url: "https://doi.org/" + doi, snippet }];
  });
}

function article(titleValue: unknown, link: unknown, excerpt: unknown, origin?: string): Result[] {
  const title = plain(titleValue, 180);
  if (!title || typeof link !== "string" || link.length > 512 || /[<>\s\p{Cc}\p{Cf}]/u.test(link)) return [];
  if (!URL.canParse(link)) return [];
  const url = new URL(link);
  if (url.protocol !== "https:" || url.username || url.password || (origin && url.origin !== origin)) return [];
  return [{ title, url: url.href, snippet: plain(excerpt, 400) }];
}

async function marginalia(query: string, signal: AbortSignal): Promise<Result[]> {
  const data = await request("https://api2.marginalia-search.com/search", {
    query, count: "8", dc: "1", nsfw: "1",
  }, signal, { "API-Key": "public" });
  if (!Array.isArray(data?.results)) throw new Error("Invalid Marginalia response");
  return data.results.flatMap((row: any) => article(row?.title, row?.url, row?.description))
    .slice(0, limit).map((hit: Result) => ({ ...hit, provider: "Marginalia" as const, title: plain(hit.title, 145) + " · Marginalia (CC BY-NC-SA 4.0)" }));
}

// The direct arXiv Atom API does not allow cross-origin browser reads.
async function arxiv(query: string, signal: AbortSignal): Promise<Result[]> {
  const data = await request("https://api.openalex.org/works", {
    search: query, filter: "locations.source.id:S4306400194", per_page: String(limit),
    select: "title,locations,publication_year,abstract_inverted_index",
  }, signal);
  if (!Array.isArray(data?.results)) throw new Error("Invalid OpenAlex response");
  return data.results.slice(0, limit).flatMap((row: any) => {
    if (!Array.isArray(row?.locations)) return [];
    const link = row.locations.find((l: any) => typeof l?.landing_page_url === "string" &&
      /^https?:\/\/arxiv\.org\/abs\/(?:\d{4}\.\d{4,5}|[a-z.-]+\/\d{7})(?:v\d+)?$/i.test(l.landing_page_url))?.landing_page_url;
    if (!link) return [];
    const words: string[] = [];
    for (const [word, positions] of Object.entries(row.abstract_inverted_index ?? {})) {
      if (Array.isArray(positions)) for (const i of positions) {
        if (Number.isInteger(i) && i >= 0 && i < 100) words[i] = word.slice(0, 100);
      }
    }
    return article(row.title, link.replace(/^http:/, "https:"), ["arXiv preprint", row.publication_year, words.join(" ")].filter(Boolean).join(" · "));
  });
}

function posts(endpoint: string, origin: string) {
  return async (query: string, signal: AbortSignal): Promise<Result[]> => {
    const rows = await request(endpoint, { search: query, per_page: String(limit), _fields: "title,link,excerpt" }, signal);
    if (!Array.isArray(rows)) throw new Error("Invalid article response");
    return rows.slice(0, limit).flatMap(row => article(row?.title?.rendered, row?.link, row?.excerpt?.rendered, origin));
  };
}

export const searches = {
  web_search: { label: "Marginalia, Wikipedia and Crossref", providers: [marginalia, wikipedia, crossref] },
  search_arxiv: { label: "OpenAlex (arXiv preprints)", providers: [arxiv] },
  search_standards: { label: "Crossref (standards metadata)", providers: [(q: string, s: AbortSignal) => crossref(q, s, true)] },
  search_projects: { label: "Hackaday and WordPress.com (Make:)", providers: [
    posts("https://hackaday.com/wp-json/wp/v2/posts", "https://hackaday.com"),
    posts("https://public-api.wordpress.com/wp/v2/sites/makezine.com/posts", "https://makezine.com"),
  ] },
};
export type SearchName = keyof typeof searches;
export function isSearch(name: string): name is SearchName { return Object.hasOwn(searches, name); }

export async function searchWeb(query: string, signal?: AbortSignal, tool?: SearchName): Promise<Result[]> {
  signal?.throwIfAborted();
  const term = query.trim().slice(0, 256);
  if (!term) return [];
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal?.addEventListener("abort", abort, { once: true });
  const timer = setTimeout(abort, 8000);
  try {
    const providers = tool ? searches[tool].providers : [wikipedia, crossref];
    const sources = await Promise.allSettled(providers.map(provider => provider(term, controller.signal)));
    signal?.throwIfAborted();
    sources.forEach((source, index) => {
      if (source.status !== "rejected") return;
      const provider = !tool ? ["Wikipedia", "Crossref"][index] : tool === "web_search"
        ? ["Marginalia", "Wikipedia", "Crossref"][index] : tool === "search_projects"
          ? ["Hackaday", "Make:"][index] : searches[tool].label;
      diagnostic("warn", "Search provider failed", { provider, timedOut: controller.signal.aborted }, source.reason);
    });
    const results = sources.flatMap(source => source.status === "fulfilled" ? source.value : []);
    // Don't report a failed lookup as a definitive absence of matches.
    if (!results.length && sources.some(source => source.status === "rejected")) {
      throw new Error(controller.signal.aborted ? "Web search timed out" : "Web search unavailable");
    }
    return results;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", abort);
  }
}
