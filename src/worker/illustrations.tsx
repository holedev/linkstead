import { raw } from "hono/html";
import type { Child } from "hono/jsx";
import { dotMarks, logoBox, QUIET_ZONE, qrMatrix } from "../domain/qr";

/**
 * The pictures of what linkstead does - for the introduction at `/` and, exported by
 * `pnpm docs:images`, for the README (`docs/images/`). One source, so the two never drift apart.
 *
 * Drawn in shapes alone, with no words inside: a picture carries no language, and the words beside
 * it come from the dictionaries. Every colour is a class reading the page's tokens, so on the
 * introduction a picture is in the Organization's colour and follows dark mode; standing alone it
 * brings the default tokens with it. The QR in them is real, of an `example.org` address, and dark
 * on white as on paper.
 */

type Props = { standalone?: boolean };

/** The colours, as classes on the page's tokens (`visitor-page.tsx`). */
const ILLUSTRATION_STYLE = `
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
.ls-art .ls-danger-soft{fill:var(--danger-soft)}
.ls-art .ls-paper{fill:#fff}
.ls-art .ls-qr-ink{fill:#0f1b2d}
.ls-art .ls-dim{opacity:.45}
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
.ls-art .ls-spin{transform-box:view-box;transform-origin:150px 180px;animation:ls-spin 16s linear infinite}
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
@keyframes ls-old{0%,12%{opacity:1}30%,88%{opacity:.5}100%{opacity:1}}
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

/** A line of words, drawn as a rounded bar. */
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

const SAMPLE = qrMatrix("https://example.org/conference-2027", true);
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
const Person = ({ cx, cy, cls = "" }: { cx: number; cy: number; cls?: string }) => (
  <g class={cls}>
    <circle class='ls-soft' cx={cx} cy={cy} r={22} />
    <circle class='ls-brand' cx={cx} cy={cy - 6} r={7} />
    <path class='ls-brand' d={`M${cx - 12} ${cy + 13}a12 10 0 0 1 24 0z`} />
  </g>
);

/**
 * The story in one picture: a poster carries a QR, a phone opens it, and the Target it led to in
 * March is crossed out for the one it leads to today.
 */
const HeroIllustration = ({ standalone }: Props) => (
  <Frame height={440} name='hero' standalone={standalone} width={560}>
    <circle class='ls-glow' cx={300} cy={220} r={196} />
    <Card h={320} r={18} w={224} x={36} y={48} />
    <rect class='ls-brand' height={56} rx={12} width={192} x={52} y={64} />
    <Bar cls='ls-on-brand' h={10} w={110} x={68} y={80} />
    <Bar cls='ls-on-brand ls-dim' w={70} x={68} y={98} />
    <Bar w={150} x={52} y={136} />
    <Bar w={118} x={52} y={152} />
    <QrSymbol shape='square' size={140} x={78} y={176} />
    <Bar w={120} x={52} y={332} />
    <Bar w={80} x={52} y={348} />

    <path class='ls-line-brand ls-dash ls-scan' d='M226 246C270 246 290 200 338 200' />
    <circle class='ls-brand' cx={226} cy={246} r={5} />

    <g class='ls-float'>
      <rect class='ls-shadow' height={352} rx={30} width={196} x={330} y={68} />
      <rect class='ls-ink' height={352} rx={30} width={196} x={330} y={60} />
      <rect class='ls-surface' height={332} rx={22} width={176} x={340} y={70} />
      <rect class='ls-ink' height={8} rx={4} width={60} x={398} y={78} />
      <rect class='ls-code' height={28} rx={14} width={152} x={352} y={98} />
      <circle class='ls-brand' cx={368} cy={112} r={7} />
      <Bar cls='ls-muted ls-dim' w={96} x={382} y={108} />

      <g class='ls-old'>
        <rect class='ls-card' height={86} rx={12} width={152} x={352} y={142} />
        <rect class='ls-code' height={30} rx={8} width={132} x={362} y={152} />
        <Bar w={110} x={362} y={194} />
        <Bar w={80} x={362} y={210} />
      </g>
      <path class='ls-line-danger ls-strike' d='M358 167H498' />
      <path class='ls-line-muted' d='M428 236v18m-7-7l7 7l7-7' />

      <g class='ls-new'>
        <rect class='ls-card-brand' height={118} rx={12} width={152} x={352} y={266} />
        <rect class='ls-soft' height={44} rx={8} width={132} x={362} y={276} />
        <Check cx={384} cy={298} />
        <Bar cls='ls-brand ls-dim' w={78} x={402} y={294} />
        <Bar w={120} x={362} y={332} />
        <Bar w={96} x={362} y={348} />
        <Bar w={60} x={362} y={364} />
      </g>
    </g>
  </Frame>
);

/** Changing a Target: the old one crossed out, the new one confirmed, and who did it kept below. */
const TargetChangeIllustration = ({ standalone }: Props) => (
  <Frame height={360} name='target-change' standalone={standalone} width={480}>
    <circle class='ls-glow' cx={240} cy={170} r={150} />
    <Card h={226} r={18} w={368} x={56} y={28} />
    <Bar cls='ls-ink' h={12} w={150} x={80} y={50} />
    <Bar w={44} x={80} y={78} />
    <rect class='ls-code' height={34} rx={10} width={320} x={80} y={90} />
    <Bar cls='ls-muted ls-dim' w={200} x={96} y={103} />
    <path class='ls-line-danger ls-strike' d='M92 107H306' />
    <circle class='ls-soft' cx={240} cy={138} r={12} />
    <path class='ls-line-brand' d='M240 132v12m-5-5l5 5l5-5' />
    <Bar w={44} x={80} y={150} />
    <rect class='ls-soft' height={34} rx={10} width={320} x={80} y={162} />
    <Bar cls='ls-brand' w={230} x={96} y={175} />
    <rect class='ls-card' height={26} rx={9} width={70} x={246} y={212} />
    <Bar h={6} w={38} x={262} y={222} />
    <rect class='ls-brand' height={26} rx={9} width={74} x={326} y={212} />
    <Bar cls='ls-on-brand' h={6} w={42} x={342} y={222} />

    <Card h={78} r={14} w={288} x={96} y={270} />
    <circle class='ls-soft' cx={122} cy={292} r={10} />
    <circle class='ls-brand' cx={122} cy={292} r={4} />
    <path class='ls-line' d='M122 303v12' />
    <circle class='ls-code' cx={122} cy={326} r={10} />
    <circle class='ls-muted ls-dim' cx={122} cy={326} r={4} />
    <Bar cls='ls-ink ls-dim' w={120} x={142} y={288} />
    <Bar w={70} x={292} y={288} />
    <Bar cls='ls-muted ls-dim' w={96} x={142} y={322} />
    <Bar w={70} x={292} y={322} />
  </Frame>
);

/** The QR with a logo, in both of its shapes - the same modules, a different outline. */
const QrIllustration = ({ standalone }: Props) => (
  <Frame height={360} name='qr' standalone={standalone} width={480}>
    <circle class='ls-glow' cx={240} cy={170} r={150} />
    <Card h={232} r={18} w={184} x={40} y={44} />
    <QrSymbol shape='square' size={152} x={56} y={60} />
    <Bar w={120} x={72} y={230} />
    <Bar w={80} x={92} y={246} />
    <Card h={232} r={18} w={184} x={256} y={44} />
    <QrSymbol shape='dots' size={152} x={272} y={60} />
    <Bar w={120} x={288} y={230} />
    <Bar w={80} x={308} y={246} />
    {[150, 250].map((x) => (
      <g key={x}>
        <rect class='ls-soft' height={32} rx={16} width={80} x={x} y={300} />
        <path class='ls-line-brand' d={`M${x + 24} 309v12m-5-5l5 5l5-5`} />
        <Bar cls='ls-brand ls-dim' w={28} x={x + 38} y={312} />
      </g>
    ))}
  </Frame>
);

/** A Unit owns the Links and the API Key; the people around it come and go. */
const UnitIllustration = ({ standalone }: Props) => (
  <Frame height={360} name='units' standalone={standalone} width={480}>
    <circle class='ls-glow' cx={240} cy={170} r={150} />
    <path class='ls-line ls-dash' d='M118 66H170M118 122C146 122 146 100 170 100' />
    <Person cx={96} cy={66} />
    <g class='ls-leave'>
      <Person cls='ls-dim' cx={96} cy={122} />
      <path class='ls-line-muted ls-dim' d='M62 122H44m6-6l-6 6l6 6' />
    </g>

    <Card h={104} r={18} w={140} x={170} y={36} />
    <circle class='ls-soft' cx={240} cy={72} r={22} />
    <path class='ls-line-brand' d='M231 86V62a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v24M227 86h26M236 66h8M236 73h8M236 80h8' />
    <Bar cls='ls-ink' h={10} w={80} x={200} y={104} />
    <Bar h={7} w={56} x={212} y={120} />

    <path class='ls-line-brand ls-dash' d='M310 88H344' />
    <Card h={44} r={12} w={92} x={344} y={66} />
    <circle class='ls-line-brand' cx={366} cy={88} r={7} />
    <path class='ls-line-brand' d='M373 88h14m-5 0v6m-5-6v4' />
    <Bar h={7} w={28} x={396} y={84} />

    <path
      class='ls-line-brand ls-dim'
      d='M240 140C240 180 110 180 110 222M240 140V222M240 140C240 180 370 180 370 222'
    />
    {[60, 190, 320].map((x) => (
      <g key={x}>
        <Card h={48} r={12} w={100} x={x} y={222} />
        <circle class='ls-soft' cx={x + 22} cy={246} r={12} />
        <path
          class='ls-line-brand'
          d={`M${x + 18} ${247}l-2 2a3 3 0 0 0 4 4l2-2M${x + 26} ${245}l2-2a3 3 0 0 0-4-4l-2 2M${x + 19} ${249}l6-6`}
        />
        <Bar h={7} w={46} x={x + 40} y={240} />
        <Bar h={6} w={30} x={x + 40} y={252} />
      </g>
    ))}
    <Bar cls='ls-faint' w={160} x={160} y={300} />
    <Bar cls='ls-faint ls-dim' w={110} x={185} y={316} />
  </Frame>
);

/** A fortnight or so of Visits, rising. */
const DAYS = [40, 58, 46, 72, 64, 90, 80, 110, 96, 124, 104, 138].map((height, index) => ({
  height,
  opacity: round(0.35 + index * 0.06),
  x: 56 + index * 31
}));

/** Visits by day, by country and by device - and a mark that no visitor is identified. */
const VisitsIllustration = ({ standalone }: Props) => (
  <Frame height={360} name='visits' standalone={standalone} width={480}>
    <circle class='ls-glow' cx={240} cy={170} r={150} />
    <Card h={300} r={20} w={416} x={32} y={28} />
    <Bar cls='ls-muted ls-dim' w={90} x={56} y={50} />
    <Bar cls='ls-ink' h={20} w={120} x={56} y={66} />
    <rect class='ls-ok-soft' height={30} rx={15} width={112} x={312} y={48} />
    <path class='ls-line-ok' d='M324 63s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7zM325 55l18 16' />
    <Bar cls='ls-ok ls-dim' w={56} x={352} y={59} />
    {DAYS.map(({ height, opacity, x }) => (
      <rect
        class='ls-brand ls-bar'
        height={height}
        key={x}
        opacity={opacity}
        rx={5}
        width={20}
        x={x}
        y={210 - height}
      />
    ))}
    <path class='ls-line' d='M48 211H432' />
    {[110, 74, 40].map((width, index) => (
      <g key={width}>
        <Bar w={32} x={56} y={234 + index * 24} />
        <rect class='ls-code' height={10} rx={5} width={130} x={100} y={233 + index * 24} />
        <rect class='ls-brand ls-bar-x' height={10} rx={5} width={width} x={100} y={233 + index * 24} />
      </g>
    ))}
    <rect class='ls-soft' height={82} rx={12} width={70} x={264} y={228} />
    <rect class='ls-line-brand' height={34} rx={5} width={20} x={289} y={244} />
    <Bar cls='ls-brand ls-dim' w={32} x={283} y={290} />
    <rect class='ls-code' height={82} rx={12} width={78} x={346} y={228} />
    <rect class='ls-line-muted' height={24} rx={3} width={38} x={366} y={248} />
    <path class='ls-line-muted' d='M360 280H410' />
    <Bar w={34} x={368} y={290} />
  </Frame>
);

/** The Safety Check: a Target checked again every day, and the warning a listed one gives. */
const SafetyIllustration = ({ standalone }: Props) => (
  <Frame height={360} name='safety' standalone={standalone} width={480}>
    <circle class='ls-glow' cx={240} cy={170} r={150} />
    <g class='ls-spin'>
      <circle class='ls-line-brand ls-dim' cx={150} cy={180} r={128} stroke-dasharray='560 244' />
      <path class='ls-line-brand' d='M140 42l12 10-12 10' />
    </g>
    <path class='ls-shield' d='M150 78L222 104V170C222 222 190 256 150 274C110 256 78 222 78 170V104Z' />
    <path class='ls-line-brand ls-bold' d='M120 174l22 22 40-44' />

    <Card h={200} r={16} w={170} x={286} y={92} />
    <rect class='ls-danger-soft' height={56} rx={10} width={146} x={298} y={104} />
    <path class='ls-line-danger' d='M330 116l15 27h-30zM330 126v6M330 137v.5' />
    <Bar cls='ls-muted ls-dim' w={70} x={356} y={122} />
    <Bar w={130} x={298} y={174} />
    <Bar w={100} x={298} y={190} />
    <Bar w={116} x={298} y={206} />
    <rect class='ls-brand' height={24} rx={8} width={146} x={298} y={230} />
    <Bar cls='ls-on-brand' h={6} w={60} x={341} y={239} />
    <rect class='ls-card' height={22} rx={8} width={146} x={298} y={260} />
    <Bar h={6} w={90} x={326} y={268} />
  </Frame>
);

/** Each picture by the name its exported file takes in `docs/images/`. */
const ILLUSTRATIONS = {
  hero: HeroIllustration,
  qr: QrIllustration,
  safety: SafetyIllustration,
  "target-change": TargetChangeIllustration,
  units: UnitIllustration,
  visits: VisitsIllustration
} as const;

type IllustrationName = keyof typeof ILLUSTRATIONS;

/** A picture as a file of its own, with the default tokens inside, for the README. */
const standaloneSvg = async (name: IllustrationName): Promise<string> => {
  const Picture = ILLUSTRATIONS[name];
  return `${await (<Picture standalone />).toString()}\n`;
};

export type { IllustrationName };
export {
  HeroIllustration,
  ILLUSTRATION_MOTION,
  ILLUSTRATION_STYLE,
  ILLUSTRATIONS,
  QrIllustration,
  SafetyIllustration,
  standaloneSvg,
  TargetChangeIllustration,
  UnitIllustration,
  VisitsIllustration
};
