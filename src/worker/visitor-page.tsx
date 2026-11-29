import { raw } from "hono/html";
import type { Child } from "hono/jsx";
import { DEFAULT_SETTINGS, type Language } from "../domain/organization";
import { otherLanguages, textFor } from "./visitor-text";

/**
 * The frame of the pages a visitor meets without signing in: the introduction at `/`, the notice
 * for a Link that does not answer, and the password page - in the Organization's colour and name,
 * in the language the visitor reads (`visitor-text.ts::visitorLanguage`), with a way to the others.
 * Server-rendered, no script, styles inline: each is one response and must show even when nothing
 * else on the site loads.
 */

/** Where the UI's build puts the shared fonts (`src/ui/public/brand`). */
const BRAND = "/app/brand";

/** The linkstead project, named in the footer of every visitor page. */
const PROJECT_URL = "https://github.com/holedev/linkstead";

/**
 * What a visitor page needs to know of the Organization it speaks for. `language` is the one the
 * page is read in, which may not be the Organization's; `home` is the introduction, keeping the
 * language when the visitor chose it.
 */
type Site = { name: string; language: Language; brandColor: string; uiLogo: string | null; home: string };

const HEX_COLOR = /^#[0-9a-f]{6}$/;

/** The colour as it goes into the page's style: checked again here, since it is written in as is. */
const safeColor = (color: string): string => (HEX_COLOR.test(color) ? color : DEFAULT_SETTINGS.brandColor);

const VIETNAMESE =
  "U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB";
const LATIN =
  "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD";

/**
 * Be Vietnam Pro from this site, as the admin UI has it: nothing about a visitor goes to another
 * site to draw the page. `swap`: the text shows at once in the system's font and changes when the
 * font arrives, so a slow phone still reads the notice straight away.
 */
const FONTS = [400, 600, 700]
  .flatMap((weight) =>
    (
      [
        ["vietnamese", VIETNAMESE],
        ["latin", LATIN]
      ] as const
    ).map(
      ([subset, range]) =>
        `@font-face{font-family:"Be Vietnam Pro";font-style:normal;font-display:swap;font-weight:${weight};src:url(${BRAND}/fonts/be-vietnam-pro-${subset}-${weight}.woff2) format("woff2");unicode-range:${range}}`
    )
  )
  .join("\n");

