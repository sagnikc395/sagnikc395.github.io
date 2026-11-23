import React, { useSyncExternalStore } from "react";
import { resolvedTheme, setTheme, subscribe } from "../theme";

/** Prerendered HTML knows nothing about the visitor's choice, so the server
    snapshot is the light default; useSyncExternalStore swaps in the real one
    right after hydration without tripping a mismatch. */
const serverResolved = (): "light" | "dark" => "light";

const FACE = { light: "☀️", dark: "🌕" } as const;

/** Flips between light and dark. The stored setting still starts out as
    "system", so an untouched page follows the OS; the first click pins it. */
const ThemeToggle: React.FC = () => {
  const resolved = useSyncExternalStore(
    subscribe,
    resolvedTheme,
    serverResolved,
  );
  const next = resolved === "dark" ? "light" : "dark";

  return (
    <button
      type="button"
      className="theme-toggle"
      aria-pressed={resolved === "dark"}
      aria-label={`Switch to ${next} theme`}
      title={`Switch to ${next} theme`}
      onClick={() => setTheme(next)}
    >
      <span aria-hidden="true">{FACE[resolved]}</span>
    </button>
  );
};

export default ThemeToggle;
