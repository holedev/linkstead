import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ILLUSTRATIONS, type IllustrationName, standaloneSvg } from "./illustrations";

/**
 * The README shows the introduction's pictures from `docs/images/`. Those files are made from
 * `illustrations.tsx` by `pnpm docs:images` - this suite in another mode - and this checks they
 * still are what it makes.
 */

const IMAGES = join(import.meta.dirname, "..", "..", "docs", "images");
const UPDATING = (import.meta as { env?: { MODE?: string } }).env?.MODE === "docs-images";
const NAMES = Object.keys(ILLUSTRATIONS) as IllustrationName[];
const FOREIGN_ELEMENT = /<(text|script|image|foreignObject)\b/;
const ANY_HREF = /\bhref=/;
const ADDRESS = /https?:\/\/[^"]+/g;

describe("the pictures in the README", () => {
  it.each(NAMES)("%s.svg is the picture the introduction draws", async (name) => {
    const file = join(IMAGES, `${name}.svg`);
    const drawn = await standaloneSvg(name);
    if (UPDATING) {
      writeFileSync(file, drawn);
    }
    // A checkout on Windows may turn the file's line endings into CRLF; only the picture counts.
    const kept = readFileSync(file, "utf8").replaceAll("\r\n", "\n");
    expect(kept, `docs/images/${name}.svg is out of date: run pnpm docs:images`).toBe(drawn);
  });

  it.each(NAMES)("%s carries no words, no script and nothing from another site", async (name) => {
    const drawn = await standaloneSvg(name);

    expect(drawn).not.toMatch(FOREIGN_ELEMENT);
    expect(drawn).not.toMatch(ANY_HREF);
    expect(drawn.match(ADDRESS)).toEqual(["http://www.w3.org/2000/svg"]);
  });
});