const STYLE = `
${FONTS}
:root{--bg:#f6f8fb;--surface:#fff;--text:#0f1b2d;--muted:#5a6a80;--border:#e3e8ef;--brand:var(--org);--band:var(--org);--brand-ink:#fff;--brand-soft:color-mix(in srgb,var(--org) 10%,#fff);--warn:#a1520a;--warn-soft:#fdf1dc;--danger:#b42318;--danger-soft:#fde8e6;--ok:#15803d;--ok-soft:#e3f4e8;--code:#eef2f7;--shadow:0 1px 2px rgb(15 27 45 / .04),0 8px 24px -12px rgb(15 27 45 / .14);--shadow-lift:0 2px 4px rgb(15 27 45 / .05),0 24px 48px -20px rgb(15 27 45 / .25);color-scheme:light}
@media (prefers-color-scheme:dark){:root{--bg:#0b1220;--surface:#111a2b;--text:#e6ecf5;--muted:#9babc0;--border:#223049;--brand:color-mix(in srgb,var(--org) 50%,#fff);--band:color-mix(in srgb,var(--org) 75%,#000);--brand-ink:#0b1220;--brand-soft:color-mix(in srgb,var(--org) 30%,#0b1220);--warn:#f6c063;--warn-soft:#33260c;--danger:#ff8a80;--danger-soft:#3a1614;--ok:#7ad69a;--ok-soft:#10301d;--code:#0d1626;--shadow:0 1px 2px rgb(0 0 0 / .3),0 8px 24px -12px rgb(0 0 0 / .5);--shadow-lift:0 2px 4px rgb(0 0 0 / .3),0 24px 48px -20px rgb(0 0 0 / .7);color-scheme:dark}}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%;scroll-behavior:smooth}
body{margin:0;min-height:100vh;display:flex;flex-direction:column;background:var(--bg);color:var(--text);font:16px/1.65 "Be Vietnam Pro",system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
a{color:var(--brand);text-underline-offset:.2em}
h1,h2,h3,p{margin:0}
h1,h2,h3{text-wrap:balance}
main{flex:1}
.wrap{width:100%;max-width:70rem;margin:0 auto;padding:0 1.25rem}
.band{position:relative;background:var(--band);color:#fff;margin-bottom:1.5rem;box-shadow:inset 0 -1px 0 rgb(255 255 255 / .08)}
.top{display:flex;align-items:center;justify-content:space-between;gap:1rem;padding:.8rem 1.25rem}
.brand{display:flex;align-items:center;gap:.85rem;min-width:0;color:inherit;text-decoration:none;border-radius:.5rem}
.brand img{display:block;height:2.25rem;width:auto;max-width:9rem;padding:.2rem .35rem;border-radius:.55rem;background:#fff;object-fit:contain}
.brand b{min-width:0;font-size:1.05rem;font-weight:600;line-height:1.2;letter-spacing:-.01em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
@media (max-width:30rem){.brand img{height:1.85rem}}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:.5rem;padding:.7rem 1.15rem;border:1px solid var(--border);border-radius:.8rem;background:var(--surface);color:var(--text);font-weight:600;font-size:.95rem;line-height:1.2;text-decoration:none;white-space:nowrap;box-shadow:0 1px 2px rgb(15 27 45 / .05);transition:transform .2s ease,box-shadow .2s ease,border-color .2s ease,filter .2s ease}
.btn:hover{border-color:var(--brand);transform:translateY(-1px);box-shadow:var(--shadow)}
.btn.primary{background:var(--brand);border-color:var(--brand);color:var(--brand-ink);box-shadow:0 8px 20px -10px var(--brand)}
.btn.primary:hover{filter:brightness(1.08);box-shadow:0 12px 28px -12px var(--brand)}
.band .btn{box-shadow:none}
.band .btn.primary{background:#fff;border-color:#fff;color:var(--band)}
.btn:focus-visible,.brand:focus-visible{outline:3px solid color-mix(in srgb,var(--brand) 45%,transparent);outline-offset:2px}
.band .btn:focus-visible,.band .brand:focus-visible{outline-color:rgb(255 255 255 / .7)}
.actions{display:flex;flex-wrap:wrap;gap:.65rem}
.muted{color:var(--muted)}
.top-end{display:flex;flex:none;align-items:center;gap:.5rem}
.langs{display:flex;gap:.25rem}
.lang{display:inline-flex;align-items:center;gap:.4rem;padding:.45rem .7rem;border:1px solid rgb(255 255 255 / .35);border-radius:.7rem;color:#fff;font-size:.88rem;font-weight:600;text-decoration:none;white-space:nowrap;transition:background-color .2s ease,border-color .2s ease}
.lang:hover{background:rgb(255 255 255 / .12);border-color:rgb(255 255 255 / .6)}
.lang:focus-visible{outline:3px solid rgb(255 255 255 / .7);outline-offset:2px}
@media (max-width:30rem){.lang svg{display:none}.lang{padding:.45rem .55rem}}
.card{border:1px solid var(--border);border-radius:1.25rem;background:var(--surface);box-shadow:var(--shadow)}
.address{display:block;overflow-wrap:anywhere;padding:.75rem .95rem;border:1px solid var(--border);border-radius:.75rem;background:var(--code);font:500 .95rem/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.label{display:block;margin-bottom:.4rem;color:var(--muted);font-size:.72rem;font-weight:600;letter-spacing:.06em;text-transform:uppercase}
.foot{margin-top:2rem;padding:1.75rem 0;border-top:1px solid var(--border);color:var(--muted);font-size:.85rem}
.foot .wrap{display:flex;flex-wrap:wrap;justify-content:space-between;gap:.5rem 1.5rem}
.foot a{color:inherit}
.foot a:hover{color:var(--brand)}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}*,*::before,*::after{animation:none!important;transition:none!important}}
`;

