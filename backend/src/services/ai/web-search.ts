/**
 * Live web search for the department agents (Research, Marketing, Sales, Ops).
 *
 * Deliberately keyless: it queries server-rendered DuckDuckGo and Bing results so
 * the research agent can cite current sources without another API key to provision
 * or bill. Every failure mode degrades to an empty result set instead of throwing —
 * an agent that cannot reach the internet must still answer from company memory.
 */

export interface WebSearchResult {
  title: string;
  url: string;
  snippet: string;
  query?: string;
}

export interface WebSearchResponse {
  query: string;
  provider: "duckduckgo" | "bing" | "multi";
  ok: boolean;
  resultCount: number;
  results: WebSearchResult[];
  queries?: string[];
  /** Present only when the search failed — surfaced to the agent so it can say so. */
  error?: string;
}

const REQUEST_TIMEOUT_MS = 6000;
const DEFAULT_MAX_RESULTS = 6;

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

function stripTags(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** DuckDuckGo wraps results in `//duckduckgo.com/l/?uddg=<real url>` — unwrap it. */
function resolveResultUrl(href: string): string {
  try {
    const absolute = href.startsWith("//") ? `https:${href}` : href;
    const parsed = new URL(absolute);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return "";
    const isDdg = parsed.hostname.endsWith("duckduckgo.com");
    if (isDdg && parsed.searchParams.has("uddg")) {
      return parsed.searchParams.get("uddg") ?? absolute;
    }
    return isDdg ? "" : absolute;
  } catch {
    return "";
  }
}

function errorText(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

async function fetchText(url: string, init?: RequestInit): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        "User-Agent": USER_AGENT,
        "Accept-Language": "en-US,en;q=0.9",
        ...(init?.headers ?? {}),
      },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

/** Parses `html.duckduckgo.com/html/` result blocks. */
function parseStandardResults(html: string, limit: number): WebSearchResult[] {
  const results: WebSearchResult[] = [];
  const anchorRe = /<a\s+([^>]*?)>([\s\S]*?)<\/a>/gi;
  let match: RegExpExecArray | null;

  while ((match = anchorRe.exec(html)) !== null) {
    const attrs = match[1] ?? "";
    if (!/\bresult__a\b/.test(attrs)) continue;

    const href = /href="([^"]+)"/i.exec(attrs)?.[1];
    if (!href) continue;

    const title = stripTags(match[2] ?? "");
    const url = resolveResultUrl(href);
    if (!title || !url) continue;

    const tail = html.slice(anchorRe.lastIndex, anchorRe.lastIndex + 2500);
    const snippetMatch =
      /class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)(?:<\/a>|<\/div>|<\/td>)/i.exec(
        tail
      );

    results.push({
      title,
      url,
      snippet: snippetMatch ? stripTags(snippetMatch[1]) : "",
    });
    if (results.length >= limit) break;
  }

  return results;
}

/** Parses the plainer `lite.duckduckgo.com` table layout used as a fallback. */
function parseLiteResults(html: string, limit: number): WebSearchResult[] {
  const links: { url: string; title: string }[] = [];
  const linkRe = /<a[^>]*rel="nofollow"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
  let match: RegExpExecArray | null;

  while ((match = linkRe.exec(html)) !== null) {
    const url = resolveResultUrl(match[1] ?? "");
    const title = stripTags(match[2] ?? "");
    if (!url || !title) continue;
    links.push({ url, title });
  }

  const snippets: string[] = [];
  const snippetRe =
    /<td[^>]*class="[^"]*result-snippet[^"]*"[^>]*>([\s\S]*?)<\/td>/gi;
  while ((match = snippetRe.exec(html)) !== null) {
    snippets.push(stripTags(match[1] ?? ""));
  }

  return links.slice(0, limit).map((link, i) => ({
    title: link.title,
    url: link.url,
    snippet: snippets[i] ?? "",
  }));
}

/** Parses Bing's server-rendered organic result blocks as a final fallback. */
function parseBingResults(html: string, limit: number): WebSearchResult[] {
  const results: WebSearchResult[] = [];
  const blockRe = /<li\b[^>]*class="[^"]*b_algo[^"]*"[^>]*>([\s\S]*?)<\/li>/gi;
  let block: RegExpExecArray | null;

  while ((block = blockRe.exec(html)) !== null && results.length < limit) {
    const content = block[1] ?? "";
    const anchor = /<h2[^>]*>\s*<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i.exec(content);
    if (!anchor) continue;
    const url = resolveResultUrl(anchor[1] ?? "");
    const title = stripTags(anchor[2] ?? "");
    const snippet = stripTags(
      /<p\b[^>]*>([\s\S]*?)<\/p>/i.exec(content)?.[1] ?? ""
    );
    if (url && title) results.push({ title, url, snippet });
  }

  return results;
}

/**
 * Run a web search. Never throws: on total failure it returns `ok: false` with an
 * `error` describing each attempt, so callers can fall back to memory-only answers.
 */
