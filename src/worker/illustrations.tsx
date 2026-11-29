import { raw } from "hono/html";
import type { Child } from "hono/jsx";
import type { Language } from "../domain/organization";
import { dotMarks, logoBox, QUIET_ZONE, qrMatrix } from "../domain/qr";
import { type ArtText, textFor } from "./visitor-text";

/**
 * The pictures of what linkstead does - for the introduction at `/` and, exported by
 * `pnpm docs:images`, for the README (`docs/images/<language>/`). One source, so the two never
 * drift apart.
 *
 * Each shows the thing itself, with its words - a poster, a confirmation, a count - so it reads at
 * a glance. The words come from the dictionaries (`visitor-text.ts::ArtText`), in the language the
 * page is read in; the addresses in them are examples, the same in every language. Every colour is
 * a class reading the page's tokens, so on the introduction a picture is in the Organization's
 * colour and follows dark mode; standing alone it brings the default tokens with it. The QR in them
 * is real, of an `example.org` address, and dark on white as on paper.
 */

type Props = { words: ArtText; standalone?: boolean };

/** The Link the pictures follow - the same code the introduction prints beside its first picture. */
const SAMPLE_CODE = "conference-2027";
const OLD_TARGET = "example.org/cfp";
const NEW_TARGET = "example.org/agenda";

/** The colours and type, as classes on the page's tokens (`visitor-page.tsx`). */
const ILLUSTRATION_STYLE = `
.ls-art text{font-family:"Be Vietnam Pro",system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif}
.ls-art .ls-mono{font-family:ui-monospace,"SF Mono","Cascadia Mono",Menlo,Consolas,monospace}
.ls-art .ls-b{font-weight:700}
.ls-art .ls-sb{font-weight:600}
.ls-art .ls-u{text-decoration:underline}
.ls-art .ls-card{fill:var(--surface);stroke:var(--border);stroke-width:1.5}
.ls-art .ls-card-brand{fill:var(--surface);stroke:var(--brand);stroke-width:2}
.ls-art .ls-shadow{fill:var(--text);opacity:.07}
.ls-art .ls-glow{fill:var(--brand);opacity:.1}
.ls-art .ls-brand{fill:var(--brand)}
.ls-art .ls-soft{fill:var(--brand-soft)}
.ls-art .ls-ink{fill:var(--text)}
.ls-art .ls-muted{fill:var(--muted)}
.ls-art .ls-faint{fill:var(--border)}
.ls-art .ls-code{fill:var(--code)}
.ls-art .ls-surface{fill:var(--surface)}
.ls-art .ls-on-brand{fill:var(--brand-ink)}
.ls-art .ls-ok{fill:var(--ok)}
.ls-art .ls-ok-soft{fill:var(--ok-soft)}
.ls-art .ls-danger{fill:var(--danger)}
.ls-art .ls-danger-soft{fill:var(--danger-soft)}
.ls-art .ls-paper{fill:#fff}
.ls-art .ls-qr-ink{fill:#0f1b2d}
.ls-art .ls-dim{opacity:.5}
.ls-art .ls-line,.ls-art .ls-line-brand,.ls-art .ls-line-muted,.ls-art .ls-line-danger,.ls-art .ls-line-ok,.ls-art .ls-line-on-brand{fill:none;stroke-linecap:round;stroke-linejoin:round;stroke-width:2.5}
.ls-art .ls-line{stroke:var(--border)}
.ls-art .ls-line-brand{stroke:var(--brand)}
.ls-art .ls-line-muted{stroke:var(--muted)}
.ls-art .ls-line-danger{stroke:var(--danger);stroke-width:3}
.ls-art .ls-line-ok{stroke:var(--ok)}
.ls-art .ls-line-on-brand{stroke:var(--brand-ink)}
.ls-art .ls-bold{stroke-width:9}
.ls-art .ls-dash{stroke-dasharray:6 8}
.ls-art .ls-shield{fill:var(--brand-soft);stroke:var(--brand);stroke-width:3;stroke-linejoin:round}
`;

