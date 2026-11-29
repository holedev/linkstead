import { raw } from "hono/html";
import {
  HeroIllustration,
  ILLUSTRATION_MOTION,
  ILLUSTRATION_STYLE,
  QrIllustration,
  SafetyIllustration,
  TargetChangeIllustration,
  UnitIllustration,
  VisitsIllustration
} from "./illustrations";
import {
  AlsoEnglish,
  ArrowRightIcon,
  Footer,
  LinkIcon,
  type Site,
  TopBand,
  VisitorPage,
  WithAddress
} from "./visitor-page";
import { type FeatureId, named, textsFor } from "./visitor-text";

/**
 * What answers at `/`: what these links are, for the visitor who trimmed a Link down to its domain
 * and for the colleague who is about to be given an account. In the Organization's language, with
 * English beneath where a visitor reads it; the part about working with Links is in its language
 * only, as the admin UI is.
 *
 * Its motion is CSS alone - no script, nothing from another site - and stops where the visitor asks
 * for less. Things come in as they are scrolled to only where the browser can tie an animation to
 * scrolling; elsewhere they are simply there.
 */

const STYLE = `
.band{margin-bottom:0}
.hero-bg{position:relative;overflow:hidden;background:radial-gradient(48rem 28rem at 8% -12%,color-mix(in srgb,var(--brand) 20%,transparent),transparent 70%),radial-gradient(40rem 26rem at 96% 8%,color-mix(in srgb,var(--brand) 13%,transparent),transparent 70%),radial-gradient(36rem 20rem at 50% 110%,color-mix(in srgb,var(--brand) 9%,transparent),transparent 70%)}
.hero-bg::before{content:"";position:absolute;inset:0;background-image:radial-gradient(color-mix(in srgb,var(--text) 14%,transparent) 1px,transparent 1px);background-size:22px 22px;-webkit-mask-image:linear-gradient(to bottom,#000,transparent 85%);mask-image:linear-gradient(to bottom,#000,transparent 85%);opacity:.55;pointer-events:none}
.hero{position:relative;display:grid;gap:2.5rem;align-items:center;padding-top:3.5rem;padding-bottom:3.5rem}
@media (min-width:56rem){.hero{grid-template-columns:1.05fr .95fr;gap:3rem;padding-top:5.5rem;padding-bottom:5rem}}
.eyebrow{display:inline-flex;align-items:center;gap:.5rem;margin-bottom:1.25rem;padding:.3rem .8rem .3rem .6rem;border:1px solid color-mix(in srgb,var(--brand) 25%,transparent);border-radius:99rem;background:color-mix(in srgb,var(--surface) 70%,transparent);color:var(--brand);font-size:.8rem;font-weight:600;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}
.eyebrow i{width:.5rem;height:.5rem;border-radius:99rem;background:var(--brand);box-shadow:0 0 0 4px color-mix(in srgb,var(--brand) 20%,transparent)}
.hero h1{font-size:clamp(2.3rem,6vw,3.8rem);font-weight:700;line-height:1.08;letter-spacing:-.035em}
.stress{background:linear-gradient(100deg,var(--brand) 15%,color-mix(in srgb,var(--brand) 55%,var(--text)));-webkit-background-clip:text;background-clip:text;color:transparent}
.lead{max-width:36rem;margin-top:1.25rem;font-size:1.12rem}
.hero .en{max-width:36rem;margin-top:.75rem}
.hero .actions{margin-top:2rem}
.hero>*,.feature>*{min-width:0}
.hero-art{position:relative;margin:0}
.hero-art svg{display:block;width:100%;height:auto}
.chip{position:absolute;left:2%;bottom:1%;display:flex;align-items:center;gap:.6rem;max-width:min(22rem,92%);padding:.55rem .85rem .55rem .6rem;border:1px solid var(--border);border-radius:.9rem;background:color-mix(in srgb,var(--surface) 88%,transparent);box-shadow:var(--shadow-lift);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
.chip .dot{flex:none;display:grid;place-items:center;width:2rem;height:2rem;border-radius:.6rem;background:var(--brand);color:var(--brand-ink)}
.chip .label{margin:0;font-size:.66rem}
.chip code{display:block;overflow-wrap:anywhere;font:600 .88rem/1.35 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
section.block{padding:4.5rem 0}
section.block+section.block{border-top:1px solid var(--border)}
.block h2{font-size:clamp(1.6rem,3.5vw,2.2rem);line-height:1.2;letter-spacing:-.025em}
.block>.wrap>p{max-width:42rem;margin-top:.6rem;font-size:1.05rem}
.steps{position:relative;display:grid;gap:1rem;margin:2.25rem 0 0;padding:0;list-style:none}
@media (min-width:44rem){.steps{grid-template-columns:repeat(3,1fr);gap:1.25rem}.steps::before{content:"";position:absolute;top:2.6rem;left:12%;right:12%;height:2px;background:linear-gradient(90deg,transparent,color-mix(in srgb,var(--brand) 40%,transparent) 15%,color-mix(in srgb,var(--brand) 40%,transparent) 85%,transparent)}}
.steps li{position:relative;padding:1.5rem;transition:transform .25s ease,box-shadow .25s ease}
.steps li:hover,.features .art:hover{transform:translateY(-4px);box-shadow:var(--shadow-lift)}
.num{display:grid;place-items:center;width:2.25rem;height:2.25rem;margin-bottom:.9rem;border-radius:.75rem;background:var(--brand);color:var(--brand-ink);font-weight:700;box-shadow:0 8px 18px -8px var(--brand)}
.steps h3,.feature h3{font-size:1.1rem;line-height:1.35;letter-spacing:-.01em}
.steps p{margin-top:.4rem;color:var(--muted);font-size:.95rem}
.features{display:grid;gap:1rem;margin-top:2.5rem}
.feature{display:grid;gap:1.5rem;align-items:center;padding:1.5rem 0}
@media (min-width:52rem){.feature{grid-template-columns:1.1fr .9fr;gap:4rem;padding:2rem 0}.feature:nth-child(even){grid-template-columns:.9fr 1.1fr}.feature:nth-child(even) .art{order:2}}
.feature .art{padding:1.25rem;border:1px solid var(--border);border-radius:1.5rem;background:linear-gradient(160deg,var(--surface),color-mix(in srgb,var(--brand) 6%,var(--surface)));box-shadow:var(--shadow);transition:transform .3s ease,box-shadow .3s ease}
.feature .art svg{display:block;width:100%;height:auto}
.kicker{display:inline-block;margin-bottom:.75rem;color:var(--brand);font:700 .8rem/1 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.08em}
.feature h3{font-size:clamp(1.3rem,2.6vw,1.6rem);line-height:1.25}
.feature p{margin-top:.65rem;font-size:1.02rem}
.feature .dev{margin-top:1rem;font-size:.95rem}
.visitor{display:grid;gap:1.5rem;padding:1.75rem;background:linear-gradient(135deg,var(--surface),color-mix(in srgb,var(--brand) 7%,var(--surface)))}
@media (min-width:48rem){.visitor{grid-template-columns:1fr 1fr;padding:2.25rem}}
.visitor h3{font-size:1.15rem}
.visitor p{margin-top:.4rem}
@media (prefers-reduced-motion:no-preference){@supports (animation-timeline:view()){.reveal{animation:rise linear both;animation-timeline:view();animation-range:entry 0% entry 100%}}}
@keyframes rise{from{opacity:0;transform:translateY(2.5rem) scale(.98)}to{opacity:1;transform:none}}
${ILLUSTRATION_STYLE}
${ILLUSTRATION_MOTION}
`;

