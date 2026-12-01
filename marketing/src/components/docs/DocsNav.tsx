"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { DOC_PAGES } from "./pages";

/** The sidebar: every docs page, with the open one marked. */
export function DocsNav() {
  const path = usePathname();
  return (
    <nav className="docs-nav" aria-label="Docs">
      <ul>
        {DOC_PAGES.map((p) => (
          <li key={p.href}>
            <Link href={p.href} aria-current={path === p.href ? "page" : undefined}>
              {p.title}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Previous and next page, under each page. */
export function DocsPager() {
  const path = usePathname();
  const i = DOC_PAGES.findIndex((p) => p.href === path);
  if (i < 0) return null;
  const prev = DOC_PAGES[i - 1];
  const next = DOC_PAGES[i + 1];
  return (
    <nav className="docs-pager" aria-label="Previous and next page">
      {prev ? (
        <Link className="docs-pager__link" href={prev.href}>
          <small>Previous</small>
          {prev.title}
        </Link>
      ) : (
        <span />
      )}
      {next && (
        <Link className="docs-pager__link docs-pager__link--next" href={next.href}>
          <small>Next</small>
          {next.title}
        </Link>
      )}
    </nav>
  );
}
