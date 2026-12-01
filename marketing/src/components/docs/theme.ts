// Shared by ThemeToggle (client) and the root layout (server), so it lives outside the
// "use client" file: a server import from there would get a client reference, not the string.
export const THEME_KEY = "layer1-docs-theme";

/** Before first paint, apply a theme picked on an earlier visit, so the docs don't flash. */
export const THEME_SCRIPT = `try{var t=localStorage.getItem("${THEME_KEY}");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;