const ART: Record<FeatureId, () => unknown> = {
  qr: () => <QrIllustration />,
  safety: () => <SafetyIllustration />,
  target: () => <TargetChangeIllustration />,
  units: () => <UnitIllustration />,
  visits: () => <VisitsIllustration />
};

/** The example a visitor sees: a printed Link, opened, leading to its new Target. */
const Hero = ({ host, site }: { host: string; site: Site }) => {
  const { hero } = textsFor(site.language).main.landing;
  const address = `${host}/conference-2027`;
  return (
    <figure aria-label={`${hero.label}: ${address}`} class='hero-art' role='img'>
      <HeroIllustration />
      <figcaption class='chip'>
        <span class='dot'>
          <LinkIcon size={16} />
        </span>
        <span>
          <span class='label'>{hero.printed}</span>
          <code>{address}</code>
        </span>
      </figcaption>
    </figure>
  );
};

const Landing = ({ url, site, safetyCheck }: { url: string; site: Site; safetyCheck: boolean }) => {
  const { host, origin } = new URL(url);
  const { main, english } = textsFor(site.language);
  const text = main.landing;
  const description = named(text.description, site.name);
  const example = `${host}/…`;
  const features = text.features.filter((feature) => safetyCheck || feature.id !== "safety");
  return (
    <VisitorPage
      description={description}
      head={
        <>
          <meta content='website' property='og:type' />
          <meta content={site.name} property='og:title' />
          <meta content={description} property='og:description' />
          <meta content={`${origin}/`} property='og:url' />
          <style>{raw(STYLE)}</style>
        </>
      }
      indexable
      site={site}
      title={site.name}
    >
      <TopBand site={site}>
        <a class='btn primary' href='/app'>
          {text.signIn}
        </a>
      </TopBand>
      <main>
        <div class='hero-bg'>
          <div class='wrap hero'>
            <div>
              <span class='eyebrow'>
                <i />
                {site.name}
              </span>
              <h1>
                {text.headline} <span class='stress'>{text.headlineStress}</span>
              </h1>
              <p class='lead muted'>{named(text.lead, site.name)}</p>
              {english ? <AlsoEnglish>{named(english.landing.description, site.name)}</AlsoEnglish> : null}
              <div class='actions'>
                <a class='btn primary' href='/app'>
                  {text.signInToManage}
                  <ArrowRightIcon />
                </a>
                <a class='btn' href='#how-it-works'>
                  {text.howItWorks}
                </a>
              </div>
            </div>
            <Hero host={host} site={site} />
          </div>
        </div>

        <section class='block' id='how-it-works'>
          <div class='wrap'>
            <h2>{text.howItWorks}</h2>
            <p class='muted'>{text.howItWorksLead}</p>
            <ol class='steps'>
              {text.steps.map((step, index) => (
                <li class='card reveal' key={step.title}>
                  <span class='num'>{index + 1}</span>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section class='block'>
          <div class='wrap'>
            <h2>{named(text.forUnits, site.name)}</h2>
            <p class='muted'>{text.forUnitsLead}</p>
            <div class='features'>
              {features.map((feature, index) => (
                <article class='feature reveal' id={`feature-${feature.id}`} key={feature.id}>
                  <div class='art'>{ART[feature.id]()}</div>
                  <div>
                    <span class='kicker'>{String(index + 1).padStart(2, "0")}</span>
                    <h3>{feature.title}</h3>
                    <p class='muted'>{feature.text}</p>
                    {feature.id === "units" ? (
                      <p class='muted dev'>
                        {text.developers} <a href='/app/api-docs'>{text.apiDocs}</a>.
                      </p>
                    ) : null}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section class='block'>
          <div class='wrap'>
            <div class='card visitor reveal'>
              <div>
                <h3>{text.openedOne}</h3>
                <p class='muted'>
                  <WithAddress address={example} name={site.name} text={text.openedOneBody} />
                </p>
              </div>
              {english ? (
                <div lang='en'>
                  <h3>{english.landing.openedOne}</h3>
                  <p class='muted'>
                    <WithAddress address={example} name={site.name} text={english.landing.openedOneBody} />
                  </p>
                </div>
              ) : null}
            </div>
          </div>
        </section>
      </main>
      <Footer site={site} />
    </VisitorPage>
  );
};

export { Landing };