export async function webSearch(
  query: string,
  opts?: { maxResults?: number }
): Promise<WebSearchResponse> {
  const q = (query ?? "").trim().slice(0, 200);
  const limit = opts?.maxResults ?? DEFAULT_MAX_RESULTS;

  if (!q) {
    return {
      query: q,
      provider: "duckduckgo",
      ok: false,
      resultCount: 0,
      results: [],
      error: "Empty search query.",
    };
  }

  const attempts: { name: string; run: () => Promise<WebSearchResult[]> }[] = [
    {
      name: "html",
      run: async () =>
        parseStandardResults(
          await fetchText("https://html.duckduckgo.com/html/", {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({ q }).toString(),
          }),
          limit
        ),
    },
    {
      name: "lite",
      run: async () =>
        parseLiteResults(
          await fetchText(`https://lite.duckduckgo.com/lite/?q=${encodeURIComponent(q)}`),
          limit
        ),
    },
    {
      name: "bing",
      run: async () =>
        parseBingResults(
          await fetchText(
            `https://www.bing.com/search?q=${encodeURIComponent(q)}&count=${limit}`
          ),
          limit
        ),
    },
  ];

  const errors: string[] = [];
  for (const attempt of attempts) {
    try {
      const results = await attempt.run();
      if (results.length > 0) {
        return {
          query: q,
          provider: attempt.name === "bing" ? "bing" : "duckduckgo",
          ok: true,
          resultCount: results.length,
          results,
        };
      }
      errors.push(`${attempt.name}: no results parsed`);
    } catch (err) {
      errors.push(`${attempt.name}: ${errorText(err)}`);
    }
  }

  return {
    query: q,
    provider: "multi",
    ok: false,
    resultCount: 0,
    results: [],
    error: errors.join(" | "),
  };
}

/**
 * Run a small, focused research plan instead of relying on one broad query.
 * The original request is kept intact, then supplemented with sector and
 * location queries so an unnamed local competitor can still be discovered.
 */
export async function webResearch(
  instruction: string,
  context: { companyName?: string; sector?: string; audience?: string },
  opts?: { maxResults?: number }
): Promise<WebSearchResponse> {
  const request = instruction.trim().slice(0, 200);
  const sector = context.sector?.trim();
  const locationMatch = instruction.match(
    /\b(?:in|around|near|across|within)\s+([a-z][a-z-]+(?:\s+[a-z][a-z-]+){0,2})\b/i
  );
  const location = locationMatch?.[1]?.trim();
  const normalizedLocation = location
    ? location.replace(/\b[a-z][a-z-]*/gi, (word) =>
        word[0]?.toLocaleUpperCase() + word.slice(1).toLocaleLowerCase()
      )
    : undefined;
  const isCompetitorResearch = /competitor|competition|alternatives|landscape/i.test(
    instruction
  );
  const queries = [request];

  if (sector) {
    queries.push(
      isCompetitorResearch
        ? `${sector} competitors ${normalizedLocation ?? "India"} companies`
        : `${sector} market trends pricing ${normalizedLocation ?? "India"}`
    );
    if (isCompetitorResearch && context.companyName) {
      queries.push(
        `${context.companyName} ${sector} alternatives competitors ${normalizedLocation ?? "India"} ${context.audience ?? ""}`
      );
    }
    if (normalizedLocation && context.audience) {
      queries.push(
        `${sector} ${context.audience} ${normalizedLocation} competitors market`
      );
    }
  }

  const focusedQueries = [...new Set(queries.map((q) => q.trim()).filter(Boolean))].slice(0, 3);
  const responses = await Promise.all(
    focusedQueries.map((query) => webSearch(query, { maxResults: opts?.maxResults ?? 5 }))
  );
  const seen = new Set<string>();
  const results = responses.flatMap((response) =>
    response.results
      .filter((result) => {
        const key = result.url.toLowerCase().replace(/\/$/, "");
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .map((result) => ({ ...result, query: response.query }))
  ).slice(0, 12);
  const errors = responses
    .filter((response) => !response.ok && response.error)
    .map((response) => `${response.query}: ${response.error}`);

  return {
    query: request,
    queries: focusedQueries,
    provider: "multi",
    ok: results.length > 0,
    resultCount: results.length,
    results,
    ...(results.length === 0 && errors.length ? { error: errors.join(" | ") } : {}),
  };
}

/** Render search output as a grounded block for an LLM prompt. */
export function formatWebSearchEvidence(response: WebSearchResponse | null): string {
  if (!response) return "(web search was not run for this request)";
  if (!response.ok || response.results.length === 0) {
    return `(web search for "${response.query}" returned no live results${
      response.error ? `: ${response.error}` : ""
    } — rely on company memory and say when a fact is unverified)`;
  }
  return response.results
    .map(
      (r, i) =>
        `[S${i + 1}] ${r.title} — ${r.url}${r.snippet ? `\n    ${r.snippet}` : ""}`
    )
    .join("\n");
}
