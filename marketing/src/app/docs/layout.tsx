import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Footer } from "@/components/Footer";
import { GitHubMark, OctoPrintMark } from "@/components/icons";
import { DocsNav, DocsPager } from "@/components/docs/DocsNav";
import { ThemeToggle } from "@/components/docs/ThemeToggle";
import { PLUGIN_PAGE, REPO } from "@/lib/links";

export const metadata: Metadata = {
  title: { template: "%s · Layer1 Docs", default: "Layer1 Docs" },
  description:
    "How to install Layer1, put it on your Raspberry Pi's screen, set it up and fix it when something's off.",
};

export default function DocsLayout({ children }: LayoutProps<"/docs">) {
  return (
    <>
      <header className="docs-bar">
        <Link className="docs-bar__home" href="/" aria-label="Layer1 home">
          <Image src="/layer1-logo.svg" alt="" width={62} height={33} />
          <span>Docs</span>
        </Link>
        <div className="docs-bar__end">
          <a
            className="docs-bar__repo"
            href={PLUGIN_PAGE}
            target="_blank"
            rel="noopener noreferrer"
          >
            <OctoPrintMark size={18} />
            <span>Install</span>
          </a>
          <a className="docs-bar__repo" href={REPO}>
            <GitHubMark size={18} />
            <span>GitHub</span>
          </a>
          <ThemeToggle />
        </div>
      </header>
      <div className="docs">
        <DocsNav />
        <main className="docs-main">
          <article className="docs-article">{children}</article>
          <DocsPager />
        </main>
      </div>
      <Footer />
    </>
  );
}