/**
 * How the pictures move on the introduction: once as they come in, and a few loops that tell the
 * story - a Target crossed out and a new one arriving. Left out where the visitor asks for less
 * motion, and never in the exported files.
 */
const ILLUSTRATION_MOTION = `
@media (prefers-reduced-motion:no-preference){
.ls-art .ls-scan{animation:ls-dash 1.4s linear infinite}
.ls-art .ls-float{animation:ls-float 7s ease-in-out infinite}
.ls-art .ls-strike{stroke-dasharray:220;animation:ls-strike 7s ease-in-out infinite}
.ls-art .ls-old{animation:ls-old 7s ease-in-out infinite}
.ls-art .ls-new{animation:ls-new 7s ease-in-out infinite}
.ls-art .ls-band{animation:ls-fade .6s ease-out both}
.ls-art .ls-b2{animation-delay:.15s}
.ls-art .ls-b3{animation-delay:.3s}
.ls-art .ls-b4{animation-delay:.45s}
.ls-art .ls-spin{transform-box:view-box;transform-origin:150px 170px;animation:ls-spin 16s linear infinite}
.ls-art .ls-leave{animation:ls-leave 7s ease-in-out infinite}
.ls-art .ls-bar{transform-box:fill-box;transform-origin:bottom;animation:ls-grow .9s cubic-bezier(.2,.8,.2,1) both}
.ls-art .ls-bar-x{transform-box:fill-box;transform-origin:left;animation:ls-grow-x .9s cubic-bezier(.2,.8,.2,1) both}
@supports (animation-timeline:view()){
.ls-art .ls-bar,.ls-art .ls-bar-x{animation-timeline:view();animation-range:entry 0% entry 100%;animation-duration:auto}
}
}
@keyframes ls-dash{to{stroke-dashoffset:-28}}
@keyframes ls-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
@keyframes ls-strike{0%,12%{stroke-dashoffset:220}30%,88%{stroke-dashoffset:0}100%{stroke-dashoffset:220}}
@keyframes ls-old{0%,12%{opacity:1}30%,88%{opacity:.55}100%{opacity:1}}
@keyframes ls-new{0%,28%{opacity:0;transform:translateY(10px)}42%,88%{opacity:1;transform:none}100%{opacity:0;transform:translateY(10px)}}
@keyframes ls-fade{from{opacity:0}}
@keyframes ls-spin{to{transform:rotate(360deg)}}
@keyframes ls-leave{0%,20%{opacity:1;transform:none}45%,70%{opacity:0;transform:translateX(-18px)}95%,100%{opacity:1;transform:none}}
@keyframes ls-grow{from{transform:scaleY(.08)}}
@keyframes ls-grow-x{from{transform:scaleX(.08)}}
`;

/** The tokens a picture brings when it stands alone - the visitor pages' own, in the default colour. */
const STANDALONE_TOKENS = `
svg{--surface:#fff;--text:#0f1b2d;--muted:#5a6a80;--border:#e1e7ef;--code:#eef2f7;--brand:#0f766e;--brand-ink:#fff;--brand-soft:#e7f1f1;--ok:#15803d;--ok-soft:#e3f4e8;--danger:#b42318;--danger-soft:#fde8e6}
@media (prefers-color-scheme:dark){svg{--surface:#111a2b;--text:#e6ecf5;--muted:#9babc0;--border:#223049;--code:#0d1626;--brand:#87bbb7;--brand-ink:#0b1220;--brand-soft:#0c3037;--ok:#7ad69a;--ok-soft:#10301d;--danger:#ff8a80;--danger-soft:#3a1614}}
`;

const Frame = ({
  name,
  width,
  height,
  standalone,
  children
}: {
  name: string;
  width: number;
  height: number;
  standalone?: boolean;
  children: Child;
}) => (
  <svg
    aria-hidden='true'
    class={`ls-art ls-${name}`}
    fill='none'
    height={height}
    viewBox={`0 0 ${width} ${height}`}
    width={width}
    xmlns='http://www.w3.org/2000/svg'
  >
    {standalone ? <style>{raw(`${STANDALONE_TOKENS}${ILLUSTRATION_STYLE}`)}</style> : null}
    {children}
  </svg>
);