/** A line icon, drawn the way the admin UI's icons are. */
const Icon = ({ children, size = 20 }: { children: Child; size?: number }) => (
  <svg
    aria-hidden='true'
    fill='none'
    height={size}
    stroke='currentColor'
    stroke-linecap='round'
    stroke-linejoin='round'
    stroke-width='2'
    viewBox='0 0 24 24'
    width={size}
  >
    {children}
  </svg>
);

const LinkIcon = ({ size }: { size?: number }) => (
  <Icon size={size}>
    <path d='M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71' />
    <path d='M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71' />
  </Icon>
);

const ArrowRightIcon = () => (
  <Icon size={18}>
    <path d='M5 12h14' />
    <path d='m12 5 7 7-7 7' />
  </Icon>
);

/** A sentence with `{address}` shown in code type and `{name}` put in - all of it as text. */
const WithAddress = ({ text, address, name }: { text: string; address: string; name: string }) => {
  const [before, after = ""] = text.replaceAll("{name}", name).split("{address}");
  return (
    <>
      {before}
      {text.includes("{address}") ? <code>{address}</code> : null}
      {after}
    </>
  );
};

/** The same page in each other language, each named in itself - no script, just an address. */
const LanguageSwitch = ({ language }: { language: Language }) => (
  <nav aria-label={textFor(language).otherLanguages} class='langs'>
    {otherLanguages(language).map((other) => (
      <a class='lang' href={`?lang=${other}`} hreflang={other} key={other} lang={other}>
        <GlobeIcon />
        {textFor(other).languageName}
      </a>
    ))}
  </nav>
);

const GlobeIcon = () => (
  <Icon size={16}>
    <circle cx='12' cy='12' r='10' />
    <path d='M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20' />
    <path d='M2 12h20' />
  </Icon>
);

/**
 * The top of every visitor page: the Organization's logo if it uploaded one, and its name, on its
 * colour; then the other languages, and `children` - the way in, on the introduction.
 */
const TopBand = ({ site, children }: { site: Site; children?: Child }) => (
  <header class='band'>
    <div class='wrap top'>
      <a class='brand' href={site.home}>
        {site.uiLogo ? <img alt='' height='36' src={site.uiLogo} width='144' /> : null}
        <b>{site.name}</b>
      </a>
      <div class='top-end'>
        <LanguageSwitch language={site.language} />
        {children}
      </div>
    </div>
  </header>
);

const Footer = ({ site }: { site: Site }) => (
  <footer class='foot'>
    <div class='wrap'>
      <span>© {site.name}</span>
      <span>
        <a href={PROJECT_URL} rel='noreferrer'>
          linkstead
        </a>
      </span>
    </div>
  </footer>
);

const VisitorPage = ({
  site,
  title,
  description,
  indexable = false,
  head,
  children
}: {
  site: Site;
  title: string;
  description: string;
  /** The introduction may be found by a search engine; a notice never is. */
  indexable?: boolean;
  head?: Child;
  children: Child;
}) => (
  <html lang={site.language}>
    <head>
      <meta charset='utf-8' />
      <meta content='width=device-width, initial-scale=1' name='viewport' />
      {indexable ? null : <meta content='noindex' name='robots' />}
      <meta content={description} name='description' />
      <meta content={safeColor(site.brandColor)} name='theme-color' />
      {site.uiLogo ? <link href={site.uiLogo} rel='icon' /> : null}
      <title>{title}</title>
      <style>{raw(`:root{--org:${safeColor(site.brandColor)}}\n${STYLE}`)}</style>
      {head}
    </head>
    <body>{children}</body>
  </html>
);

export type { Site };
export { ArrowRightIcon, Footer, Icon, LinkIcon, TopBand, VisitorPage, WithAddress };
