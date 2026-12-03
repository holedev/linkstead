/**
 * Path Forwarding (CONTEXT.md, ADR-0013): where a Link that forwards its Trailing Path sends the
 * visitor. Pure, so the redirect and the UI's example agree.
 */

const CLOSING_SLASHES = /\/+$/;
const QUESTION_MARK = /^\?/;

/** A segment that would climb out of the Target's path, or split into two once decoded. */
const escapes = (segment: string): boolean => {
  let decoded: string;
  try {
    decoded = decodeURIComponent(segment);
  } catch {
    return true;
  }
  return decoded === "." || decoded === ".." || decoded.includes("/") || decoded.includes("\\");
};

/**
 * The Target with the Trailing Path put into its path and the visitor's query after its own, its
 * fragment kept last; null when the Trailing Path would reach above the Target's path.
 *
 * `trailing` is the raw path after the Link Code (`/x/issues/3`, `/`, or ""), still percent-encoded
 * as the request carried it, and its case is kept: the Link Code matches either case, the Target's
 * site may not. `search` is the request's query, with or without its `?`.
 */
const forwardedTarget = (target: string, trailing: string, search: string): string | null => {
  const url = new URL(target);
  const { origin } = url;
  const segments = trailing.split("/").filter((segment) => segment !== "");
  if (segments.some(escapes)) {
    return null;
  }
  const base = url.pathname.replace(CLOSING_SLASHES, "");
  if (segments.length > 0) {
    url.pathname = `${base}/${segments.join("/")}${trailing.endsWith("/") ? "/" : ""}`;
  }
  // Joined as written: rebuilding the Target's query through URLSearchParams would respell it.
  const query = search.replace(QUESTION_MARK, "");
  if (query) {
    url.search = url.search ? `${url.search}&${query}` : `?${query}`;
  }
  // Asked again of the result, so no spelling the checks above missed gets past them.
  const stays = url.origin === origin && (url.pathname === base || url.pathname.startsWith(`${base}/`));
  return stays ? url.toString() : null;
};

export { forwardedTarget };