/** Words in a picture. `tone` is a colour class; `mono` sets addresses in code type. */
const Words = ({
  x,
  y,
  size = 12,
  tone = "ls-ink",
  weight,
  mono = false,
  anchor,
  underline = false,
  children
}: {
  x: number;
  y: number;
  size?: number;
  tone?: string;
  weight?: "sb" | "b";
  mono?: boolean;
  anchor?: "middle" | "end";
  underline?: boolean;
  children: string;
}) => (
  <text
    class={[tone, weight ? `ls-${weight}` : "", mono ? "ls-mono" : "", underline ? "ls-u" : ""]
      .filter(Boolean)
      .join(" ")}
    font-size={size}
    text-anchor={anchor}
    x={x}
    y={y}
  >
    {children}
  </text>
);

/** A line of a page's text, drawn as a rounded bar - for what the picture need not spell out. */
const Bar = ({ x, y, w, h = 8, cls = "ls-faint" }: { x: number; y: number; w: number; h?: number; cls?: string }) => (
  <rect class={cls} height={h} rx={h / 2} width={w} x={x} y={y} />
);

/** A card with a soft shadow beneath. */
const Card = ({
  x,
  y,
  w,
  h,
  r = 16,
  cls = "ls-card"
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  r?: number;
  cls?: string;
}) => (
  <>
    <rect class='ls-shadow' height={h} rx={r} width={w} x={x} y={y + 6} />
    <rect class={cls} height={h} rx={r} width={w} x={x} y={y} />
  </>
);

/* The QR: a real one, of an example address, with the logo box the system would give it. */

const SAMPLE = qrMatrix(`https://example.org/${SAMPLE_CODE}`, true);
const BOX = logoBox(SAMPLE.size);
/** The margin drawn around the symbol, in modules - less than a printed one needs, as it is a picture. */
const MARGIN = 2;
/** The symbol comes in, on the introduction, in this many bands from the top. */
const BANDS = 4;

const underLogo = (row: number, column: number): boolean => {
  const end = BOX.backingStart + BOX.backing;
  return row >= BOX.backingStart && row < end && column >= BOX.backingStart && column < end;
};

const bandOf = (row: number): number => Math.min(BANDS - 1, Math.floor((row * BANDS) / SAMPLE.size));

const round = (value: number): number => Math.round(value * 1000) / 1000;

/** Each run of dark modules in a row as one rectangle, sorted into bands. */
const squareBands = (): string[] => {
  const bands: string[][] = Array.from({ length: BANDS }, () => []);
  for (let row = 0; row < SAMPLE.size; row += 1) {
    let run = 0;
    for (let column = 0; column <= SAMPLE.size; column += 1) {
      if (column < SAMPLE.size && SAMPLE.isDark(row, column) && !underLogo(row, column)) {
        run += 1;
      } else if (run > 0) {
        bands[bandOf(row)]?.push(`M${column - run} ${row}h${run}v1h-${run}z`);
        run = 0;
      }
    }
  }
  return bands.map((parts) => parts.join(""));
};

/** The finders' rings first - dark, light, dark - then every dot, as `domain/qr.ts` draws them. */
const dotBands = () => {
  const bands: { x: number; y: number; w: number; h: number; r: number; light: boolean }[][] = Array.from(
    { length: BANDS },
    () => []
  );
  for (const [index, mark] of dotMarks(SAMPLE, underLogo).entries()) {
    const x = round(mark.x - QUIET_ZONE);
    const y = round(mark.y - QUIET_ZONE);
    bands[bandOf(Math.floor(y))]?.push({ ...mark, light: index < 9 && index % 3 === 1, x, y });
  }
  return bands;
};

/** Each band with the class that sets when it comes in. */
const named = <T,>(bands: T[]) => bands.map((band, index) => ({ band, name: `ls-band ls-b${index + 1}` }));

