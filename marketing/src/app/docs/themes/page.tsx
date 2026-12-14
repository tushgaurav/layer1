import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "@/components/icons";

export const metadata: Metadata = {
  title: "Themes",
  description:
    "Compare all six Layer1 touchscreen themes in dark and light modes, try them in the demo and set a default for your printer.",
};

const POSTER = "/layer1-themes.png";

export default function Themes() {
  return (
    <>
      <h1>Themes</h1>
      <p className="docs-lede">
        Each of Layer1&rsquo;s six themes comes in dark and light modes. The lettering, buttons
        and layer gauge change, but the controls stay in the same place.
      </p>

      <a className="docs-poster" href={POSTER} target="_blank" rel="noopener noreferrer">
        <Image
          src={POSTER}
          alt="The same print at 86% in Graphite, Blueprint, Foundry, Bloom, Tide and Arcade. Each pair shows dark mode above light mode."
          width={3264}
          height={3264}
          sizes="(max-width: 860px) 92vw, (max-width: 1126px) calc(87vw - 220px), 760px"
          quality={90}
        />
        <span>View Full Size <ArrowUpRight size={16} /></span>
        <small>PNG, 3264 × 3264</small>
      </a>

      <h2 id="change-theme">Change the theme</h2>
      <ol>
        <li>
          Open <strong>More → Display</strong> on your screen, or start at{" "}
          <a href="/demo/index.html?demo=printing&page=more&sheet=display">Display in the live demo</a>.
        </li>
        <li>Under <strong>Themes</strong>, tap the current theme to see all six previews.</li>
        <li>
          Tap <strong>Dark</strong> or <strong>Light</strong> to switch all six previews, then tap
          a theme. Each change takes effect immediately.
        </li>
      </ol>

      <h2 id="styles">What changes</h2>
      <ul>
        <li><strong>Graphite</strong> is the default, with lime highlights and a segmented gauge.</li>
        <li><strong>Blueprint</strong> adds a drafting grid and ruler marks beside the print.</li>
        <li><strong>Foundry</strong> pairs raised buttons with a striped orange gauge.</li>
        <li><strong>Bloom</strong> uses rounded lettering, pill buttons and a dotted gauge.</li>
        <li><strong>Tide</strong> shows progress as a continuous blue-green bar.</li>
        <li><strong>Arcade</strong> uses pixel lettering for the big numbers and yellow keys.</li>
      </ul>

      <h2 id="defaults">Screen defaults</h2>
      <p>
        Layer1 remembers theme and mode separately on each screen. You can use Blueprint in
        light mode on the printer and keep Graphite in dark mode on your phone.
      </p>
      <p>
        In OctoPrint, open <strong>Settings → Layer1 Touch UI → </strong>
        <Link href="/docs/settings#screen">Screen Defaults</Link> to set <strong>Theme</strong>{" "}
        and <strong>Mode</strong>. Each default applies only where you haven&rsquo;t already
        chosen that setting on the screen.
      </p>
    </>
  );
}
