import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { LANGUAGES } from "../domain/organization";
import { ILLUSTRATIONS, type IllustrationName, standaloneSvg } from "./illustrations";

/**
 * The README shows the introduction's pictures from `docs/images/<language>/`. Those files are made
 * from `illustrations.tsx` by `pnpm docs:images` - this suite in another mode - and this checks
 * they still are what it makes.
 */

const IMAGES = join(import.meta.dirname, "..", "..", "docs", "images");
const UPDATING = (import.meta as { env?: { MODE?: string } }).env?.MODE === "docs-images";
const PICTURES = (Object.keys(ILLUSTRATIONS) as IllustrationName[]).flatMap((name) =>
  LANGUAGES.map((language) => ({ language, name }))
);
const FOREIGN_ELEMENT = /<(script|image|foreignObject|a)\b/;
const FETCHES_SOMETHING = /\b(href|src)=|url\(/;

describe("the pictures in the README", () => {
  it.each(PICTURES)("$language/$name.svg is the picture the introduction draws", async ({ language, name }) => {
    const file = join(IMAGES, language, `${name}.svg`);
    const drawn = await standaloneSvg(name, language);
    if (UPDATING) {
      mkdirSync(join(IMAGES, language), { recursive: true });
      writeFileSync(file, drawn);
    }
    // A checkout on Windows may turn the file's line endings into CRLF; only the picture counts.
    const kept = readFileSync(file, "utf8").replaceAll("\r\n", "\n");
    expect(kept, `docs/images/${language}/${name}.svg is out of date: run pnpm docs:images`).toBe(drawn);
  });

  it.each(PICTURES)("$language/$name carries no script and fetches nothing", async ({ language, name }) => {
    const drawn = await standaloneSvg(name, language);

    expect(drawn).not.toMatch(FOREIGN_ELEMENT);
    expect(drawn).not.toMatch(FETCHES_SOMETHING);
  });

  it("draws the Vietnamese words in the Vietnamese pictures", async () => {
    expect(await standaloneSvg("target-change", "vi")).toContain("Đổi đích");
    expect(await standaloneSvg("target-change", "en")).toContain("Change destination");
  });
});