const SQUARE_BANDS = named(squareBands());
const DOT_BANDS = named(dotBands());

const QrSymbol = ({ x, y, size, shape }: { x: number; y: number; size: number; shape: "square" | "dots" }) => {
  const span = SAMPLE.size + 2 * MARGIN;
  const corner = round(BOX.logo * 0.24);
  const centre = BOX.logoStart + BOX.logo / 2;
  return (
    <svg
      aria-hidden='true'
      height={size}
      shape-rendering={shape === "square" ? "crispEdges" : undefined}
      viewBox={`${-MARGIN} ${-MARGIN} ${span} ${span}`}
      width={size}
      x={x}
      y={y}
    >
      <rect class='ls-paper' height={span} rx={1.5} width={span} x={-MARGIN} y={-MARGIN} />
      {shape === "square"
        ? SQUARE_BANDS.map(({ band, name }) => <path class={`ls-qr-ink ${name}`} d={band} key={name} />)
        : DOT_BANDS.map(({ band, name }) => (
            <g class={name} key={name}>
              {band.map((mark) => (
                <rect
                  class={mark.light ? "ls-paper" : "ls-qr-ink"}
                  height={round(mark.h)}
                  key={`${mark.x}-${mark.y}`}
                  rx={round(mark.r)}
                  width={round(mark.w)}
                  x={mark.x}
                  y={mark.y}
                />
              ))}
            </g>
          ))}
      <rect
        class='ls-paper'
        height={BOX.backing}
        rx={shape === "dots" ? 1 : 0}
        width={BOX.backing}
        x={BOX.backingStart}
        y={BOX.backingStart}
      />
      <rect class='ls-brand' height={BOX.logo} rx={corner} width={BOX.logo} x={BOX.logoStart} y={BOX.logoStart} />
      <circle class='ls-on-brand' cx={centre} cy={centre} r={round(BOX.logo * 0.28)} />
      <circle class='ls-brand' cx={centre} cy={centre} r={round(BOX.logo * 0.13)} />
    </svg>
  );
};

/** A small check in a circle. */
const Check = ({ cx, cy, r = 11 }: { cx: number; cy: number; r?: number }) => (
  <>
    <circle class='ls-brand' cx={cx} cy={cy} r={r} />
    <path class='ls-line-on-brand' d={`M${cx - r * 0.42} ${cy}l${r * 0.32} ${r * 0.34}l${r * 0.6} ${-r * 0.68}`} />
  </>
);

/** A person, as the admin UI's avatar shows one. */
const Person = ({ cx, cy }: { cx: number; cy: number }) => (
  <>
    <circle class='ls-soft' cx={cx} cy={cy} r={22} />
    <circle class='ls-brand' cx={cx} cy={cy - 6} r={7} />
    <path class='ls-brand' d={`M${cx - 12} ${cy + 13}a12 10 0 0 1 24 0z`} />
  </>
);

/** A down arrow, centred on `x`, from `y` down 16. */
const Down = ({ x, y, cls = "ls-line-muted" }: { x: number; y: number; cls?: string }) => (
  <path class={cls} d={`M${x} ${y}v16m-6-6l6 6l6-6`} />
);

/**
 * The story in one picture: a poster carries a QR, a phone opens it, and the Target it led to in
 * March is crossed out for the one it leads to today - with no new poster.
 */
