import Image from "next/image";
import Link from "next/link";
import printer from "@/assets/printer.png";
import home from "@/assets/screens/home.png";
import { ArrowUpRight, GitHubMark, OctoPrintMark } from "./icons";
import { PLUGIN_PAGE, REPO, SETUP_GUIDE } from "@/lib/links";

/**
 * The headline is drawn twice: once in white, and once in lime as a thin band that
 * climbs the letters while they appear, the way the Layer1 3D view highlights the
 * layer being printed. Both are revealed bottom-up in stepped "layers".
 */
function PrintedWords({ lines, side }: { lines: string[]; side: "left" | "right" }) {
  return (
    <span className={`hero__words hero__words--${side}`}>
      <span className="hero__ink">
        {lines.map((l) => (
          <span key={l} className="hero__line">
            {l}
          </span>
        ))}
      </span>
      <span className="hero__layer" aria-hidden="true">
        {lines.map((l) => (
          <span key={l} className="hero__line">
            {l}
          </span>
        ))}
      </span>
    </span>
  );
}

export function Hero() {
  return (
    <header className="hero">
      <nav className="nav" aria-label="Main">
        <a className="nav__logo" href="#top" aria-label="Layer1 Touch UI home">
          <Image src="/layer1-logo.svg" alt="" width={74} height={39} preload />
          <span className="nav__wordmark">TouchUI</span>
        </a>
        <div className="nav__end">
          <Link className="nav__link" href={SETUP_GUIDE}>
            Docs
          </Link>
          <a className="pill pill--paper" href={REPO}>
            <GitHubMark size={20} />
            <span className="nav__repo-label">
              <span className="nav__repo-prefix">View on </span>GitHub
            </span>
          </a>
        </div>
      </nav>

      <div className="hero__stage" id="top">
        <h1 className="hero__title">
          <PrintedWords side="left" lines={["Old", "printer"]} />
          <span className="sr-only">, </span>
          <PrintedWords side="right" lines={["New", "tricks"]} />
        </h1>

        <div
          className="hero__printer"
          style={{ aspectRatio: `${printer.width} / ${printer.height}` }}
        >
          <span className="hero__shadow" aria-hidden="true" />
          <Image
            src={printer}
            alt="A desktop 3D printer with its stock knob-and-LCD screen"
            className="hero__printer-img"
            sizes="(max-width: 760px) 80vw, 46vw"
            preload
            placeholder="empty"
          />

          {/* The 3.5-inch screen, floating where it mounts on the frame. */}
          <figure className="hero__screen">
            <Image
              src={home}
              alt="The Layer1 home screen mid-print: live camera, 47% progress, 47 minutes left"
              sizes="(max-width: 760px) 44vw, 17vw"
              quality={90}
              loading="eager"
            />
          </figure>
        </div>

        <div className="hero__foot">
          <div className="hero__intro">
            <p className="hero__lede">
              <span>Your printer might be a few years old.</span>{" "}
              <span>Its interface doesn’t have to be.</span>
            </p>
            <div className="actions">
              <a className="cta" href={PLUGIN_PAGE} target="_blank" rel="noopener noreferrer">
                <span>Get Started</span>
                <span className="cta__icon">
                  <ArrowUpRight size={20} />
                </span>
              </a>
            </div>
          </div>
          <p className="hero__meta">
            <span>Runs on</span>
            <span className="chip chip--paper chip--brand">
              <OctoPrintMark size={16} className="chip__octoprint" />
              <span>OctoPrint</span>
            </span>
          </p>
        </div>
      </div>
    </header>
  );
}
