import { parse as html, type DefaultTreeAdapterMap } from "parse5";
import { parse as csv } from "csv-parse/browser/esm/sync";

/** Validate model output before any workspace mutation. The preview stays sandboxed. */
export function validateArtifact(path: string, content: string) {
  if (!content.trim()) throw Error("Missing file content.");
  if (/\.json$/i.test(path)) {
    try { JSON.parse(content); } catch { throw Error("Invalid JSON. Return one complete JSON value."); }
  } else if (/\.csv$/i.test(path)) {
    try { csv(content, { skip_empty_lines: true }); }
    catch { throw Error("Invalid CSV. Check quoted fields and consistent column counts."); }
  } else if (/\.html?$/i.test(path)) {
    const doc = html(content, { onParseError(e) {
      if (e.code !== "missing-doctype") throw Error("Invalid HTML: " + e.code);
    } });
    let visible = false;
    function check(node: DefaultTreeAdapterMap["node"], inBody = false) {
      if ("tagName" in node) {
        if (/^(script|iframe|object|embed|link|base|form|svg|math|template|audio|video)$/i.test(node.tagName) ||
          node.attrs.some(a => /^on|^(srcdoc|http-equiv|srcset|href|src|action|background)$/i.test(a.name))) {
          throw Error("Only static HTML with inline CSS is supported. Remove scripts, links and external resources.");
        }
        if (node.tagName === "body") inBody = true;
        if (node.tagName === "style") inBody = false;
      }
      if (inBody && "value" in node && node.value.trim()) visible = true;
      if ("childNodes" in node) for (const child of node.childNodes) check(child, inBody);
    }
    check(doc);
    if (!visible || /@import\b|url\s*\(/i.test(content) || /<html\b/i.test(content) && !/<\/html>\s*$/i.test(content)) {
      throw Error("Expected complete static HTML with visible content and no network references.");
    }
  }
}