const HeroIllustration = ({ words, standalone }: Props) => {
  const w = words.hero;
  return (
    <Frame height={440} name='hero' standalone={standalone} width={560}>
      <circle class='ls-glow' cx={300} cy={220} r={196} />
      <Card h={300} r={18} w={224} x={36} y={40} />
      <rect class='ls-brand' height={66} rx={12} width={192} x={52} y={56} />
      <Words size={19} tone='ls-on-brand' weight='b' x={68} y={86}>
        {w.poster}
      </Words>
      <Words size={11.5} tone='ls-on-brand' x={68} y={108}>
        {w.posterSub}
      </Words>
      <QrSymbol shape='square' size={140} x={78} y={140} />
      <Words anchor='middle' size={12} tone='ls-muted' weight='sb' x={148} y={306}>
        {w.scan}
      </Words>

      <path class='ls-line-brand ls-dash ls-scan' d='M224 212C270 212 290 160 338 160' />
      <circle class='ls-brand' cx={224} cy={212} r={5} />

      <g class='ls-float'>
        <rect class='ls-shadow' height={360} rx={30} width={196} x={330} y={48} />
        <rect class='ls-ink' height={360} rx={30} width={196} x={330} y={40} />
        <rect class='ls-surface' height={340} rx={22} width={176} x={340} y={50} />
        <rect class='ls-ink' height={8} rx={4} width={60} x={398} y={58} />
        <rect class='ls-code' height={26} rx={13} width={152} x={352} y={76} />
        <circle class='ls-brand' cx={366} cy={89} r={5} />
        <Words mono size={10.5} x={376} y={93}>
          {`/${SAMPLE_CODE}`}
        </Words>

        <g class='ls-old'>
          <rect class='ls-card' height={70} rx={12} width={152} x={352} y={114} />
          <Words size={10.5} tone='ls-muted' weight='sb' x={364} y={134}>
            {w.before}
          </Words>
          <rect class='ls-code' height={28} rx={8} width={132} x={362} y={142} />
          <Words mono size={11} tone='ls-muted' x={370} y={160}>
            {OLD_TARGET}
          </Words>
        </g>
        <path class='ls-line-danger ls-strike' d='M366 156H486' />
        <Down x={428} y={192} />

        <g class='ls-new'>
          <rect class='ls-card-brand' height={150} rx={12} width={152} x={352} y={218} />
          <Words size={10.5} tone='ls-brand' weight='sb' x={364} y={238}>
            {w.today}
          </Words>
          <Check cx={486} cy={234} r={9} />
          <rect class='ls-soft' height={28} rx={8} width={132} x={362} y={246} />
          <Words mono size={11} tone='ls-brand' weight='sb' x={370} y={264}>
            {NEW_TARGET}
          </Words>
          <rect class='ls-soft' height={36} rx={8} width={132} x={362} y={284} />
          <Bar w={110} x={362} y={330} />
          <Bar w={80} x={362} y={344} />
        </g>
      </g>

      <rect class='ls-brand' height={32} rx={16} width={168} x={344} y={392} />
      <path class='ls-line-on-brand' d='M358 408l4 4 8-8' />
      <Words size={12.5} tone='ls-on-brand' weight='sb' x={378} y={412.5}>
        {w.noReprint}
      </Words>
    </Frame>
  );
};

