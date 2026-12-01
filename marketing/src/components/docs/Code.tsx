/** A block of shell commands or config, as the reader should type it. */
export function Code({ children, label }: { children: string; label?: string }) {
  return (
    <figure className="docs-code">
      {label && <figcaption>{label}</figcaption>}
      <pre>
        <code>{children.trim()}</code>
      </pre>
    </figure>
  );
}

/** A short aside: a tip, or something that's easy to get wrong. */
export function Note({ children, tone = "tip" }: { children: React.ReactNode; tone?: "tip" | "warn" }) {
  return <aside className={`docs-note docs-note--${tone}`}>{children}</aside>;
}