/** Changing a Target: the old one crossed out, the new one confirmed, and who did it kept below. */
const TargetChangeIllustration = ({ words, standalone }: Props) => {
  const w = words.target;
  return (
    <Frame height={360} name='target-change' standalone={standalone} width={480}>
      <circle class='ls-glow' cx={240} cy={170} r={150} />
      <Card h={228} r={18} w={400} x={40} y={20} />
      <Words size={16} weight='b' x={64} y={52}>
        {w.title}
      </Words>
      <Words anchor='end' mono size={11.5} tone='ls-muted' x={416} y={51}>
        {`/${SAMPLE_CODE}`}
      </Words>
      <Words size={10.5} tone='ls-muted' weight='sb' x={64} y={80}>
        {w.old}
      </Words>
      <rect class='ls-code' height={30} rx={9} width={352} x={64} y={88} />
      <Words mono size={12.5} tone='ls-muted' x={78} y={108}>
        {`https://${OLD_TARGET}`}
      </Words>
      <path class='ls-line-danger ls-strike' d='M74 103H256' />
      <circle class='ls-soft' cx={240} cy={132} r={11} />
      <Down cls='ls-line-brand' x={240} y={125} />
      <Words size={10.5} tone='ls-brand' weight='sb' x={64} y={158}>
        {w.new}
      </Words>
      <rect class='ls-soft' height={30} rx={9} width={352} x={64} y={166} />
      <Words mono size={12.5} tone='ls-brand' weight='sb' x={78} y={186}>
        {`https://${NEW_TARGET}`}
      </Words>
      <rect class='ls-card' height={28} rx={9} width={80} x={240} y={208} />
      <Words anchor='middle' size={12} weight='sb' x={280} y={226}>
        {w.cancel}
      </Words>
      <rect class='ls-brand' height={28} rx={9} width={86} x={330} y={208} />
      <Words anchor='middle' size={12} tone='ls-on-brand' weight='sb' x={373} y={226}>
        {w.confirm}
      </Words>

      <Card h={86} r={14} w={352} x={64} y={262} />
      <Words size={10.5} tone='ls-muted' weight='sb' x={84} y={284}>
        {w.history}
      </Words>
      <circle class='ls-brand' cx={90} cy={304} r={4} />
      <path class='ls-line' d='M90 311v10' />
      <circle class='ls-muted' cx={90} cy={328} r={4} />
      <Words size={12} x={102} y={308}>
        lan@example.org
      </Words>
      <Words anchor='end' size={12} tone='ls-muted' x={396} y={308}>
        {w.changed}
      </Words>
      <Words size={12} x={102} y={332}>
        minh@example.org
      </Words>
      <Words anchor='end' size={12} tone='ls-muted' x={396} y={332}>
        {w.created}
      </Words>
    </Frame>
  );
};

/** The QR with a logo, in both of its shapes - the same modules, a different outline. */
const QrIllustration = ({ words, standalone }: Props) => {
  const w = words.qr;
  return (
    <Frame height={360} name='qr' standalone={standalone} width={480}>
      <circle class='ls-glow' cx={240} cy={170} r={150} />
      {[
        { label: w.squares, logo: w.organizationLogo, shape: "square" as const, x: 40 },
        { label: w.dots, logo: w.unitLogo, shape: "dots" as const, x: 256 }
      ].map(({ label, logo, shape, x }) => (
        <g key={shape}>
          <Card h={236} r={18} w={184} x={x} y={24} />
          <QrSymbol shape={shape} size={152} x={x + 16} y={40} />
          <Words anchor='middle' size={14} weight='b' x={x + 92} y={218}>
            {label}
          </Words>
          <Words anchor='middle' size={11} tone='ls-muted' x={x + 92} y={238}>
            {logo}
          </Words>
        </g>
      ))}
      {[
        { format: "SVG", x: 150 },
        { format: "PNG", x: 250 }
      ].map(({ format, x }) => (
        <g key={format}>
          <rect class='ls-soft' height={32} rx={16} width={80} x={x} y={276} />
          <Down cls='ls-line-brand' x={x + 22} y={284} />
          <Words size={12.5} tone='ls-brand' weight='b' x={x + 34} y={297}>
            {format}
          </Words>
        </g>
      ))}
      <Words anchor='middle' size={12} tone='ls-muted' x={240} y={338}>
        {w.carries}
      </Words>
    </Frame>
  );
};

const LINK_CARDS = [24, 176, 328] as const;

/** A Unit owns the Links and the API Key; the people around it come and go. */
const UnitIllustration = ({ words, standalone }: Props) => {
  const w = words.units;
  return (
    <Frame height={360} name='units' standalone={standalone} width={480}>
      <circle class='ls-glow' cx={240} cy={170} r={150} />
      <path class='ls-line ls-dash' d='M92 52H140M92 124C116 124 116 100 140 100' />
      <Person cx={70} cy={52} />
      <g class='ls-leave'>
        <g class='ls-dim'>
          <Person cx={70} cy={124} />
        </g>
        <path class='ls-line-muted ls-dim' d='M42 124H26m6-6l-6 6l6 6' />
        <Words anchor='middle' size={10.5} tone='ls-muted' x={70} y={166}>
          {w.movedOn}
        </Words>
      </g>

      <Card h={104} r={18} w={200} x={140} y={24} />
      <circle class='ls-soft' cx={240} cy={56} r={20} />
      <path
        class='ls-line-brand'
        d='M231 69V47a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v22M227 69h26M236 51h8M236 57h8M236 63h8'
      />
      <Words anchor='middle' size={14} weight='b' x={240} y={100}>
        {w.unit}
      </Words>
      <Words anchor='middle' size={10.5} tone='ls-muted' x={240} y={118}>
        {w.kind}
      </Words>

      <path class='ls-line-brand ls-dash' d='M340 76H360' />
      <Card h={44} r={12} w={104} x={360} y={54} />
      <circle class='ls-line-brand' cx={380} cy={76} r={6} />
      <path class='ls-line-brand' d='M386 76h8m-3 0v5' />
      <Words mono size={11.5} x={400} y={80}>
        lsk_9f…
      </Words>
      <Words anchor='middle' size={10.5} tone='ls-muted' x={412} y={116}>
        {w.apiKey}
      </Words>

      <path
        class='ls-line-brand ls-dim'
        d='M240 128C240 170 88 170 88 206M240 128V206M240 128C240 170 392 170 392 206'
      />
      {LINK_CARDS.map((x, index) => (
        <g key={x}>
          <Card h={44} r={12} w={128} x={x} y={206} />
          <circle class='ls-soft' cx={x + 22} cy={228} r={12} />
          <path
            class='ls-line-brand'
            d={`M${x + 18} 229l-2 2a3 3 0 0 0 4 4l2-2M${x + 26} 227l2-2a3 3 0 0 0-4-4l-2 2M${x + 19} 231l6-6`}
          />
          <Words mono size={12} tone='ls-brand' weight='sb' x={x + 40} y={232}>
            {w.codes[index] ?? ""}
          </Words>
        </g>
      ))}
      <rect class='ls-soft' height={36} rx={18} width={260} x={110} y={280} />
      <Words anchor='middle' size={13} tone='ls-brand' weight='b' x={240} y={303}>
        {w.stays}
      </Words>
    </Frame>
  );
};

/** A month or so of Visits, rising. */
const DAYS = [30, 42, 34, 52, 46, 64, 58, 78, 70, 88, 76, 96].map((height, index) => ({
  height,
  opacity: round(0.35 + index * 0.06),
  x: 48 + index * 33
}));

const COUNTRY_SHARES = [96, 60, 32] as const;

/** Visits by day, by country and by device - and a mark that no visitor is identified. */
const VisitsIllustration = ({ words, standalone }: Props) => {
  const w = words.visits;
  return (
    <Frame height={360} name='visits' standalone={standalone} width={480}>
      <circle class='ls-glow' cx={240} cy={170} r={150} />
      <Card h={320} r={20} w={432} x={24} y={20} />
      <Words size={11} tone='ls-muted' weight='sb' x={48} y={48}>
        {w.heading}
      </Words>
      <Words size={28} weight='b' x={48} y={82}>
        {w.total}
      </Words>
      <rect class='ls-ok-soft' height={28} rx={14} width={128} x={304} y={34} />
      <path class='ls-line-ok' d='M316 48s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7zM317 40l18 16' />
      <Words size={12} tone='ls-ok' weight='sb' x={344} y={52.5}>
        {w.noIp}
      </Words>
      {DAYS.map(({ height, opacity, x }) => (
        <rect
          class='ls-brand ls-bar'
          height={height}
          key={x}
          opacity={opacity}
          rx={5}
          width={22}
          x={x}
          y={196 - height}
        />
      ))}
      <path class='ls-line' d='M40 197H440' />
      {COUNTRY_SHARES.map((share, index) => (
        <g key={share}>
          <Words size={12} x={48} y={225 + index * 26}>
            {w.countries[index] ?? ""}
          </Words>
          <rect class='ls-code' height={10} rx={5} width={110} x={150} y={216 + index * 26} />
          <rect class='ls-brand ls-bar-x' height={10} rx={5} width={share} x={150} y={216 + index * 26} />
        </g>
      ))}
      <rect class='ls-soft' height={110} rx={12} width={74} x={284} y={210} />
      <rect class='ls-line-brand' height={32} rx={4} width={20} x={311} y={224} />
      <Words anchor='middle' size={18} tone='ls-brand' weight='b' x={321} y={284}>
        78%
      </Words>
      <Words anchor='middle' size={10.5} tone='ls-muted' x={321} y={304}>
        {w.phone}
      </Words>
      <rect class='ls-code' height={110} rx={12} width={74} x={366} y={210} />
      <rect class='ls-line-muted' height={22} rx={3} width={32} x={387} y={228} />
      <path class='ls-line-muted' d='M381 256H425' />
      <Words anchor='middle' size={18} weight='b' x={403} y={284}>
        22%
      </Words>
      <Words anchor='middle' size={10.5} tone='ls-muted' x={403} y={304}>
        {w.computer}
      </Words>
    </Frame>
  );
};

/** The Safety Check: a Target checked again every day, and the warning a listed one gives. */
const SafetyIllustration = ({ words, standalone }: Props) => {
  const w = words.safety;
  return (
    <Frame height={360} name='safety' standalone={standalone} width={480}>
      <circle class='ls-glow' cx={240} cy={170} r={150} />
      <g class='ls-spin'>
        <circle class='ls-line-brand ls-dim' cx={150} cy={170} r={124} stroke-dasharray='540 240' />
        <path class='ls-line-brand' d='M140 38l12 8-12 8' />
      </g>
      <path class='ls-shield' d='M150 68L222 94V160C222 212 190 246 150 264C110 246 78 212 78 160V94Z' />
      <path class='ls-line-brand ls-bold' d='M120 164l22 22 40-44' />
      <rect class='ls-soft' height={32} rx={16} width={200} x={50} y={304} />
      <Words anchor='middle' size={12} tone='ls-brand' weight='b' x={150} y={325}>
        {w.daily}
      </Words>

      <Card h={212} r={16} w={180} x={280} y={44} />
      <rect class='ls-danger-soft' height={96} rx={10} width={156} x={292} y={56} />
      <path class='ls-line-danger' d='M316 66l14 26h-28zM316 76v6M316 87v.5' />
      <Words size={13} tone='ls-danger' weight='b' x={302} y={118}>
        {w.warning[0]}
      </Words>
      <Words size={13} tone='ls-danger' weight='b' x={302} y={136}>
        {w.warning[1]}
      </Words>
      <Words size={11} tone='ls-muted' x={292} y={176}>
        {w.listed}
      </Words>
      <rect class='ls-code' height={26} rx={8} width={156} x={292} y={188} />
      <Words mono size={10.5} x={300} y={205}>
        bad.example/login
      </Words>
      <Words size={12} tone='ls-brand' underline weight='sb' x={292} y={238}>
        {w.goOn}
      </Words>
    </Frame>
  );
};

/** Each picture by the name its exported file takes in `docs/images/<language>/`. */
const ILLUSTRATIONS = {
  hero: HeroIllustration,
  qr: QrIllustration,
  safety: SafetyIllustration,
  "target-change": TargetChangeIllustration,
  units: UnitIllustration,
  visits: VisitsIllustration
} as const;

type IllustrationName = keyof typeof ILLUSTRATIONS;

/** A picture as a file of its own, in one language and the default tokens, for the README. */
const standaloneSvg = async (name: IllustrationName, language: Language): Promise<string> => {
  const Picture = ILLUSTRATIONS[name];
  return `${await (<Picture standalone words={textFor(language).landing.art} />).toString()}\n`;
};

export type { IllustrationName };
export {
  HeroIllustration,
  ILLUSTRATION_MOTION,
  ILLUSTRATION_STYLE,
  ILLUSTRATIONS,
  QrIllustration,
  SAMPLE_CODE,
  SafetyIllustration,
  standaloneSvg,
  TargetChangeIllustration,
  UnitIllustration,
  VisitsIllustration
};
